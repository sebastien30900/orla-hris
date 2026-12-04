import type Anthropic from '@anthropic-ai/sdk';
import type { FastifyInstance, RouteOptions } from 'fastify';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { withTx, type RequestContext } from '../db.js';
import { complete, type Tier } from './gateway.js';

// The Vela assistant has NO direct database access: its tools are the public API operations,
// called with the user's token. It therefore cannot see or do anything more than the user (principle 2.8).
// Every write operation is first run as a dryRun: the user sees the impact on a confirmation card,
// and it is their click (or their spoken "yes") that triggers the real write.

declare module 'fastify' {
  interface FastifyContextConfig { agent?: { tier: Tier; mutating: boolean } }
}

export interface AgentOp { operationId: string; method: string; url: string; summary: string;
                           tier: Tier; mutating: boolean; inputSchema: Anthropic.Tool.InputSchema }

export const agentOps = new Map<string, AgentOp>();

// Collects every route marked config.agent at startup.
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
// Starter: in memory. Production: vela.assistant_pending_action table with expiry (VELA-1102).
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
  // The model tier follows the most demanding tool available in this conversation;
  // a finer version first routes the intent with the fast tier (VELA-1104).
  const tier: Tier = 'deep';
  const messages = [...history];
  const actions: { id: string; operationId: string; preview: unknown }[] = [];

  for (let turn = 0; turn < 8; turn++) {
    const res = await withTx(ctx, (db) => complete(db, {
      tier, feature: 'assistant.chat', system: SYSTEM.replace('{{today}}', new Date().toISOString().slice(0, 10)),
      messages, tools,
    }, { personId: ctx.personId, conversationId: ctx.conversationId }));

    if (res.stop_reason === 'refusal') return { text: 'I cannot handle this request.', actions };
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
  return { text: 'I could not finish, could you be more specific?', actions, messages };
}
