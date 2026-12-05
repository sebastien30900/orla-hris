// Revue de salaire et de bonus : paramétrage, population, calculs.
// Inspiré de Figures (budget suivi en direct, matrice de guidelines, brouillon), de SuccessFactors
// (feuille du compensation manager, route map, executive review) et de Workday ou HiBob (multi pays, multi devises).
// Toutes les données sont fictives (Orféo).
import { ALL, Mini, hash, PROFILES } from '../team';
import { fullProfile } from '../profile';
import { PERF_L } from '../forms';
import { DATA, BANDS, active, A, reviewOf, DEPTS } from '../reporting/engine';
import type { State } from '../store';
import { EUR_GBP } from '../util';
import { LANG } from '../i18n';
import { isFem } from '../faces';

export type Ctry = 'FR' | 'UK';
export type Cur = 'EUR' | 'GBP';
export const CTRY: Record<Ctry, { label: string; entity: string; cur: Cur }> = {
  FR: { label: 'France', entity: 'Orféo SAS', cur: 'EUR' },
  UK: { label: 'Royaume-Uni', entity: 'Orféo UK Ltd', cur: 'GBP' },
};
export const CTRIES: Ctry[] = ['FR', 'UK'];

/** Montant dans une devise donnée, sans conversion (la devise de l'entité). */
export function fmt(n: number, cur: Cur = 'EUR') {
  const sym = cur === 'GBP' ? '£' : '€';
  const num = new Intl.NumberFormat(LANG === 'en' ? 'en-GB' : 'fr-FR', { maximumFractionDigits: 0 }).format(Math.round(n));
  return LANG === 'en' || cur === 'GBP' ? sym + num : num + ' ' + sym;
}
export const pct = (n: number, d = 1) => (LANG === 'en' ? n.toFixed(d) : n.toFixed(d).replace('.', ',')) + ' %';
/** Conversion vers l'euro pour la consolidation (taux fictif de la maquette). */
export const toEur = (n: number, cur: Cur) => (cur === 'GBP' ? n / EUR_GBP : n);

// ---------- Paramétrage ----------

export type CmRule = 'position' | 'n1' | 'n2' | 'grade';
export const CM_RULES: [CmRule, string, string][] = [
  ['position', 'Celui de la position', 'Le compensation manager indiqué sur chaque position du core HR, le N+1 par défaut.'],
  ['n1', 'Le N+1', 'Chaque manager propose pour ses collaborateurs directs.'],
  ['n2', 'Le N+2', 'Le manager du manager propose, pour lisser les écarts entre équipes.'],
  ['grade', 'Le premier manager à partir d’un grade', 'En remontant la ligne hiérarchique, le premier manager dont le grade atteint le seuil.'],
];

