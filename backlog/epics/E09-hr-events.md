# E09 HR events and effective-dated history

Release: R1 Core HR and assistant. Goal: every change has a reason, an effective date and a status, from hire to rehire in another country.

### ORLA-0901 Event catalog and sub-reasons
Priority: P0 · Release: R1 · Estimate: 3 d · Depends on: ORLA-0302

As an HRIS Admin, I want standard event types (hire, internal move, promotion, salary change, termination, rehire) with configurable sub-reasons, prefilled per country.

Acceptance criteria
- Fixed types in hr_event.type, sub-reasons per tenant (e.g. HIRE/NEW_POSITION, HIRE/REPLACEMENT, TERMINATION/RESIGNATION).
- Payroll codes can be linked to each sub-reason.

Starter code
```sql
create table orla.event_reason (tenant_id uuid not null default orla.current_tenant(), type text not null,
  code text not null, label jsonb not null, payroll_code text, country_code char(2), primary key (tenant_id, type, code));
```

Dev tips
- Load the country template's sub-reasons at provisioning.

### ORLA-0902 Effective-dated internal move and promotion
Priority: P0 · Release: R1 · Estimate: 5 d · Depends on: ORLA-0901, ORLA-0303

As a manager or HR, I want to record an internal move or a promotion at an effective date, with approval if needed, and see the salary change at the same moment.

Acceptance criteria
- POST /v1/employments/{id}/job-changes (bootstrapped) extended: optional compensation change in the same event.
- pending_approval status until the flow is complete; versions written on approval.

Starter code
```ts
// starter/apps/api/src/modules/people/routes.ts: changeJob
// to extend: body.compensation?: { component: 'BASE', amount: number }
if (needsApproval) return startWorkflow(db, { template: 'job.change', subject: { type: 'hr_event', id: ev.id } });
```

Dev tips
- A promotion that changes both position and salary must produce two versions linked to the same event_id.

### ORLA-0903 Termination and rehire, including in another country
Priority: P0 · Release: R1 · Estimate: 6 d · Depends on: ORLA-0902

As HR, I want to record a termination (date, reason, rehire eligibility), free up the position, then rehire the same person in the United Kingdom without losing their French history.

Acceptance criteria
- Termination: employment.end_date, end of assignment, position freed (vacant or to recruit, as chosen), employee.terminated event.
- Rehire: new employment on another legal entity for the same person, employee.rehired event; original seniority kept for information.

Starter code
```sql
update orla.employment set end_date = :last_day, end_reason = 'RESIGNATION', rehire_eligible = true where id = :emp;
update orla.assignment_version set valid_to = :last_day::date + 1 where employment_id = :emp and valid_to = 'infinity';
-- UK rehire: insert into orla.employment(person_id, legal_entity_id, ...) values (:person, :orfeo_ltd, ...)
```

Dev tips
- The last day worked is included: valid_to = last day + 1, to be tested on prorated amounts.

### ORLA-0904 Scheduled changes and future conflicts
Priority: P1 · Release: R1 · Estimate: 4 d · Depends on: ORLA-0303

As HR, I want to see and manage changes already scheduled when I enter a new one.

Acceptance criteria
- List of future changes per person and position, cancellation of a future change.
- The 409 future-versions offers to reapply or cancel, in the interface and through the assistant.

Starter code
```sql
select * from orla.hr_event where effective_date > current_date and status in ('approved','pending_approval') order by effective_date;
```

Dev tips
- Cancelling a future event must restore the previous versions: keeping the event_id on each version makes this possible.

### ORLA-0905 Prorating and date-based calculations
Priority: P1 · Release: R1 · Estimate: 3 d · Depends on: ORLA-0302

As C&B, I want a reliable calculation of an amount over a period that spans several salaries or working times.

Acceptance criteria
- orla.prorata (already tested) extended to working time (fte) and unpaid time off.
- Exposed through the API for payroll and bonuses.

Starter code
```sql
-- starter/db/tests/core.sql, case 3
select orla.prorata(:emp, 'BASE', '2026-01-01', '2026-12-31'); -- 48,000 x 90/365 + 52,000 x 275/365
```

Dev tips
- Day-count rule (calendar days, working days, 30/360) configurable per country and per use.
