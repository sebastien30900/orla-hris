# API and integrations

Golden rule: anything the Vela interface does, a third-party service can do through the API, with the same checks. There is no hidden "internal" API.

## Conventions

| Topic | Convention |
|---|---|
| Style | Resource-oriented REST, JSON, versioned /v1 paths. Fields in camelCase. |
| Contract | OpenAPI 3.1 generated from the zod schemas, published at /openapi.json, interactive documentation at /docs. The contract is a deliverable: it is exported in CI and any breaking change fails the PR. |
| Effective dates | Every read accepts asOf=YYYY-MM-DD (default: today). Every business write carries effectiveDate and reason. Dates are calendar dates, never timestamps. |
| History | GET /v1/{resource}/{id}/history returns all versions. |
| Simulation | Every write accepts dryRun=true and returns the impact without writing anything. This is what feeds the assistant's confirmation cards and the "show the impact before approving" screens. |
| Pagination | Cursor based (limit, cursor, nextCursor). No offset on large lists. |
| Filters | Explicit, documented parameters (orgUnitId, legalEntityId, managerId, depth for N-n). |
| Errors | RFC 9457 application/problem+json, with a stable type (forbidden, overlap, position-occupied, future-versions, needs-approval). |
| Idempotency | Idempotency-Key header on POSTs: the same call replayed does not create a duplicate. |
| Concurrency | ETag and If-Match on record updates. |
| Limits | Quotas per API client, standard RateLimit headers. |
| Authentication | Users: OIDC. Services: OAuth2 client credentials with scopes (people:read, positions:write...). Revocable keys, secret rotation. |
| Permissions | Scopes limit what an API client can call; the scope of the service position limits whom it sees, as for a human. |

## Events and webhooks

Every business write emits a typed event, published by the outbox. Initial catalog:

| Event | When |
|---|---|
| employee.hired, employee.rehired | Hire, rehire (including in another country) |
| employee.job_changed | Internal move, promotion, change of position |
| employee.personal_changed | Address, family status |
| employee.bank_changed | Change of bank details (without the data in clear text) |
| employee.compensation_changed | New version of a compensation component |
| employee.terminated | Departure, with date and reason |
| position.created, position.changed, position.closed | Position lifecycle |
| org_unit.changed | Reorganization, department merger |
| absence.requested, absence.approved, absence.cancelled | Time off |
| candidate.hired | End of recruiting, triggers onboarding |

Delivery format: signed JSON POST following the Standard Webhooks specification (webhook-id, webhook-timestamp, webhook-signature headers). At least once delivery, deduplication by webhook-id, retries with exponential backoff, a failure queue the HRIS Admin can browse and replay. Every event carries effectiveDate: a change effective March 1 entered on February 10 is announced on February 10 with its effective date.

## Planned integrations

| Integration | Approach |
|---|---|
| Payroll (Silae, ADP, Sage, UK payroll) | Export builder: field selection, simple transformations (concatenation, code mapping, date format), triggered by event or on a schedule, CSV drop on SFTP or API call. Checked by Vela before each send. |
| SSO and directory | OIDC and SAML through the identity provider; SCIM in the enterprise release. |
| Calendar and email | Google Workspace and Microsoft 365 for interview slots and emails. |
| Job multiposting | Connectors to job boards, through an aggregator at first. |
| Electronic signature | European provider (Yousign or equivalent). |
| BI and data warehouse | Incremental export of effective-dated data and events, or reading through the API. |

## Why it is a selling point

For a CIO, the documented public API, signed webhooks and versioned OpenAPI contract are proof that Vela will not become a silo. For a CFO, the AI-checked payroll export reduces payroll errors. For an enterprise account, the same contract makes it possible to plug Vela into an existing ecosystem (Workday or SuccessFactors for part of the group, for example).
