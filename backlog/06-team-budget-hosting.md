# Team, timeline and hosting cost

The amounts below are orders of magnitude for decision making, to be checked against the hosting providers' calculators and quotes at launch time.

## Estimation assumptions

- Backlog estimates are in development days of an experienced developer, tests and review included.
- A developer delivers about 15 days of estimate per month (the rest goes to meetings, support and the unexpected).
- The backlog total and its breakdown by release are computed automatically in 05-prioritization.md.

## Three team scenarios

| Scenario | Team | Monthly capacity | Recommended use |
|---|---|---|---|
| A, kickoff | 1 senior full stack lead and 1 full stack developer, Sébastien as product owner, a freelance designer a few days per month | about 30 days | Validate the core and time off with a first pilot customer |
| B, product | 1 lead, 3 full stack developers (one of them mobile front end oriented), 1 AI and data oriented developer, 1 half-time designer, 1 half-time QA | about 70 days | Cover the full suite in 18 to 24 months |
| C, acceleration | Scenario B plus a second team of 3 developers and an SRE | about 120 days | Target enterprise accounts and SecNumCloud (French sovereign cloud qualification) in parallel |

The timeline for each scenario is given in 05-prioritization.md. Recommendation: start with A during releases R0 and R1, with a CTO or tech lead as the first hire, then move to B as soon as the first customer signs. An agency can speed up the front end, but the data model, security and the AI gateway must stay in house: they are the company's value.

Indicative cost of an experienced developer in France: 55 to 75 k€ gross per year as an employee, about 6 to 9 k€ per month fully loaded; 500 to 700 € per day as a freelancer.

## Hosting cost

French hosting provider, Paris region, infrastructure as code.

| Item | Kickoff (pilot, 1 to 3 customers) | Growth (20 customers, 6,000 employees) |
|---|---|---|
| Managed high-availability PostgreSQL database and backups | 150 to 300 € | 600 to 1,200 € |
| API, worker and front end containers (2 to 3 nodes, then more) | 150 to 300 € | 600 to 1,500 € |
| Object storage (documents, exports), load balancer, secrets, DNS | 30 to 80 € | 150 to 300 € |
| Acceptance testing environment (staging) | 150 to 250 € | 300 to 500 € |
| Observability (traces, errors, logs) | 50 to 150 € | 300 to 600 € |
| Transactional email, SMS | 20 to 50 € | 100 to 300 € |
| Infrastructure subtotal | 550 to 1,100 € per month | 2,000 to 4,400 € per month |
| AI (see 04-ai-and-voice.md), about 0.50 € per employee | 150 to 500 € | 3,000 € |
| Voice (transcription) | less than 100 € | 300 to 800 € |
| Total | 0.8 to 1.7 k€ per month | 5.5 to 8 k€ per month |

Team tools on top: GitHub, Sentry, design tool, about 30 to 60 € per developer per month.

How to read this: for 6,000 employees billed 10 € per month, monthly revenue is 60 k€ and full hosting, AI included, is about 10 to 13 % of it. The target gross margin for a SaaS (75 to 85 %) is reachable, provided AI routing and a shared database for SMEs are kept.

SecNumCloud surcharge: expect 1.5 to 3 times the price of standard hosting for the qualified environment, plus hosting a dedicated AI model (GPU), which means a step of several thousand euros per month. Reserve it for customers who require it, at a suitable price. The hosting provider's audit is not enough: Orla will also have to document its own security (ISO 27001 recommended first, as most CIOs ask for it).
