# E27 Reporting and KPIs, E28 AI proactivity

Release: R2 for the core KPIs, R6 for the rest.

## E27 Reporting and KPIs

### ORLA-2701 KPI engine and catalog
Priority: P0 · Release: R2 · Estimate: 8 d · Depends on: ORLA-0403, ORLA-0302

As a CHRO, I view the key KPIs (headcount, hires, leavers, turnover, absenteeism, age pyramid) for my scope, as of a date, with the N-n manager filter.

Acceptance criteria
- Catalog of KPIs declared as data (formula, dimensions, permission, threshold), calculated on the visible_people population.
- Filters by organization, country, period; comparison as of a date.

Starter code
```ts
// taken from src/reporting/catalog.ts and engine.ts in the mockup
export const KPIS = [
  { code: 'headcount', formula: 'COUNT(employees)', perm: 'reporting.people', minGroup: 5 },
  { code: 'turnover', formula: 'LEAVERS(12m) / AVG(headcount, 12m)', perm: 'reporting.people', minGroup: 5 },
  { code: 'payroll', formula: 'SUM(base_salary)', perm: 'reporting.compensation', minGroup: 10 },
];
```

Dev tips
- Calculate on a daily fact table (headcount snapshot per day) generated every night: dated KPIs become simple aggregates.

### ORLA-2702 Formulas editable by the HRIS Admin
Priority: P1 · Release: R6 · Estimate: 6 d · Depends on: ORLA-2701

As an HRIS Admin, I edit a KPI formula or add a new one, in French or English, spreadsheet style, on screen or by voice.

Acceptance criteria
- Formula parser (COMPTER/COUNT, SOMME/SUM, SORTIES/LEAVERS...), canonical storage, display in the user's language.
- Reset to the original formula, preview of the result before saving.

Starter code
```ts
// taken from src/reporting/formula.ts in the mockup (parser already written and tested)
```

Dev tips
- An added formula inherits the confidentiality thresholds: nothing under 5, nothing salary-related under 10.

### ORLA-2703 Display by role and confidentiality thresholds
Priority: P0 · Release: R2 · Estimate: 3 d · Depends on: ORLA-2701

As an HRIS Admin, I choose which KPIs and charts each role sees; compensation can never be ticked for managers without the compensation permission.

Acceptance criteria
- Role x KPI matrix, fixed rules that cannot be bypassed.

Starter code
```sql
create table orla.kpi_visibility (tenant_id uuid not null default orla.current_tenant(), role_id uuid, kpi_code text, visible boolean,
  primary key (tenant_id, role_id, kpi_code));
```

Dev tips
- Enforce on the API side, not only in the UI.

### ORLA-2704 CEO dashboard and key messages
Priority: P1 · Release: R6 · Estimate: 4 d · Depends on: ORLA-2701, ORLA-1101

As a CEO, I open a dashboard that starts with three key messages written by Orla ("Product turnover has doubled in 6 months"), followed by the figures.

Acceptance criteria
- Messages generated every week (standard level) from the KPIs, with the source figure clickable.

Starter code
```ts
const insights = await complete(db, { tier: 'standard', feature: 'reporting.insights', system: INSIGHTS_PROMPT,
  messages: [{ role: 'user', content: JSON.stringify(kpiDeltas) }] }, who);
```

Dev tips
- Only give the model aggregates above the thresholds.

### ORLA-2705 Excel and PowerPoint exports
Priority: P1 · Release: R6 · Estimate: 4 d · Depends on: ORLA-2701

As a CHRO, I export a table to Excel or a chart to PowerPoint from the three-dot menu.

Acceptance criteria
- Export matches the current view (filters, date), files generated server side.

Starter code
```ts
import ExcelJS from 'exceljs';
const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Headcount'); ws.addRows(rows); await wb.xlsx.write(reply.raw);
```

Dev tips
- Log exports in the audit trail (who exported what).

### ORLA-2706 Natural language questions on the data
Priority: P1 · Release: R6 · Estimate: 5 d · Depends on: ORLA-2701, ORLA-1102

As an HRBP, I ask "How many leavers in Product this year, compared with last year?" and Orla answers with a chart.

Acceptance criteria
- The assistant does not write SQL: it calls the KPI engine with parameters (KPI, filters, period), so permissions and thresholds apply.

Starter code
```ts
app.post('/v1/reporting/query', { schema: { operationId: 'queryKpi', body: z.object({ kpi: z.string(), filters: Filters, period: Period }) },
  config: { agent: { tier: 'standard', mutating: false } } }, handler);
```

Dev tips
- Politely decline a question outside the catalog and offer to create the KPI (ORLA-2702).

## E28 AI proactivity

### ORLA-2801 Alert engine
Priority: P0 · Release: R2 · Estimate: 5 d · Depends on: ORLA-1002, ORLA-0007

