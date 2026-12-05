# E33 Multi-entity configuration and harmonisation

Release: R5 Enterprise.

How the leaders do it (checked on 5 December 2026): Workday defines business processes at the top-level organisation and lets a company or country carry its own definition, with condition rules, set up by certified consultants. SAP SuccessFactors has country-specific fields and picklists, business rules by legal entity and several employer brands on the career site, configured across several tools. HiBob handles sites and entities with conditions in plain language, but most settings stay global. Lucca and Factorial attach policies to populations or entities and repeat them by hand. Orla keeps one setting decided at group level, and each country or brand only writes its gaps, visible and reversible, with the assistant doing the configuration.

Decisions by the product owner (5 December 2026): yes to brand as a cross-cutting axis, three visible states, locks with a margin, group templates, a notification catalogue, identity and vocabulary by brand, a harmonisation score, a gap radar, configuration by dialogue, "why does this rule apply to this person", search and living documentation. No to a mandatory reason on each gap, form blocks, country-specific campaign variants, delegated administration and guided acquisitions.

### ORLA-3301 Settings resolution engine (group, country, brand)
Priority: P1 · Release: R5 · Estimate: 6 d · Depends on: ORLA-0201, ORLA-1601

As an HRIS admin, I set a value once for the group and only write the gaps for a country or a brand; every screen, workflow and API call reads the resolved value for a person at a date.

Acceptance criteria
- Each setting declares the axes it can vary on (country, brand, none); an override on another axis is refused with the reason.
- Resolution order is fixed: group, then country, then brand. No priority to configure.
- `GET /settings/{key}/resolve?personId=&asOf=` returns the value and the chain that produced it.

Starter code
```sql
create table config.setting_value (id uuid primary key default gen_random_uuid(), tenant_id uuid not null default vela.current_tenant(),
  key text not null, level text not null check (level in ('group','country','brand')), scope_id text, value jsonb not null,
  lock text check (lock in ('full','margin')), margin numeric, valid_from date not null, valid_to date not null default 'infinity');
select vela.secure_tables('config');
```

### ORLA-3302 Locks with a margin, harmonisation score and gap radar
Priority: P1 · Release: R5 · Estimate: 5 d · Depends on: ORLA-3301

As a group HR director, I lock what must be common, leave a bounded margin on the rest, and see a score with the gaps worth reviewing. Gaps required by law, brand identity and gaps inside the margin do not lower the score.

### ORLA-3303 Group templates with local variants
Priority: P2 · Release: R5 · Estimate: 5 d · Depends on: ORLA-3301

As an HRIS admin, I publish a new version of a template (form, email, workflow, campaign); it flows to every variant nobody changed, and owners of a local version are notified instead of overwritten.

### ORLA-3304 Notification catalogue translated by the assistant
Priority: P2 · Release: R5 · Estimate: 4 d · Depends on: ORLA-1301

A notification is defined at group level and translated by the assistant into the tenant's languages; a country admin can adjust the text; employees only switch notifications on or off by module.

### ORLA-3305 Brand identity and vocabulary
Priority: P2 · Release: R5 · Estimate: 4 d · Depends on: ORLA-3301

Each brand carries a palette checked for AA contrast, a signature and renamed product terms, applied to the app, emails, careers site, offer letters and the assistant's answers.
