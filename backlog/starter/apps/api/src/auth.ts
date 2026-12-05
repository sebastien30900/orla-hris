import type { FastifyReply, FastifyRequest } from 'fastify';
import { randomUUID } from 'node:crypto';
import { withTx, type RequestContext } from './db.js';
import { Problem } from './lib/problem.js';

declare module 'fastify' {
  interface FastifyRequest { ctx: RequestContext }
}

// Authentication.
// Production: OIDC token (users through the identity provider, federated customer SAML/OIDC SSO)
// or OAuth2 client credentials (third-party services). The token carries tenant_id, sub and scopes;
// signature verified with the `jose` library and the provider's JWKS (see E01).
// Development: x-dev-tenant and x-dev-person headers, rejected outside NODE_ENV=development|test.
export async function authenticate(req: FastifyRequest) {
  const requestId = (req.headers['x-request-id'] as string) ?? randomUUID();
  if (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test') {
    const tenantId = req.headers['x-dev-tenant'] as string;
    const personId = req.headers['x-dev-person'] as string;
    if (!tenantId || !personId) throw new Problem(401, 'unauthenticated', 'Authentication required');
    const viaAssistant = req.headers['x-orla-conversation'] as string | undefined;
    req.ctx = { tenantId, personId, actorId: personId, requestId,
                actorType: viaAssistant ? 'assistant' : 'user', conversationId: viaAssistant };
    return;
  }
  throw new Problem(501, 'not-implemented', 'Plug in OIDC verification (story ORLA-0203)');
}

// Checks that at least one of the user's role grants carries the permission.
// Scope filtering (WHO you can see) is then done by orla.visible_people().
export function requirePermission(perm: string) {
  return async (req: FastifyRequest, _reply: FastifyReply) => {
    const ok = await withTx(req.ctx, async (db) => (await db.query(
      `select exists (
         select 1 from orla.role_grant g
         join orla.role_permission rp on rp.role_id = g.role_id
           and ($2 = rp.permission or $2 like rp.permission || '.%')
         left join orla.employment e on e.person_id = $1
         left join orla.assignment_version a on a.employment_id = e.id
           and a.valid_from <= current_date and current_date < a.valid_to
         where g.valid_from <= current_date and current_date < g.valid_to
           and (g.holder_person_id = $1 or g.holder_position_id = a.position_id)) as ok`,
      [req.ctx.personId, perm])).rows[0].ok);
    if (!ok) throw new Problem(403, 'forbidden', `Missing permission: ${perm}`);
  };
}

// Toggleable feature: a route behind a disabled option responds 404 feature-disabled,
// so the tenant sees no difference until it turns the option on.
export function requireFeature(code: string) {
  return async (req: FastifyRequest, _reply: FastifyReply) => {
    const on = await withTx(req.ctx, async (db) => (await db.query(
      `select orla.feature_enabled($1, (
         select array_agg(distinct g.role_id) from orla.role_grant g
         left join orla.employment e on e.person_id = $2
         left join orla.assignment_version a on a.employment_id = e.id
           and a.valid_from <= current_date and current_date < a.valid_to
         where g.holder_person_id = $2 or g.holder_position_id = a.position_id)) as on`,
      [code, req.ctx.personId])).rows[0].on);
    if (!on) throw new Problem(404, 'feature-disabled', `Feature not enabled: ${code}`);
  };
}