As a manager or HR, I want Orla to warn me about what is coming up and suggest the next action, ready to approve.

Acceptance criteria
- Declarative rules (SQL condition, resolved recipient, message, proposed action), run every night, deduplicated.
- The alert appears in action items with a button that opens the prefilled action.

Starter code
```ts
const Rule = z.object({ code: z.string(), sql: z.string(), recipient: z.enum(['manager','hrbp','hr_director']),
  message: I18n, proposedAction: z.object({ operationId: z.string(), args: z.record(z.string(), z.unknown()) }).optional() });
```

Dev tips
- Start with simple, reliable rules; predictive features will come later (ORLA-2804).

### ORLA-2802 Deadlines: probation period, end of fixed-term contract, medical visits, reviews
Priority: P0 · Release: R2 · Estimate: 2 d · Depends on: ORLA-2801

As a manager, I am notified 15 days before the end of Leïla's probation period, with the end-of-probation form ready.

Acceptance criteria
- Rules shipped by default: end of probation period, end of fixed-term contract (CDD), professional pathway interview, return from long leave.

Starter code
```sql
select e.id, e.person_id from orla.employment e where e.probation_end between current_date and current_date + 15;
```

Dev tips
- The probation period calculation rule (duration, renewal) depends on the country and the collective agreement: keep it as data.

### ORLA-2803 Compensation and equality gaps
Priority: P1 · Release: R5 · Estimate: 3 d · Depends on: ORLA-2801, ORLA-2504

As C&B, I want Orla to flag salaries below the range minimum and widening gender gaps before the review.

Acceptance criteria
- Alerts restricted to people with the compensation permission, confidentiality thresholds respected.

Starter code
```sql
select c.employment_id from orla.compensation_version c join ... where c.amount < r.min_amount and current_date between c.valid_from and c.valid_to - 1;
```

Dev tips
- Propose the action: add to the ongoing compensation review.

### ORLA-2804 Attrition risk
Priority: P2 · Release: R6 · Estimate: 6 d · Depends on: ORLA-2801, ORLA-2701

As an HRBP, I want Orla to flag key people whose departure signals are piling up (no raise in 2 years, manager changed 3 times, negative feedback) and suggest a conversation.

Acceptance criteria
- Explainable score (factors listed), HR only, never shown to the person or the manager without an HR decision; GDPR data protection impact assessment completed.

Starter code
```sql
select person_id, (no_raise_2y::int + manager_changes_12m / 3 + low_engagement::int) as score from talent_signals where key_people;
```

Dev tips
- Start with explainable rules rather than an opaque model: it is easier to defend in front of a CSE (works council).

### ORLA-2805 Next action ready to approve
Priority: P1 · Release: R6 · Estimate: 3 d · Depends on: ORLA-2801, ORLA-1102

As a manager, every alert comes with the prepared action (prefilled form, training request, raise proposal) that I approve in one gesture.

Acceptance criteria
- The proposed action goes through the same dryRun and confirmation mechanism as the assistant.

Starter code
```ts
const preview = await callOp(app, ctx, agentOps.get(rule.proposedAction.operationId)!, rule.proposedAction.args, true);
```

Dev tips
- Measure the acceptance rate of proposed actions per rule; disable the ones that get ignored.

## E27 continued: cross-company benchmark (request of Dec 4, 2026)

If the tenant enables it in the admin console, every comparable reporting KPI is compared with companies of the same sector and the same headcount band, provided at least 5 companies contribute. When there are not enough of them, the comparison widens (sector of any size, then size in any sector, then all companies) and the screen says so. Only ratios and percentages are compared, never raw numbers such as a headcount. There is no selector for the user: Orla always shows the finest comparison available. Precisions of Dec 5, 2026. Migration and tests: starter/db/migrations/0006_benchmark.sql, starter/db/tests/benchmark.sql.

### ORLA-2707 Tenant sector, headcount band and benchmark consent
Priority: P1 · Release: R1 · Estimate: 2 d · Depends on: ORLA-0201

As the Orla team, I want to know each tenant's sector, headcount band and benchmark consent from the moment it is created, so that the comparison base exists on the day the feature ships.

Acceptance criteria
- sector, headcount_band, benchmark_opt_in and consent date fields on the tenant (already migrated), filled in at provisioning.
- A single switch in the admin console (Reporting, Benchmark), held by the HRIS Admin, both shows the comparison and shares the tenant's aggregates. Off by default. While it is off, the tenant's data is never used in any benchmark; turning it off removes the tenant's contributions from the next calculation.
- Headcount band recalculated every month from the actual headcount.

Starter code
```sql
update orla.tenant set sector = 'software', headcount_band = '200-499',
  benchmark_opt_in = true, benchmark_opt_in_at = now() where id = orla.current_tenant();
```

