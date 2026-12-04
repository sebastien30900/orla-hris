# E03 API platform, webhooks and events

Release: R0 Foundations. Goal: everything can be called by other services, with a documented contract, safe effective-dated writes and reliable events. Bootstrap code: starter/apps/api.

### VELA-0301 API conventions and published OpenAPI contract
Priority: P0 · Release: R0 · Estimate: 4 d · Depends on: VELA-0001

As a developer of a third-party service, I want interactive documentation and an up-to-date OpenAPI contract, so that I can integrate Vela without help.

Acceptance criteria
- Every route declares operationId, tags, summary and zod schemas; the OpenAPI 3.1 contract is served at /openapi.json and the documentation at /docs.
- Errors in problem+json format with stable, documented types.
- "Getting started" guide: get a token, read the org chart, subscribe to a webhook.

Starter code
```ts
// already in place in starter/apps/api/src/server.ts
await app.register(swagger, { openapi: { openapi: '3.1.0', info: { title: 'Vela HRIS API', version: '1.0.0' } },
                              transform: jsonSchemaTransform });
await app.register(scalar, { routePrefix: '/docs' });
```

Dev tips
- A route without an operationId or response schema does not pass review.
- Version by path (/v1). Adding fields is not a breaking change; removals go through an announced 6-month deprecation.

### VELA-0302 Generic as-of reads and history
Priority: P0 · Release: R0 · Estimate: 4 d · Depends on: VELA-0301

As a user or service, I want to read any object as it was or will be at a given date, and see its history, so that I can answer "who was Leïla's manager in March?".

Acceptance criteria
- asOf parameter on all reads (defaults to today), /history route on all effective-dated objects.
- SQL functions positions_at, org_chart, manager_of tested.

Starter code
```sql
-- starter/db/migrations/0003_positions_people.sql
create or replace function vela.positions_at(at date) returns setof vela.position_version
language sql stable as $$
  select * from vela.position_version where valid_from <= at and at < valid_to and status <> 'closed'
$$;
```

Dev tips
- gist index on daterange(valid_from, valid_to) as volumes grow; test with 50,000 versions.
- Always pass the date as a parameter, never now() in a read function, to keep tests deterministic.

### VELA-0303 Effective-dated writes and conflicts with the future
Priority: P0 · Release: R0 · Estimate: 6 d · Depends on: VELA-0302

As HR, I want to enter a change at a past or future effective date, and be warned if it conflicts with a change already scheduled.

Acceptance criteria
- A write splits the version covering the effective date, or corrects it if the date is the same.
- If future versions exist, the response is a 409 future-versions with their dates; the user or the assistant chooses whether to reapply them.
- Overlaps are impossible (exclusion constraint), tested.

Starter code
```ts
// starter/apps/api/src/lib/effective.ts
const res = await applyEffectiveChange(db, 'position_version',
  { column: 'position_id', value: positionId }, '2027-02-01', { org_unit_id: newUnitId });
if (res.futureVersions.length) throw new Problem(409, 'future-versions', 'Future changes exist', undefined,
  { futureVersions: res.futureVersions });
```

Dev tips
- Add the propagate=true option that reapplies the patch to future versions (expected behavior for a department change during a merger).
- Property-based tests (fast-check): whatever the sequence of writes, never a gap or an overlap.

### VELA-0304 Outbox and event catalog
Priority: P0 · Release: R0 · Estimate: 4 d · Depends on: VELA-0007

As a third-party service, I want to be notified of every business change with its effective date, so that I can sync my systems without polling Vela in a loop.

Acceptance criteria
- emit() called in the same transaction as the write, for every event in the catalog (03-api-and-integrations.md).
- Schema of each event published in the documentation (AsyncAPI or a dedicated section).

Starter code
```ts
// starter/apps/api/src/events/outbox.ts
await emit(db, 'employee.job_changed', 'employment', employmentId,
  { personId, eventId, type: 'PROMOTION', positionId }, '2027-03-01');
```

