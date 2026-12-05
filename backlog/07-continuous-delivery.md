# Evolving Orla without versions or customer upgrades

Sébastien's requirement (Dec 4, 2026): ship new features, fixes and design improvements continuously, without the versioning and scheduled upgrade system of the large vendors, and without disrupting customers. This is a direct selling point against SuccessFactors and Workday.

## The principle: a single version, feature flags

All customers run on the same version of the code, deployed several times a day. A customer does not decline an update, they have no need to: anything that changes their day-to-day work is disabled by default and they are the ones who enable it.

| Type of change | Example | For whom, when | Customer choice |
|---|---|---|---|
| Bug fix, security, performance | Counting a British public holiday | Everyone, immediately | None |
| Invisible improvement | Faster Orla answer, better model | Everyone, immediately, after the evaluation suite | None |
| Design improvement to an existing screen | More readable org chart | Everyone, announced in the What's new center; a major redesign is offered as a preview 4 weeks before the switchover | None, except early preview |
| New feature or process change | Cross-company benchmark, automatic approval reminders | Available to everyone, disabled by default | The HRIS Admin enables it, possibly per role, preferably by asking Orla |

A point of caution, and I stand by it: two kinds of switches must be kept apart.
- The technical switch (release flag) lets the Orla team roll out progressively and cut off in an emergency. It is temporary: it is removed from the code as soon as the feature is open to 100 %, within 3 months. Otherwise the combinations to test explode and the versioning problem comes back through the back door.
- The customer option is a permanent functional choice, which lives in the configuration like any other setting, with its impact shown before it is enabled.
Only turn into an option what really changes a process or visible data. A usability improvement does not become an option: otherwise every customer has their own Orla, which is exactly what we want to avoid.

## Environments

| Environment | Role | Data |
|---|---|---|
| Local | Development | Orféo seed |
| Pull request preview | Each PR automatically deploys a disposable version with a URL, so that Sébastien and the designer can approve before merge | Orféo seed |
| Acceptance testing (staging) | Receives main continuously, end to end and load tests | Enriched seed and generated volume |
| Pre-production | Same infrastructure as production; migrations are rehearsed on an anonymized copy of production before each release to production | Anonymized copy of production |
| Production | A single version for all customers (one environment per region, then a SecNumCloud (French sovereign cloud qualification) environment) | Real |
| Demo and sandbox | Permanent sales demo on Orféo, sandboxes for enterprise accounts | Fictitious or anonymized |

These are the Orla team's environments, where code is tested. Each customer also gets three environments of its own, included in every plan, where the HRIS Admin tests settings rather than code: production, a pre-production refreshed on demand with production data and settings, and a test environment with production settings and fictitious data. Settings move from pre-production to production with Orla, which detects conflicts (interfaces, requests and campaigns in progress, values changed on both sides) and keeps a restore point. Outside production no real email or file leaves. See ORLA-3009 to ORLA-3013 in E30, and the audit log in ORLA-0501, ORLA-0515 and ORLA-0516.

## The delivery pipeline

1. Small pull requests, merged into main several times a day, behind a switch if the feature is not finished.
2. CI: SQL tests, API tests, OpenAPI contract (no breaking change tolerated), end to end tests of the key journeys (Leïla's journey from the demo serves as a regression test), visual comparison of screens, the assistant's evaluation suite if a prompt or a model changes.
3. Automatic deployment to acceptance testing, then staged production rollout: 5 % of traffic for 30 minutes, monitoring of errors and latency, then 100 %. Automatic rollback if the indicators degrade.
4. Database migrations in two steps (add, migrate, then remove at the next deployment): the old and the new version of the code always work on the same schema, so there is no downtime and no blocked rollback.
5. Public API: only compatible additions; a removal is announced 6 months ahead, with Deprecation and Sunset headers, and customers' integrations never break without notice.

What replaces customers' regression testing campaigns: Orla's automated tests on business journeys, plus the promise that no behavior changes without the customer enabling it.

## On the customer side: the What's new center

- A What's new page in the admin area: what has shipped, what is coming, what can be enabled, with a short demo and the impact for the customer computed by Orla ("42 managers will see the benchmark").
- Enabling in one click or one sentence ("Enable the benchmark for HRBPs and the CHRO"), with the option to roll back.
- Release notes drafted automatically from merged pull requests, reviewed by product, published every week in English and French.
- Early preview of screen redesigns, which the HRIS Admin can enable for their HR team before the general switchover.

## What it changes in the backlog

Epic E30 Continuous delivery is placed in release R0: these mechanisms cost little at the start and a lot to add afterwards. Stories ORLA-0002, ORLA-0004 and ORLA-0301 (CI, zero-downtime migrations, API contract) are de facto part of it. Migration and tests: starter/db/migrations/0007_features.sql, starter/db/tests/features.sql, and requireFeature in starter/apps/api/src/auth.ts.
