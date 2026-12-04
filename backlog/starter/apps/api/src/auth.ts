import type { FastifyReply, FastifyRequest } from 'fastify';
import { randomUUID } from 'node:crypto';
import { withTx, type RequestContext } from './db.js';
import { Problem } from './lib/problem.js';

declare module 'fastify' {
  interface FastifyRequest { ctx: RequestContext }
}

// Authentification.
// Production : jeton OIDC (utilisateurs via le fournisseur d'identité, SSO SAML/OIDC du client fédéré)
// ou OAuth2 client credentials (services tiers). Le jeton porte tenant_id, sub et scopes ;
// vérification de signature avec la bibliothèque `jose` et le JWKS du fournisseur (voir E01).
// Développement : en-têtes x-dev-tenant et x-dev-person, refusés hors NODE_ENV=development|test.
export async function authenticate(req: FastifyRequest) {
  const requestId = (req.headers['x-request-id'] as string) ?? randomUUID();
  if (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test') {
    const tenantId = req.headers['x-dev-tenant'] as string;
    const personId = req.headers['x-dev-person'] as string;
    if (!tenantId || !personId) throw new Problem(401, 'unauthenticated', 'Authentification requise');
    const viaAssistant = req.headers['x-vela-conversation'] as string | undefined;
    req.ctx = { tenantId, personId, actorId: personId, requestId,
                actorType: viaAssistant ? 'assistant' : 'user', conversationId: viaAssistant };
    return;
  }
  throw new Problem(501, 'not-implemented', 'Brancher la vérification OIDC (story VELA-0203)');
}

// Vérifie qu'au moins une attribution de rôle de l'utilisateur porte la permission.
// Le filtrage par périmètre (QUI on voit) est fait ensuite par vela.visible_people().
export function requirePermission(perm: string) {
  return async (req: FastifyRequest, _reply: FastifyReply) => {
    const ok = await withTx(req.ctx, async (db) => (await db.query(
      `select exists (
         select 1 from vela.role_grant g
         join vela.role_permission rp on rp.role_id = g.role_id
           and ($2 = rp.permission or $2 like rp.permission || '.%')
         left join vela.employment e on e.person_id = $1
         left join vela.assignment_version a on a.employment_id = e.id
           and a.valid_from <= current_date and current_date < a.valid_to
         where g.valid_from <= current_date and current_date < g.valid_to
           and (g.holder_person_id = $1 or g.holder_position_id = a.position_id)) as ok`,
      [req.ctx.personId, perm])).rows[0].ok);
    if (!ok) throw new Problem(403, 'forbidden', `Permission manquante : ${perm}`);
  };
}

// Fonctionnalité activable : une route derrière une option désactivée répond 404 feature-disabled,
// pour que le client ne voie aucune différence tant qu'il n'a pas activé l'option.
export function requireFeature(code: string) {
  return async (req: FastifyRequest, _reply: FastifyReply) => {
    const on = await withTx(req.ctx, async (db) => (await db.query(
      `select vela.feature_enabled($1, (
         select array_agg(distinct g.role_id) from vela.role_grant g
         left join vela.employment e on e.person_id = $2
         left join vela.assignment_version a on a.employment_id = e.id
           and a.valid_from <= current_date and current_date < a.valid_to
         where g.holder_person_id = $2 or g.holder_position_id = a.position_id)) as on`,
      [code, req.ctx.personId])).rows[0].on);
    if (!on) throw new Problem(404, 'feature-disabled', `Fonctionnalité non activée : ${code}`);
  };
}