export type ColId = 'grade' | 'salary' | 'compa' | 'band' | 'lastRaise' | 'lastRaiseDate' | 'roleTenure' | 'tenure' | 'perf' | 'hipo' | 'leader' | 'objectives' | 'fte' | 'bonusTarget';
export const COLS: { id: ColId; label: string; short: string; hint: string; def: boolean }[] = [
  { id: 'grade', label: 'Grade', short: 'Grade', hint: 'Grade de la position', def: true },
  { id: 'salary', label: 'Salaire actuel', short: 'Salaire', hint: 'Fixe annuel brut, temps plein', def: true },
  { id: 'compa', label: 'Compa-ratio', short: 'Compa', hint: 'Salaire divisé par le milieu de bande du grade et du pays', def: true },
  { id: 'band', label: 'Position dans la bande', short: 'Bande', hint: 'Minimum, milieu et maximum de la bande', def: false },
  { id: 'lastRaise', label: 'Précédente augmentation', short: 'Dern. augm.', hint: 'Pourcentage de la dernière augmentation, historique daté du core HR', def: true },
  { id: 'lastRaiseDate', label: 'Date de la précédente augmentation', short: 'Date', hint: 'Date d’effet', def: true },
  { id: 'roleTenure', label: 'Ancienneté dans le poste', short: 'Dans le poste', hint: 'Depuis la dernière prise de poste ou promotion', def: true },
  { id: 'tenure', label: 'Ancienneté Orféo', short: 'Ancienneté', hint: 'Depuis la date d’entrée', def: false },
  { id: 'perf', label: 'Dernière note de performance', short: 'Perf.', hint: 'Note de la dernière revue annuelle', def: true },
  { id: 'hipo', label: 'High potential', short: 'HiPo', hint: 'Drapeau réservé aux RH', def: false },
  { id: 'leader', label: 'Leadership position', short: 'Leader', hint: 'Drapeau sur la position', def: false },
  { id: 'objectives', label: 'Atteinte des objectifs', short: 'Objectifs', hint: 'Moyenne pondérée des objectifs de l’année', def: false },
  { id: 'fte', label: 'Temps de travail', short: 'Temps', hint: 'Taux d’activité', def: false },
  { id: 'bonusTarget', label: 'Bonus cible', short: 'Cible', hint: 'Pourcentage du fixe, fiche core HR', def: false },
];

/** Guidelines : pour chaque note (1 à 5), une fourchette [min, max] en % selon le compa-ratio (< 0,90 ; 0,90 à 1,10 ; > 1,10). */
export type Guide = Record<number, [number, number][]>;
export const COMPA_BANDS = ['Compa-ratio sous 0,90', 'Entre 0,90 et 1,10', 'Au-dessus de 1,10'];
export type GuideMode = 'conseil' | 'justif' | 'bloquant';
export const GUIDE_MODES: [GuideMode, string][] = [['conseil', 'Indicative : Orla signale l’écart'], ['justif', 'Commentaire obligatoire hors fourchette'], ['bloquant', 'Bloquante : impossible de soumettre hors fourchette']];

export type BonusPlan = {
  on: boolean; name: string; indivShare: number; collSource: 'entreprise' | 'departement';
  companyRate: number; deptRates: Record<string, number>; perf: Record<number, number>; prorata: boolean; cap: number; year: number;
};
export type CountryCfg = { budgetOn: boolean; meritPct: number; promoOn: boolean; promoPct: number; guide: Guide; guideMode: GuideMode; bonus: BonusPlan };
export type StepId = 'mgr' | 'hrbp' | 'drh' | 'ceo';
export type Step = { id: StepId; on: boolean; pct?: number; grade?: string };
export const STEP_L: Record<StepId, string> = { mgr: 'N+1 du compensation manager', hrbp: 'HRBP du périmètre', drh: 'DRH', ceo: 'CEO' };
export type ExecRole = 'drh' | 'ceo' | 'hrbp';
export type CompCfg = {
  cmRule: CmRule; cmGrade: string; steps: Step[]; cols: ColId[]; input: 'both' | 'pct' | 'amount';
  elig: { hiredBefore: string; cdd: boolean };
  country: Record<Ctry, CountryCfg>;
  exec: { roles: ExecRole[]; edit: ExecRole[] };
};

const G_FR: Guide = {
  5: [[5, 7], [4, 6], [2.5, 4]],
  4: [[3.5, 5], [2.5, 4], [1.5, 3]],
  3: [[2, 3.5], [1.5, 3], [0, 2]],
  2: [[0, 1.5], [0, 1], [0, 0]],
  1: [[0, 0], [0, 0], [0, 0]],
};
const G_UK: Guide = Object.fromEntries(Object.entries(G_FR).map(([k, v]) => [k, v.map(([a, b]) => (b === 0 ? [0, 0] : [a + 0.5, b + 0.5]) as [number, number])])) as Guide;
const PERF_F = { 1: 0, 2: 50, 3: 100, 4: 120, 5: 150 };

