# E17 Time off and remote work

Release: R2. The first business module after the foundations, and the one everyone uses every month. It must be flawless on French and UK rules and fully usable by voice.

### ORLA-1701 Time off types by country
Priority: P0 · Release: R2 · Estimate: 4 d · Depends on: ORLA-1601

As an HRIS Admin, I want time off types by country (paid leave, RTT (French reduction of working time days), sick leave, sick child leave, family events, UK holiday), with a unit, with or without a balance, approval or information only, attachment and visibility.

Acceptance criteria
- Types loaded from the country template, editable, translated.
- Rules per type: half days, notice period, approval (manager, none), supporting document (none, optional, required), visibility restricted to HR (sick leave).

Starter code
```sql
create table absence.absence_type (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null default orla.current_tenant(),
  country_code char(2) not null, code text not null, label jsonb not null,
  unit text not null check (unit in ('day','half_day','hour')), has_balance boolean not null,
  approval text not null check (approval in ('manager','none')),
  attachment text not null default 'none' check (attachment in ('none','optional','required')),
  visible_to text not null default 'team' check (visible_to in ('team','manager','hr')),
  unique (tenant_id, country_code, code));
```

Dev tips
- One PostgreSQL schema per module (absence, recruiting...) with the same RLS; orla.secure_tables() should be generalized to schemas.

### ORLA-1702 Balances and accruals
Priority: P0 · Release: R2 · Estimate: 10 d · Depends on: ORLA-1701, ORLA-0905

As an employee, I want accurate balances: paid leave accrued every month in France (2.08 days, reference period June to May or calendar year), RTT according to the collective agreement, prorated holiday in the United Kingdom, with carry-over and expiry.

Acceptance criteria
- Balances computed from a ledger of movements (accrual, taken, adjustment, carry-over, expiry), never from a stored balance alone.
- Proration on joining, on leaving and according to working time (effective-dated fte).
- Projected balance at a future date ("how many will I have in August?").
- Test sets covering 20 typical cases validated by a payroll expert.

Starter code
```sql
create table absence.balance_movement (
  id bigint generated always as identity primary key, tenant_id uuid not null default orla.current_tenant(),
  employment_id uuid not null, absence_type_id uuid not null, period text not null,  -- e.g. CP-2026
  kind text not null check (kind in ('accrual','taken','adjustment','carry_over','expiry')),
  amount numeric(6,2) not null, effective_date date not null, source_id uuid);
create view absence.balance as
  select employment_id, absence_type_id, period, sum(amount) as balance from absence.balance_movement group by 1,2,3;
```

Dev tips
- This is the riskiest item in the release: start with it, have it validated by a payroll administrator, and keep the rules as data (country template) rather than code.
- Accruals computed by an idempotent monthly job (one accrual per period and contract).

### ORLA-1703 Request, approve, cancel
Priority: P0 · Release: R2 · Estimate: 6 d · Depends on: ORLA-1702, ORLA-1001

As an employee, I book time off in three taps or one sentence; my manager approves it from their to-dos; I can cancel.

Acceptance criteria
- Count in working days or business days depending on the country, taking public holidays and the work calendar into account.
- Checks on balance, overlap and notice period; a reason is required for a rejection.
- Declarative types (remote work, sick child leave) inform the manager without approval.
- Events absence.requested, absence.approved, absence.cancelled.

Starter code
```ts
app.post('/v1/absences', { schema: { operationId: 'requestAbsence', tags: ['Absences'], querystring: DryRun,
  body: z.object({ typeCode: z.string(), start: IsoDate, end: IsoDate, startHalf: z.enum(['am','pm']).optional(),
                   endHalf: z.enum(['am','pm']).optional(), comment: z.string().optional() }) },
  config: { agent: { tier: 'fast', mutating: true } }, preHandler: requirePermission('absences.self') },
  async (req) => { const days = await countWorkingDays(req.ctx, req.body); /* dryRun: { days, balanceAfter } */ });
```

