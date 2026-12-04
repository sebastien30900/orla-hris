# E01 Mobile-first front end and design system

Release: R0 Foundations. Goal: a single app, installable on a phone, that serves every profile including admin, based on the screens of the mockup.

### VELA-0101 PWA shell, navigation and languages
Priority: P0 · Release: R0 · Estimate: 6 d · Depends on: VELA-0001

As a user, I want to install Vela on my phone and use it in English or French, so that I can access it anywhere.

Acceptance criteria
- Installable React and Vite app (manifest, service worker), tab navigation on mobile, sidebar on desktop.
- English by default, French as an option, language remembered per user; dates and numbers formatted according to the language.
- The menu is built from the user's permissions, not from a hard-coded role.

Starter code
```tsx
// apps/web/src/nav.ts: each entry declares the permission that makes it visible
export const NAV = [
  { path: '/', label: 'nav.home', perm: null },
  { path: '/team', label: 'nav.myTeam', perm: 'people.read' },
  { path: '/scope', label: 'nav.myScope', perm: 'scope.read' },
  { path: '/absences', label: 'nav.absences', perm: null },
  { path: '/admin', label: 'nav.admin', perm: 'admin' },
] as const;
export const visibleNav = (perms: Set<string>) =>
  NAV.filter((n) => !n.perm || [...perms].some((p) => p === n.perm || n.perm!.startsWith(p + '.')));
```

Dev tips
- Reuse the mockup's src/i18n/en.json dictionary as the starting point for keys.
- Routing with TanStack Router (typed); no server-side rendering, it is useless for a signed-in app.

### VELA-0102 Design system based on the mockup
Priority: P0 · Release: R0 · Estimate: 10 d · Depends on: VELA-0101

As a designer and developer, I want a documented component library (cards, lists, portlets, confirmation card, org chart), so that every module has the same understated look.

Acceptance criteria
- Design tokens (colors, spacing, typography) extracted from the mockup's styles.css, with a palette per entity possible.
- Key components: Action card, Profile portlet, Filterable list, AI confirmation card, Avatar linking to the profile, Timeline, Gauge.
- Storybook catalog, contrast compliant with RGAA (French accessibility standard) AA.

Starter code
```tsx
// Confirmation card: shown for every action proposed by Vela (dryRun)
export function ConfirmCard({ title, impact, onConfirm, onCancel }: {
  title: string; impact: string[]; onConfirm: () => void; onCancel: () => void }) {
  return (
    <section className="card confirm" role="dialog" aria-label={title}>
      <h3>{title}</h3>
      <ul>{impact.map((l) => <li key={l}>{l}</li>)}</ul>
      <div className="actions"><button onClick={onCancel}>Cancel</button>
        <button className="primary" onClick={onConfirm}>Confirm</button></div>
    </section>
  );
}
```

Dev tips
- Components hold no business state; data loading stays in the pages.
- Do not import a full library (MUI): a few accessible primitives (Radix) plus our own styling are enough and stay light on mobile.

### VELA-0103 Generated API client and error handling
Priority: P0 · Release: R0 · Estimate: 3 d · Depends on: VELA-0301

As a front-end developer, I want a typed client generated from the OpenAPI contract, so that the front end and the API never drift apart.

Acceptance criteria
- Client and types generated in CI from openapi.json (openapi-typescript and openapi-fetch).
- problem+json errors are displayed in a readable, translated way, with the stable error type.

Starter code
```ts
import createClient from 'openapi-fetch';
import type { paths } from '@vela/contracts/openapi';
export const api = createClient<paths>({ baseUrl: '/api' });
const { data, error } = await api.GET('/v1/org-chart', { params: { query: { asOf: '2026-12-04' } } });
if (error) toast(t(`errors.${error.type.split('/').pop()}`, { defaultValue: error.title }));
```

Dev tips
- TanStack Query for caching; a query key that includes asOf so two dates are never mixed.

### VELA-0104 Mobile accessibility and performance
Priority: P1 · Release: R1 · Estimate: 5 d · Depends on: VELA-0102

As an employee on an entry-level phone, I want the home page displayed in under 2 seconds on 4G, and usable with a screen reader.

Acceptance criteria
- Performance budget checked in CI (Lighthouse mobile above 85).
- RGAA audit of the main user journeys, fixes done.

Starter code
```ts
// lighthouserc.json (excerpt)
{ "ci": { "assert": { "assertions": { "categories:performance": ["error", { "minScore": 0.85 }],
                                      "categories:accessibility": ["error", { "minScore": 0.95 }] } } } }
```

Dev tips
- Split the bundle by module (dynamic import of the Recruiting, Reporting... pages).