export const DEFAULT_CFG = (): CompCfg => ({
  cmRule: 'position', cmGrade: 'G10',
  steps: [{ id: 'mgr', on: true }, { id: 'hrbp', on: true }, { id: 'drh', on: true, pct: 6 }, { id: 'ceo', on: true, grade: 'G11' }],
  cols: COLS.filter(c => c.def).map(c => c.id), input: 'both',
  elig: { hiredBefore: '2026-10-01', cdd: true },
  country: {
    FR: { budgetOn: true, meritPct: 3.5, promoOn: true, promoPct: 0.5, guide: JSON.parse(JSON.stringify(G_FR)), guideMode: 'justif',
      bonus: { on: true, name: 'Bonus annuel Orféo SAS', indivShare: 50, collSource: 'entreprise', companyRate: 104, deptRates: { Produit: 98, Tech: 110, Sales: 92, Marketing: 101, 'Customer Success': 106, Finance: 100, RH: 100, Opérations: 97 }, perf: { ...PERF_F }, prorata: true, cap: 200, year: 2026 } },
    UK: { budgetOn: true, meritPct: 4, promoOn: false, promoPct: 0, guide: JSON.parse(JSON.stringify(G_UK)), guideMode: 'conseil',
      bonus: { on: true, name: 'Annual bonus Orféo UK Ltd', indivShare: 70, collSource: 'entreprise', companyRate: 104, deptRates: { Sales: 92, 'Customer Success': 106 }, perf: { ...PERF_F }, prorata: true, cap: 200, year: 2026 } },
  },
  exec: { roles: ['drh', 'ceo', 'hrbp'], edit: ['drh'] },
});

export type CampStatus = 'ouverte' | 'cloturee';
export type Campaign = { id: string; cycle: string; ctry: Ctry; open: string; deadline: string; approval: string; effective: string; bonusPay: string; status: CampStatus; launchedAt: string; by: string };
export const CAMP_DEFAULTS: Record<Ctry, Omit<Campaign, 'id' | 'status' | 'launchedAt' | 'by'>> = {
  FR: { cycle: '2027', ctry: 'FR', open: '2027-01-04', deadline: '2027-01-29', approval: '2027-02-12', effective: '2027-04-01', bonusPay: '2027-03-31' },
  UK: { cycle: '2027', ctry: 'UK', open: '2027-02-01', deadline: '2027-02-26', approval: '2027-03-12', effective: '2027-04-06', bonusPay: '2027-04-30' },
};
export const campName = (c: Pick<Campaign, 'cycle' | 'ctry'>) => `Revue ${c.cycle} ${CTRY[c.ctry].label}`;

export type Entry = { pct?: number; promo?: boolean; bonusF?: number; note?: string };
export type Sheet = { status: 'draft' | 'submitted' | 'approved'; submittedAt?: string; approvals: { step: StepId; by: string; date: string }[] };

// ---------- Population ----------

export type CRow = {
  id: string; name: string; hue: number; pid?: string; title: string; dept: string; ctry: Ctry; cur: Cur;
  grade: string; gr: number; salary: number; band: { min: number; mid: number; max: number }; compa: number;
  perf: number | null; lastRaisePct: number | null; lastRaiseDate: string | null; roleSince: string; hire: string;
  hipo: boolean; leader: boolean; objectives: number; fte: number; bonusPct: number; woman: boolean;
  history: { date: string; base: number }[];
  /** Chaîne hiérarchique : [N+1, N+2, ...] avec grade, pour appliquer la règle du compensation manager. */
  chain: { key: string; name: string; gr: number }[];
  posCm?: { key: string; name: string };
  synth: boolean;
};

