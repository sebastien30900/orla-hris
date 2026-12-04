# Data model

Vela is first and foremost a system of record. If the model is right, everything else (org chart, permissions, payroll, reporting, AI) becomes simple. The corresponding migrations are in starter/db/migrations and are tested (starter/db/tests/core.sql).

## Rules common to all tables

1. Every business table carries tenant_id. PostgreSQL Row Level Security automatically filters on the current tenant, set by the API at the start of the transaction. A missing filter in the code cannot expose another tenant's data.
2. HR objects have a stable identity (position, person, employment, org_unit) and effective-dated version tables (*_version) with valid_from inclusive and valid_to exclusive ('infinity' for the current version). An exclusion constraint forbids two overlapping versions.
3. Every write is logged in audit_log with the actor (user, API client, or assistant acting for a user) and the AI conversation if any.
4. Every business write emits an event in outbox_event, in the same transaction.
5. Visible labels are translated (jsonb {"en": ..., "fr": ...}). Codes (POS-0421, G10, ORF-FR) are stable and used for exchanges with payroll.
6. Sensitive data (IBAN, social security number) is encrypted by the application with a KMS-managed key; the database only sees ciphertext and the last 4 characters.

## Main objects

| Object | Role | Effective-dated |
|---|---|---|
| tenant | A customer (Orféo). Global settings, data region, industry, headcount band, benchmark consent. | no |
| legal_entity | Legal entity and country (Orféo SAS in France, Orfeo Ltd in the United Kingdom). Carries the currency. | no |
| location, cost_center | Sites and cost centers. | no |
| org_unit / org_unit_version | Division, department and team tree. Merging Marketing and Branding is a new version. | yes |
| job_family, job_profile, grade | Job architecture. The grade level triggers CEO approval. | no |
| pay_range | Pay ranges by grade and country. | yes |
| position / position_version | A seat. Carries the department, the grade, the parent position (reporting line), the HRBP (through their position), and the Leadership and To be hired flags. | yes |
| person | The individual, unique over time, even if they leave and come back in another country. | no |
| person_personal_version | Address, family status. A move is a version. | yes |
| person_sensitive | IBAN, national number, encrypted. A change of bank is a version. | yes |
| employment | A contract with a legal entity. A rehire in the United Kingdom creates a new employment for the same person. | bounds |
| assignment_version | Who holds which position, when, and at what working time. | yes |
| compensation_version | Compensation component by component (base, target variable, bonuses). | yes |
| hr_event | The reason for a change: hire, internal move, promotion, departure, with a configurable sub-reason and an approval status. | effective date |
| talent_flag | High potential, key people, flight risk. Restricted to HR. | yes |
| role, role_permission, role_grant, grant_scope, access_exception | Security, see below. | yes |
| action_item | Everything waiting on someone: approvals, forms, tasks. | no |
| ai_usage, ai_budget | AI usage per tenant. | no |
| outbox_event, webhook_subscription, webhook_delivery, api_client, idempotency_key | Integration platform. | no |

## The four queries that prove the model

They exist as tested SQL functions.

- vela.org_chart(date): the org chart at a date, with vacant positions, jobs to fill and future hires (Leïla visible on her seat before her first day).
- vela.manager_of(contract, date): the manager is derived from the parent position; if it is vacant, it goes up one level.
- vela.prorata(contract, component, from, to): a bonus computed over two successive salaries in the year.
- vela.visible_people(user, permission, date): who the user can see for a given permission. The API, reporting and the assistant all go through it.

## Security: three layers

1. Role: a freely named set of permissions ("HRBP", "Training manager"). Permissions use the format module.action.subset, for example people.read, people.personal.read, compensation.read, positions.write, absences.approve. A short permission covers its subsets (people covers people.read).
2. Assignment and scope: a role is assigned to a position (normal case) or, as an exception, to a person. The scope is carried by the assignment: the hierarchy under the holder's position (default), the hierarchy under another position (an HRBP attached to a director's line), org units, legal entities, or everything. A maximum depth can be set, which gives the manager N-n filter (n levels down) in reports. When Inès leaves her HRBP position, her replacement inherits everything.
3. Exceptions per person and per module: grant or revoke, on a target person or on the whole scope, effective-dated and with a reason.

Fixed rules on top of configuration: compensation is never visible to a manager without explicit permission, no KPI is shown below 5 people, nothing salary related below 10.

## Cross-tenant benchmark

benchmark.contribution receives the aggregated KPIs of each tenant that has given consent (under its own RLS). benchmark.peer_stat holds quartiles by industry and headcount band, with no tenant identifier, published only from 5 companies upward. Only the aggregation job, with a dedicated role, reads contributions from several tenants. Only ratios and percentages listed in benchmark.comparable_kpi can be contributed, never raw numbers. benchmark.peers() returns, for the current tenant, the finest comparison that reaches 5 companies (sector and size, then sector, then size, then all) and the level used, so that a wider comparison is always stated. Tested in starter/db/tests/benchmark.sql.

## Multiple countries

The country is carried by the contract's legal entity and by the site. Local rules (time off types, public holidays, remote work cap, professional pathway interview (French legal requirement) in France, gender pay gap in the United Kingdom) are per-country settings, prefilled from templates. Adding a country means adding a legal entity and loading that country's rule template.

## Custom fields

Each main object accepts custom fields declared by the customer (type, labels, visibility by permission), stored as jsonb in the effective-dated version and validated by a generated schema. They automatically appear in the API, exports and reporting.
