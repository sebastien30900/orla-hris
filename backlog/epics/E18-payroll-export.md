# E18 Payroll export and integrations

Release: R2. Vela does not run payroll, it feeds payroll without errors. Delivered together with time off, because a customer cannot use time off without sending it to payroll.

### VELA-1801 Export builder with transformations
Priority: P0 · Release: R2 · Estimate: 8 d · Depends on: VELA-0304, VELA-0905

As an HRIS Admin, I build an export for my payroll software: I choose the fields, define simple transformations (concatenation, code mapping, date format, amount), and see a preview on real data.

Acceptance criteria
- Versioned declarative definition (source, fields, transformations, CSV or JSON format, separator, encoding).
- Ready-made templates for common payroll software in France and the United Kingdom, to be adapted.
- Suggested by Vela from a sample of the expected file ("here is the format my provider wants").

Starter code
```ts
const Transform = z.discriminatedUnion('op', [
  z.object({ op: z.literal('concat'), fields: z.array(z.string()), sep: z.string().default(' ') }),
  z.object({ op: z.literal('map'), field: z.string(), table: z.record(z.string(), z.string()), default: z.string().optional() }),
  z.object({ op: z.literal('date'), field: z.string(), format: z.string() }),           // e.g. DD/MM/YYYY
  z.object({ op: z.literal('amount'), field: z.string(), decimals: z.number(), decimalSep: z.enum(['.', ',']) }),
]);
const ExportDef = z.object({ name: z.string(), source: z.enum(['employees','absences','changes']),
  columns: z.array(z.object({ header: z.string(), from: z.union([z.string(), Transform]) })), format: z.enum(['csv','json']) });
```

Dev tips
- A pure, unit-tested transformation engine with no database access: it takes rows in and returns rows.

### VELA-1802 Delivery by SFTP or API, scheduled or event-driven
Priority: P0 · Release: R2 · Estimate: 4 d · Depends on: VELA-1801, VELA-0007

As an HRIS Admin, I schedule the monthly export (on the 20th at 6 pm) or a delivery on every change, to the provider's SFTP server or API.

Acceptance criteria
- Key-based SFTP connections, secrets in the secrets manager; delivery history with the archived file.
- Delta mode (changes since the last delivery, by effective date) and full mode.

Starter code
```ts
import SftpClient from 'ssh2-sftp-client';
const sftp = new SftpClient(); await sftp.connect({ host, username, privateKey });
await sftp.put(Buffer.from(csv, 'utf8'), `/in/vela_${period}.csv`); await sftp.end();
```

Dev tips
- Integrations are simulated in the mockup; here, provide a test SFTP server in docker compose.

### VELA-1803 Vela check before each export
Priority: P1 · Release: R2 · Estimate: 4 d · Depends on: VELA-1801, VELA-1101

As a payroll administrator, I want Vela to review the export before delivery and flag likely anomalies (salary that doubles, IBAN changed the day before, unapproved time off, new hire without a contract).

Acceptance criteria
- Deterministic rules first, then a summary of discrepancies by the standard tier; delivery blocked or confirmed depending on the option.

Starter code
```sql
select e.employment_id from export_lines e join previous_export p using (employment_id)
where e.base_salary > p.base_salary * 1.3; -- increase of more than 30%: to be checked
```

Dev tips
- The AI explains, the rules decide: no row is blocked based only on a hunch from the model.

### VELA-1804 Monthly payroll variables
Priority: P0 · Release: R2 · Estimate: 4 d · Depends on: VELA-1703, VELA-1801

As a payroll administrator, I want the month's approved time off and contract changes, in my software's format, at the cut-off date.

Acceptance criteria
- Configurable payroll period, time off spanning two months split by month, adjustments for changes made after the cut-off.

Starter code
```sql
select employment_id, type_code, greatest(start_date, :month_start) as d1, least(end_date, :month_end) as d2
from absence.absence where status = 'approved' and daterange(start_date, end_date, '[]') && daterange(:month_start, :month_end, '[]');
```

Dev tips
- Time off approved after the cut-off goes out as an adjustment the following month, with a flag.
