// Catalogue des indicateurs et graphiques du reporting : formule, unité, sens d'amélioration, rôles qui les voient.
// L'Admin SIRH peut modifier une formule, ajouter ses propres indicateurs et graphiques, et choisir qui voit quoi.
import { Row, DEPTS, SITES, COUNTRIES, CONTRACTS, GRADES } from './engine';
import { evalFormula, usesPay } from './formula';
import { LANG } from '../i18n';

export type RepRole = 'manager' | 'hrbp' | 'drh' | 'rh' | 'ceo';
export const REP_ROLES: [RepRole, string][] = [['manager', 'Manager'], ['hrbp', 'HRBP'], ['drh', 'DRH'], ['rh', 'Admin HRIS'], ['ceo', 'CEO']];
const ALL: RepRole[] = ['manager', 'hrbp', 'drh', 'rh', 'ceo'];
const PAYR: RepRole[] = ['hrbp', 'drh', 'rh', 'ceo'];

export type RepSec = 'msgs' | 'eff' | 'ret' | 'cmp' | 'abs' | 'rem' | 'eng' | 'perf';
export const REP_SECS: [RepSec, string][] = [
  ['msgs', 'Messages clés'], ['eff', 'Effectifs'], ['ret', 'Rétention'], ['cmp', 'Comparaison par département'], ['abs', 'Absences et formation'],
  ['rem', 'Rémunération et égalité'], ['eng', 'Engagement'], ['perf', 'Performance et bien-être'],
];
export type Unit = 'nb' | 'pct' | 'eur' | 'ans' | 'jours' | 'heures' | 'ratio';
export const UNITS: [Unit, string][] = [['nb', 'Nombre'], ['pct', 'Pourcentage'], ['eur', 'Euros'], ['ratio', 'Ratio'], ['ans', 'Années'], ['jours', 'Jours'], ['heures', 'Heures']];
export type Dim = 'departement' | 'site' | 'pays' | 'grade' | 'contrat' | 'genre';
export const DIMS: [Dim, string][] = [['departement', 'Département'], ['site', 'Site'], ['pays', 'Pays'], ['grade', 'Grade'], ['contrat', 'Contrat'], ['genre', 'Genre']];
export type Kind = 'kpi' | 'bars' | 'line' | 'fixed';

export interface Ind {
  id: string; label: string; sec: RepSec; kind: Kind; unit: Unit; good: 'up' | 'down' | 'none';
  /** Formule dans le langage du reporting. Absente pour un calcul fixe ou une source externe (enquête). */
  formula?: string;
  /** Pour un calcul fixe : ce qui est calculé, en clair. */
  how?: string;
  dim?: Dim; custom?: boolean; pay?: boolean; roles?: RepRole[];
}

const ATTR = (c = '') => `SORTIES(${c}) / ((EFFECTIF_DEBUT(${c}) + COMPTER(${c})) / 2) * 12 / MOIS_ECOULES()`;

