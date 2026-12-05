# E05 GDPR, security and audit

Release: R0 then R1. Goal: pass a CIO's security questionnaire and a CHRO's GDPR audit with no surprises.

### ORLA-0501 Searchable audit log
Priority: P0 · Release: R0 · Estimate: 4 d · Depends on: ORLA-0203

As a CHRO, I want to know who changed a piece of data, when, through which channel (screen, API, assistant) and what the previous value was.

Acceptance criteria
- Generic audit trigger on all business tables (already in place), actor and AI conversation filled in.
- Every write, delete, settings change and data export is logged, in every customer environment (production, pre-production, test), with the environment stored on each row.
- The actor says who really acted: a person by hand, a person with Orla (the person who asked and approved the confirmation card, plus the conversation id), Orla on its own (proactive rule, reminder), an API key, or a scheduled job.
- History tab on the profile and the position; export for an auditor.
- The log cannot be modified by the application (insert only).

Starter code
```sql
revoke update, delete on orla.audit_log from orla_app;
select at, actor->>'type' as channel, action, before->'title' as title_before, after->'title' as title_after
from orla.audit_log where entity = 'position_version' and after->>'position_id' = :id order by at;
```

Dev tips
- Partition audit_log by month as volume grows; configurable retention period.

### ORLA-0515 Audit log console for the HRIS admin
Priority: P0 · Release: R1 · Estimate: 4 d · Depends on: ORLA-0501, ORLA-1102

As an HRIS Admin, I want to search the audit log myself, without asking support, and ask Orla "who changed the G9 band?" or "what did Orla do this week?".

Acceptance criteria
- Administration > Audit log: one line per action (type, object, author, with Orla or not, date and time, environment), details on demand with values before and after, the source (desktop, mobile, voice, API key, import) and the sub-actions of an Orla action.
- Filters: free text (person, field, setting), action type (create, update, delete, settings, export), author (people, Orla, API and jobs), environment, period. CSV export, which is itself logged.
- Readable by the HRIS Admin and the CHRO only; a value the reader is not allowed to see (salary, health) is masked in the log too.
- Orla tools audit.search and audit.explain answer in plain words, open the console already filtered, and never return more than the reader's rights allow.
- Mockup: Administration > Audit log, test/envaudit.js.

Starter code
```sql
create view orla.audit_feed as
select a.id, a.at, a.actor->>'type' as via, a.actor->>'person_id' as author, a.actor->>'conversation_id' as conversation,
       a.env, a.action, a.entity, a.entity_id, orla.mask_for_reader(a.entity, a.before) as before, orla.mask_for_reader(a.entity, a.after) as after
from orla.audit_log a
where orla.has_permission('audit.read');
```

Dev tips
- Translate table names and JSON keys into business labels with the same field dictionary as the OpenAPI docs, so that the console and the API speak the same language.
- Keyset pagination on (at, id): the log grows fast and offset pagination becomes slow.

### ORLA-0516 Tamper-evident audit log and long retention
Priority: P1 · Release: R2 · Estimate: 3 d · Depends on: ORLA-0501, ORLA-0503

As a CIO, I want proof that nobody, not even an Orla administrator, can change or erase a line of the audit log without it being visible.

Acceptance criteria
- Each line carries the hash of the previous line of the same tenant (hash chain); a daily job checks the chain and alerts on any break.
- The daily chain head is copied to write-once storage (object lock) outside the main database.
- Retention period set per tenant (10 years by default for HR records, shorter for exports and reads), purge through ORLA-0503 that keeps the chain verifiable.
- A verification endpoint gives an auditor the proof for a period.

Starter code
```sql
alter table orla.audit_log add column prev_hash bytea, add column row_hash bytea;
-- in the trigger, under an advisory lock per tenant:
new.row_hash := digest(coalesce(prev.row_hash, '') || convert_to(new.at::text || new.actor::text || coalesce(new.before::text, '') || coalesce(new.after::text, ''), 'utf8'), 'sha256');
```

Dev tips
- Hash in the same transaction as the write, with a per tenant advisory lock, to keep the chain ordered without a global bottleneck.
- Do not put the hash computation in the application: the database trigger is the only path that cannot be bypassed.

### ORLA-0502 Encryption of sensitive data
Priority: P0 · Release: R1 · Estimate: 4 d · Depends on: ORLA-0003

As an employee, I want my IBAN and my social security number to be unreadable even to a database administrator.

