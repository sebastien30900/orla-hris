// Plateforme ouverte : API REST documentée et export complet des données, réglés dans Administration > Intégrations.
export type ApiKey = { id: string; name: string; scope: 'lecture' | 'ecriture'; created: string; last4: string };
export type ApiCfg = { keys: ApiKey[]; webhooks: boolean };
export const DEFAULT_API: ApiCfg = {
  keys: [{ id: 'k1', name: 'Entrepôt de données (Snowflake)', scope: 'lecture', created: '2026-09-14', last4: '7Q2F' }],
  webhooks: true,
};
/** Domaines exposés par l'API : chaque donnée stockée dans Orla est lisible, et l'API applique les droits de la clé. */
export const API_DOMAINS: [string, string, string, string, string][] = [
  ['/v1/people', 'Personnes', 'People', 'Profils, contrats, historique daté', 'Profiles, contracts, dated history'],
  ['/v1/positions', 'Positions et organisation', 'Positions and organisation', 'Positions, rattachements, départements, centres de coût', 'Positions, reporting lines, departments, cost centres'],
  ['/v1/compensation', 'Rémunération', 'Compensation', 'Salaires, bandes, augmentations, bonus', 'Salaries, bands, raises, bonuses'],
  ['/v1/time-off', 'Absences', 'Time off', 'Demandes, compteurs, calendrier', 'Requests, balances, calendar'],
  ['/v1/recruiting', 'Recrutement', 'Recruiting', 'Postes, candidats, étapes, offres', 'Jobs, candidates, stages, offers'],
  ['/v1/forms', 'Formulaires et objectifs', 'Forms and goals', 'Évaluations, objectifs, enquêtes (agrégées si anonymes)', 'Reviews, goals, surveys (aggregated when anonymous)'],
  ['/v1/learning', 'Formation', 'Learning', 'Catalogue, inscriptions, réalisations', 'Catalogue, enrolments, completions'],
  ['/v1/reports', 'Reporting', 'Reporting', 'Indicateurs calculés avec les mêmes formules que l’écran', 'Indicators computed with the same formulas as on screen'],
];
const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newLast4 = (seed: number) => Array.from({ length: 4 }, (_, i) => A[(seed * (i + 7) * 31) % A.length]).join('');
