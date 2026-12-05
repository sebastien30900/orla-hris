# E25 Compensation, E26 Compensation benchmark

Release: R5. Compensation reviews become a guided, controlled exercise; the benchmark fed by interviews and market monitoring is the differentiating feature to showcase.

## E25 Compensation

### VELA-2501 Compensation review: budget and merit matrix
Priority: P0 · Release: R5 · Estimate: 10 d · Depends on: VELA-0603, VELA-2202

As C&B (compensation and benefits), I launch the annual review (by voice or on screen) with a percentage budget per scope and a merit matrix (performance rating and position in the range); each manager makes proposals within their envelope.

Acceptance criteria
- Review sheet per manager: current salary, compa ratio, rating, proposal suggested by the matrix, remaining envelope updated live.
- Leadership and High potential flags visible to HR; confidentiality rules respected (no compensation outside scope).
- Overall simulation before launch: total cost, projected gender pay gap.

Starter code
```sql
select e.id, c.amount as base, c.amount / r.mid_amount as compa_ratio, rv.rating,
       m.increase_pct as suggested_pct
from vela.employment e
join vela.compensation_version c on c.employment_id = e.id and c.component = 'BASE' and :at between c.valid_from and c.valid_to - 1
join vela.pay_range r on ... -- range for the grade and country as of the date
left join perf.review rv on rv.person_id = e.person_id and rv.campaign_id = :perf_campaign
left join comp.merit_matrix m on m.rating = rv.rating and c.amount / r.mid_amount between m.cr_min and m.cr_max;
```

Dev tips
- The review writes proposals, never compensation_version rows directly: the write happens at final approval, on the chosen effective date.

### VELA-2502 Approval and raise letters
Priority: P0 · Release: R5 · Estimate: 5 d · Depends on: VELA-2501, VELA-1001

As a CHRO, I approve proposals by scope (N+1, HRBP, CHRO, CEO above a threshold), then Vela generates the letters and creates the new salary versions on the effective date.

Acceptance criteria
- Approval flow by scope, locking after approval, letters generated from a template, employee.compensation_changed events for payroll.

Starter code
```ts
for (const p of approved) await applyEffectiveChange(db, 'compensation_version',
  { column: 'employment_id', value: p.employmentId, component: 'BASE' }, p.effectiveDate, { amount: p.newBase, event_id: p.eventId });
```

Dev tips
- compensation_version has one timeline per component: include component in the key (already supported in applyEffectiveChange).

### VELA-2503 Prorated bonuses
Priority: P0 · Release: R5 · Estimate: 4 d · Depends on: VELA-0905, VELA-2501

As C&B, I calculate annual bonuses prorated on successive salaries, working time and time off, with the calculation breakdown for each person.

Acceptance criteria
- Formula: prorated base (vela.prorata) x target x achievement; breakdown displayed and exportable.
- Demo example: bonus calculated on two salaries within the year.

Starter code
```sql
select vela.prorata(:emp, 'BASE', '2026-01-01', '2026-12-31') * :target_pct * :achievement as bonus;
```

Dev tips
- Keep the formula configurable per tenant but as data, with the same syntax as reporting formulas (VELA-2702).

### VELA-2504 Gender equality: French index and UK gender pay gap
Priority: P1 · Release: R5 · Estimate: 5 d · Depends on: VELA-2501

As a CHRO, I want Vela to calculate the professional equality index (France) and the gender pay gap (United Kingdom) using the official methods, and to prepare compliance with the EU pay transparency directive.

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

### VELA-2505 Compensation review setup: compensation managers, columns, budgets and country guidelines
Priority: P0 · Release: R5 · Estimate: 6 d · Depends on: VELA-2501, VELA-0402

As an HRIS admin, I configure the salary and bonus review by dialogue or on screen: who the compensation manager is, which columns the review sheet shows, the budget per country (or none) and the raise guidelines per country.

Acceptance criteria
- Compensation manager rule: the position's manager, N+1, N+2, or the first manager at or above a given grade; the preview lists who reviews whom before launch.
- Column catalog (previous raise and its date, tenure in the job, tenure in the company, last rating, compa ratio, position in the range, High potential, gender for HR only...), on or off per review, all read as of the review date from effective-dated history.
- Budget per country: merit percentage, optional promotion budget, or no budget at all; consumption shown live to every compensation manager.
- Guidelines per country: a matrix of rating by compa ratio band, in advisory, comment-required or blocking mode.

Dev tips
- Store the setup as versioned data on the campaign (comp.review_config with valid_from) so a closed review can always be replayed with the rules it ran under.

