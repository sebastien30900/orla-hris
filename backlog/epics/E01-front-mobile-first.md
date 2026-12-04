# E01 Front mobile first et design system

Lot : R0 Fondations. Objectif : une application unique, installable sur téléphone, qui sert tous les profils y compris l'admin, en reprenant les écrans de la maquette.

### VELA-0101 Coque PWA, navigation et langues
Priorité : P0 · Lot : R0 · Estimation : 6 j · Dépend de : VELA-0001

En tant qu'utilisateur, je veux installer Vela sur mon téléphone et l'utiliser en anglais ou en français, afin d'y accéder partout.

Critères d'acceptation
- Application React et Vite installable (manifest, service worker), navigation par onglets sur mobile, barre latérale sur PC.
- Anglais par défaut, français en option, langue mémorisée par utilisateur ; dates et nombres formatés selon la langue.
- Le menu se construit à partir des permissions de l'utilisateur, pas d'un rôle codé en dur.

Début de code
```tsx
// apps/web/src/nav.ts : chaque entrée déclare la permission qui la rend visible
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

Conseils dev
- Reprendre le dictionnaire src/i18n/en.json de la maquette comme point de départ des clés.
- Routage avec TanStack Router (typé) ; pas de rendu serveur, inutile pour une application connectée.

### VELA-0102 Design system repris de la maquette
Priorité : P0 · Lot : R0 · Estimation : 10 j · Dépend de : VELA-0101

En tant que designer et développeur, je veux une bibliothèque de composants documentée (cartes, listes, portlets, carte de confirmation, organigramme), afin que tous les modules aient la même sobriété.

Critères d'acceptation
- Jetons de design (couleurs, espacements, typographie) extraits de styles.css de la maquette, palette par entité possible.
- Composants clés : Carte d'action, Portlet de profil, Liste filtrable, Carte de confirmation IA, Avatar cliquable vers le profil, Frise, Jauge.
- Catalogue Storybook, contrastes conformes RGAA AA.

Début de code
```tsx
// Carte de confirmation : affichée pour toute action proposée par Vela (dryRun)
export function ConfirmCard({ title, impact, onConfirm, onCancel }: {
  title: string; impact: string[]; onConfirm: () => void; onCancel: () => void }) {
  return (
    <section className="card confirm" role="dialog" aria-label={title}>
      <h3>{title}</h3>
      <ul>{impact.map((l) => <li key={l}>{l}</li>)}</ul>
      <div className="actions"><button onClick={onCancel}>Annuler</button>
        <button className="primary" onClick={onConfirm}>Confirmer</button></div>
    </section>
  );
}
```

Conseils dev
- Composants sans état métier ; le chargement des données reste dans les pages.
- Ne pas importer une bibliothèque complète (MUI) : quelques primitives accessibles (Radix) et le style maison suffisent et restent légers sur mobile.

### VELA-0103 Client API généré et gestion des erreurs
Priorité : P0 · Lot : R0 · Estimation : 3 j · Dépend de : VELA-0301

En tant que développeur front, je veux un client typé généré depuis le contrat OpenAPI, afin de ne jamais désynchroniser front et API.

Critères d'acceptation
- Client et types générés en CI depuis openapi.json (openapi-typescript et openapi-fetch).
- Les erreurs problem+json s'affichent de façon lisible et traduite, avec le type d'erreur stable.

Début de code
```ts
import createClient from 'openapi-fetch';
import type { paths } from '@vela/contracts/openapi';
export const api = createClient<paths>({ baseUrl: '/api' });
const { data, error } = await api.GET('/v1/org-chart', { params: { query: { asOf: '2026-12-04' } } });
if (error) toast(t(`errors.${error.type.split('/').pop()}`, { defaultValue: error.title }));
```

Conseils dev
- TanStack Query pour le cache ; clé de requête qui inclut asOf pour ne jamais mélanger deux dates.

### VELA-0104 Accessibilité et performance mobile
Priorité : P1 · Lot : R1 · Estimation : 5 j · Dépend de : VELA-0102

En tant que collaborateur sur un téléphone d'entrée de gamme, je veux un accueil affiché en moins de 2 secondes en 4G, et utilisable au lecteur d'écran.

Critères d'acceptation
- Budget de performance contrôlé en CI (Lighthouse mobile au dessus de 85).
- Audit RGAA des parcours principaux, corrections faites.

Début de code
```ts
// lighthouserc.json (extrait)
{ "ci": { "assert": { "assertions": { "categories:performance": ["error", { "minScore": 0.85 }],
                                      "categories:accessibility": ["error", { "minScore": 0.95 }] } } } }
```

Conseils dev
- Découper le bundle par module (import dynamique des pages Recrutement, Reporting...).
