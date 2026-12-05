# Orla development backlog

Say it, Orla does the rest.

This folder is the entry point for the team that will build the real Orla, starting from the playable mockup. It contains the technical vision, the data model, the prioritized and estimated backlog, and starter code that is already tested.

Three rules hold for every story. Every piece of data stored in Orla is readable through a documented API, checked in CI (ORLA-0308). Security is built to pass a CIO review with evidence, not promises (E05). Code, prompts and data are never exposed, and the free plan under 5 employees cannot be abused (E31).

## Where to start

| File | For | Contents |
|---|---|---|
| 01-architecture-and-stack.md | CTO, lead dev, CIO | The technical choices and the reasons behind them (ADRs) |
| 02-data-model.md | The whole team | The HR core data: effective-dated versions, positions, security |
| 03-api-and-integrations.md | Devs, integrators | API conventions, events, webhooks, integrations |
| 04-ai-and-voice.md | Devs, product | Assistant, model routing, AI costs, voice, GDPR |
| 05-prioritization.md | Product, team | The whole backlog in order, estimated, by release (generated) |
| 06-team-budget-hosting.md | Founder, investors | Team scenarios, timeline, hosting cost |
| 07-continuous-delivery.md | The whole team, CIO | A single version, feature flags and customer options, environments, zero-downtime deployments |
| 08-voice-vendors-and-architecture.md | Devs, product | Comparison of voice providers, architecture, costs |
| epics/ | Devs | 32 epics, 184 stories, each with a classic estimate and an estimate with AI: criteria, starter code, tips |
| starter/ | Devs | SQL migrations, Orféo seed, Fastify API, tests |
| issues/ | Product | CSV export and script to import as GitHub issues |

## Reading a story

Every story follows the same format:

```
### ORLA-0701 Create and duplicate a position
Priority: P0 · Release: R1 · Estimate: 5 d · Depends on: ORLA-0603, ORLA-0303
As a ..., I want ..., so that ...
Acceptance criteria
Starter code
Dev tips
```

- Identifier: ORLA-EESS, where EE is the epic number.
- Release: R0 Foundations, R1 Core HR and assistant, R2 Time off, payroll and first KPIs, R3 Recruiting and onboarding, R4 Performance and talent, R5 Compensation, R6 Analytics and proactivity, R7 Enterprise. Each release ships complete, usable modules.
- Priority within the release: P0 essential, P1 expected, P2 can slip, P3 later.
- Estimate: days of an experienced developer, tests and review included.

## Evolving the backlog

The epics/*.md files are the single source of truth. After any change:

```bash
python3 tools/build_backlog.py   # regenerates 05-prioritization.md and issues/, checks dependencies
```

The script rejects an unknown or circular dependency and flags a story that depends on a later release.

## Starting the code

```bash
cd starter
docker compose up -d db
PGHOST=localhost PGUSER=postgres PGPASSWORD=postgres ./db/run-tests.sh
cd apps/api && npm ci
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/orla_test npm test
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/orla_test npm run dev   # then http://localhost:3000/docs
```

The starter code proves the riskiest points before the rest is written: org chart as of a date with future hires and jobs to fill, manager derived from the position, proration across two salaries, cross-tenant benchmark from 5 companies upward, scope of an HRBP attached to a position, tenant isolation, effective-dated reorganization with simulation, events and signed webhooks, OpenAPI contract, assistant tools generated from the API, three-tier AI gateway with cost tracking.

## Sharing with developers

The simplest and most professional way:

1. This folder lives in the product's private Git repository. Inviting each developer to the repository (Settings, Collaborators) is enough for them to get everything: documents, code, history.
2. Stories become GitHub issues with labels (epic, release, priority, estimate) and one milestone per release:
   ```bash
   ./issues/import-github.sh sebastien30900/vela-hris            # dry run
   ./issues/import-github.sh sebastien30900/vela-hris --apply    # creation
   ```
3. A GitHub Project (free) in board view, with To do, In progress, In review and Done columns, grouped by milestone: in the repository's Projects tab, New project, Board, then add the issues with the filter `is:issue label:release:R0`.
4. For a contractor or an agency without GitHub access, issues/issues.csv can be imported into Jira, Linear or a spreadsheet.

When real development starts, the starter code moves to a repository dedicated to the product (vela-platform for example), and this backlog follows it.