### VELA-2506 Campaigns by country or entity and consolidated executive review
Priority: P0 · Release: R5 · Estimate: 8 d · Depends on: VELA-2505, VELA-2502

As a CHRO, I launch the review per country or legal entity with its own opening, deadline, approval and effective dates, then see every campaign consolidated in one executive review.

Acceptance criteria
- One cycle holds several campaigns (for example France in January, United Kingdom in February), each with its population, currency and calendar.
- Executive review: totals converted to the reporting currency at a dated rate, grouped by country, department, compensation manager, grade or rating; guideline exceptions first; edit in place and close the cycle.
- Alerts computed on the server: gender gap at equal grade, high performers with no raise, budget overruns, late compensation managers; confidentiality thresholds respected.
- Closing writes the new compensation versions at each campaign's effective date (VELA-2502).

Dev tips
- Keep currency conversion as a dated rate table: the executive review must show the same totals when replayed later.

### VELA-2507 Bonus plans: individual and collective shares
Priority: P1 · Release: R5 · Estimate: 4 d · Depends on: VELA-2503

As C&B, I define bonus plans per country or population that combine an individual share driven by performance and a collective share driven by company or department achievement, with a cap.

Acceptance criteria
- Target percentage per grade, split between individual and collective shares, performance multiplier per rating, achievement per company or department, cap.
- Bonus = prorated reference salary x target x (individual share x performance factor + collective share x achievement); breakdown shown to the compensation manager.
- The compensation manager can adjust the individual share within the plan's bounds, entered as an amount or as a percentage of target.

Dev tips
- Reuse the formula engine of VELA-2702 so a tenant can adapt the formula without code.

### VELA-2508 Salary review by voice: setup, launch and filling
Priority: P1 · Release: R5 · Estimate: 5 d · Depends on: VELA-2505, VELA-2506, VELA-0403

As an HRIS admin, a compensation manager or a CHRO, I run the whole review by talking to the assistant: setting it up, launching it by country with dates, filling raises and bonuses, submitting, approving and closing.

Acceptance criteria
- Setup and launch intents produce a confirmation card showing the impact before anything is saved.
- Filling: several raises in one sentence ("3.5% to Léa and 2,000 to Hugo"), bonus as a percentage of target, suggested split of the remaining budget, remaining budget, submission with guideline checks.
- Percentage and amount stay linked on screen and by voice: entering one updates the other.
- Every write goes through the same server endpoints as the screen, with dryRun for the confirmation card.

Dev tips
- Tool definitions stay on the server; the client only receives the confirmation card and the result.

## E26 Compensation benchmark

### VELA-2601 Collecting candidate compensation
Priority: P1 · Release: R5 · Estimate: 3 d · Depends on: VELA-1905

As a recruiter, I enter the candidate's current and expected compensation during the interview (or Vela extracts it from my dictated notes), with their consent.

Acceptance criteria
- Data linked to the job family, estimated grade, country and city; anonymized on aggregation.

Starter code
```sql
create table bench.observation (id uuid primary key default gen_random_uuid(), tenant_id uuid not null default vela.current_tenant(),
  source text check (source in ('interview','job_posting')), job_family_id uuid, grade_id uuid, country_code char(2), city text,
  base_amount numeric, currency char(3), observed_on date);
```

Dev tips
- An interview observation must never be readable individually outside recruiting.

### VELA-2602 AI monitoring of published salaries
Priority: P1 · Release: R5 · Estimate: 6 d · Depends on: VELA-2601, VELA-1101

As C&B, I want Vela to collect every week the salary ranges published in market job postings for my job families, and classify them by job and level.

Acceptance criteria
- Authorized sources (partner APIs or feeds, public data respecting terms of use), fast-level classification in batch, deduplication.

Starter code
```ts
// batch processing, half price: classification of postings collected during the week
const batch = postings.map((p) => ({ custom_id: p.id, params: classifyParams(p) }));
```

Dev tips
- The legality of collection must be validated source by source; prefer data partners.

### VELA-2603 Positioning by job and grade
Priority: P1 · Release: R5 · Estimate: 4 d · Depends on: VELA-2602, VELA-0603

As C&B, I see for each job and grade where our salaries stand against the market (median, quartiles), and Vela suggests range adjustments.

Acceptance criteria
- Chart per job family, number of observations shown, nothing under 5 observations.

Starter code
```sql
select job_family_id, grade_id, percentile_cont(array[0.25, 0.5, 0.75]) within group (order by base_amount) as quartiles, count(*)
from bench.observation where observed_on > current_date - 365 group by 1, 2 having count(*) >= 5;
```

Dev tips
- Reuse src/pages/Benchmark.tsx from the mockup.
