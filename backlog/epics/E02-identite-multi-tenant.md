# E02 Identité, SSO et multi tenant

Lot : R0 Fondations. Objectif : chaque client est isolé, chaque utilisateur se connecte avec l'annuaire de son entreprise, chaque service tiers a ses propres accès.

### VELA-0201 Création et provisionnement d'un client
Priorité : P0 · Lot : R0 · Estimation : 4 j · Dépend de : VELA-0003

En tant qu'équipe Vela, je veux créer un nouveau client en une commande (tenant, entité juridique, premier admin, modèles du pays), afin d'ouvrir un pilote en une journée.

Critères d'acceptation
- Commande ou endpoint interne qui crée le tenant, la région de données, une entité juridique et l'Admin HRIS initial.
- Les modèles du pays (types d'absence, jours fériés, rôles par défaut) sont chargés.
- Le tenant est testé isolé (aucune lecture croisée) par un test automatique.

Début de code
```sql
-- starter/db/migrations/0001_platform.sql : table vela.tenant et RLS posée par vela.secure_tables()
insert into vela.tenant(slug, name, data_region, settings)
values ('orfeo', 'Orféo', 'fr-par', '{"ceoApprovalMinGradeLevel": 12}') returning id;
```

Conseils dev
- Le test de RLS (tests/core.sql, cas 6) doit rester dans la CI pour toujours.
- Prévoir dès maintenant le champ data_region : il servira au routage vers une base dédiée ou un environnement SecNumCloud.

### VELA-0202 Fournisseur d'identité et connexion OIDC
Priorité : P0 · Lot : R0 · Estimation : 6 j · Dépend de : VELA-0201

En tant qu'utilisateur, je veux me connecter de façon sûre (MFA possible), sans que Vela stocke mon mot de passe.

Critères d'acceptation
- Keycloak (ou Zitadel) déployé par l'infrastructure en code, une organisation par client.
- Connexion par code d'autorisation avec PKCE depuis la PWA, jetons courts et rafraîchissement.
- Le jeton contient tenant_id et l'identifiant de la personne Vela.

Début de code
```ts
// apps/web : connexion OIDC
import { UserManager } from 'oidc-client-ts';
export const auth = new UserManager({
  authority: import.meta.env.VITE_OIDC_ISSUER, client_id: 'vela-web',
  redirect_uri: `${location.origin}/callback`, response_type: 'code', scope: 'openid profile vela',
});
```

Conseils dev
- Ne pas développer d'écran de mot de passe maison ; personnaliser le thème du fournisseur d'identité.
- Correspondance compte et personne Vela par e-mail professionnel vérifié, puis par identifiant stable.

### VELA-0203 Vérification des jetons et contexte de requête
Priorité : P0 · Lot : R0 · Estimation : 3 j · Dépend de : VELA-0202

En tant que développeur, je veux que chaque requête authentifiée ait un contexte fiable (tenant, personne, acteur), afin que la RLS et l'audit fonctionnent partout.

Critères d'acceptation
- Signature, émetteur, audience et expiration vérifiés avec le JWKS du fournisseur.
- Le mode développement (en-têtes x-dev) est impossible en production, testé.

Début de code
```ts
// remplace le throw 501 de starter/apps/api/src/auth.ts
import { createRemoteJWKSet, jwtVerify } from 'jose';
const jwks = createRemoteJWKSet(new URL(`${process.env.OIDC_ISSUER}/protocol/openid-connect/certs`));
const { payload } = await jwtVerify(token, jwks, { issuer: process.env.OIDC_ISSUER, audience: 'vela-api' });
req.ctx = { tenantId: payload.tenant_id as string, personId: payload.vela_person as string,
            actorId: payload.sub!, actorType: 'user', requestId };
```

Conseils dev
- Mettre en cache le JWKS ; ne jamais faire confiance à un tenant_id envoyé en paramètre.

### VELA-0204 SSO avec l'annuaire du client
Priorité : P1 · Lot : R1 · Estimation : 5 j · Dépend de : VELA-0202

En tant que DSI cliente, je veux que mes salariés se connectent avec Entra ID ou Google Workspace, afin de gérer les accès depuis mon annuaire.

Critères d'acceptation
- Fédération SAML 2.0 et OIDC configurable par client, guide pas à pas pour la DSI.
- Un départ dans Vela désactive le compte ; un compte désactivé dans l'annuaire ne peut plus se connecter.

Début de code
```ts
// à la réception de employee.terminated : désactiver le compte dans le fournisseur d'identité
on('employee.terminated', async (e) => idp.disableUser(e.tenantId, e.data.personId, { at: e.effectiveDate }));
```

Conseils dev
- Tester avec un tenant Entra ID de développement gratuit et un Google Workspace de test.

### VELA-0205 Comptes de service et OAuth2 client credentials
Priorité : P0 · Lot : R0 · Estimation : 4 j · Dépend de : VELA-0203

En tant qu'intégrateur d'un client, je veux créer un accès API avec des scopes limités, afin de brancher la paie ou la BI sans compte humain.

Critères d'acceptation
- L'Admin HRIS crée, liste et révoque des clients API (table vela.api_client), le secret n'est montré qu'une fois.
- Scopes vérifiés sur chaque route ; un client API peut aussi recevoir une position de service pour limiter son périmètre.

Début de code
```ts
// décorateur de route
export const requireScope = (scope: string) => async (req: FastifyRequest) => {
  if (req.ctx.actorType === 'api_client' && !req.ctx.scopes?.includes(scope))
    throw new Problem(403, 'insufficient-scope', `Scope requis : ${scope}`);
};
```

Conseils dev
- Hacher les secrets (argon2id), rotation sans coupure (deux secrets actifs pendant 24 h).

### VELA-0206 Agir pour le compte d'un autre (proxy)
Priorité : P2 · Lot : R2 · Estimation : 4 j · Dépend de : VELA-0402

En tant qu'Admin HRIS, je veux voir Vela comme un manager le voit, afin de l'aider ou de vérifier ses droits.

Critères d'acceptation
- Droit spécifique, limité aux personas autorisés, bandeau visible pendant la session, toutes les actions tracées avec on_behalf_of.

Début de code
```ts
req.ctx = { ...req.ctx, personId: proxiedPersonId, actorId: realAdminId }; // set_config('vela.on_behalf_of', ...)
```

Conseils dev
- Lecture seule par défaut ; l'écriture en proxy est une permission à part.
