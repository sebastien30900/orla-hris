# E08 People and employee file

Release: R1 Core HR and assistant. Goal: a complete, effective-dated file, readable in blocks, fed through self-service and checked by the AI.

### VELA-0801 Hire: person, contract and assignment
Priority: P0 · Release: R1 · Estimate: 5 d · Depends on: VELA-0701, VELA-0901

As HR, I want to record a hire (person, contract, position, start date, compensation) in a single operation, from a screen or by voice.

Acceptance criteria
- POST /v1/hires creates person, employment, assignment_version, compensation_version and hr_event HIRE in one transaction.
- The position must be free at the date; otherwise a position-occupied error (already in place for internal moves).
- employee.hired event emitted with the effective date.

Starter code
```ts
const HireBody = z.object({ person: z.object({ givenName: z.string(), familyName: z.string(), workEmail: z.email() }),
  legalEntityId: z.guid(), positionId: z.guid(), hireDate: IsoDate, contractType: z.enum(['permanent','fixed_term']),
  baseSalary: z.object({ amount: z.number().positive(), currency: z.string().length(3) }), reason: z.string() });
```

Dev tips
- If the person already exists (rehire), offer to reuse them: see VELA-0903.

### VELA-0802 Profile in blocks
Priority: P0 · Release: R1 · Estimate: 8 d · Depends on: VELA-0405, VELA-0102

As an employee, manager or HR, I want a profile in blocks (Job, Personal, Compensation, Forms, Objectives), each of which appears only if I have the permission.

Acceptance criteria
- GET /v1/people/{id}/profile?asOf returns only the authorized blocks.
- On mobile, collapsible blocks; on desktop, two columns.
- Each block has its effective-dated history.

Starter code
```ts
const blocks = { job: 'people.read', personal: 'people.personal.read', compensation: 'compensation.read',
                 forms: 'forms.read', objectives: 'objectives.read' } as const;
const visible = Object.entries(blocks).filter(([, perm]) => can(perm, personId)).map(([b]) => b);
```

Dev tips
- Reuse the layout of the mockup's src/pages/Profile.tsx.

### VELA-0803 Career timeline
Priority: P1 · Release: R1 · Estimate: 4 d · Depends on: VELA-0802, VELA-0901

As a manager, I want to see a person's career path (hire, internal moves, promotions, training, reviews) on a timeline, each item opening its details.

Acceptance criteria
- Built from hr_event and from the events of other modules, filtered by permissions.

Starter code
```sql
select effective_date, type, reason from vela.hr_event where person_id = :id and status = 'approved'
union all select completed_on, 'TRAINING', title->>:lang from learning.enrollment where person_id = :id
order by 1 desc;
```

Dev tips
- Each module supplies a timeline provider (common interface) rather than one giant query.

### VELA-0804 Self-service: address and bank details
Priority: P0 · Release: R1 · Estimate: 5 d · Depends on: VELA-0502, VELA-1001

As an employee, I am moving and changing banks: I tell Vela, it updates my address at the right date and sends the bank details change to HR for approval.

Acceptance criteria
- New person_personal_version at the moving date.
- Bank change: IBAN check, HR approval, employee.bank_changed event for payroll (without the value in clear text).

Starter code
```ts
const ibanOk = (iban: string) => { const s = iban.replace(/\s/g, '').toUpperCase();
  const r = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  return BigInt(r) % 97n === 1n; };
```

Dev tips
- Notify the employee by email at both their personal and work addresses on every bank details change (bank details change fraud).

### VELA-0805 Employee documents
Priority: P1 · Release: R2 · Estimate: 5 d · Depends on: VELA-0802

As HR, I want to store contracts, amendments, certificates and supporting documents in the file, with permissions per category.

Acceptance criteria
- Encrypted object storage, categories with permissions, antivirus on upload, temporary download link.
- Certificate generation from templates.

Starter code
```ts
const url = await s3.getSignedUrl('getObject', { Bucket: tenantBucket, Key: doc.key, Expires: 300 });
```

Dev tips
- One storage key per tenant and document, never the original file name in the key.

### VELA-0806 Public profile
Priority: P2 · Release: R4 · Estimate: 4 d · Depends on: VELA-0802

As an employee, I want to enrich a public profile (skills, projects, languages) visible to everyone, with my reporting line and my seniority.

Acceptance criteria
- Public fields separate from the HR file, editable by the person only.

Starter code
```sql
create table vela.public_profile (person_id uuid primary key, tenant_id uuid not null default vela.current_tenant(),
  headline text, skills text[], languages text[], about text);
```

Dev tips
- Indexed in global search (VELA-1401).

### VELA-0807 High potential and key people flags
Priority: P1 · Release: R1 · Estimate: 2 d · Depends on: VELA-0802

As HR, I want to mark a person as High potential or key people, visible to HR only, reusable in compensation review, talent review and training.

Acceptance criteria
- Effective-dated talent_flag (already migrated), talent.flags permission, filter in lists and campaigns.

Starter code
```sql
insert into vela.talent_flag(person_id, flag, valid_from, note) values (:leila, 'high_potential', '2027-11-01', 'Talent review 2027');
```

Dev tips
- Never visible to the employee or the manager without an explicit permission.
