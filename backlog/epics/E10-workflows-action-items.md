# E10 Workflows and action items

Release: R1 Core HR and assistant. Goal: everything waiting on someone shows up in the same place, and no approval stays stuck.

### ORLA-1001 Approval flow engine
Priority: P0 · Release: R1 · Estimate: 8 d · Depends on: ORLA-0403

As an HRIS Admin, I want to define approval flows (manager, N+2, HRBP, CHRO, CEO depending on conditions), used by all modules.

Acceptance criteria
- Steps resolved dynamically from positions (the person's manager, the position's HRBP, the holder of the CHRO role).
- Simple conditions (grade, amount, country), parallel or sequential steps, rejection with a comment.
- Each step creates an action_item; the final decision triggers the business write.

Starter code
```ts
export const TEMPLATES = {
  'position.create.ceo': [{ resolve: 'role:hr_director' }, { resolve: 'role:ceo' }],
  'absence.request':     [{ resolve: 'manager' }],
  'job.change':          [{ resolve: 'manager' }, { resolve: 'hrbp', when: { gradeChange: true } }],
} as const;
```

Dev tips
- Do not adopt a BPMN engine: declarative flows in code, versioned, cover 95% of needs and remain manageable by the assistant.
- An approver is resolved at the date of the step: if the manager changes in the meantime, the action item follows.

### ORLA-1002 Unified action items inbox
Priority: P0 · Release: R1 · Estimate: 5 d · Depends on: ORLA-1001

As a manager, I want to see in one place time off approvals, forms to fill in, positions to approve and onboarding tasks.

Acceptance criteria
- GET /v1/me/actions (action_item table already migrated), sorted by due date, direct action from the card (approve, reject, open).
- Counter on the home page and notification.
- By voice: "What do I have to approve?" then "Approve Hugo's time off".

Starter code
```sql
select kind, module, title->>:lang as title, due_date, subject_type, subject_id
from orla.action_item where assignee_person_id = :me and status = 'open' order by due_date nulls last;
```

Dev tips
- Each module supplies the quick approval action (endpoint) that the card and the assistant call.

### ORLA-1003 Reminders and escalation of stuck approvals
Priority: P1 · Release: R1 · Estimate: 3 d · Depends on: ORLA-1002

As an HRIS Admin, I want Orla to send a reminder after N days and escalate to N+1 if an approval stays stuck.

Acceptance criteria
- Reminder and escalation delay per flow, optional setting (taken from the December 4 market watch).

Starter code
```ts
await boss.schedule('actions.remind', '0 8 * * 1-5');
```

Dev tips
- Grouped reminders (a single message per person per day).

### ORLA-1004 Delegation during time off
Priority: P2 · Release: R2 · Estimate: 3 d · Depends on: ORLA-1001, ORLA-1703

As a manager on leave, I want to delegate my approvals to a colleague for the duration of my time off.

Acceptance criteria
- Effective-dated delegation, proposed automatically by Orla when a long time off is approved.

Starter code
```sql
create table orla.delegation (tenant_id uuid not null default orla.current_tenant(), from_person uuid, to_person uuid,
  modules text[], valid_from date, valid_to date);
```

Dev tips
- Trace who approved on behalf of whom in the audit.