Dev tips
- The dryRun returns the number of days counted and the balance afterwards: that is the voice confirmation card ("3 days, you will have 12 left").

### ORLA-1704 Public holidays and work calendars
Priority: P0 · Release: R2 · Estimate: 3 d · Depends on: ORLA-0601

As an HRIS Admin, I want public holidays by country and region (Alsace-Moselle, Scotland) and work calendars (part time, non-working days).

Acceptance criteria
- Public holidays generated for the coming years from rules (including Easter and movable dates), editable.
- Work calendar attached to the contract, effective-dated.

Starter code
```ts
// Easter date (Meeus algorithm), basis for movable holidays
export function easter(y: number) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4,
  f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4),
  k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return new Date(Date.UTC(y, Math.floor(n / 31) - 1, (n % 31) + 1)); }
```

Dev tips
- Test bridge days and UK holidays falling on a weekend (substitute day).

### ORLA-1705 Team calendar and schedule
Priority: P0 · Release: R2 · Estimate: 5 d · Depends on: ORLA-1703, ORLA-0403

As a manager, I see who is off or working remotely in my team, over a week or a month, and Orla flags critical overlaps.

Acceptance criteria
- Week view on mobile, month view on desktop; the reason is only visible if permissions allow it (sick leave shown as "away" only).
- Filter on direct reports or the whole reporting line.

Starter code
```sql
select a.person_id, a.start_date, a.end_date, case when t.visible_to = 'hr' and not :is_hr then 'ABSENT' else t.code end
from absence.absence a join absence.absence_type t on t.id = a.type_id
where a.person_id in (select person_id from orla.visible_people(:me, 'absences.read', :from)) and daterange(a.start_date, a.end_date, '[]') && daterange(:from, :to, '[]');
```

Dev tips
- Reuse the team calendar from the mockup (src/pages/Absences.tsx).

### ORLA-1706 Declarative remote work and cap
Priority: P1 · Release: R2 · Estimate: 3 d · Depends on: ORLA-1703

As an employee, I declare my remote work days; Orla checks my country's weekly cap (3 by default, set by the HRIS Admin).

Acceptance criteria
- Cap checked in the form and by voice, with a clear message when it is exceeded.

Starter code
```sql
select count(*) from absence.absence a join absence.absence_type t on t.id = a.type_id
where t.code = 'TELEWORK' and a.person_id = :me and date_trunc('week', a.start_date) = date_trunc('week', :day::date);
```

Dev tips
- The cap is a country setting exposed to the assistant through ORLA-1602.

### ORLA-1707 Attachments and sick leave
Priority: P1 · Release: R2 · Estimate: 3 d · Depends on: ORLA-1703, ORLA-0805

As an employee, I attach a supporting document; for sick leave in France it is required and visible to HR only.

Acceptance criteria
- Setting per type (none, optional, required), file stored in the employee file under the health category.

Starter code
```ts
if (type.attachment === 'required' && !req.body.attachmentId) throw new Problem(422, 'attachment-required', 'Supporting document required');
```

Dev tips
- Health category: the strictest retention period and permissions.

### ORLA-1708 Time off by voice
Priority: P0 · Release: R2 · Estimate: 3 d · Depends on: ORLA-1703, ORLA-1201

As an employee, I say "Book me off next Friday and Monday"; Orla interprets the relative dates, shows me the day count and remaining balance, then submits after I say yes.

Acceptance criteria
- Relative dates resolved in the time zone of the person's site; ambiguities turned into a question.
- Cases covered by the evaluation suite in English and French.

Starter code
```ts
// fast tier: structured extraction, then a requestAbsence call in dryRun
const Ask = z.object({ typeCode: z.string(), start: IsoDate, end: IsoDate, startHalf: z.enum(['am','pm']).optional() });
```

Dev tips
- Pass today's date and the calendar for the next 3 months in the context to make "next Friday" reliable.
