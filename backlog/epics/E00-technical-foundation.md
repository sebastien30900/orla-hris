# E00 Technical foundation, CI/CD and hosting

Release: R0 Foundations. Goal: a pipeline that lets us ship to production several times a day without risk, in France, with reproducible environments.

### ORLA-0001 Monorepo, conventions and local environment
Priority: P0 · Release: R0 · Estimate: 3 d · Depends on: none

As a developer, I want to clone the repository and have an API running with fictitious data in under 10 minutes, so that I can contribute from day one.

Acceptance criteria
- docker compose up starts PostgreSQL 16, the dev command starts the API with hot reload.
- The Orféo seed is loaded, the OpenAPI docs are visible at http://localhost:3000/docs.
- Lint, format and typecheck are configured, identical locally and in CI.

Starter code
```bash
# starter/ already contains this base: migrations, seed, API, tests
cp .env.example .env
docker compose up -d db
PGHOST=localhost PGUSER=postgres PGPASSWORD=postgres ./db/run-tests.sh
cd apps/api && npm ci && npm run dev
```

Dev tips
- npm (or pnpm) workspaces: apps/api, apps/web, packages/contracts. No Nx or Turborepo at first, they become useful beyond 5 packages.
- Enforce Node 22 LTS or later via engines and .nvmrc; Biome for lint and format (a single, fast tool).
- Getting-started README tested by every newcomer, who fixes it.

### ORLA-0002 Continuous integration pipeline
Priority: P0 · Release: R0 · Estimate: 3 d · Depends on: ORLA-0001

As a team, I want every pull request to be checked automatically, so that we never break main.

Acceptance criteria
- On every PR: migrations and SQL tests on a blank database, typecheck, API tests, OpenAPI contract export.
- The OpenAPI contract is compared with the one on main; an unannounced breaking change fails the PR.
- Total duration under 8 minutes.

Starter code
```yaml
# starter/.github/workflows/ci.yml (already working), step to add for contract breaking changes:
- name: API contract breaking change
  run: npx oasdiff breaking openapi-main.json apps/api/openapi.json --fail-on ERR
```

Dev tips
- Protect main: PR required, green CI, one review.
- Renovate for dependencies, with weekly grouping.
- Keep Playwright end-to-end tests in a separate job, run on PRs that touch apps/web.

### ORLA-0003 Infrastructure as code, in France
Priority: P0 · Release: R0 · Estimate: 8 d · Depends on: ORLA-0002

As a technical lead, I want three environments (shared dev, staging, production) created and changed only through code, so that we can recreate them elsewhere, including at a SecNumCloud (French sovereign cloud qualification) qualified host.

Acceptance criteria
- OpenTofu creates the private network, high-availability managed PostgreSQL, container registry, cluster or managed containers, object storage, secrets, DNS and certificates.
- All resources in the Paris region; no data outside the EU, checked by a review rule.
- The database is not exposed to the internet.

Starter code
```hcl
# infra/prod/main.tf (Scaleway provider, transposable to OVHcloud)
module "db" {
  source         = "../modules/postgres"
  name           = "orla-prod"
  region         = "fr-par"
  engine         = "PostgreSQL-16"
  node_type      = var.db_node_type
  is_ha_cluster  = true
  backup_retention_days = 30
  private_network_id    = module.network.id
}
```

Dev tips
- One module per building block (network, postgres, containers, storage, secrets) so we can switch hosts module by module.
- OpenTofu state in an encrypted bucket with locking; never click manually in the console on staging or prod.
- Application database user is a member of orla_app, without BYPASSRLS; separate migration user.

### ORLA-0004 Continuous deployment and zero-downtime migrations
Priority: P0 · Release: R0 · Estimate: 5 d · Depends on: ORLA-0003

As a team, I want main to deploy automatically to staging and a tag to deploy to production, without service interruption.

Acceptance criteria
- Container image built once, promoted from staging to production.
- Migrations applied before deployment, always compatible with the previous version of the code.
- Rollback in a single command.

Starter code
```bash
# two-step migration rule (expand then contract)
# 1. 0012_add_column.sql   : adds the column, nullable, the old code ignores it
# 2. deploy the code that writes both
# 3. 0013_backfill.sql     : fills it
# 4. 0014_contract.sql     : not null constraint, removal of the old field, at the next deployment
```

Dev tips
- Simple, transactional migration tool (graphile-migrate or node-pg-migrate in plain SQL); no ORM that generates migrations.
- Check in CI that every migration runs on an anonymized copy of production before release to production (from release R2).

### ORLA-0005 Observability
Priority: P0 · Release: R0 · Estimate: 4 d · Depends on: ORLA-0003

As an operations team, I want to see errors, latency and end-to-end traces, with no personal data in the logs.

Acceptance criteria
- OpenTelemetry traces for the API, the database and AI calls, correlated by request_id.
- Errors reported to Sentry in the EU region, with the tenant but without name or email.
- Alerts: error rate, p95 latency, failed webhook queue, AI budget.

Starter code
```ts
// apps/api/src/telemetry.ts, to import first
import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
new NodeSDK({ instrumentations: [getNodeAutoInstrumentations()] }).start();
// Fastify logger: redact sensitive fields
// Fastify({ logger: { redact: ['req.headers.authorization', '*.iban', '*.birthDate', '*.address'] } })
```

Dev tips
- Log identifiers, never names. The business audit lives in audit_log, not in technical logs.
- A single dashboard per environment, reviewed in retrospectives.

### ORLA-0006 Backups, tested restore and disaster recovery plan
Priority: P0 · Release: R0 · Estimate: 4 d · Depends on: ORLA-0003

As a customer CIO, I want proof that the data is backed up and restorable, so that I can approve Orla in the security committee.

Acceptance criteria
- Continuous backup with point-in-time restore (PITR) over 30 days, daily copy to a second French region.
- Full restore tested automatically every month, duration measured (target: recovery in under 4 h, data loss under 15 min).
- Procedure for restoring a single tenant documented.

Starter code
```bash
# monthly job: restore yesterday's backup into a throwaway database and run the SQL tests
restore_db --from latest --target orla-restore-check
PGDATABASE=orla-restore-check psql -f db/tests/smoke.sql && notify "restore OK in ${SECONDS}s"
```

Dev tips
- Restoring a single tenant is done through an export filtered on tenant_id: to be provided in a tested script.

### ORLA-0007 Background jobs and worker
Priority: P0 · Release: R0 · Estimate: 3 d · Depends on: ORLA-0001

As a developer, I want a reliable job queue (event publishing, exports, reminders, batch AI calls) without extra infrastructure.

Acceptance criteria
- pg-boss installed, worker running in a separate container, recovery after a crash.
- Jobs set the tenant context just like an HTTP request.

Starter code
```ts
import PgBoss from 'pg-boss';
const boss = new PgBoss(process.env.DATABASE_URL!);
await boss.start();
await boss.work('outbox.dispatch', { batchSize: 1 }, async () => {
  // for each tenant with pending events: withTx({ tenantId, actorType: 'system', ... }, dispatchOnce)
});
await boss.schedule('outbox.dispatch', '* * * * *');
```

Dev tips
- The outbox worker needs to go through all tenants: dedicated database role orla_worker with BYPASSRLS limited to the outbox_event and webhook_delivery tables, never to HR data.