Dev tips
- Short sector taxonomy (15 to 20 sectors) mapped to NAF codes (French activity classification); otherwise segments will be too narrow to reach 5 companies.

### ORLA-2708 Anonymized contributions and peer calculation
Priority: P1 · Release: R6 · Estimate: 6 d · Depends on: ORLA-2707, ORLA-2701, ORLA-0007

As a tenant that has enabled the benchmark, my aggregated KPIs feed a comparison base every night that contains no individual data and no tenant identifier.

Acceptance criteria
- Each tenant publishes its own aggregated KPIs (under its RLS) into benchmark.contribution; only ratios and percentages are published (turnover rate, absenteeism rate, compa-ratio, gender pay gap in percent...), listed in benchmark.comparable_kpi; a raw number such as a headcount or a payroll amount is refused by the database, and no individual data ever leaves the tenant.
- A job with a dedicated database role, which only sees contributions, calculates quartiles by sector, by band, by sector across all sizes, and across all companies.
- A statistic is only published if at least 5 companies contribute and none accounts for more than 50% (dominance rule); tested.
- Only contributing tenants see their peers (give to get).

Starter code
```sql
-- starter/db/migrations/0006_benchmark.sql
select benchmark.refresh_peer_stats('2026-11');   -- run by the job, role orla_benchmark
-- starter/db/tests/benchmark.sql: 5 SaaS published, 4 manufacturers not published, 1 tenant without consent excluded,
--   raw headcount refused
```

Dev tips
- No application query ever reads several tenants: only the aggregation job crosses the boundary, and only on aggregates.
- Tenants on a dedicated database or in a SecNumCloud (French sovereign cloud qualification) environment send their aggregated contributions through a signed call to the benchmark service; the rule stays the same.
- Salary positioning is compared through ratios only (compa-ratio, gap to the pay range midpoint in percent), so currencies never need converting.

### ORLA-2709 Compare KPIs with peers at the finest available level
Priority: P1 · Release: R6 · Estimate: 5 d · Depends on: ORLA-2708, ORLA-2703

As a CHRO, CEO, HRBP or manager, I see next to each ratio or percentage KPI the median and quartiles of the most comparable companies, without having to choose anything.

Acceptance criteria
- On every ratio or percentage KPI and chart: tenant value, median, quartiles, number of companies, and the comparison used, e.g. "Software companies of 200 to 499 employees (12 companies)".
- Default comparison: same sector and same headcount band. If fewer than 5 companies, Orla widens to the sector of any size, then to the size band of any sector, then to all companies, and states it: "Not enough software companies of your size: compared with all companies of 200 to 499 employees."
- No comparison on raw numbers (headcount, payroll cost, number of hires): the compare block simply does not appear.
- Shown only if the HRIS Admin has enabled the benchmark; then per role through the reporting.benchmark permission (HRBP, CHRO, manager and CEO by default). No selector for the user.
- If no level reaches 5 companies: clear message "not enough comparable companies yet", never an approximate value.
- The tenant's value on a manager scope remains subject to internal thresholds (nothing under 5 people).
- By voice: "How does our turnover compare with software companies of our size?".

Starter code
```ts
app.get('/v1/reporting/kpis/:code/peers', { schema: { operationId: 'getKpiPeers', tags: ['Reporting'],
  params: z.object({ code: z.string() }),
  querystring: z.object({ period: z.string(), dimension: z.string().default('all') }) },
  config: { agent: { tier: 'fast', mutating: false } }, preHandler: requirePermission('reporting.benchmark') },
  async (req) => withTx(req.ctx, async (db) => {
    // finest level with at least 5 companies; level tells the screen which comparison is shown
    const { rows } = await db.query('select * from benchmark.peers($1, $2, $3)',
      [req.params.code, req.query.period, req.query.dimension]);
    return rows[0] ?? { level: null, message: 'not enough comparable companies yet' };
  }));
```

Dev tips
- The reporting.benchmark permission is added by default to the HRBP, CHRO, Manager and CEO roles, and the HRIS Admin can remove it like any other permission.

### ORLA-2710 Legal framework for the benchmark
Priority: P1 · Release: R6 · Estimate: 2 d · Depends on: ORLA-2708

As a Orla executive, I want the benchmark to comply with GDPR and competition law, because exchanging salary information between competitors can be penalized.

Acceptance criteria
- Contractual consent clause, entry in the record of processing activities, analysis validated by a lawyer.
- Technical rules resulting from this analysis applied: aggregation, company anonymity, minimum number of participants, data from a past period (no future or real-time prices or salaries).

Starter code
```md
docs/trust/benchmark.md: purpose, published data, thresholds (5 companies, 50% dominance), delay, revocation
```

Dev tips
- Mostly a legal task; dev provides the exact description of the aggregated data and the thresholds.
