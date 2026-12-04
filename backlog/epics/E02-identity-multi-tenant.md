# E02 Identity, SSO and multi-tenancy

Release: R0 Foundations. Goal: every tenant is isolated, every user signs in with their company directory, every third-party service has its own access.

### VELA-0201 Tenant creation and provisioning
Priority: P0 · Release: R0 · Estimate: 4 d · Depends on: VELA-0003

As the Vela team, I want to create a new tenant with a single command (tenant, legal entity, first admin, country templates), so that we can open a pilot in one day.

Acceptance criteria
- A command or internal endpoint creates the tenant, the data region, a legal entity and the initial HRIS Admin.
- The country templates (time off types, public holidays, default roles) are loaded.
- The tenant is tested as isolated (no cross-tenant reads) by an automated test.

Starter code
```sql
-- starter/db/migrations/0001_platform.sql: vela.tenant table and RLS set by vela.secure_tables()
insert into vela.tenant(slug, name, data_region, settings)
values ('orfeo', 'Orféo', 'fr-par', '{"ceoApprovalMinGradeLevel": 12}') returning id;
```

Dev tips
- The RLS test (tests/core.sql, case 6) must stay in CI forever.
- Plan the data_region field right now: it will be used to route to a dedicated database or a SecNumCloud (French sovereign cloud qualification) environment.

### VELA-0202 Identity provider and OIDC sign-in
Priority: P0 · Release: R0 · Estimate: 6 d · Depends on: VELA-0201

As a user, I want to sign in securely (MFA possible), without Vela storing my password.

Acceptance criteria
- Keycloak (or Zitadel) deployed by the infrastructure as code, one organization per tenant.
- Authorization code flow with PKCE from the PWA, short-lived tokens and refresh.
- The token contains tenant_id and the Vela person identifier.

Starter code
```ts
// apps/web: OIDC sign-in
import { UserManager } from 'oidc-client-ts';
export const auth = new UserManager({
  authority: import.meta.env.VITE_OIDC_ISSUER, client_id: 'vela-web',
  redirect_uri: `${location.origin}/callback`, response_type: 'code', scope: 'openid profile vela',
});
```

Dev tips
- Do not build a homemade password screen; customize the identity provider's theme.
- Match account and Vela person by verified work email, then by stable identifier.

### VELA-0203 Token verification and request context
Priority: P0 · Release: R0 · Estimate: 3 d · Depends on: VELA-0202

As a developer, I want every authenticated request to have a reliable context (tenant, person, actor), so that RLS and audit work everywhere.

Acceptance criteria
- Signature, issuer, audience and expiry checked against the provider's JWKS.
- Development mode (x-dev headers) is impossible in production, tested.

Starter code
```ts
// replaces the throw 501 in starter/apps/api/src/auth.ts
import { createRemoteJWKSet, jwtVerify } from 'jose';
const jwks = createRemoteJWKSet(new URL(`${process.env.OIDC_ISSUER}/protocol/openid-connect/certs`));
const { payload } = await jwtVerify(token, jwks, { issuer: process.env.OIDC_ISSUER, audience: 'vela-api' });
req.ctx = { tenantId: payload.tenant_id as string, personId: payload.vela_person as string,
            actorId: payload.sub!, actorType: 'user', requestId };
```

Dev tips
- Cache the JWKS; never trust a tenant_id sent as a parameter.

### VELA-0204 SSO with the tenant's directory
Priority: P1 · Release: R1 · Estimate: 5 d · Depends on: VELA-0202

As a customer CIO, I want my employees to sign in with Entra ID or Google Workspace, so that I can manage access from my directory.

Acceptance criteria
- SAML 2.0 and OIDC federation configurable per tenant, step-by-step guide for the CIO.
- A departure in Vela disables the account; an account disabled in the directory can no longer sign in.

Starter code
```ts
// on receiving employee.terminated: disable the account in the identity provider
on('employee.terminated', async (e) => idp.disableUser(e.tenantId, e.data.personId, { at: e.effectiveDate }));
```

Dev tips
- Test with a free development Entra ID tenant and a test Google Workspace.

### VELA-0205 Service accounts and OAuth2 client credentials
Priority: P0 · Release: R0 · Estimate: 4 d · Depends on: VELA-0203

As a tenant's integrator, I want to create API access with limited scopes, so that I can connect payroll or BI without a human account.

Acceptance criteria
- The HRIS Admin creates, lists and revokes API clients (vela.api_client table), the secret is shown only once.
- Scopes checked on every route; an API client can also be given a service position to limit its scope.

Starter code
```ts
// route decorator
export const requireScope = (scope: string) => async (req: FastifyRequest) => {
  if (req.ctx.actorType === 'api_client' && !req.ctx.scopes?.includes(scope))
    throw new Problem(403, 'insufficient-scope', `Required scope: ${scope}`);
};
```

Dev tips
- Hash secrets (argon2id), rotation without downtime (two active secrets for 24 h).

### VELA-0206 Acting on behalf of someone else (proxy)
Priority: P2 · Release: R2 · Estimate: 4 d · Depends on: VELA-0402

As an HRIS Admin, I want to see Vela as a manager sees it, so that I can help them or check their permissions.

Acceptance criteria
- Specific permission, limited to authorized personas, visible banner during the session, all actions traced with on_behalf_of.

Starter code
```ts
req.ctx = { ...req.ctx, personId: proxiedPersonId, actorId: realAdminId }; // set_config('vela.on_behalf_of', ...)
```

Dev tips
- Read-only by default; writing in proxy mode is a separate permission.
