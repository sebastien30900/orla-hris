# E30 Continuous delivery and new feature management

Release: R0 Foundations, then R1. A single version of Orla for all tenants, daily deployments with no downtime and no test campaigns on the customer side, and new features that the tenant enables when it decides to. See 07-continuous-delivery.md.

### ORLA-3001 Features that can be enabled per tenant and per role
Priority: P0 · Release: R0 · Estimate: 5 d · Depends on: ORLA-0201, ORLA-0401

As the Orla team, I want to be able to ship a feature disabled, roll it out gradually or kill it in an emergency; as an HRIS Admin, I want to enable a customer option for my company, possibly for certain roles only.

Acceptance criteria
- orla.feature catalog (release or option), tenant choice in orla.tenant_feature, decision through orla.feature_enabled (already migrated and tested).
- Same decision on the API side (requireFeature), the front end (list of active features loaded at sign-in) and the assistant (tools of a disabled option are not offered to it).
- Release switches: stable rollout percentage per tenant, emergency kill switch without a deployment.

Starter code
```ts
// starter/apps/api/src/auth.ts
app.get('/v1/reporting/kpis/:code/peers', { preHandler: [requirePermission('reporting.benchmark'), requireFeature('reporting.benchmark')] }, handler);
// front end: const { features } = useSession(); {features.has('reporting.benchmark') && <CompareButton />}
```

Dev tips
- No third-party feature flag service to begin with: the table is enough, it lives in the same database, under the same RLS, and the assistant can read it.
- 30-second cache per tenant on the API side; an emergency kill takes effect in under a minute.

### ORLA-3002 Environments: per pull request preview, acceptance testing, pre-production
Priority: P0 · Release: R0 · Estimate: 6 d · Depends on: ORLA-0003, ORLA-0004

As a product owner, I want a demo URL for every pull request, and a pre-production environment that rehearses every release to production on an anonymized copy.

These are the Orla team's own environments, where code is tested. Customer environments, where an HRIS Admin tests settings, are in ORLA-3009 to ORLA-3013.

Acceptance criteria
- Each PR deploys a disposable version (API, front end, database with the Orféo seed), destroyed on merge.
- Pre-production receives an anonymized copy of production every night; migrations run there before any release to production.

Starter code
```yaml
# .github/workflows/preview.yml (excerpt)
on: { pull_request: { types: [opened, synchronize, closed] } }
jobs:
  preview:
    steps:
      - run: ./infra/preview.sh ${{ github.event.number }} ${{ github.event.action }}  # creates or destroys pr-<n>.preview.orla.example
```

Dev tips
- Preview database created by cloning a PostgreSQL template that is already migrated and seeded: a few seconds instead of minutes.
- Anonymization shared with the enterprise account sandbox (ORLA-2904).

### ORLA-3003 Progressive rollout and automatic rollback
Priority: P1 · Release: R1 · Estimate: 5 d · Depends on: ORLA-0004, ORLA-0005

As the operations team, I want a new version to receive a small share of traffic first and to be pulled automatically if errors increase.

Acceptance criteria
- Switch 5%, then 100% after 30 minutes if the error rate and p95 latency stay within thresholds; otherwise automatic rollback to the previous version and an alert.
- Since migrations are compatible with both versions (ORLA-0004), a rollback never touches the database.

Starter code
```bash
deploy --image "$IMAGE" --canary 5
sleep 1800
if healthy --max-error-rate 0.5 --max-p95-ms 400; then deploy --promote; else deploy --rollback && notify; fi
```

Dev tips
- Start simple (two container revisions and a traffic weight) before introducing a dedicated tool.

### ORLA-3004 Automated regression tests for business flows
Priority: P0 · Release: R0 · Estimate: 6 d · Depends on: ORLA-0002, ORLA-0102

As the team, I want the key flows to be tested automatically on every pull request, so we never ask a customer to rerun regression tests.

