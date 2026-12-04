import Anthropic from '@anthropic-ai/sdk';
import type pg from 'pg';

// Vela AI gateway: a single entry point for every model call.
// 1. Tier routing: each feature declares a tier (fast, standard, deep),
//    the config maps each tier to a provider and a model. Models change without touching the code.
// 2. Metering: each call writes tokens and cost to vela.ai_usage (per tenant, person, feature).
// 3. Budget: beyond the soft threshold, the deep tier drops to standard; beyond the cap,
//    only essential features stay active.
// 4. Multi-provider: LlmProvider interface; Anthropic is implemented, a second provider
//    (Mistral, sovereign) plugs in behind the same interface with its official SDK (story VELA-1105).

export type Tier = 'fast' | 'standard' | 'deep';

export interface TierConfig {
  provider: 'anthropic' | 'mistral';
  model: string;
  effort?: 'low' | 'medium' | 'high';
  // Price in micro-euros per million tokens, to keep up to date from the providers' price lists.
  priceInPerMTok: number;
  priceOutPerMTok: number;
}

// Defaults, overridden by environment variables or per tenant (enterprise accounts).
// fast: voice command intent, classification, extraction, short translation.
// standard: feedback rewording, offer drafting, form assistance.
// deep: assistant with tools (reorganization, position creation, permissions), analyses.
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

// Anthropic provider. Here the direct API (development). In production with EU residency:
// Amazon Bedrock with EU inference profiles (AnthropicBedrockMantle client from @anthropic-ai/bedrock-sdk),
// since the direct API has no EU region to date (story VELA-1105, to re-check when the choice is made).
export class AnthropicProvider implements LlmProvider {
  private client = new Anthropic();

  async complete(cfg: TierConfig, req: LlmRequest) {
    return this.client.beta.messages.create({
      model: cfg.model,
      max_tokens: req.maxTokens ?? 16000,
      // The system prompt and tool list are stable: cached to cut the input cost.
      system: [{ type: 'text', text: req.system, cache_control: { type: 'ephemeral' } }],
      messages: req.messages,
      tools: req.tools,
      output_config: cfg.effort ? { effort: cfg.effort } : undefined,
      // If a model refuses a request, the API switches to a fallback model on its own.
      ...(cfg.model.startsWith('claude-haiku') ? {} : {
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default' as const,
      }),
    });
  }
}

const providers: Record<TierConfig['provider'], LlmProvider | undefined> = {
  anthropic: new AnthropicProvider(),
  mistral: undefined, // to plug in with the official Mistral SDK
};

export function costMicroEur(cfg: TierConfig, usage: { input_tokens: number; output_tokens: number }) {
  return Math.round((usage.input_tokens * cfg.priceInPerMTok + usage.output_tokens * cfg.priceOutPerMTok) / 1_000_000);
}

// Picks the effective tier based on the tenant's budget.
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
  if (tier === 'blocked') throw new Error('Monthly AI budget reached for this tenant');
  const cfg = tiers[tier];
  const provider = providers[cfg.provider];
  if (!provider) throw new Error(`Provider ${cfg.provider} not configured`);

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
