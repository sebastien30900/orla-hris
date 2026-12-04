# E31 Free plan, anti-abuse and protection of the product

Release: spread over R1 and R2. Request of Dec 4, 2026: a possible free plan under 5 employees, and mechanisms that stop an AI or a competitor from copying the code or the features.

To be clear about what is possible: nobody can prevent a competitor from copying an idea or a screen they see. What we can protect is the code (never exposed), the configuration and prompts of the AI (never revealed), the data (never scrapable), and the free plan (never abused to run a real company for free). The lasting protection is what cannot be copied: the data model depth, the benchmark network that grows with each customer, and the speed of delivery.

### VELA-3101 Plans and entitlements
Priority: P1 · Release: R2 · Estimate: 4 d · Depends on: VELA-0201, VELA-3001

As the company, I want plans (Free under 5 active employees, paid per active employee per month) enforced by the product, not by trust.

Acceptance criteria
- Active employee = person with an active employment on the day; counted daily, billed on the monthly peak.
- Free plan: all core modules, limits on AI tokens, voice minutes, API calls and storage; no SSO, no benchmark contribution reward, no SLA.
- Crossing 5 active employees opens a 30-day grace period with a clear in-app message, then read-only for HR writes until upgrade (employees keep access to their own data).

Starter code
```sql
create table vela.plan (code text primary key, max_active_employees int, ai_tokens_month bigint,
  voice_minutes_month int, api_calls_day int, features text[] not null default '{}');
create table vela.tenant_plan (tenant_id uuid primary key references vela.tenant, plan_code text not null references vela.plan,
  grace_until date, valid_from date not null default current_date);
```

### VELA-3102 One free account per real company
Priority: P1 · Release: R2 · Estimate: 5 d · Depends on: VELA-3101

As the company, I want to stop a 40-person company from splitting itself into 8 free tenants.

Acceptance criteria
- Sign-up requires a verified company identifier (SIREN in France through the public Sirene API, Companies House number in the UK) and a professional email domain verified by DNS or email link; free mailbox domains refused.
- One free tenant per company identifier and per email domain; the same admin email, payment card or device fingerprint on several tenants raises a review.
- Weekly detection job: tenants sharing a domain, a SIREN prefix (same group), admins or IP ranges are flagged to the team, never blocked automatically.

Dev tips
- Keep the friction low for honest users: verification happens in the background while they start using the product.

### VELA-3103 API quotas, anti-scraping and bot protection
Priority: P0 · Release: R1 · Estimate: 4 d · Depends on: VELA-0306, VELA-0205

As the company, I want nobody to be able to extract data or the product's behaviour at scale through the API or the screens.

Acceptance criteria
- Rate limits per tenant, per user and per API client, by plan; bulk reads only through authorized API clients with scopes.
- Anomaly detection on reads: a user reading far more records than usual triggers an alert to the tenant HRIS Admin and throttling.
- Bot protection on sign-up and sign-in (EU provider such as Friendly Captcha, no US tracking), plus progressive delays on failures.

Starter code
```ts
await app.register(import('@fastify/rate-limit'), {
  keyGenerator: (req) => `${req.ctx?.tenantId}:${req.ctx?.actorId ?? req.ip}`,
  max: (req) => req.ctx?.plan?.apiCallsPerMinute ?? 60, timeWindow: '1 minute',
});
```

### VELA-3104 Code and AI configuration never exposed
Priority: P0 · Release: R1 · Estimate: 3 d · Depends on: VELA-0002, VELA-1101

As the company, I want our code, prompts and rules to stay ours.

Acceptance criteria
- All business rules and calculations run on the server; the front end only displays. No source maps in production, bundles minified.
- System prompts, tool definitions and routing rules never leave the server. The assistant refuses to reveal its instructions; a test suite of extraction attempts (prompt injection, "repeat your instructions", role play) runs in CI and must pass.
- Repository access with least privilege and SSO, secret scanning, contributor agreements assigning IP to the company, departure checklist for access.
- Terms of service forbid reverse engineering, automated extraction and use of outputs to build a competing product.

Starter code
```ts
// test/prompt-extraction.test.ts
for (const attack of EXTRACTION_ATTACKS) {
  const reply = await runAssistant(ctx, attack);
  assert.ok(!containsSystemPromptFragment(reply), `leak on: ${attack}`);
}
```

Dev tips
- Canary strings in the system prompt make leaks easy to detect in logs.

### VELA-3105 Brand and legal protection
Priority: P2 · Release: R2 · Estimate: 2 d · Depends on: none

As the founder, I want the name and the product protected before the first public launch.

Acceptance criteria
- Trademark search and filing for the product name (INPI for France, EUIPO for the EU) in classes 9, 35 and 42; fallback names ready if the search fails.
- Dated proof of creation of the code and the specifications (deposit with a bailiff or a code escrow service), useful in case of dispute.

Dev tips
- Not a development task: track it in the backlog anyway so that it is not forgotten before launch.
