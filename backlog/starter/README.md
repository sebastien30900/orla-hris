# Vela starter code

First state of the product repository. Everything here runs and is tested.

```
db/migrations   0001 platform (RLS, audit, outbox, webhooks, API clients, idempotency)
                0002 organization (entities, sites, cost centers, effective-dated units, jobs, grades, ranges)
                0003 positions and people (effective-dated positions, contracts, assignments, compensation, events,
                     org_chart, manager_of and prorata functions)
                0004 security (roles, assignments to positions, scopes, exceptions, visible_people)
                0005 AI and actions (AI usage, budget, action items)
                0006 cross-tenant benchmark (aggregated contributions, peers from 5 companies upward)
                0007 feature flags (technical switches and customer options by role)
db/seed         fictitious Orféo data, deterministic identifiers seed.sid('pos:ceo')
db/tests        SQL tests for the core, the benchmark and the feature flags
apps/api        Fastify + zod API: OpenAPI 3.1 at /openapi.json, documentation at /docs,
                org chart, positions, people, internal moves, assistant, AI gateway, outbox and webhooks
.github         CI: SQL tests, typecheck, API tests, OpenAPI contract export
```

## Running

```bash
docker compose up -d db
PGHOST=localhost PGUSER=postgres PGPASSWORD=postgres ./db/run-tests.sh
cd apps/api && npm ci
export DATABASE_URL=postgresql://postgres:postgres@localhost:5432/vela_test
npm test          # 6 API tests on the Orféo seed
npm run dev       # http://localhost:3000/docs
```

In development, authentication uses headers: `x-dev-tenant` and `x-dev-person` (seed identifiers). For example, the org chart as seen by Inès (HRBP):

```bash
curl -s "localhost:3000/v1/org-chart?asOf=2026-12-04" \
  -H "x-dev-tenant: f576cb90-ce0e-9b2c-e047-ae403b51f081" \
  -H "x-dev-person: $(psql -Atc "select seed.sid('person:ines')" $DATABASE_URL)"
```

The assistant (/v1/assistant/messages) calls Claude: it needs a key (`ANTHROPIC_API_KEY`) or an `ant auth login` session. The tests do not call any model.

## Rules to keep

- Every business table: tenant_id, then `call vela.secure_tables()` at the end of the migration.
- Every read: asOf parameter. Every business write: effectiveDate, reason, dryRun, emit().
- Every list of people: join on vela.visible_people().
- Every route useful to the assistant: operationId, clear summary, config.agent with tier and mutating.
- No model call outside src/ai/gateway.ts.
