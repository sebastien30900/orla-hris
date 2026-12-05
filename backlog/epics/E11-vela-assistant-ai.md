# E11 Vela assistant and AI gateway

Release: R1 Core HR and assistant. Goal: every action can be done in conversation, with controlled costs and no privileges whatsoever for the AI. Code: starter/apps/api/src/ai.

### VELA-1101 AI gateway: tiers, metering and budget
Priority: P0 · Release: R1 · Estimate: 5 d · Depends on: VELA-0007

As a Vela executive, I want every model call to go through a gateway that picks the model according to the task, measures the cost and enforces a budget per tenant.

Acceptance criteria
- Configurable fast, standard and deep tiers (bootstrapped in gateway.ts), system prompt caching.
- ai_usage filled in on every call; internal dashboard of cost per tenant and per employee.
- Monthly budget: degraded mode at 80%, non-essential uses blocked at 100%, alert.

Starter code
```ts
// starter/apps/api/src/ai/gateway.ts
const res = await complete(db, { tier: 'fast', feature: 'voice.intent', system: INTENT_PROMPT,
  messages: [{ role: 'user', content: transcript }], maxTokens: 300 }, { personId });
```

Dev tips
- Price grid in configuration, reviewed whenever a provider changes its pricing.
- Never call a model SDK outside the gateway: lint rule (import forbidden elsewhere).

### VELA-1102 Tools generated from the API and confirmation cards
Priority: P0 · Release: R1 · Estimate: 6 d · Depends on: VELA-1101, VELA-0301

As a user, I ask for an action, Vela performs it with my permissions and shows me the impact before any write.

Acceptance criteria
- Routes marked config.agent become tools (bootstrapped in agent.ts).
- Writes are played in dryRun; the pending action is stored in the database with an expiry (15 min); confirmation executes the real call.
- Confirmed actions carry actor_type = assistant and the conversation identifier in the audit.

Starter code
```sql
create table vela.assistant_pending_action (id uuid primary key, tenant_id uuid not null default vela.current_tenant(),
  person_id uuid not null, conversation_id uuid not null, operation_id text not null, args jsonb not null,
  preview jsonb not null, expires_at timestamptz not null default now() + interval '15 minutes');
```

Dev tips
- Test each tool with a user who has no permission: the assistant must receive the 403 and explain it, never work around it.

### VELA-1103 Conversation interface
Priority: P0 · Release: R1 · Estimate: 6 d · Depends on: VELA-1102, VELA-0102

As a user, I want to open Vela from any screen, type or speak, see streamed answers, confirmation cards and links to the relevant screens.

Acceptance criteria
- Side panel on desktop, full screen on mobile, conversation history.
- Streamed answers, action cards, cited sources ("according to Hugo's record as of Dec 4").

Starter code
```ts
// API side: respond with Server-Sent Events
reply.raw.writeHead(200, { 'content-type': 'text/event-stream' });
for await (const ev of runAssistantStream(app, req.ctx, history)) reply.raw.write(`data: ${JSON.stringify(ev)}\n\n`);
```

Dev tips
- Reuse the mockup's patterns (assistant.tsx): contextual suggestions, interruption possible.

### VELA-1104 Intent routing and tools per module
Priority: P1 · Release: R1 · Estimate: 4 d · Depends on: VELA-1102

As a team, I want a first fast call to determine the module and the complexity, so that only the useful tools are loaded and the deep tier is used only when necessary.

Acceptance criteria
- Structured output: module, intent, need to write, recommended tier.
- Gain measured on the evaluation suite: average cost per exchange at least halved for equal quality.

Starter code
```ts
const Intent = z.object({ module: z.enum(['absences','people','positions','recruiting','forms','reporting','admin','other']),
  writes: z.boolean(), tier: z.enum(['fast','standard','deep']) });
// fast tier response validated by Intent.parse; tools filtered by OpenAPI tag = module
```

Dev tips
- Simple read answers ("how many days do I have left") are handled by the local engine without a model.

### VELA-1105 Second provider and data residency
Priority: P1 · Release: R1 · Estimate: 5 d · Depends on: VELA-1101

As a CIO, I want to know where my data is processed by the AI, and be able to require a European provider.

Acceptance criteria
- Anthropic provider configurable as direct API or Amazon Bedrock EU region, depending on the contract.
- Mistral provider plugged in behind LlmProvider with its official SDK; choice per tenant and per tier.
- The same evaluation suite passed on each combination before going live.

Starter code
```ts
// gateway.ts: providers.mistral = new MistralProvider(); config per tenant:
// tenant.settings.ai = { fast: { provider: 'mistral', model: '...' }, deep: { provider: 'anthropic', model: 'claude-opus-5-5' } }
```

Dev tips
- Normalize formats (messages, tools, usage) at the input and output of each provider, and test each one's tool calls.

### VELA-1106 Answers about HR policies
Priority: P1 · Release: R1 · Estimate: 6 d · Depends on: VELA-1102, VELA-1603

As an employee, I ask "how many days off for a wedding?" and Vela answers based on my country's policy, citing the document.

Acceptance criteria
- Policy documents added by the HRIS Admin, chunked and indexed (full-text and vector search in PostgreSQL with pgvector).
- Cited answer, filtered by the person's country and entity; "I don't know" if nothing relevant.

Starter code
```sql
create extension if not exists vector;
create table vela.policy_chunk (id uuid primary key default gen_random_uuid(), tenant_id uuid not null default vela.current_tenant(),
  document_id uuid not null, country_code char(2), content text not null, embedding vector(1024));
```

Dev tips
- The standard tier is enough; keep the whole document in context when it is short, it is more reliable than chunking.

### VELA-1107 Assistant evaluation suite
Priority: P0 · Release: R1 · Estimate: 4 d · Depends on: VELA-1102

As a team, I want to automatically replay 100 typical requests per persona on every prompt or model change, so that quality never degrades.

Acceptance criteria
- Set of cases (request, seed data, expected result: tool called, arguments, answer), in English and French.
- Score per tier and per provider, cost per case, report in CI on demand.

Starter code
```ts
// evals/cases/absences.yaml
// - persona: hugo  ask: "Book next Friday off for me"  expect: { tool: requestAbsence, args: { type: CP } }
for (const c of cases) { const r = await runAssistant(app, ctxFor(c.persona), [{ role: 'user', content: c.ask }]);
  score(c, r); }
```

Dev tips
- Reuse the 28 voice commands tested in the mockup as the first cases.

### VELA-1108 Explainability: what Vela did
Priority: P1 · Release: R1 · Estimate: 3 d · Depends on: VELA-1102, VELA-0501

As a user, I want to ask "what did you do yesterday?" and see the list of actions done through Vela, with the data used.

Acceptance criteria
- History of the assistant's actions per user, link to the audit and to the modified object.

Starter code
```sql
select at, entity, action, after from vela.audit_log
where actor->>'type' = 'assistant' and actor->>'on_behalf_of' = :me order by at desc limit 50;
```

Dev tips
- Reads made by the assistant are also worth tracing (which records it consulted), in a separate table.
