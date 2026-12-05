# E29 Moving upmarket to enterprise accounts

Release: R7. What lets us move from SMBs to mid-market and enterprise accounts, up against Workday and SuccessFactors, without losing simplicity.

### ORLA-2901 SCIM provisioning
Priority: P1 · Release: R7 · Estimate: 5 d · Depends on: ORLA-0204

As a CIO, I want accounts to be created and deactivated automatically from my directory, or Orla to feed the directory (Orla as the HR source of truth).

Acceptance criteria
- SCIM 2.0 server (Users, Groups) and, in the other direction, a SCIM client to Entra ID or Okta.

Starter code
```ts
app.get('/scim/v2/Users', { schema: { hide: true } }, async (req) => toScimList(await listUsers(req.ctx, req.query)));
```

Dev tips
- Test with the SCIM validators provided by directory vendors.

### ORLA-2902 Dedicated database per tenant
Priority: P1 · Release: R7 · Estimate: 5 d · Depends on: ORLA-0201

As an enterprise account, I want my data in a dedicated database, with my own backups and maintenance windows.

Acceptance criteria
- Connection routing per tenant (one pool per database), same migrations, same code, RLS kept.

Starter code
```ts
const pools = new Map<string, pg.Pool>();
export const poolFor = (tenant: Tenant) => pools.get(tenant.dbKey) ?? createPool(tenant.dbKey);
```

Dev tips
- Migrations then have to be applied database by database: a tool that rolls out migrations in waves.

### ORLA-2903 SecNumCloud-qualified environment and hosted AI
Priority: P1 · Release: R7 · Estimate: 20 d · Depends on: ORLA-0003, ORLA-1105, ORLA-2902

As a public sector or sensitive customer, I want Orla hosted in a SecNumCloud (French sovereign cloud qualification) environment, AI included.

Acceptance criteria
- OpenTofu modules deployed at a qualified hosting provider, with no dependency on any service outside the perimeter (email, observability, AI).
- Open weights model hosted within the same perimeter, plugged in as a gateway provider; evaluation suite passed.
- Orla security file (risk analysis, information security policy, procedures) ready for the customer's audit.

Starter code
```hcl
module "orla" { source = "../modules/stack"  provider_profile = "secnumcloud"  ai_provider = "selfhosted"  mail_provider = "selfhosted" }
```

Dev tips
- Check the list of qualified offerings published by ANSSI (French national cybersecurity agency) and which managed services they actually provide (database, Kubernetes, GPU).
- Price this tier separately: it must be sold at a price that funds it.

### ORLA-2904 Additional sandboxes and advanced masking
Priority: P2 · Release: R7 · Estimate: 6 d · Depends on: ORLA-3009, ORLA-3010

As the HRIS Admin of an enterprise account, I want more environments than the standard three (one per project or integrator) and masking rules that I define myself.

Acceptance criteria
- Up to 5 extra sandboxes, each refreshed from production settings and either synthetic data (ORLA-3011) or masked production data.
- Masking rules per field chosen by the customer (names, addresses, IBANs, salaries with added noise), separate access.

Starter code
```sql
update orla.person set given_name = fake_first(id), family_name = fake_last(id), work_email = id || '@sandbox.example', birth_date = null;
```

Dev tips
- Deterministic anonymization to keep consistency across tables.
- The standard production, pre-production and test trio is in E30 (ORLA-3009) and included in every plan.

### ORLA-2905 ISO 27001 certification
Priority: P1 · Release: R7 · Estimate: 10 d · Depends on: ORLA-0507, ORLA-0006

As a software vendor, I want ISO 27001 certification, which most CIOs expect.

Acceptance criteria
- Information security management system in place, certification audit passed; the dev share covers technical evidence (access, logging, backups, reviews).

Starter code
```md
docs/security/controls.md: mapping of Annex A controls to evidence (CI links, dashboards, procedures)
```

Dev tips
- Starting evidence collection from release R0 costs far less than doing it at the end.

### ORLA-2906 Additional countries
Priority: P2 · Release: R7 · Estimate: 5 d · Depends on: ORLA-1601

As a European customer, I want to open a new country (Spain, Germany) by loading its rules template.

Acceptance criteria
- Country template: time off, public holidays, sub-reasons, legal notices, address and identifier formats; reviewed by a local lawyer.

Starter code
```yaml
# templates/countries/ES.yaml
absenceTypes: [ { code: VAC, label: { en: Holidays, es: Vacaciones }, unit: day, accrual: { perYear: 22 } } ]
```

Dev tips
- Estimate per country; prioritize based on signed customers.

### ORLA-2907 Export to a data warehouse
Priority: P2 · Release: R7 · Estimate: 5 d · Depends on: ORLA-0304, ORLA-2701

As a CIO, I want to feed my data warehouse (BigQuery, Snowflake, Databricks) with Orla's effective-dated data and events.

Acceptance criteria
- Daily incremental export in Parquet to the customer's object storage, documented schema, service account scopes respected.

Starter code
```ts
// nightly job: versions changed since the last export -> Parquet files partitioned by table and date
```

Dev tips
- Never export encrypted data in clear text.
