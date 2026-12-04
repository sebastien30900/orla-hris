import Anthropic from '@anthropic-ai/sdk';
import type pg from 'pg';

// Passerelle IA de Vela : un seul point d'entrée pour tous les appels aux modèles.
// 1. Routage par niveau : chaque fonctionnalité déclare un niveau (fast, standard, deep),
//    la config associe chaque niveau à un fournisseur et un modèle. On change de modèle sans toucher au code.
// 2. Mesure : chaque appel écrit tokens et coût dans vela.ai_usage (par client, personne, fonctionnalité).
// 3. Budget : au delà du seuil souple, le niveau deep descend en standard ; au delà du plafond,
//    seules les fonctionnalités essentielles restent actives.
// 4. Multi fournisseurs : interface LlmProvider ; Anthropic est implémenté, un second fournisseur
//    (Mistral, souverain) s'ajoute derrière la même interface avec son SDK officiel (story VELA-1105).

export type Tier = 'fast' | 'standard' | 'deep';

export interface TierConfig {
  provider: 'anthropic' | 'mistral';
  model: string;
  effort?: 'low' | 'medium' | 'high';
  // Prix en micro-euros par million de tokens, à tenir à jour depuis les grilles des fournisseurs.
  priceInPerMTok: number;
  priceOutPerMTok: number;
}

// Valeurs par défaut, surchargées par variables d'environnement ou par client (grands comptes).
// fast : intention d'une commande vocale, classement, extraction, traduction courte.
// standard : reformulation de feedback, rédaction d'offre, aide au formulaire.
// deep : assistant avec outils (réorganisation, création de position, droits), analyses.
export const DEFAULT_TIERS: Record<Tier, TierConfig> = {
  fast:     { provider: 'anthropic', model: process.env.VELA_MODEL_FAST ?? 'claude-haiku-5-5', effort: 'low',
              priceInPerMTok: 100_000, priceOutPerMTok: 500_000 },
  standard: { provider: 'anthropic', model: process.env.VELA_MODEL_STANDARD ?? 'claude-sonnet-5-5', effort: 'medium',
              priceInPerMTok: 2_000_000, priceOutPerMTok: 10_000_000 },
  deep:     { provider: 'anthropic', model: process.env.VELA_MODEL_DEEP ?? 'claude-opus-5-5', effort: 'high',
              priceInPerMTok: 4_000_000, priceOutPerMTok: 20_000_000 },
};

export interface LlmRequest {
  tier: Tier;
  feature: string;
  system: string;
  messages: Anthropic.MessageParam[];
  tools?: Anthropic.Tool[];
  maxTokens?: number;
}

export interface LlmProvider {
  complete(cfg: TierConfig, req: LlmRequest): Promise<Anthropic.Beta.BetaMessage>;
}

// Fournisseur Anthropic. Ici l'API directe (développement). En production avec résidence UE :
// Amazon Bedrock avec profils d'inférence UE (client AnthropicBedrockMantle de @anthropic-ai/bedrock-sdk),
// l'API directe n'ayant pas de région UE à ce jour (story VELA-1105, à revérifier au moment du choix).
export class AnthropicProvider implements LlmProvider {
  private client = new Anthropic();

  async complete(cfg: TierConfig, req: LlmRequest) {
    return this.client.beta.messages.create({
      model: cfg.model,
      max_tokens: req.maxTokens ?? 16000,
      // Le prompt système et la liste d'outils sont stables : mis en cache pour diviser le coût d'entrée.
      system: [{ type: 'text', text: req.system, cache_control: { type: 'ephemeral' } }],
      messages: req.messages,
      tools: req.tools,
      output_config: cfg.effort ? { effort: cfg.effort } : undefined,
      // Si un modèle refuse une requête, l'API bascule d'elle-même sur un modèle de repli.
      ...(cfg.model.startsWith('claude-haiku') ? {} : {
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default' as const,
      }),
    });
  }
}

const providers: Record<TierConfig['provider'], LlmProvider | undefined> = {
  anthropic: new AnthropicProvider(),
  mistral: undefined, // à brancher avec le SDK officiel Mistral
};

export function costMicroEur(cfg: TierConfig, usage: { input_tokens: number; output_tokens: number }) {
  return Math.round((usage.input_tokens * cfg.priceInPerMTok + usage.output_tokens * cfg.priceOutPerMTok) / 1_000_000);
}

// Choisit le niveau effectif en fonction du budget du client.
export async function effectiveTier(db: pg.PoolClient, wanted: Tier): Promise<Tier | 'blocked'> {
  const { rows: [b] } = await db.query(
    `select bu.monthly_limit_micro_eur as lim, bu.soft_limit_ratio as soft,
            coalesce(sum(u.cost_micro_eur), 0) as spent
     from vela.ai_budget bu
     left join vela.ai_usage u on u.tenant_id = bu.tenant_id and u.at >= date_trunc('month', now())
     group by bu.monthly_limit_micro_eur, bu.soft_limit_ratio`);
  if (!b) return wanted;
  const ratio = Number(b.spent) / Number(b.lim);
  if (ratio >= 1) return wanted === 'fast' ? 'fast' : 'blocked';
  if (ratio >= Number(b.soft) && wanted === 'deep') return 'standard';
  return wanted;
}

export async function complete(db: pg.PoolClient, req: LlmRequest, who: { personId?: string; conversationId?: string },
                               tiers = DEFAULT_TIERS) {
  const tier = await effectiveTier(db, req.tier);
  if (tier === 'blocked') throw new Error('Budget IA mensuel atteint pour ce client');
  const cfg = tiers[tier];
  const provider = providers[cfg.provider];
  if (!provider) throw new Error(`Fournisseur ${cfg.provider} non configuré`);

  const res = await provider.complete(cfg, { ...req, tier });
  await db.query(
    `insert into vela.ai_usage(person_id, conversation_id, feature, tier, provider, model,
                               input_tokens, output_tokens, cached_tokens, cost_micro_eur)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [who.personId ?? null, who.conversationId ?? null, req.feature, tier, cfg.provider, res.model,
     res.usage.input_tokens, res.usage.output_tokens, res.usage.cache_read_input_tokens ?? 0,
     costMicroEur(cfg, res.usage)]);
  return res;
}