Dev tips
- Minimal, stable payload (identifiers, what changed, effective date); the consumer reads the API again for details, with its own permissions.

### VELA-0305 Signed webhooks, retries and console
Priority: P0 · Release: R0 · Estimate: 6 d · Depends on: VELA-0304

As an HRIS Admin, I want to subscribe a URL to events, see deliveries and replay failures.

Acceptance criteria
- CRUD for subscriptions (wildcard filters, e.g. employee.*), generated secret, test send.
- Standard Webhooks signature, exponential retries up to 24 h, then dead status and alert.
- Console: latest deliveries, response code, replay button.

Starter code
```ts
// starter/apps/api/src/events/outbox.ts
const headers = signWebhook(secret, eventId, Math.floor(Date.now() / 1000), body);
// on the client side, verification with the official standardwebhooks library
```

Dev tips
- Reject non-https URLs and private addresses (SSRF protection).
- 10 s timeout per call, a separate queue per subscription so that a slow client does not block the others.

### VELA-0306 Idempotency, concurrency and rate limits
Priority: P1 · Release: R1 · Estimate: 4 d · Depends on: VELA-0301

As an integrator, I want to be able to replay a call without creating a duplicate, and be protected from concurrent overwrites.

Acceptance criteria
- Idempotency-Key on POSTs (vela.idempotency_key table, 24 h), ETag and If-Match on PATCHes.
- Quotas per API client with RateLimit headers.

Starter code
```ts
app.addHook('preHandler', async (req, reply) => {
  const key = req.headers['idempotency-key'];
  if (req.method !== 'POST' || !key) return;
  const hit = await findIdempotent(req.ctx, String(key), hash(req.body));
  if (hit) return reply.code(hit.status_code).send(hit.response);
});
```

Dev tips
- Same key with a different body: 422, it is an integration error to report clearly.

### VELA-0307 Custom fields
Priority: P1 · Release: R1 · Estimate: 8 d · Depends on: VELA-0302

As an HRIS Admin, I want to add fields (t-shirt size, driving license, on-call duty) on the person, the position or the contract, by asking Vela, so that I avoid any custom development.

Acceptance criteria
- Definition: object, code, type, labels, value list, read and write permission.
- jsonb storage in the effective-dated version, validated by a generated schema; present in the API, exports and reporting.
- "Add an On-call yes or no field on IT positions" creates the field after confirmation.

Starter code
```sql
alter table vela.position_version add column custom jsonb not null default '{}'::jsonb;
create table vela.custom_field (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null default vela.current_tenant(),
  entity text not null, code text not null, type text not null check (type in ('text','number','date','bool','enum')),
  label jsonb not null, options jsonb, read_perm text not null, write_perm text not null, unique (tenant_id, entity, code));
```

Dev tips
- The objects' OpenAPI schemas expose custom as a free-form object, with a /v1/custom-fields endpoint that describes the tenant's fields.

### VELA-0308 Every piece of data reachable through a documented API
Priority: P0 · Release: R1 · Estimate: 3 d · Depends on: VELA-0301, VELA-0302

As an integrator, I want every field stored in Vela to be readable, and writable where it makes sense, through a documented endpoint, so that other services never need a database access or a screen scraper.

Acceptance criteria
- CI check: every column of every business table maps to a field of an OpenAPI schema (or is listed as internal with a reason). A new column without an API field fails the build.
- Every endpoint has a summary, examples and error responses in the published documentation.
- Public changelog of the API generated from the OpenAPI diff.

Starter code
```ts
// test/api-coverage.test.ts
const spec = await app.inject({ url: '/openapi.json' }).then(r => r.json());
const apiFields = collectSchemaFields(spec);          // e.g. "position.title"
const dbColumns = await listBusinessColumns(pool);     // from information_schema, tenant tables only
const missing = dbColumns.filter(c => !apiFields.has(c) && !INTERNAL.has(c));
assert.deepEqual(missing, [], `columns without API field: ${missing.join(', ')}`);
```

Dev tips
- Keep the mapping by convention (snake_case column to camelCase field) so that the test stays short.