/** Indicateurs fournis avec Orla, dans l'ordre de la page. */
export const BUILTIN: Ind[] = [
  { id: 'msgs', label: 'Messages clés', sec: 'msgs', kind: 'fixed', unit: 'nb', good: 'none', how: 'Rédigés par Orla à partir des indicateurs de la page, modifiables par la DRH et l’Admin HRIS.' },
  { id: 'hc', label: 'Effectif fin de mois', sec: 'eff', kind: 'kpi', unit: 'nb', good: 'up', formula: 'COMPTER()' },
  { id: 'women', label: 'Part de femmes', sec: 'eff', kind: 'kpi', unit: 'pct', good: 'none', formula: 'COMPTER(genre = "F") / COMPTER()' },
  { id: 'age', label: 'Âge moyen', sec: 'eff', kind: 'kpi', unit: 'ans', good: 'none', formula: 'MOYENNE(age)' },
  { id: 'sen', label: 'Ancienneté moyenne', sec: 'eff', kind: 'kpi', unit: 'ans', good: 'none', formula: 'MOYENNE(anciennete)' },
  { id: 'hcLine', label: 'Évolution de l’effectif', sec: 'eff', kind: 'line', unit: 'nb', good: 'up', formula: 'COMPTER()' },
  { id: 'flows', label: 'Entrées et sorties', sec: 'eff', kind: 'fixed', unit: 'nb', good: 'none', how: 'ENTREES() et SORTIES() mois par mois, sur 12 mois.' },
  { id: 'attr', label: 'Attrition annualisée', sec: 'ret', kind: 'kpi', unit: 'pct', good: 'down', formula: ATTR() },
  { id: 'vattr', label: 'Dont volontaire', sec: 'ret', kind: 'kpi', unit: 'pct', good: 'down', formula: `SORTIES(motif = "Démission") / ((EFFECTIF_DEBUT() + COMPTER()) / 2) * 12 / MOIS_ECOULES()` },
  { id: 'early', label: 'Turnover moins d’un an', sec: 'ret', kind: 'kpi', unit: 'pct', good: 'down', formula: ATTR('anciennete < 1') },
  { id: 'w10', label: 'Femmes en G10 et plus', sec: 'ret', kind: 'kpi', unit: 'pct', good: 'up', formula: 'COMPTER(genre = "F" ET grade >= 10) / COMPTER(grade >= 10)' },
  { id: 'attrDept', label: 'Attrition par département', sec: 'ret', kind: 'bars', unit: 'pct', good: 'down', dim: 'departement', formula: ATTR() },
  { id: 'deptTable', label: 'Tableau par département', sec: 'cmp', kind: 'fixed', unit: 'nb', good: 'none', how: 'Effectif, attrition, turnover moins d’un an, part de femmes, absentéisme et salariés formés, avec les formules ci-dessus, département par département.' },
  { id: 'absRate', label: 'Absentéisme maladie', sec: 'abs', kind: 'kpi', unit: 'pct', good: 'down', formula: 'SOMME_PERIODE(jours_absence) / SOMME_PERIODE(jours_ouvres)' },
  { id: 'absDays', label: 'Jours d’absence par personne', sec: 'abs', kind: 'kpi', unit: 'jours', good: 'down', formula: 'SOMME_PERIODE(jours_absence) / ((EFFECTIF_DEBUT() + COMPTER()) / 2)' },
  { id: 'trained', label: 'Salariés formés', sec: 'abs', kind: 'kpi', unit: 'pct', good: 'up', formula: 'COMPTER(forme = 1) / COMPTER()' },
  { id: 'hours', label: 'Heures de formation par personne', sec: 'abs', kind: 'kpi', unit: 'heures', good: 'up', formula: 'SOMME(heures_formation) / COMPTER()' },
  { id: 'absLine', label: 'Taux d’absentéisme mensuel', sec: 'abs', kind: 'fixed', unit: 'pct', good: 'down', how: 'Jours de maladie et d’accident du mois divisés par les jours ouvrés théoriques du mois, sur 12 mois.' },
  { id: 'mass', label: 'Masse salariale annuelle', sec: 'rem', kind: 'kpi', unit: 'eur', good: 'none', pay: true, formula: 'SOMME(salaire * etp; cdi_ou_cdd)' },
  { id: 'median', label: 'Salaire médian', sec: 'rem', kind: 'kpi', unit: 'eur', good: 'none', pay: true, formula: 'MEDIANE(salaire; cdi_ou_cdd)' },
  { id: 'compa', label: 'Compa-ratio moyen', sec: 'rem', kind: 'kpi', unit: 'ratio', good: 'none', pay: true, formula: 'MOYENNE(compa; cdi_ou_cdd)' },
  { id: 'incAvg', label: 'Augmentation moyenne', sec: 'rem', kind: 'kpi', unit: 'pct', good: 'none', pay: true, formula: 'SOMME(salaire_avant * augmentation; eligible = 1) / SOMME(salaire_avant; eligible = 1)' },
  { id: 'below', label: 'Sous le minimum de bande', sec: 'rem', kind: 'kpi', unit: 'nb', good: 'down', pay: true, formula: 'COMPTER(cdi_ou_cdd ET salaire < min_bande)' },
  { id: 'promo', label: 'Taux de promotion', sec: 'rem', kind: 'kpi', unit: 'pct', good: 'none', pay: true, formula: 'COMPTER(promu = 1) / COMPTER(eligible = 1)' },
  { id: 'gap', label: 'Écart femmes hommes à grade égal', sec: 'rem', kind: 'kpi', unit: 'pct', good: 'down', pay: true, formula: 'ECART_FH(salaire; grade; cdi_ou_cdd)' },
  { id: 'incW', label: 'Augmentation des femmes', sec: 'rem', kind: 'kpi', unit: 'pct', good: 'none', pay: true, formula: 'MOYENNE(augmentation; eligible = 1 ET promu = 0 ET genre = "F")' },
  { id: 'bands', label: 'Salaires par grade et bandes', sec: 'rem', kind: 'fixed', unit: 'eur', good: 'none', pay: true, how: 'Pour chaque grade en France : bande minimum à maximum, 1er quartile, médiane et 3e quartile des salaires (5 personnes au moins).' },
  { id: 'compaHist', label: 'Répartition du compa-ratio', sec: 'rem', kind: 'fixed', unit: 'nb', good: 'none', pay: true, how: 'Nombre de personnes par tranche de compa-ratio (salaire divisé par le milieu de bande).' },
  { id: 'incPerf', label: 'Augmentation par note de performance', sec: 'rem', kind: 'fixed', unit: 'pct', good: 'none', pay: true, how: 'Augmentation moyenne de la revue de mars par note, hors promotions, comparée à la grille de mérite.' },
  { id: 'massDept', label: 'Masse salariale par département', sec: 'rem', kind: 'bars', unit: 'eur', good: 'none', pay: true, dim: 'departement', formula: 'SOMME(salaire * etp; cdi_ou_cdd)' },
  { id: 'gapGrade', label: 'Écart de salaire par grade', sec: 'rem', kind: 'fixed', unit: 'pct', good: 'down', pay: true, how: 'ECART_FH(salaire; grade; cdi_ou_cdd) calculé grade par grade, avec 5 femmes et 5 hommes au moins.' },
  { id: 'eng', label: 'Résultats de l’enquête d’engagement', sec: 'eng', kind: 'fixed', unit: 'pct', good: 'up', how: 'Source : enquête d’octobre, résultats consolidés à partir de 5 répondants.' },
  { id: 'perf', label: 'Répartition des notes et bien-être', sec: 'perf', kind: 'fixed', unit: 'pct', good: 'none', how: 'Source : revue annuelle et questionnaire de bien-être.' },
];

