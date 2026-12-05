# Architecture and tech stack

This document sets out Orla's technical choices and the reasons for them. Each choice is written so it can be defended in front of the CIO of a 200 to 500 employee company, then in front of an enterprise account. Decisions are numbered (ADRs) so they can be reviewed one at a time.

## Overview

```
            Browser / mobile (React PWA)              Third-party services (payroll, SSO, BI, ATS...)
                        |                                         |
                        v                                         v
                 +------------------------- Orla public API (REST, OpenAPI 3.1) ----------------------+
                 |  OIDC / OAuth2 authentication  |  zod validation  |  Permissions and scopes  | Audit |
                 +------------------------------------------------------------------------------------+
                        |                     |                         |
                        v                     v                         v
              Business modules          Orla assistant            Workers (jobs, outbox,
            (Core HR, Time off...)   (tools = public API)        webhooks, payroll exports)
                        |                     |                         |
                        +----------+----------+-----------+-------------+
                                   v                      v
                     PostgreSQL (multi-tenant RLS,   AI gateway (routing by tier,
                     effective-dated versions,       token tracking, budget, multiple providers)
                     outbox)                              |
                                   |                      |
                     S3 object storage (documents)   LLM and voice providers in the EU
```

The key point: there is only one way in to the data, the public API. The Orla interface, the AI assistant and customers' services all go through it, with the same permission checks. This is what makes the promise "everything can be called by other services" true from day one, and what guarantees that the AI never sees more than the user.

## Decisions

### ADR-01 TypeScript end to end
A single language for the API, the front end and the tooling. Data schemas (zod) are shared between front end and back end, and are also used to generate the OpenAPI contract and the assistant's tools. With a small team, this is the choice that maximizes speed and the hiring pool in France. The current mockup is already in React and TypeScript: its components and screen logic can be reused.
Alternatives rejected: Java/Kotlin (heavier for a team of 2 to 5), Python (good for AI but two languages to maintain), Elixir (hiring pool too narrow).

### ADR-02 PostgreSQL as the only database, with Row Level Security
PostgreSQL handles everything an HRIS needs: strong transactions, exclusion constraints on periods (no overlapping versions possible), JSONB for custom fields, full text search, and RLS for tenant isolation. A managed database is available from every European hosting provider, including SecNumCloud (French sovereign cloud qualification) qualified ones, which keeps things portable.
Isolation: a shared database with tenant_id and forced RLS for SMEs (low cost), and the option of a dedicated database per enterprise account without changing the code (same schema, different connection string).

### ADR-03 Native effective-dated history (effective dating)
Every HR object has a stable identity and effective-dated versions [valid_from, valid_to). The company can be read at any date (asOf parameter on every read), future changes can be planned, and prorations computed. This is the Workday and SuccessFactors model, and it is what makes moving upmarket credible. The audit log adds the second dimension (when the data was entered and by whom, UI, API or assistant).

### ADR-04 The manager is never stored, it is derived from the position
A position is a seat. The reporting line is carried by the parent position. A reorganization only changes positions; managers' and HRBPs' permissions follow automatically. If a direct manager position is vacant, the next level up becomes the approver with no manual step.

### ADR-05 API first, OpenAPI contract generated from the code
Fastify and zod: each route declares its schemas, the OpenAPI 3.1 contract is produced automatically and published (Scalar interactive documentation at /docs). Detailed conventions are in 03-api-and-integrations.md. Client SDKs (TypeScript for the front end, other languages for partners) are generated from this contract.

### ADR-06 Business events through a transactional outbox, then signed webhooks
Every write produces an event (employee.hired, position.changed...) in the same transaction. A worker publishes to customers' webhooks (Standard Webhooks signature) and, later, to a bus for internal needs. No lost or phantom events. Background jobs use pg-boss (a queue inside PostgreSQL): no Redis or Kafka to operate at the start.

### ADR-07 Front end: React, Vite, mobile first PWA
An installable web application (PWA) that serves mobile and desktop with the same code, as required by the mobile first principle for everyone, admins included. TanStack Query for data, client generated from OpenAPI, i18n with English by default and French. A native shell (Capacitor) can publish to the stores without a rewrite if a customer requires it (iOS push notifications, MDM).

