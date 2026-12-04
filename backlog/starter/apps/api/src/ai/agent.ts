import type Anthropic from '@anthropic-ai/sdk';
import type { FastifyInstance, RouteOptions } from 'fastify';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { withTx, type RequestContext } from '../db.js';
import { complete, type Tier } from './gateway.js';

// L'assistant Vela n'a AUCUN accès direct à la base : ses outils sont les opérations de l'API publique,
// appelées avec le jeton de l'utilisateur. Il ne peut donc rien voir ni faire de plus que lui (principe 2.8).
// Toute opération qui écrit est d'abord jouée en dryRun : l'utilisateur voit l'impact sur une carte
// de confirmation, et c'est son clic (ou son "oui" à la voix) qui déclenche l'écriture réelle.

declare module 'fastify' {
  interface FastifyContextConfig { agent?: { tier: Tier; mutating: boolean } }
}

export interface AgentOp { operationId: string; method: string; url: string; summary: string;
                           tier: Tier; mutating: boolean; inputSchema: Anthropic.Tool.InputSchema }

export const agentOps = new Map<string, AgentOp>();

// Collecte au démarrage toutes les routes marquées config.agent.
export function collectAgentOps(app: FastifyInstance) {
  app.addHook('onRoute', (route: RouteOptions) => {
    const agent = route.config?.agent;
    const schema = route.schema as Record<string, unknown> | undefined;
    if (!agent || !schema?.operationId) return;
    const props: Record<string, unknown> = {};
    const required: string[] = [];
    for (const part of ['params', 'querystring', 'body'] as const) {
      const s = schema[part] as z.ZodType | undefined;
      if (!s) continue;
      props[part] = z.toJSONSchema(s, { io: 'input', unrepresentable: 'any' });
      if (part !== 'querystring') required.push(part);
    }
    agentOps.set(schema.operationId as string, {
      operationId: schema.operationId as string, method: String(route.method), url: route.url,
      summary: String(schema.summary ?? ''), tier: agent.tier, mutating: agent.mutating,
      inputSchema: { type: 'object', properties: props, required },
    });
  });
}

export interface PendingAction { id: string; op: AgentOp; args: ToolArgs; preview: unknown; ctx: RequestContext }
type ToolArgs = { params?: Record<string, string>; querystring?: Record<string, unknown>; body?: unknown };
// Démarrage : en mémoire. Production : table vela.assistant_pending_action avec expiration (VELA-1102).
export const pending = new Map<string, PendingAction>();

function buildUrl(op: AgentOp, args: ToolArgs, extraQuery: Record<string, unknown> = {}) {
  let url = op.url.replace(/:(\w+)/g, (_, k) => encodeURIComponent(args.params?.[k] ?? ''));
  const q = new URLSearchParams(Object.entries({ ...args.querystring, ...extraQuery })
    .filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]));
  if ([...q].length) url += `?${q}`;
  return url;
}

export async function callOp(app: FastifyInstance, ctx: RequestContext, op: AgentOp, args: ToolArgs, dryRun: boolean) {
  const res = await app.inject({
    method: op.method as 'GET', url: buildUrl(op, args, dryRun ? { dryRun: true } : {}),
    payload: args.body as object | undefined,
    headers: { 'x-dev-tenant': ctx.tenantId, 'x-dev-person': ctx.personId ?? '',
               'x-vela-conversation': ctx.conversationId ?? '' },
  });
  return { status: res.statusCode, body: res.json() as unknown };
}

const SYSTEM = `You are Vela, the HR assistant inside the Vela HRIS.
Answer in the user's language. Use the tools to read or change HR data; never invent data.
Say which data you used. For any change, call the tool: the user will see a confirmation card
with the impact before anything is saved, so do not ask for confirmation in text.
Dates are ISO (YYYY-MM-DD). Today is {{today}}.`;

export async function runAssistant(app: FastifyInstance, ctx: RequestContext, history: Anthropic.MessageParam[]) {
  const tools: Anthropic.Tool[] = [...agentOps.values()].map((op) => ({
    name: op.operationId, description: op.summary, input_schema: op.inputSchema,
  }));
  // Le niveau de modèle suit l'outil le plus exigeant disponible pour cette conversation ;
  // une version plus fine route d'abord l'intention avec le niveau fast (VELA-1104).
  const tier: Tier = 'deep';
  const messages = [...history];
  const actions: { id: string; operationId: string; preview: unknown }[] = [];

  for (let turn = 0; turn < 8; turn++) {
    const res = await withTx(ctx, (db) => complete(db, {
      tier, feature: 'assistant.chat', system: SYSTEM.replace('{{today}}', new Date().toISOString().slice(0, 10)),
      messages, tools,
    }, { personId: ctx.personId, conversationId: ctx.conversationId }));

    if (res.stop_reason === 'refusal') return { text: 'Je ne peux pas traiter cette demande.', actions };
    messages.push({ role: 'assistant', content: res.content as Anthropic.ContentBlockParam[] });
    const calls = res.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use');
    if (res.stop_reason !== 'tool_use' || calls.length === 0) {
      const text = res.content.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join('\n');
      return { text, actions, messages };
    }

    const results: Anthropic.ToolResultBlockParam[] = await Promise.all(calls.map(async (c) => {
      const op = agentOps.get(c.name);
      if (!op) return { type: 'tool_result' as const, tool_use_id: c.id, content: 'unknown tool', is_error: true };
      const args = c.input as ToolArgs;
      const out = await callOp(app, ctx, op, args, op.mutating);
      if (op.mutating && out.status < 300) {
        const id = randomUUID();
        pending.set(id, { id, op, args, preview: out.body, ctx });
        actions.push({ id, operationId: op.operationId, preview: out.body });
        return { type: 'tool_result' as const, tool_use_id: c.id,
                 content: JSON.stringify({ status: 'awaiting_user_confirmation', preview: out.body }) };
      }
      return { type: 'tool_result' as const, tool_use_id: c.id, content: JSON.stringify(out.body),
               is_error: out.status >= 400 };
    }));
    messages.push({ role: 'user', content: results });
  }
  return { text: 'Je n\'ai pas pu terminer, pouvez-vous préciser ?', actions, messages };
}
