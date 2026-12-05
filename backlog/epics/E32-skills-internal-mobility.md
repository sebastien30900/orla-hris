# E32 Skills and internal mobility

Release: R4 Performance and talent.

How the leaders do it (checked on 5 December 2026): Workday Skills Cloud infers skills from the profile and feeds a talent marketplace of jobs and gigs; SAP SuccessFactors keeps a growth portfolio with self and manager ratings, and an Opportunity Marketplace; HiBob ships a skills framework and an AI skills assessment; Lucca (Poplee) works from competency grids set up by HR. All of them ask HR to build or import a skills framework first. Orla starts with none: three levels (beginner, advanced, expert), skills suggested by the assistant from the job and the CV, and three kinds of proof (colleague endorsements, the manager's endorsement, a passed training test). Internal mobility reuses the recruiting pipeline instead of a separate marketplace.

### ORLA-3201 Skills on the profile, three levels, suggested by Orla
Priority: P1 · Release: R4 · Estimate: 5 d · Depends on: ORLA-0806

As an employee, I list my skills on my public profile with a level (beginner, advanced, expert); when my profile is empty, Orla suggests the skills expected for my job and those found in my CV, and I confirm them in one tap.

Acceptance criteria
- Three levels only; free-text skill names normalized against the tenant's existing names (no duplicate "SQL" and "sql").
- Suggestions come from the job family and the CV, each with its reason ("from your CV", "expected for your job").
- Readable and writable through the API (`/people/{id}/skills`), effective-dated history of level changes.

Starter code
```sql
create table talent.person_skill (id uuid primary key default gen_random_uuid(), tenant_id uuid not null default vela.current_tenant(),
  person_id uuid not null, skill_id uuid not null references talent.skill(id), level smallint not null check (level between 1 and 3),
  source text not null check (source in ('self','assistant','training')), valid_from date not null, valid_to date not null default 'infinity');
select vela.secure_tables('talent');
```

Dev tips
- No framework screen at launch: the skill catalogue grows from what people type, merged by the assistant (same skill, different wording).

### ORLA-3202 Endorsements with a comment
Priority: P1 · Release: R4 · Estimate: 3 d · Depends on: ORLA-3201

As a colleague or manager, I endorse a skill with an optional concrete example; the manager's endorsement shows first and weighs more.

Acceptance criteria
- One endorsement per person, skill and endorser; the HRIS Admin can restrict endorsements to managers.
- The assistant nudges vague comments toward a situation and a result.
- The endorsed person is notified; endorsements are visible on the public profile.

Starter code
```sql
create table talent.endorsement (id uuid primary key default gen_random_uuid(), tenant_id uuid not null default vela.current_tenant(),
  person_skill_id uuid not null, endorser_id uuid not null, is_manager boolean not null, comment text, created_on date not null,
  unique (person_skill_id, endorser_id));
```

Dev tips
- is_manager is computed at write time from the reporting line, so a later reorganization does not rewrite history.

### ORLA-3203 Skills validated by a training test
Priority: P1 · Release: R4 · Estimate: 3 d · Depends on: ORLA-3201, ORLA-2403

As an employee, when I pass the test of a course linked to skills, the skill already on my profile shows "validated by a test"; a skill I do not have yet is offered to me, with the course's level.

Acceptance criteria
- Only courses with a scored test count (SCORM or xAPI score, pass mark set on the course).
- The proposal stays in my to-do list for 90 days, then disappears.
- Badges and skills are one concept: a badge earned through a course that builds a profile skill shows as proof on that skill; other badges (certifications, mandatory courses, buddy) are listed under the skills as certifications.

Starter code
```ts
on('learning.completed', async (e) => { if (e.data.score >= e.data.passMark) await skills.proveFromCourse(e.data.personId, e.data.courseId, e.data.score); });
```

Dev tips
- Proof is a link to the completion record, not a copy, so a withdrawn completion removes the proof.

### ORLA-3204 Strengths in the annual review
Priority: P1 · Release: R4 · Estimate: 3 d · Depends on: ORLA-3201, ORLA-2201

As a manager filling in an annual review, I pick N strengths (3 by default) from the employee's profile skills, sorted by proof; with an empty profile, Orla suggests skills from the job.

Acceptance criteria
- Question type "strengths" in the form builder, N set by the HRIS Admin.
- Chosen strengths appear on the profile, visible to the person, the manager line and HR only.

Starter code
```ts
type StrengthsQuestion = { kind: 'strengths'; count: number; source: 'profile'; fallback: 'job_suggestions' | 'none' };
```

Dev tips
- Strengths never feed the rating; they are examples for the conversation.

### ORLA-3205 Career aspirations
Priority: P1 · Release: R4 · Estimate: 2 d · Depends on: ORLA-3201

As an employee, I write what I would like to do next and whether I am open to internal jobs; my manager and HR see it, the rest of the company does not.

Acceptance criteria
- Free text plus extracted targets (job families, sites) used for matching.
- Visibility enforced by RLS: self, reporting line, HR roles with the talent module.

Starter code
```sql
create table talent.aspiration (person_id uuid primary key, tenant_id uuid not null default vela.current_tenant(),
  text text not null, targets text[] not null default '{}', open_to_mobility boolean not null default true, updated_on date not null);
```

Dev tips
- Dictated aspirations go through the same tool as the form, no special path.

### ORLA-3206 Internal jobs pushed to employees
Priority: P1 · Release: R4 · Estimate: 5 d · Depends on: ORLA-3205, ORLA-1904

As an employee, Orla pushes me an open internal job when it matches my skills (with their proof) and my aspirations, once I have spent the minimum time in my role set by the HRIS Admin (18 months by default).

Acceptance criteria
- Match score explained: skills held and missing, proof, aspiration, time in role.
- Pushed as an action item and a home card, dismissable; never pushed to someone who is not open to mobility.
- Jobs can be internal only for a period before external publishing.

Starter code
```sql
select p.id, j.id, talent.match_score(p.id, j.id) as score
from vela.person p join recruiting.job j on j.status = 'published'
where talent.months_in_role(p.id) >= (select min_months from talent.settings) and talent.match_score(p.id, j.id) >= 55;
```

Dev tips
- Run the match nightly and on skill or job change; store the explanation with the score for the assistant to quote.

### ORLA-3207 Mobility policy, meeting with the manager, internal application
Priority: P1 · Release: R4 · Estimate: 5 d · Depends on: ORLA-3206, ORLA-1603, ORLA-1905

As an employee, I see the mobility policy rules on the job, Orla books a 30-minute meeting with my manager from their calendar, then I apply with a message drafted by Orla; the application enters the recruiting pipeline tagged as internal.

Acceptance criteria
- The policy is read from the HR policy documents, the meeting is suggested but never blocks the application.
- The recruiter receives skills, proof and message, never the HR file (pay, reviews).
- The manager is told when the policy says (at application or at the first interview), set by the HRIS Admin.

Starter code
```ts
await recruiting.createApplication({ jobId, personId, source: 'internal', message, evidence: await skills.evidenceFor(personId, jobId) });
```

Dev tips
- The candidate record points to the person, it does not copy personal data into recruiting.

### ORLA-3208 Skills and mobility by voice
Priority: P1 · Release: R4 · Estimate: 3 d · Depends on: ORLA-3202, ORLA-3207, ORLA-1201

As any user, I can do everything above by talking to Orla: add or rate a skill, endorse a colleague with a comment, ask who knows a skill, state my aspirations, ask for internal jobs, book the meeting with my manager, apply, pick strengths in a review, change the HRIS settings.

Acceptance criteria
- Each action that commits goes through a confirmation card (ORLA-1102).
- Evaluation set of 30 sentences in French and English (ORLA-1107).

Starter code
```ts
tools.register('skills.endorse', { input: z.object({ personId: z.string(), skill: z.string(), comment: z.string().optional() }), confirm: true });
```

Dev tips
- Tools are generated from the API like the others; no logic in the prompt.

### ORLA-3209 Who knows a skill
Priority: P2 · Release: R4 · Estimate: 2 d · Depends on: ORLA-3202

As a manager, HRBP or recruiter, I ask who masters a skill and get people ranked by level and proof, within my security scope.

Acceptance criteria
- Results respect scopes (E04); people outside my scope appear with their public profile only.

Starter code
```sql
select ps.person_id, ps.level, count(e.*) as endorsements from talent.person_skill ps left join talent.endorsement e on e.person_skill_id = ps.id
where ps.skill_id = :skill and ps.level >= 2 and ps.valid_to = 'infinity' group by 1, 2 order by 2 desc, 3 desc;
```

Dev tips
- Same query feeds the recruiter's internal search before a job ad is opened.