export interface RepConfig { formulas: Record<string, string>; custom: Ind[]; vis: Record<string, RepRole[]> }
export const EMPTY_REP: RepConfig = { formulas: {}, custom: [], vis: {} };

export const allInds = (c: RepConfig) => {
  const out: Ind[] = [];
  for (const [sec] of REP_SECS) { out.push(...BUILTIN.filter(i => i.sec === sec), ...c.custom.filter(i => i.sec === sec)); }
  return out;
};
export const isPay = (i: Ind, c: RepConfig) => !!i.pay || usesPay(formulaOf(i, c) ?? '');
export const formulaOf = (i: Ind, c: RepConfig) => c.formulas[i.id] ?? i.formula;
export const defaultRoles = (i: Ind): RepRole[] => i.roles ?? (i.pay ? PAYR : ALL);
/** Rôles qui voient l'indicateur. Le droit rémunération reste exigé, quel que soit le réglage. */
export const rolesOf = (i: Ind, c: RepConfig): RepRole[] => (c.vis[i.id] ?? defaultRoles(i)).filter(r => !(isPay(i, c) && r === 'manager'));
export const visibleFor = (i: Ind, c: RepConfig, role: string) => rolesOf(i, c).includes(role as RepRole);

/** Valeurs d'une dimension, et les lignes correspondantes. */
export function dimGroups(dim: Dim, rows: Row[]): { label: string; rows: Row[]; key: number }[] {
  const by = (labels: (string | number)[], f: (x: Row) => number, lab?: (v: string | number) => string) =>
    labels.map((l, k) => ({ label: lab ? lab(l) : String(l), key: k, rows: rows.filter(x => f(x) === k) })).filter(g => g.rows.length > 0);
  switch (dim) {
    case 'departement': return by(DEPTS, x => x.d);
    case 'site': return by(SITES, x => x.s);
    case 'pays': return by(COUNTRIES, x => x.co);
    case 'grade': return by(GRADES, x => GRADES.indexOf(x.gr), v => 'G' + v);
    case 'contrat': return by(CONTRACTS, x => x.ct);
    case 'genre': return by(['Femmes', 'Hommes'], x => x.g);
  }
}
export const evalBy = (src: string, dim: Dim, rows: Row[], e: number) =>
  dimGroups(dim, rows).map(g => ({ label: g.label, key: g.key, cur: evalFormula(src, g.rows, e), ly: evalFormula(src, g.rows, e - 12) }));
