# E23 Engagement, E24 Learning

Release: R4 Performance and talent.

## E23 Engagement

### ORLA-2301 Question bank and anonymous surveys
Priority: P0 · Release: R4 · Estimate: 6 d · Depends on: ORLA-2201

As an HRIS Admin, I create a question bank (free text, single choice, multiple choice, rating); with the "launch a survey" permission, a CHRO, an HRBP or a manager launches a survey on their population by picking from these questions.

Acceptance criteria
- Anonymous survey: answers are never linked to a person in the database (participation token kept separate from the answer).
- One-off launch on scopes, or tied to an event (onboarding, departure).

Starter code
```sql
-- participation knows WHO answered (for reminders), the response does not
create table engage.participation (survey_id uuid, person_id uuid, responded boolean default false, primary key (survey_id, person_id));
create table engage.response (id uuid primary key default gen_random_uuid(), tenant_id uuid not null default orla.current_tenant(),
  survey_id uuid not null, segment jsonb not null, answers jsonb not null, submitted_on date not null);
```

Dev tips
- The response only carries a coarse segment (department, country) and a date to the day, never a precise timestamp that could allow cross-referencing.

### ORLA-2302 Anonymity threshold and results
Priority: P0 · Release: R4 · Estimate: 3 d · Depends on: ORLA-2301

As an HRBP, I see results for my scope only once there are at least 5 consolidated responses; verbatims are summarized by Orla with no identifying details.

Acceptance criteria
- No result, filter or cross-tab displayed under 5 responses; onboarding and exit surveys are pooled over the quarter until they reach 5.
- Standard-level summary of verbatims, with names and identifying details removed.

Starter code
```sql
select segment->>'department' as dept, count(*), avg((answers->>'q1')::numeric)
from engage.response where survey_id = :s group by 1 having count(*) >= 5;
```

Dev tips
- Automated test: any results query without having count(*) >= 5 fails review.

### ORLA-2303 Event-driven surveys
Priority: P1 · Release: R4 · Estimate: 3 d · Depends on: ORLA-2301, ORLA-2001

As a CHRO, I want the 3-month, exit and end-of-training surveys to go out automatically.

Acceptance criteria
- Event trigger with an offset in days, single reminder.

Starter code
```ts
on('employee.hired', (e) => boss.sendAfter('survey.send', { template: 'onboarding-3m', personId: e.data.personId }, {}, addDays(e.effectiveDate, 90)));
```

Dev tips
- Distinguish a survey (anonymous) from a form (named, with an approval flow): wellbeing stays a form because the HRBP alert requires knowing who.

## E24 Learning

### ORLA-2401 Catalog and enrollments
Priority: P0 · Release: R4 · Estimate: 6 d · Depends on: ORLA-1001

As an employee, I browse the catalog and enroll, and my manager approves if needed; the HRBP tracks and assigns.

Acceptance criteria
- E-learning, classroom and external courses, with cost and duration; configurable manager approval.
- Learning Admin role assignable (to a position).

Starter code
```sql
create table learning.course (id uuid primary key default gen_random_uuid(), tenant_id uuid not null default orla.current_tenant(),
  kind text check (kind in ('elearning','classroom','external')), title jsonb, duration_minutes int, cost numeric, mandatory boolean default false);
create table learning.enrollment (id uuid primary key default gen_random_uuid(), tenant_id uuid not null default orla.current_tenant(),
  course_id uuid, person_id uuid, status text, completed_on date);
```

Dev tips
- Reuse src/learning.ts and src/pages/Learning.tsx from the mockup.

### ORLA-2402 Classroom sessions and waitlist
Priority: P1 · Release: R4 · Estimate: 4 d · Depends on: ORLA-2401

As a Learning Admin, I create sessions with limited seats; the waitlist moves up automatically whenever someone cancels.

Acceptance criteria
- Notice with calendar invitation, attendance sheet, certificate.

Starter code
```sql
update learning.enrollment set status = 'confirmed' where id = (select id from learning.enrollment where session_id = :s and status = 'waitlist' order by created_at limit 1);
```

Dev tips
- Lock the session to avoid overbooking (select for update).

### ORLA-2403 SCORM and xAPI e-learning
Priority: P1 · Release: R4 · Estimate: 8 d · Depends on: ORLA-2401

As an employee, I launch an e-learning module directly in Orla; my progress and score are recorded.

Acceptance criteria
- Built-in SCORM 1.2 and 2004 player, xAPI recording; AI-generated modules with quizzes possible later.

Starter code
```ts
// player: package iframe + SCORM API exposed on window.API / window.API_1484_11
window.API_1484_11 = { Initialize: () => 'true', SetValue: (k: string, v: string) => (buffer[k] = v, 'true'),
  Commit: () => (void save(buffer), 'true'), GetValue: (k: string) => buffer[k] ?? '', Terminate: () => 'true' };
```

Dev tips
- Serve packages from an isolated subdomain (third-party content security).

### ORLA-2404 Pushed mandatory training
Priority: P0 · Release: R4 · Estimate: 3 d · Depends on: ORLA-2401, ORLA-2001

As an HRBP, I make a course mandatory (safety) for a population; it shows up in action items and in the feed, with reminders and tracking.

Acceptance criteria
- Assignment by scope or by event (hire), due date, completion rate.

Starter code
```ts
on('employee.hired', (e) => assignMandatory(e.tenantId, e.data.personId, { course: 'SAFETY-101', dueInDays: 30 }));
```

Dev tips
- Part of the demo storyline (Leïla's safety training).

### ORLA-2405 Immediate and follow-up training surveys
Priority: P2 · Release: R4 · Estimate: 2 d · Depends on: ORLA-2401, ORLA-2303

As an HRIS Admin, I set up an immediate survey at the end of a course and a follow-up survey three months later, for the employee and their manager.

Acceptance criteria
- Triggered on course completion, results per course with a threshold of 5.

Starter code
```ts
on('training.completed', (e) => scheduleSurvey('training-hot', e.data.personId, 0));
```

Dev tips
- Fully reuses E23.