const FIRST_F = ['Camille', 'Julie', 'Sarah', 'Manon', 'Laura', 'Pauline', 'Marion', 'Clémence', 'Anaïs', 'Mathilde', 'Lucie', 'Inès', 'Elsa', 'Margaux', 'Céline', 'Amandine', 'Justine', 'Salomé', 'Nina', 'Agathe'];
const FIRST_M = ['Thomas', 'Nicolas', 'Maxime', 'Alexandre', 'Romain', 'Julien', 'Quentin', 'Antoine', 'Hugo', 'Baptiste', 'Florian', 'Kevin', 'Adrien', 'Valentin', 'Clément', 'Damien', 'Arthur', 'Yanis', 'Samuel', 'Théo'];
const UK_F = ['Emily', 'Olivia', 'Charlotte', 'Sophie', 'Grace', 'Hannah', 'Amelia', 'Lucy'];
const UK_M = ['James', 'Oliver', 'Harry', 'George', 'Jack', 'Henry', 'William', 'Samuel'];
const LAST = ['Lefèvre', 'Chevalier', 'Gauthier', 'Perrin', 'Robin', 'Clément', 'Morin', 'Nicolas', 'Henry', 'Roussel', 'Mathieu', 'Gautier', 'Masson', 'Marchand', 'Duval', 'Denis', 'Dumont', 'Marie', 'Lemoine', 'Noël', 'Meyer', 'Dufour', 'Meunier', 'Brun', 'Blanchard', 'Giraud', 'Joly', 'Rivière', 'Lucas', 'Brunet', 'Gaillard', 'Barbier', 'Arnaud', 'Martinez', 'Gérard', 'Roche', 'Renard', 'Schmitt', 'Roy', 'Leroux'];
const LAST_UK = ['Taylor', 'Brown', 'Wilson', 'Evans', 'Thomas', 'Johnson', 'Roberts', 'Walker', 'Wright', 'Hughes', 'Green', 'Hall', 'Wood', 'Harris', 'Lewis', 'Clarke'];

/** Les directeurs du moteur de reporting correspondent, quand c'est possible, aux personnes nommées de la démo. */
const HEAD_PID: Record<number, string> = { 1: 'claire', 2: 'julien', 3: 'agnes', 4: 'jade', 6: 'helene' };
const gradeOfPid = (s: State, pid: string) => { const p = ALL.find(x => x.id === pid); return p ? Number(fullProfile(p, s).grade.replace(/\D/g, '')) : 10; };
const ymd = (m: number) => `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}-${String(1 + (m * 7) % 27).padStart(2, '0')}`;
const perfOf = (txt: string) => { const i = PERF_L.findIndex((l, k) => k > 0 && txt.toLowerCase().includes(l.toLowerCase())); return i > 0 ? i : null; };
const BAND_UK = 1.12;
const bandOf = (gr: number, ctry: Ctry) => { const b = BANDS[gr] ?? BANDS[10]; const f = ctry === 'UK' ? BAND_UK * EUR_GBP : 1; return { min: Math.round(b.min * f / 100) * 100, mid: Math.round(b.mid * f / 100) * 100, max: Math.round(b.max * f / 100) * 100 }; };

let cache: { key: string; rows: CRow[] } | null = null;