Acceptance criteria
- Envelope encryption: one data key per tenant, encrypted by the host's KMS.
- Only the last 4 characters are readable without permission; decryption is traced.

Starter code
```ts
import { createCipheriv, randomBytes } from 'node:crypto';
export function seal(plain: string, dataKey: Buffer) {
  const iv = randomBytes(12); const c = createCipheriv('aes-256-gcm', dataKey, iv);
  const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]); // stored in person_sensitive.ciphertext
}
```

Dev tips
- Key rotation without mass rewriting: key_id stored with each value.

### ORLA-0503 Retention periods and purge
Priority: P1 · Release: R2 · Estimate: 5 d · Depends on: ORLA-0501

As the tenant's DPO (Data Protection Officer), I want retention periods per category (rejected candidates 2 years, payroll documents, data after departure) applied automatically.

Acceptance criteria
- Policy per category and country, prefilled according to CNIL (French data protection authority) and ICO recommendations, editable.
- Daily anonymization or deletion job, purge log.

Starter code
```ts
await boss.schedule('retention.apply', '0 3 * * *');
// candidates rejected more than 24 months ago without talent pool consent: anonymization
```

Dev tips
- Anonymize rather than delete when aggregated history (past headcount) must stay accurate.

### ORLA-0504 Data subject rights: access, export, rectification
Priority: P1 · Release: R2 · Estimate: 4 d · Depends on: ORLA-0802

As an employee, I want to download all my data and request a rectification.

Acceptance criteria
- JSON and PDF export of all the person's data, including history and conversations with Orla.
- A rectification request creates an action item for HR.

Starter code
```ts
app.get('/v1/me/export', { schema: { operationId: 'exportMyData' } }, async (req) => buildSubjectExport(req.ctx));
```

Dev tips
- Generate the export as a background job and send a temporary link.

### ORLA-0505 Records of processing, subprocessors and contracts
Priority: P1 · Release: R1 · Estimate: 2 d · Depends on: none

As a tenant DPO, I want the record of processing activities, the list of subprocessors (host, AI providers, email) and a template DPA.

Acceptance criteria
- Documents published in a trust center, kept up to date with every new subprocessor.

Starter code
```md
docs/trust/subprocessors.md: name, purpose, country of processing, safeguards (DPA, standard contractual clauses)
```

Dev tips
- More a legal and product task than a dev one; dev provides the exact list of data flows.

### ORLA-0506 AI Act compliance for HR use cases
Priority: P1 · Release: R3 · Estimate: 4 d · Depends on: ORLA-1101

As a CHRO, I want to comply with the European AI regulation, which classifies recruiting and performance review as high-risk uses.

Acceptance criteria
- Technical documentation of AI uses, logging of proposals and decisions, mandatory human oversight on decisions (the AI proposes, a human approves).
- Candidates and employees informed about the use of AI; candidate scoring never decided by the AI alone.

Starter code
```sql
alter table orla.ai_usage add column decision_support boolean not null default false;
-- every proposal used for an HR decision is flagged and linked to the human decision
```

Dev tips
- Check the timeline for when the obligations apply at development time, it has changed.

### ORLA-0507 Penetration testing and hardening
Priority: P1 · Release: R2 · Estimate: 5 d · Depends on: ORLA-0305

As a CIO, I want the report of a recent penetration test by a third party.

Acceptance criteria
- Annual penetration test by a qualified provider (PASSI, French certified security auditor, preferably), fixes tracked.
- Security headers, strict CSP, scanned dependencies, secrets never in the repository.

Starter code
```ts
await app.register(import('@fastify/helmet'), { contentSecurityPolicy: { directives: { defaultSrc: ["'self'"] } } });
```

Dev tips
- Add automated cross-access tests (a user from A tries to read B) on every new route.

## E05 continued: passing CIO security reviews (request of Dec 4, 2026)

The goal is to answer a CIO security questionnaire (CAIQ, SIG Lite, ANSSI hygiene guide, client-specific grids) in days, not weeks, with evidence rather than promises.

### ORLA-0508 Secure development lifecycle
Priority: P0 · Release: R0 · Estimate: 3 d · Depends on: ORLA-0002

As a CIO, I want proof that every change to Orla goes through automated security checks.

