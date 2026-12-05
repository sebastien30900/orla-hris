# AI and voice in the architecture

AI is not a module added at the end: it is an API client like any other, with controlled model routing and measured costs. Starter code: starter/apps/api/src/ai/gateway.ts and agent.ts.

## 1. The assistant has no privileged access

- The assistant's tools are generated automatically from the API routes marked config.agent (name, description, input schema). Adding a route to the API adds it to the assistant, with no specific code.
- The assistant calls these routes with the user's identity. Permissions, scopes and exceptions apply exactly as in the interface.
- Every route that writes is first called with dryRun. The assistant receives the impact ("3 people change manager, CEO approval required"), the interface shows a confirmation card, and only the user's confirmation (a click or a spoken "yes") triggers the real write.
- Every write made through the assistant is flagged in the audit log (actor_type = assistant, conversation identifier), which makes it possible to answer "what did the AI do, and on which data".

## 2. Routing by model tier

Each feature declares a tier, and configuration chooses the model. Changing model or provider requires no code change.

| Tier | Uses in Orla | Default model |
|---|---|---|
| fast | Intent of a voice command, routing to the right module, classifying an HR ticket, extracting a field, translating a sentence, detecting a non-SMART goal | claude-haiku-5-5 |
| standard | Rephrasing feedback, writing a job posting, helping fill in a form, summarizing a review, answering about an HR policy | claude-sonnet-5-5 |
| deep | Assistant with tools (creating a position, reorganization, permissions, campaigns), reporting analysis, calibration | claude-opus-5-5 |

Cost saving rules:
- A first fast call identifies the intent and loads only the tools of the relevant module; many requests stop there (simple read, navigation).
- The system prompt and the tool list are stable and cached: the repeated part of a conversation costs a fraction of the normal price.
- Frequent, deterministic answers (time off balance, remote work policy) go through the local engine before any model call, as in the mockup.
- Non-urgent bulk processing (analyzing 300 reviews, monitoring published salaries) uses batch processing, at half price.

## 3. Tracking and budget

- Every call writes to ai_usage: tenant, person, conversation, feature, tier, model, tokens, cost.
- Monthly budget per tenant: at 80 %, the deep tier drops to standard; at 100 %, only essential features remain active and the HRIS Admin is notified.
- Internal dashboard: AI cost per tenant and per employee, to manage margin and adjust pricing.

Estimate for a 300 employee customer (Anthropic public pricing as of November 2026, in dollars, cache enabled):

| Population | Assumed monthly usage | Tier | Estimated cost |
|---|---|---|---|
| 270 employees | 5 exchanges each | fast and standard | about $15 |
| 30 managers | 20 exchanges each | deep | about $50 |
| 5 HR staff and admins | 200 exchanges each | deep | about $80 |
| Background processing | monitoring, alerts, summaries | batch | about $20 |
| Total | | | about $165 per month, or 0.50 € per employee |

Assumption: a deep exchange costs about $0.08 (three model calls, 15,000 input tokens mostly cached, 1,000 output tokens). Compare this with an HRIS selling price of around 8 to 15 € per employee per month: AI stays under 5 % of the price if routing is respected. Without routing (everything on deep, no cache), the same usage would cost 5 to 10 times more.

## 4. Multiple providers and sovereignty

- A single LlmProvider interface. Default provider: Claude through Amazon Bedrock with processing in the European Union (EU inference profiles), since Anthropic's direct API does not offer an EU region at this time (to be rechecked at selection time). The direct API remains possible for customers who do not require EU residency.
- A second, European provider (Mistral) plugged in behind the same interface, usable per tier or per tenant.
- For a customer who requires SecNumCloud (French sovereign cloud qualification) qualified hosting: an open weights model hosted in the same qualified environment, plugged in as one more provider. Features stay the same; quality must be measured tier by tier.
- An evaluation suite (typical questions from each persona, expected answers) is rerun on every model or prompt change to check that quality holds.

## 5. Voice

Detailed comparison of providers, architecture and costs: 08-voice-vendors-and-architecture.md.

- Dictation and commands: streaming speech recognition by an EU-hosted provider (Gladia by default, Voxtral and Speechmatics as alternatives), behind a SpeechProvider interface. No browser speech recognition, which sends audio to a third party without control.
- Pipeline: audio, transcription, intent (fast tier), then either a direct read action or the assistant (deep tier) for actions.
- Optional speech synthesis for short answers on mobile.
- Audio is not stored: only the transcript is kept in the conversation, with the same retention period as everything else.

## 6. GDPR and AI

- Data processing agreements with each provider, no training on customer data, published list of subprocessors.
- Minimization: the assistant only receives the fields returned by the API for the question asked, never a database export.
- No automated decision within the meaning of Article 22: the AI proposes, a human approves.
- AI Act: HR uses such as recruiting and performance reviews are classified as high risk. Plan from the start for documentation, logging, human oversight and informing the people concerned (dedicated story in E05).
