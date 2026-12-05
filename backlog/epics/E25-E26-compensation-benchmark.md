# E25 Compensation, E26 Compensation benchmark

Release: R5. Compensation reviews become a guided, controlled exercise; the benchmark fed by interviews and market monitoring is the differentiating feature to showcase.

## E25 Compensation

### ORLA-2501 Compensation review: budget and merit matrix
Priority: P0 · Release: R5 · Estimate: 10 d · Depends on: ORLA-0603, ORLA-2202

As C&B (compensation and benefits), I launch the annual review (by voice or on screen) with a percentage budget per scope and a merit matrix (performance rating and position in the range); each manager makes proposals within their envelope.

Acceptance criteria
- Review sheet per manager: current salary, compa ratio, rating, proposal suggested by the matrix, remaining envelope updated live.
- Leadership and High potential flags visible to HR; confidentiality rules respected (no compensation outside scope).
- Overall simulation before launch: total cost, projected gender pay gap.

Starter code
```sql
select e.id, c.amount as base, c.amount / r.mid_amount as compa_ratio, rv.rating,
       m.increase_pct as suggested_pct
from orla.employment e
join orla.compensation_version c on c.employment_id = e.id and c.component = 'BASE' and :at between c.valid_from and c.valid_to - 1
join orla.pay_range r on ... -- range for the grade and country as of the date
left join perf.review rv on rv.person_id = e.person_id and rv.campaign_id = :perf_campaign
left join comp.merit_matrix m on m.rating = rv.rating and c.amount / r.mid_amount between m.cr_min and m.cr_max;
```

Dev tips
- The review writes proposals, never compensation_version rows directly: the write happens at final approval, on the chosen effective date.

### ORLA-2502 Approval and raise letters
Priority: P0 · Release: R5 · Estimate: 5 d · Depends on: ORLA-2501, ORLA-1001

As a CHRO, I approve proposals by scope (N+1, HRBP, CHRO, CEO above a threshold), then Orla generates the letters and creates the new salary versions on the effective date.

Acceptance criteria
- Approval flow by scope, locking after approval, letters generated from a template, employee.compensation_changed events for payroll.

Starter code
```ts
for (const p of approved) await applyEffectiveChange(db, 'compensation_version',
  { column: 'employment_id', value: p.employmentId, component: 'BASE' }, p.effectiveDate, { amount: p.newBase, event_id: p.eventId });
```

Dev tips
- compensation_version has one timeline per component: include component in the key (already supported in applyEffectiveChange).

### ORLA-2503 Prorated bonuses
Priority: P0 · Release: R5 · Estimate: 4 d · Depends on: ORLA-0905, ORLA-2501

As C&B, I calculate annual bonuses prorated on successive salaries, working time and time off, with the calculation breakdown for each person.

Acceptance criteria
- Formula: prorated base (orla.prorata) x target x achievement; breakdown displayed and exportable.
- Demo example: bonus calculated on two salaries within the year.

Starter code
```sql
select orla.prorata(:emp, 'BASE', '2026-01-01', '2026-12-31') * :target_pct * :achievement as bonus;
```

Dev tips
- Keep the formula configurable per tenant but as data, with the same syntax as reporting formulas (ORLA-2702).

### ORLA-2504 Gender equality: French index and UK gender pay gap
Priority: P1 · Release: R5 · Estimate: 5 d · Depends on: ORLA-2501

As a CHRO, I want Orla to calculate the professional equality index (France) and the gender pay gap (United Kingdom) using the official methods, and to prepare compliance with the EU pay transparency directive.

Acceptance criteria
- Official calculations documented and tested, gaps by grade, alert before the review if a gap widens.

Starter code
```sql
-- average gender gap at equal grade, with a confidentiality threshold
select grade_id, (avg(base) filter (where gender = 'M') - avg(base) filter (where gender = 'F')) / avg(base) filter (where gender = 'M') as gap
from comp_snapshot group by grade_id having count(*) >= 10;
```

Dev tips
- Check the transposition date of Directive (EU) 2023/970 into French law at development time: it changes the reporting obligations.

## E26 Compensation benchmark

### ORLA-2601 Collecting candidate compensation
Priority: P1 · Release: R5 · Estimate: 3 d · Depends on: ORLA-1905

As a recruiter, I enter the candidate's current and expected compensation during the interview (or Orla extracts it from my dictated notes), with their consent.

Acceptance criteria
- Data linked to the job family, estimated grade, country and city; anonymized on aggregation.

Starter code
```sql
create table bench.observation (id uuid primary key default gen_random_uuid(), tenant_id uuid not null default orla.current_tenant(),
  source text check (source in ('interview','job_posting')), job_family_id uuid, grade_id uuid, country_code char(2), city text,
  base_amount numeric, currency char(3), observed_on date);
```

Dev tips
- An interview observation must never be readable individually outside recruiting.

### ORLA-2602 AI monitoring of published salaries
Priority: P1 · Release: R5 · Estimate: 6 d · Depends on: ORLA-2601, ORLA-1101

As C&B, I want Orla to collect every week the salary ranges published in market job postings for my job families, and classify them by job and level.

Acceptance criteria
- Authorized sources (partner APIs or feeds, public data respecting terms of use), fast-level classification in batch, deduplication.

Starter code
```ts
// batch processing, half price: classification of postings collected during the week
const batch = postings.map((p) => ({ custom_id: p.id, params: classifyParams(p) }));
```

Dev tips
- The legality of collection must be validated source by source; prefer data partners.

### ORLA-2603 Positioning by job and grade
Priority: P1 · Release: R5 · Estimate: 4 d · Depends on: ORLA-2602, ORLA-0603

As C&B, I see for each job and grade where our salaries stand against the market (median, quartiles), and Orla suggests range adjustments.

Acceptance criteria
- Chart per job family, number of observations shown, nothing under 5 observations.

Starter code
```sql
select job_family_id, grade_id, percentile_cont(array[0.25, 0.5, 0.75]) within group (order by base_amount) as quartiles, count(*)
from bench.observation where observed_on > current_date - 365 group by 1, 2 having count(*) >= 5;
```

Dev tips
- Reuse src/pages/Benchmark.tsx from the mockup.
