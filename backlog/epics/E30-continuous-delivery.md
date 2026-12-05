# E30 Continuous delivery and new feature management

Release: R0 Foundations, then R1. A single version of Vela for all tenants, daily deployments with no downtime and no test campaigns on the customer side, and new features that the tenant enables when it decides to. See 07-continuous-delivery.md.

### VELA-3001 Features that can be enabled per tenant and per role
Priority: P0 · Release: R0 · Estimate: 5 d · Depends on: VELA-0201, VELA-0401

As the Vela team, I want to be able to ship a feature disabled, roll it out gradually or kill it in an emergency; as an HRIS Admin, I want to enable a customer option for my company, possibly for certain roles only.

Acceptance criteria
- vela.feature catalog (release or option), tenant choice in vela.tenant_feature, decision through vela.feature_enabled (already migrated and tested).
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

### VELA-3002 Environments: per pull request preview, acceptance testing, pre-production
Priority: P0 · Release: R0 · Estimate: 6 d · Depends on: VELA-0003, VELA-0004

As a product owner, I want a demo URL for every pull request, and a pre-production environment that rehearses every release to production on an anonymized copy.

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
      - run: ./infra/preview.sh ${{ github.event.number }} ${{ github.event.action }}  # creates or destroys pr-<n>.preview.vela.example
```

Dev tips
- Preview database created by cloning a PostgreSQL template that is already migrated and seeded: a few seconds instead of minutes.
- Anonymization shared with the enterprise account sandbox (VELA-2904).

### VELA-3003 Progressive rollout and automatic rollback
Priority: P1 · Release: R1 · Estimate: 5 d · Depends on: VELA-0004, VELA-0005

As the operations team, I want a new version to receive a small share of traffic first and to be pulled automatically if errors increase.

Acceptance criteria
- Switch 5%, then 100% after 30 minutes if the error rate and p95 latency stay within thresholds; otherwise automatic rollback to the previous version and an alert.
- Since migrations are compatible with both versions (VELA-0004), a rollback never touches the database.

Starter code
```bash
deploy --image "$IMAGE" --canary 5
sleep 1800
if healthy --max-error-rate 0.5 --max-p95-ms 400; then deploy --promote; else deploy --rollback && notify; fi
```

Dev tips
- Start simple (two container revisions and a traffic weight) before introducing a dedicated tool.

### VELA-3004 Automated regression tests for business flows
Priority: P0 · Release: R0 · Estimate: 6 d · Depends on: VELA-0002, VELA-0102

As the team, I want the key flows to be tested automatically on every pull request, so we never ask a customer to rerun regression tests.

Acceptance criteria
- Playwright end-to-end tests on the demo flows (position creation, Leïla's hire, time off, approval, reorganization), in English and in French.
- Visual comparison of the main screens on mobile and desktop; any unintended difference blocks the PR.
- API contract tests (VELA-0002) and the assistant evaluation suite (VELA-1107) in the same pipeline.

Starter code
```ts
test('Leïla: hired, then visible in the org chart', async ({ page }) => {
  await loginAs(page, 'ines');
  await page.getByRole('button', { name: 'Vela' }).click();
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

### VELA-3005 API compatibility and deprecations
Priority: P0 · Release: R0 · Estimate: 2 d · Depends on: VELA-0301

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

### VELA-3006 What's new center and release notes
Priority: P1 · Release: R1 · Estimate: 4 d · Depends on: VELA-3001, VELA-1102

As an HRIS Admin, I see what has shipped, what is coming and what I can enable, with the impact for my company; I enable it in one click or by asking Vela.

Acceptance criteria
- What's new page fed by the vela.feature catalog and the release notes; badge on unread items.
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

### VELA-3007 Switch lifecycle
Priority: P1 · Release: R1 · Estimate: 2 d · Depends on: VELA-3001

As the team, I want technical switches to disappear after full rollout, so we do not recreate per-tenant versions.

Acceptance criteria
- Every release switch has a removal date; CI fails once it has passed.
- Monthly review of customer options: those enabled by almost everyone become the standard behavior, with an announcement.

Starter code
```sql
select code from vela.feature where kind = 'release' and remove_after < current_date; -- must be empty in CI
```

Dev tips
- A switch is removed in two pull requests: the first opens it to 100%, the second deletes the dead code.

### VELA-3008 Early preview of screen redesigns
Priority: P2 · Release: R2 · Estimate: 3 d · Depends on: VELA-3001, VELA-3006

As an HRIS Admin, I can enable a screen redesign for the HR team a few weeks before the general switchover, to prepare internal communication.

Acceptance criteria
- Release switch that the tenant can enable per role during the preview period, general switchover on the announced date.

Starter code
```sql
insert into vela.tenant_feature(feature_code, enabled, role_ids) values ('orgchart.v2', true, array[:hr_role]);
```

Dev tips
- No preview longer than 4 weeks: the goal remains a single version for everyone.