Acceptance criteria
- On every pull request: static analysis (Semgrep), dependency scan with blocking on high severity (osv-scanner), secret scanning (gitleaks), container image scan (Trivy).
- SBOM (CycloneDX) generated and stored for every release; container images signed (cosign) and verified at deployment.
- Two-person review mandatory on main; branch protection; no direct production access without a ticket.

Starter code
```yaml
- run: npx @cyclonedx/cyclonedx-npm --output-file sbom.json
- uses: gitleaks/gitleaks-action@v2
- run: osv-scanner --lockfile=package-lock.json
```

Dev tips
- Keep the pipeline under 10 minutes or people will route around it. Run heavy scans nightly, light ones on every PR.

### ORLA-0509 Strong authentication and session policies
Priority: P0 · Release: R1 · Estimate: 3 d · Depends on: ORLA-0202

As an HRIS Admin, I want to enforce MFA, session length and IP restrictions per tenant.

Acceptance criteria
- MFA mandatory for HR, admin and API console roles (TOTP and passkeys), optional for employees unless the tenant enforces it.
- Session timeout, refresh token rotation, revocation of all sessions of a person in one click (and at departure).
- Optional IP allowlist for admin roles; login anomaly alerts (new country, impossible travel).

Dev tips
- Delegate to the identity provider (Keycloak or Zitadel) rather than coding MFA yourself; Orla only reads the acr claim and refuses sensitive routes without MFA.

### ORLA-0510 Security log export to the customer SIEM
Priority: P1 · Release: R2 · Estimate: 3 d · Depends on: ORLA-0501

As a CIO, I want Orla security events in my SIEM.

Acceptance criteria
- Sign-ins, permission changes, exports, API client usage and admin actions streamed in near real time (syslog over TLS, HTTPS push, or pull API), JSON format with stable schema.
- Tamper evidence: hash chain on the audit log, checked daily.

Starter code
```sql
alter table orla.audit_log add column prev_hash bytea, add column row_hash bytea;
-- row_hash = sha256(prev_hash || canonical json of the row), computed by the audit trigger
```

### ORLA-0511 Security trust center and questionnaire pack
Priority: P1 · Release: R2 · Estimate: 4 d · Depends on: ORLA-0505, ORLA-0507

As a salesperson, I want to send a CIO a complete security pack the same day.

Acceptance criteria
- Public trust page: hosting and subprocessors, certifications in progress, last pentest date, uptime history, security contact, vulnerability disclosure policy (security.txt).
- Private pack under NDA: architecture diagram, data flows, DPA, pre-filled CAIQ and SIG Lite, ANSSI hygiene self-assessment, business continuity summary, pentest executive summary.
- Orla itself drafts answers to a new questionnaire from the pack (with a human check before sending).

Dev tips
- Treat the pack like code: markdown in the repository, versioned, reviewed at each release.

### ORLA-0512 Reversibility plan and full data export
Priority: P0 · Release: R2 · Estimate: 4 d · Depends on: ORLA-0302, ORLA-0504

As a CIO, I want to be sure I can leave Orla with all my data, history included.

Acceptance criteria
- Full tenant export on demand: every table with effective-dated history, documents, audit log, in open formats (CSV plus JSON, documented schema), delivered on SFTP or signed download link.
- Contractual reversibility plan: timeline, formats, assistance, deletion certificate after the end of contract.
- The export is tested in CI against the seed so that a new table can never be forgotten.

Starter code
```sql
-- every table carrying tenant_id must appear in the export manifest; CI fails otherwise
select c.table_schema, c.table_name from information_schema.columns c
where c.column_name = 'tenant_id'
  and (c.table_schema || '.' || c.table_name) not in (select table_ref from orla.export_manifest);
```

### ORLA-0513 Customer-managed encryption keys
Priority: P2 · Release: R7 · Estimate: 6 d · Depends on: ORLA-0502, ORLA-2902

As a CIO of a large account, I want sensitive data encrypted with a key I control and can revoke.

Acceptance criteria
- Envelope encryption: a data key per tenant, wrapped by a key in the customer KMS (or an HSM at the hosting provider).
- Revoking the key makes the tenant data unreadable within 15 minutes; documented and tested.

### ORLA-0514 Vulnerability disclosure and bug bounty
Priority: P2 · Release: R4 · Estimate: 2 d · Depends on: ORLA-0511

As a CIO, I want to know that outside researchers can report flaws and are rewarded for it.

Acceptance criteria
- Disclosure policy and security.txt at launch; private bug bounty program on a European platform (YesWeHack) once the product has paying customers.