/** Toute la population revue (personnes nommées de la démo, complétées par la population fictive du reporting). */
export function population(s: State): CRow[] {
  const key = `${s.today}|${s.hipo.join()}|${s.leaders.join()}`;
  if (cache?.key === key) return cache.rows;
  const rows: CRow[] = [];
  const named = ALL.filter(p => p.id !== 'thomas' && p.id !== 'journeh' && (!p.hireDate || p.hireDate <= s.today) && !(p.exitDate && p.exitDate < s.today));
  const byPid = (id?: string) => ALL.find(x => x.id === id);
  for (const p of named) {
    const f = fullProfile(p, s);
    const ctry: Ctry = p.location === 'Londres' ? 'UK' : 'FR';
    const cur: Cur = CTRY[ctry].cur;
    const conv = (n: number) => (ctry === 'UK' ? Math.round(n * EUR_GBP / 100) * 100 : n);
    const gr = Number(f.grade.replace(/\D/g, '')) || 8;
    const noRaise = PROFILES[p.id]?.timeline.find(x => x.kind === 'rem' && /Pas d.augmentation/.test(x.title))?.date.slice(0, 4);
    let hist = [...f.history].sort((a, b) => a.date.localeCompare(b.date)).map(h => ({ date: h.date, base: conv(h.base) }));
    if (noRaise) hist = hist.filter(h => !(h.date.startsWith(noRaise) && hist.indexOf(h) > 0));
    const salary = hist.length ? hist[hist.length - 1].base : conv(f.salary);
    let lastRaisePct: number | null = null, lastRaiseDate: string | null = null;
    for (let i = hist.length - 1; i > 0; i--) if (hist[i].base > hist[i - 1].base) { lastRaisePct = (hist[i].base / hist[i - 1].base - 1) * 100; lastRaiseDate = hist[i].date; break; }
    const chain: CRow['chain'] = [];
    let m = byPid(p.managerId);
    while (m) { chain.push({ key: m.id, name: m.name, gr: gradeOfPid(s, m.id) }); m = byPid(m.managerId); }
    const pos = s.positions.find(x => x.holderId === p.id);
    const posCmP = pos ? byPid(pos.compManagerId) : undefined;
    const band = bandOf(gr, ctry);
    rows.push({
      id: p.id, pid: p.id, name: p.name, hue: p.hue, title: s.org.titles[p.id] ?? p.title, dept: s.org.depts[p.id] ?? p.dept, ctry, cur, grade: 'G' + gr, gr, salary, band, compa: salary / band.mid,
      perf: perfOf(f.perf), lastRaisePct, lastRaiseDate, roleSince: f.roleSince, hire: p.hireDate ?? f.contractSince,
      hipo: s.hipo.includes(p.id), leader: s.leaders.includes(p.id), objectives: Math.round(f.objectives.reduce((a, o) => a + o.weight * o.progress, 0) / 100),
      fte: parseFloat(f.fte) / 100 || 1, bonusPct: f.bonus, woman: isFem(p.name.split(' ')[0]),
      history: hist, chain, posCm: posCmP ? { key: posCmP.id, name: posCmP.name } : undefined, synth: false,
    });
  }
  // Population fictive : on retire, par département, autant de lignes qu'il y a de personnes nommées, et tout le Produit (déjà nommé).
  const drop: Record<number, number> = {};
  for (const r of rows) { const d = DEPTS.indexOf(r.dept); if (d >= 0) drop[d] = (drop[d] ?? 0) + 1; }
  const mgrs = DATA.mgrs;
  for (const x of DATA.rows) {
    if (!active(x, A) || x.ct > 1 || x.d === 0) continue;
    if (drop[x.d]) { drop[x.d]--; continue; }
    const ctry: Ctry = x.co === 1 ? 'UK' : 'FR';
    const cur: Cur = CTRY[ctry].cur;
    const rv = reviewOf(x);
    const conv = (n: number) => (ctry === 'UK' ? Math.round(n * EUR_GBP / 100) * 100 : n);
    const salary = conv(x.sal);
    const band = bandOf(x.gr, ctry);
    const woman = x.g === 0;
    const r = hash('c' + x.i);
    const name = ctry === 'UK'
      ? `${(woman ? UK_F : UK_M)[x.i % 8]} ${LAST_UK[(x.i * 7) % LAST_UK.length]}`
      : `${(woman ? FIRST_F : FIRST_M)[x.i % 20]} ${LAST[(x.i * 13) % LAST.length]}`;
    const lead = mgrs[x.mgr]; const head = mgrs[lead?.parent ?? 0];
    const headKey = HEAD_PID[x.d] ?? 'm' + head.id;
    const headName = HEAD_PID[x.d] ? byPid(HEAD_PID[x.d])!.name : head.name;
    const chain = [{ key: 'm' + lead.id, name: lead.name, gr: 10 }, { key: headKey, name: headName, gr: 11 }, { key: 'thomas', name: 'Thomas Bernard', gr: 12 }];
    const hireM = x.h;
    rows.push({
      id: 's' + x.i, name, hue: Math.floor(r * 360), title: `${DEPTS[x.d] === 'Sales' ? 'Account executive' : DEPTS[x.d] === 'Tech' ? 'Ingénieur logiciel' : DEPTS[x.d] === 'Customer Success' ? 'Customer Success Manager' : 'Chargé ' + DEPTS[x.d].toLowerCase()}`,
      dept: DEPTS[x.d], ctry, cur, grade: 'G' + x.gr, gr: x.gr, salary, band, compa: salary / band.mid,
      perf: rv.eligible ? rv.perf : null, lastRaisePct: rv.inc > 0 ? rv.inc * 100 : null, lastRaiseDate: rv.inc > 0 ? '2026-04-01' : null,
      roleSince: rv.promo ? '2026-04-01' : ymd(hireM), hire: ymd(hireM), hipo: r > 0.93, leader: false, objectives: Math.round(70 + r * 40), fte: x.fte, bonusPct: x.gr >= 10 ? 10 : 5, woman,
      history: rv.inc > 0 ? [{ date: ymd(hireM), base: conv(rv.prev) }, { date: '2026-04-01', base: salary }] : [{ date: ymd(hireM), base: salary }],
      chain, synth: true,
    });
  }
  cache = { key, rows };
  return rows;
}

