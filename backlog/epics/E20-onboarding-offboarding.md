# E20 Onboarding and offboarding

Release: R3. Arrivals and departures run on their own from a pivot date; HR only follows up on what is late.

### VELA-2001 Journeys relative to a pivot date
Priority: P0 · Release: R3 · Estimate: 6 d · Depends on: VELA-1002, VELA-0801

As an HRBP, I define a template journey (D-30 information collection, D-7 IT equipment, D1 welcome and e-learning, M+1 questionnaire) triggered by the hire.

Acceptance criteria
- Templates by country, department or contract type; tasks with a resolved owner (manager, IT, HR, employee) and a relative due date.
- Each task becomes an action item; a change of start date recalculates everything.

Starter code
```ts
const Step = z.object({ title: z.record(z.string(), z.string()), offsetDays: z.number().int(),
  owner: z.enum(['manager','hr','it','workplace','employee']), kind: z.enum(['task','form','training','survey','signature']) });
on('employee.hired', (e) => instantiateJourney(e.tenantId, e.data.employmentId, e.effectiveDate));
```

Dev tips
- Reuse the logic in src/onboard.ts from the mockup.

### VELA-2002 Preboarding and information collection
Priority: P0 · Release: R3 · Estimate: 5 d · Depends on: VELA-2001, VELA-0804

As a new joiner, before my start date I get limited access to fill in my details (address, IBAN, emergency contacts), and to see the welcome message and video.

Acceptance criteria
- Preboarding account with restricted permissions until day 1, data written directly into the employee file.

Starter code
```ts
// preboarding role: limited self permissions, valid from hireDate - 30 to hireDate
await grantRole(db, { role: 'preboarding', holderPersonId: personId, validFrom: minusDays(hireDate, 30), validTo: hireDate });
```

Dev tips
- Sign-in by magic link to the personal email address, since the work account does not exist yet.

### VELA-2003 Tracking late steps
Priority: P1 · Release: R3 · Estimate: 3 d · Depends on: VELA-2001

As a CHRO or HRBP, I first see the late steps, grouped by owner, with a one-click reminder.

Acceptance criteria
- View by new joiner and by owner, bulk reminder, proactive alert if an IT task is late at D-2.

Starter code
```sql
select assignee_person_id, count(*) from vela.action_item where module = 'onboarding' and status = 'open' and due_date < current_date group by 1;
```

Dev tips
- Same component as the blocked approvals view.

### VELA-2004 Offboarding and exit survey
Priority: P1 · Release: R3 · Estimate: 4 d · Depends on: VELA-0903, VELA-2001

As HR, a departure triggers its journey (equipment return, access removal, final pay settlement, anonymous exit survey).

Acceptance criteria
- Journey triggered by employee.terminated.
- Exit survey: a simple questionnaire in R3, then anonymous and aggregated over the quarter until there are 5 responses once E23 is delivered.

Starter code
```ts
on('employee.terminated', (e) => instantiateJourney(e.tenantId, e.data.employmentId, e.effectiveDate, 'offboarding'));
```

Dev tips
- Access deactivation is coordinated with VELA-0204.

### VELA-2005 Electronic signature
Priority: P1 · Release: R3 · Estimate: 4 d · Depends on: VELA-0805

As HR, I send the contract for signature from Vela; the signed document comes back into the employee file.

Acceptance criteria
- European e-signature provider, callback webhook, document archived with proof.

Starter code
```ts
const req = await esign.createSignatureRequest({ document: pdf, signers: [{ email, name }] });
on('esign.completed', (e) => storeSignedDocument(e.data.requestId));
```

Dev tips
- Provide a SignatureProvider interface so the provider can be changed.