Acceptance criteria
- Playwright end-to-end tests on the demo flows (position creation, Leïla's hire, time off, approval, reorganization), in English and in French.
- Visual comparison of the main screens on mobile and desktop; any unintended difference blocks the PR.
- API contract tests (ORLA-0002) and the assistant evaluation suite (ORLA-1107) in the same pipeline.

Starter code
```ts
test('Leïla: hired, then visible in the org chart', async ({ page }) => {
  await loginAs(page, 'ines');
  await page.getByRole('button', { name: 'Orla' }).click();
  await page.getByRole('textbox').fill('Hire Leïla Karimi as product manager starting January 4');
  await page.getByRole('button', { name: 'Confirm' }).click();
  await page.goto('/org-chart?asOf=2027-01-04');
  await expect(page.getByText('Leïla Karimi')).toBeVisible();
  await expect(page).toHaveScreenshot('org-chart-leila.png');
});
```

Dev tips
- The mockup tests (test/*.js) already give the list of flows to cover.
- Keep the suite under 10 minutes by running in parallel; a flaky test is fixed or deleted, never skipped.

### ORLA-3005 API compatibility and deprecations
Priority: P0 · Release: R0 · Estimate: 2 d · Depends on: ORLA-0301

As a customer's integrator, I want my integrations never to break without notice.

Acceptance criteria
- CI rejects any breaking change to the OpenAPI contract (oasdiff); a removal goes through a 6-month deprecation with Deprecation and Sunset headers.
- API clients calling a deprecated route are listed and notified.

Starter code
```ts
app.addHook('onSend', async (req, reply) => {
  const dep = req.routeOptions.config?.deprecated;
  if (dep) reply.header('Deprecation', `@${dep.since}`).header('Sunset', dep.sunset);
});
```

Dev tips
- Webhooks follow the same rule: adding fields is free, removals are announced.

### ORLA-3006 What's new center and release notes
Priority: P1 · Release: R1 · Estimate: 4 d · Depends on: ORLA-3001, ORLA-1102

As an HRIS Admin, I see what has shipped, what is coming and what I can enable, with the impact for my company; I enable it in one click or by asking Orla.

Acceptance criteria
- What's new page fed by the orla.feature catalog and the release notes; badge on unread items.
- Enabling with an impact preview (dryRun) and rollback; by voice: "Enable the benchmark for the HRBPs and the CHRO".
- Weekly release notes generated from merged pull requests (standard level), reviewed by product, in English and in French.

Starter code
```ts
app.put('/v1/features/:code', { schema: { operationId: 'setFeature', querystring: DryRun,
  params: z.object({ code: z.string() }), body: z.object({ enabled: z.boolean(), roleIds: z.array(z.guid()).optional() }) },
  config: { agent: { tier: 'standard', mutating: true } }, preHandler: requirePermission('admin.features') }, handler);
```

Dev tips
- Every user-facing pull request carries a short release note text in its description: that is the raw material for the notes.

### ORLA-3007 Switch lifecycle
Priority: P1 · Release: R1 · Estimate: 2 d · Depends on: ORLA-3001

As the team, I want technical switches to disappear after full rollout, so we do not recreate per-tenant versions.

Acceptance criteria
- Every release switch has a removal date; CI fails once it has passed.
- Monthly review of customer options: those enabled by almost everyone become the standard behavior, with an announcement.

Starter code
```sql
select code from orla.feature where kind = 'release' and remove_after < current_date; -- must be empty in CI
```

Dev tips
- A switch is removed in two pull requests: the first opens it to 100%, the second deletes the dead code.

### ORLA-3008 Early preview of screen redesigns
Priority: P2 · Release: R2 · Estimate: 3 d · Depends on: ORLA-3001, ORLA-3006

As an HRIS Admin, I can enable a screen redesign for the HR team a few weeks before the general switchover, to prepare internal communication.

Acceptance criteria
- Release switch that the tenant can enable per role during the preview period, general switchover on the announced date.

Starter code
```sql
insert into orla.tenant_feature(feature_code, enabled, role_ids) values ('orgchart.v2', true, array[:hr_role]);
```

Dev tips
- No preview longer than 4 weeks: the goal remains a single version for everyone.

### ORLA-3009 Customer environments: production, pre-production and test
Priority: P1 · Release: R2 · Estimate: 6 d · Depends on: ORLA-0201, ORLA-3002

As an HRIS Admin, I want three environments for my company, included in every plan: production, a pre-production that is a copy of production (data and settings), and a test environment with production settings and fictitious data. As a CIO, I want to know that a configuration is never tried out on live employees.

Leaders: Workday sells sandbox and implementation tenants refreshed on a fixed weekly schedule, SuccessFactors has preview and test instances with Instance Refresh and Instance Sync run by a partner, HiBob sells a sandbox copied from production and refreshed every 60 days. Orla includes the three environments, refreshes them on demand and lets the admin move settings with the assistant, without an integrator.

Acceptance criteria
- Each customer environment is a separate tenant linked to the production tenant (tenant.env = prod, preprod or test, tenant.parent_id), with its own URL (company.orla.app, company-preprod.orla.app, company-test.orla.app), its own RLS scope and its own API keys.
- Access outside production limited to the HRIS Admin and named testers (pre-production), or HRIS Admin, trainers and invited integrators (test).
- A banner shows the environment on every screen outside production; Administration > Environments shows the three environments, the last refresh, who has access and what is pending to copy.
- Same code version everywhere: environments differ by data and settings, never by release (single version principle of this epic).
- Mockup: Administration > Environments, test/envaudit.js.

Starter code
```sql
alter table orla.tenant add column env text not null default 'prod' check (env in ('prod', 'preprod', 'test')),
                        add column parent_id uuid references orla.tenant(id);
create unique index on orla.tenant(parent_id, env) where parent_id is not null;
```

Dev tips
- One database cluster per region, one tenant per environment: no extra infrastructure per customer, and RLS already isolates the three.
- Count environments outside production in the hosting cost model (doc 06): about 30 % more storage, almost no compute when idle.

### ORLA-3010 On-demand refresh of pre-production and test
Priority: P1 · Release: R2 · Estimate: 5 d · Depends on: ORLA-3009, ORLA-0502

As an HRIS Admin, I want to refresh pre-production with today's production data and settings, and the test environment with production settings only, whenever I want, by a button or by asking Orla.

Acceptance criteria
- Refresh by button or by voice ("Refresh pre-production"), with a confirmation card that lists what will be lost: pre-production changes not yet copied to production are named, with a link to copy them first.
- Optional automatic refresh (monthly, quarterly); option to pseudonymize sensitive fields (pay, bank details, health) in pre-production for testers.
- A copy of 341 people takes under 20 minutes; the admin is notified when it is ready; the refresh is logged in the audit log of both environments.
- Pre-production keeps a snapshot of the production settings at refresh time, used as the common base for conflict detection (ORLA-3012).

Starter code
```sql
-- copy one tenant into another inside a single transaction, table by table, in dependency order
select orla.clone_tenant(source => :prod_tenant, target => :preprod_tenant, with_data => true, mask => :mask);
insert into orla.settings_snapshot(tenant_id, taken_at, settings) select :preprod_tenant, now(), orla.export_settings(:prod_tenant);
```

Dev tips
- Generate clone_tenant from the catalog (tables carrying tenant_id, foreign keys for the order) instead of maintaining a hand-written list.
- Run the refresh as a background job on the outbox, never in the HTTP request.

### ORLA-3011 Fictitious data generator for the test environment
Priority: P1 · Release: R2 · Estimate: 5 d · Depends on: ORLA-3010, ORLA-1101

As an HRIS Admin, I want a test environment that looks like my company (same departments, grades, countries, volumes) but contains no real person, so that I can train people, test an integration with a provider or run a demo without any GDPR question.

Acceptance criteria
- Generated people match the production structure: headcount per department and site, grade distribution, pay within bands, realistic time off, effective-dated history.
- Names, photos and addresses are fictitious and consistent with the country; no value is copied from production.
- Deterministic generation from a seed, so that two refreshes give comparable data for regression tests.
- The Orféo demo seed is one output of this generator.

Starter code
```ts
// apps/api/src/modules/environments/synthetic.ts
const plan = await stats(prodTenant);            // counts per department, grade, site, contract: no personal data
const people = generatePeople(plan, { seed, locales: ['fr-FR', 'en-GB'] });
await insertAll(testTenant, people);             // through the API services, so that business rules apply
```

Dev tips
- Read only aggregates from production; the generator never sees a real name.
- Use the AI gateway only for free text (objectives, review comments), on the cheap tier, with a cache.

### ORLA-3012 Copy settings from pre-production to production with Orla
Priority: P1 · Release: R2 · Estimate: 8 d · Depends on: ORLA-3010, ORLA-1102, ORLA-1801, ORLA-0305

As an HRIS Admin, I want to pick the settings I changed in pre-production and copy them to production with Orla, which warns me about conflicts before anything is overwritten.

Acceptance criteria
- Settings are versioned objects (leave types, approval flows, grades and bands, form templates, fields, export formats, roles, home page, options). Pre-production lists what changed since the last refresh, with author and date; the admin picks items, or says "copy the payroll export to production".
- Before the copy, Orla checks and explains, item by item: changed on both sides since the refresh (three-way comparison with the refresh snapshot, admin picks which value wins); used by an interface (payroll export, SFTP, SSO, webhooks, API keys) with the next run date; in-flight objects that depend on it (pending requests on an approval flow, open forms of a running campaign); a dependency on another setting not selected. Each conflict comes with options and one advised option.
- One click or one confirmation card copies the selection; a restore point of production settings is saved first and a rollback is one click. Copy, choices and rollback are in the audit log, as Orla actions approved by the admin.
- Options per item: apply now, apply after a date (for example after the next payroll export), keep in-flight objects on the old version.
- Mockup: Administration > Environments > Copy to production, and by voice, test/envaudit.js.

Starter code
```sql
-- what changed in pre-production since the refresh, and whether production moved too
select k.key, b.value as base, pp.value as preprod, p.value as prod,
       case when p.value is distinct from b.value then 'both_sides' end as conflict
from orla.settings_keys(:preprod) k
join orla.settings_snapshot_values(:snapshot) b using (key)
join orla.settings_values(:preprod) pp using (key)
join orla.settings_values(:prod) p using (key)
where pp.value is distinct from b.value;
```

Dev tips
- Keep the conflict rules in one dependency catalog (setting type, what reads it, how to find in-flight objects), tested on its own; the assistant only explains what the catalog finds.
- A copy is a single transaction in production; the restore point is the previous settings version, not a database backup.

### ORLA-3013 No real email or interface outside production
Priority: P0 · Release: R2 · Estimate: 2 d · Depends on: ORLA-3009, ORLA-0305, ORLA-1802

As a CIO, I want the guarantee that pre-production and test never send an email to an employee nor a file to the payroll provider.

Acceptance criteria
- Outside production, emails go to a test inbox visible in the environment, push notifications are off, payroll deliveries, SFTP and outbound webhooks are off or pointed to a sandbox endpoint chosen by the admin.
- SSO: pre-production and test accept only the accounts allowed for the environment.
- An automated test fails the build if a delivery adapter can send for real when tenant.env is not prod.

Starter code
```ts
export const deliver = (t: Tenant, msg: Outbound) => t.env === 'prod' ? adapters[msg.kind].send(msg) : sandbox.capture(t, msg);
```

Dev tips
- Put the guard in the delivery adapters, not in each module: a new module cannot forget it.