export const evalLine = (src: string, rows: Row[], e: number) => {
  const months = Array.from({ length: 12 }, (_, i) => e - 11 + i);
  return { months, cur: months.map(m => evalFormula(src, rows, m)), ly: months.map(m => evalFormula(src, rows, m - 12)) };
};

/** Mise en forme selon l'unité. */
export function fmtUnit(u: Unit, v: number | null | undefined): string {
  if (v === null || v === undefined || !isFinite(v)) return 'n/a';
  const EN = LANG === 'en';
  const dec = (x: number, d = 1) => (EN ? x.toFixed(d) : x.toFixed(d).replace('.', ','));
  switch (u) {
    case 'pct': return dec(v * 100) + (EN ? '%' : ' %');
    case 'eur': {
      const a = Math.abs(v), sg = v < 0 ? '-' : '';
      if (EN) return sg + '€' + (a >= 1e6 ? dec(a / 1e6) + 'M' : a >= 1e4 ? dec(a / 1000) + 'k' : Math.round(a).toLocaleString('en-GB'));
      return a >= 1e6 ? dec(v / 1e6) + ' M€' : a >= 1e4 ? dec(v / 1000) + ' k€' : Math.round(v).toLocaleString('fr-FR') + ' €';
    }
    case 'ratio': return dec(v, 2);
    case 'ans': return dec(v) + (EN ? ' years' : ' ans');
    case 'jours': return dec(v);
    case 'heures': return dec(v);
    case 'nb': return Number.isInteger(v) ? String(v) : dec(v);
  }
}

/** Exemples proposés à l'Admin HRIS pour démarrer un nouvel indicateur. */
export const EXAMPLES: { label: string; kind: Kind; unit: Unit; good: Ind['good']; sec: RepSec; formula: string; dim?: Dim }[] = [
  { label: 'Part des moins de 30 ans', kind: 'kpi', unit: 'pct', good: 'none', sec: 'eff', formula: 'COMPTER(age < 30) / COMPTER()' },
  { label: 'Part de CDD', kind: 'kpi', unit: 'pct', good: 'down', sec: 'eff', formula: 'COMPTER(contrat = "CDD") / COMPTER()' },
  { label: 'Salaire médian des femmes', kind: 'kpi', unit: 'eur', good: 'none', sec: 'rem', formula: 'MEDIANE(salaire; cdi_ou_cdd ET genre = "F")' },
  { label: 'Heures de formation par site', kind: 'bars', unit: 'heures', good: 'up', sec: 'abs', dim: 'site', formula: 'SOMME(heures_formation) / COMPTER()' },
  { label: 'Démissions cumulées depuis janvier', kind: 'line', unit: 'nb', good: 'down', sec: 'ret', formula: 'SORTIES(motif = "Démission")' },
];