### ADR-08 Identity: off-the-shelf OIDC provider, federated with the customer's SSO
Orla does not store passwords. An identity provider handles accounts, MFA, and SAML or OIDC federation with the customer's directory (Entra ID, Google Workspace, Okta). Recommendation: Keycloak (open source, can be hosted anywhere, including in a qualified environment) or Zitadel. SCIM provisioning comes in the enterprise release.

### ADR-09 Multi-provider AI gateway with routing by tier
All model calls go through an internal gateway (see 04-ai-and-voice.md):
- three tiers, fast, standard and deep, each mapped to a model by configuration;
- simple tasks (intent of a voice command, classification, short translation) go to the cheapest model, the assistant with tools to the most capable one;
- token and cost tracking per tenant, person and feature, monthly budget with graceful degradation;
- interchangeable providers: Claude (Anthropic) by default, a European provider (Mistral) or an open weights model hosted by us for customers who require a SecNumCloud qualified environment.

### ADR-10 Hosting in France, portable to SecNumCloud
Start with a French hosting provider (Scaleway or OVHcloud): managed PostgreSQL database, containers, S3 object storage, secrets manager, all in the Paris region. The infrastructure is described as code (OpenTofu) and depends only on standard building blocks (OCI containers, PostgreSQL, S3 API), so moving to a SecNumCloud qualified offering is a deployment project, not a rewrite. At selection time, check the up-to-date list of qualified offerings published by ANSSI (French national cybersecurity agency).
Point of attention: a SecNumCloud environment excludes AI providers subject to extraterritorial laws. The AI gateway therefore plans from the start for an alternative provider hosted within the same scope.

### ADR-11 Observability and quality
OpenTelemetry for traces and metrics, Sentry (EU region) for errors, structured logs with no personal data. GitHub Actions CI: migrations and SQL tests, typecheck, API tests, OpenAPI contract export, Playwright end to end tests, dependency analysis (Renovate). Continuous deployment to staging, production deployment by tag.

### ADR-12 Modular monolith
A single API service split into modules (core, time off, recruiting...) that only talk to each other through their interfaces and through events. This is the right level for a team of fewer than 10 developers; a module can be extracted later if load justifies it. Microservices from the start would cost more than they bring.

### ADR-13 Cross-tenant benchmark without ever mixing HR data
The benchmark compares a tenant's KPIs with those of companies in the same industry and of the same size. No application query reads several tenants: each tenant publishes its own aggregated KPIs under its RLS, a dedicated job with a database role that only sees these aggregates computes the peer statistics, and a statistic is only published if at least 5 companies contribute without any single one dominating. Tenants on a dedicated database or in a qualified environment send their aggregates through a signed call. Industry, headcount band and contractual consent are carried by the tenant from the first customer, so that the comparison base grows from the start.

### ADR-14 A single version in production, feature flags
No per-customer versions or scheduled upgrades, unlike the large vendors. All customers run on the same code, deployed several times a day with progressive rollout and automatic rollback. Fixes and improvements ship to everyone; new features that change a process are shipped disabled and enabled by the customer, possibly per role. Technical switches are temporary, customer options are permanent settings. Details in 07-continuous-delivery.md.

### ADR-15 Voice as replaceable building blocks, not a speech to speech model
Streaming speech recognition by a European provider (Gladia by default, chosen by benchmark), then the existing Orla assistant, then optional speech synthesis. An in-house WebSocket gateway for push to talk, self-hosted LiveKit Agents for hands-free mode. Speech to speech models are rejected: no confirmation card, no audit, hosting outside the EU. Details in 08-voice-vendors-and-architecture.md.

## Target layout of the product repository

```
apps/api           Fastify API (business modules, assistant, workers)
apps/web           React PWA (reuses the mockup screens)
packages/contracts shared zod schemas and generated client
db/migrations      versioned SQL migrations, tested in CI
db/seed            fictitious Orféo data
infra/             OpenTofu (network, database, containers, secrets)
docs/              ADRs, published OpenAPI contract, integration guides
```

The starter/ folder of this backlog is the first state of this layout: SQL migrations, seed, tests and a minimal working API.