export const eligible = (r: CRow, cfg: CompCfg) => r.hire < cfg.elig.hiredBefore;

/** Compensation manager d'une personne selon la règle choisie. */
export function cmOf(r: CRow, cfg: CompCfg): { key: string; name: string } {
  const c = r.chain;
  if (!c.length) return { key: 'thomas', name: 'Thomas Bernard' };
  if (cfg.cmRule === 'position') return r.posCm ?? c[0];
  if (cfg.cmRule === 'n1') return c[0];
  if (cfg.cmRule === 'n2') return c[1] ?? c[0];
  const min = Number(cfg.cmGrade.replace(/\D/g, ''));
  return c.find(x => x.gr >= min) ?? c[c.length - 1];
}

export const compaBand = (compa: number) => (compa < 0.9 ? 0 : compa <= 1.1 ? 1 : 2);
export function guideOf(r: CRow, cfg: CompCfg): [number, number] {
  return cfg.country[r.ctry].guide[r.perf ?? 3][compaBand(r.compa)];
}
export const PROMO_RANGE: [number, number] = [5, 12];

// ---------- Bonus ----------

/** Salaire de référence de l'année du bonus : chaque salaire de l'historique daté au prorata de sa durée et de la présence. */
export function refSalary(r: CRow, year: number, prorata = true) {
  const y0 = `${year}-01-01`, y1 = `${year + 1}-01-01`;
  if (!prorata) return r.salary * r.fte;
  const day = (d: string) => Date.parse(d + 'T00:00:00Z') / 86400000;
  const total = day(y1) - day(y0);
  const h = r.history.filter(x => x.date < y1);
  const segs: { from: string; to: string; base: number; days: number }[] = [];
  for (let i = 0; i < h.length; i++) {
    const from = h[i].date > y0 ? h[i].date : y0; const to = h[i + 1]?.date && h[i + 1].date < y1 ? h[i + 1].date : y1;
    if (to <= y0 || from >= to) continue;
    segs.push({ from, to, base: h[i].base, days: day(to) - day(from) });
  }
  const ref = segs.reduce((a, x) => a + x.base * x.days / total, 0) * r.fte;
  return { ref: Math.round(ref), segs, presence: segs.reduce((a, x) => a + x.days, 0) / total };
}
export function bonusOf(r: CRow, e: Entry | undefined, cfg: CompCfg) {
  const p = cfg.country[r.ctry].bonus;
  const rs = refSalary(r, p.year, p.prorata);
  const ref = typeof rs === 'number' ? rs : rs.ref;
  const target = ref * r.bonusPct / 100;
  const defF = p.perf[r.perf ?? 3] ?? 100;
  const f = e?.bonusF ?? defF;
  const coll = p.collSource === 'entreprise' ? p.companyRate : p.deptRates[r.dept] ?? p.companyRate;
  const indiv = target * p.indivShare / 100 * f / 100;
  const collective = target * (100 - p.indivShare) / 100 * coll / 100;
  const amount = Math.min(target * p.cap / 100, indiv + collective);
  return { on: p.on && r.bonusPct > 0, ref, segs: typeof rs === 'number' ? [] : rs.segs, presence: typeof rs === 'number' ? 1 : rs.presence, target, f, defF, coll, indiv, collective, amount, pctOfTarget: target ? amount / target * 100 : 0 };
}

