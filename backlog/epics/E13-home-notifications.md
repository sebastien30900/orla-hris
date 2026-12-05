# E13 Home, social feed and notifications

Release: R1 then R2. Goal: everyone lands on the same employee home page, which first shows what is waiting for them.

### ORLA-1301 Home: action items, balances and team
Priority: P0 · Release: R1 · Estimate: 6 d · Depends on: ORLA-1002, ORLA-0102

As an employee, I open Orla and see my to-dos, then on desktop a column with my balances, who is away in my team and useful links; on mobile, action items then the feed.

Acceptance criteria
- A single GET /v1/me/home endpoint that aggregates the permitted blocks, in under 300 ms.
- Blocks appear according to the modules enabled for the tenant.

Starter code
```ts
app.get('/v1/me/home', { schema: { operationId: 'getHome' } }, async (req) => {
  const [actions, balances, team] = await Promise.all([myActions(req.ctx), myBalances(req.ctx), teamStatus(req.ctx)]);
  return { actions, balances, team };
});
```

Dev tips
- Reuse src/pages/Home.tsx from the mockup; each block loads independently so it does not block rendering.

### ORLA-1302 Notifications: in-app, email and push
Priority: P0 · Release: R1 · Estimate: 5 d · Depends on: ORLA-0304

As a user, I am told about an action item waiting for me through my preferred channel, without being flooded.

Acceptance criteria
- Notifications created from events, preferences by type and channel, optional daily digest.
- Web push on the PWA, transactional emails through a European provider.

Starter code
```ts
on('action_item.created', async (e) => notify(e.data.assigneePersonId, { kind: e.data.kind, link: e.data.link }));
```

Dev tips
- Email templates translated and versioned in the repository; no sensitive data in the email content.

### ORLA-1303 Personalized social feed
Priority: P1 · Release: R2 · Estimate: 8 d · Depends on: ORLA-1301

As an employee, I see the internal communications, promoted training, congratulations and polls that concern me, and I can react.

Acceptance criteria
- Posts targeted by scope (site, department, entity), reactions and comments, moderation.
- Order: what concerns me directly comes first (my team, my training).

Starter code
```sql
create table orla.feed_post (id uuid primary key default gen_random_uuid(), tenant_id uuid not null default orla.current_tenant(),
  author_person_id uuid, kind text, audience jsonb not null, body jsonb not null, published_at timestamptz);
```

Dev tips
- Audience expressed with the same scopes as security (org_units, legal_entities), resolved at read time.

### ORLA-1304 Birthdays and useful links
Priority: P2 · Release: R2 · Estimate: 2 d · Depends on: ORLA-1301

As an employee, I see my team's birthdays and work anniversaries, and useful links set by HR.

Acceptance criteria
- Date of birth is only shown with the person's consent (day and month only).

Starter code
```sql
select p.id from orla.person p where to_char(p.birth_date, 'MM-DD') = to_char(current_date, 'MM-DD') and p.id in (select person_id from my_team);
```

Dev tips
- Consent stored in the person's preferences.