/** Bonus de l'année précédente (versé l'an dernier), recalculé depuis l'historique daté : sert de point de comparaison. */
export function prevBonusOf(r: CRow, cfg: CompCfg) {
  const p = cfg.country[r.ctry].bonus;
  if (!p.on || !r.bonusPct) return null;
  const rs = refSalary(r, p.year - 1, true);
  const ref = typeof rs === 'number' ? rs : rs.ref;
  if (!ref) return null;
  const f = 0.8 + hash('pb' + r.id) * 0.4;
  return { year: p.year - 1, amount: Math.round(ref * r.bonusPct / 100 * f / 10) * 10 };
}

// ---------- Propositions simulées des autres compensation managers ----------

/** Le compensation manager de la démo (Marc) part d'une feuille vide ; les autres ont avancé de façon réaliste. */
export const DEMO_CM = 'marc';
export function seededSheet(cm: string, today: string): Sheet['status'] | 'empty' | 'partial' {
  if (cm === DEMO_CM) return 'empty';
  const h = hash('sheet' + cm + today.slice(0, 7));
  return h < 0.5 ? 'submitted' : h < 0.82 ? 'partial' : 'empty';
}
export function seededEntry(r: CRow, cfg: CompCfg, state: ReturnType<typeof seededSheet>): Entry | undefined {
  if (state === 'empty') return undefined;
  const h = hash('e' + r.id);
  if (state === 'partial' && h > 0.6) return undefined;
  const [lo, hi] = guideOf(r, cfg);
  let v = lo + (hi - lo) * (0.3 + h * 0.6);
  // Écart volontaire pour l'alerte d'équité : les femmes des Sales France reçoivent moins à note égale.
  if (r.dept === 'Sales' && r.ctry === 'FR' && r.woman) v = Math.max(0, v - 0.9);
  // Une personne très performante sous le marché, oubliée : l'alerte d'Orla la fait remonter.
  if (r.perf === 5 && r.compa < 0.95 && h < 0.5) v = 0.5;
  return { pct: Math.round(v * 10) / 10, promo: r.perf === 5 && h > 0.85 ? true : undefined };
}

export const tenureTxt = (from: string, today: string) => {
  const m = (Number(today.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(today.slice(5, 7)) - Number(from.slice(5, 7));
  const y = Math.floor(m / 12), mo = m % 12;
  if (LANG === 'en') return y ? `${y} yr${y > 1 ? 's' : ''}${mo ? ` ${mo} mo` : ''}` : `${Math.max(0, mo)} mo`;
  return y ? `${y} an${y > 1 ? 's' : ''}${mo ? ` ${mo} m` : ''}` : `${Math.max(0, mo)} mois`;
};
export const perfLabel = (n: number | null) => (n ? PERF_L[n] : 'Non évalué');
export const PERF_SHORT = ['', 'Insuffisant', 'À améliorer', 'Conforme', 'Au-dessus', 'Exceptionnel'];
export type { Mini };
