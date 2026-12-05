// État de la revue de rémunération, gardé à part du store principal pour rester autonome.
import { useSyncExternalStore } from 'react';
import type { State } from '../store';
import { CompCfg, DEFAULT_CFG, Campaign, Entry, Sheet, CRow, population, eligible, cmOf, seededSheet, seededEntry, Ctry, CAMP_DEFAULTS, toEur, bonusOf, guideOf, PROMO_RANGE, StepId, Cur, prevBonusOf } from './model';

export type CompState = {
  cfg: CompCfg; campaigns: Campaign[];
  /** Saisies (compensation managers et executive review) : remplacent les propositions simulées. */
  entries: Record<string, Entry>;
  sheets: Record<string, Sheet>;
  log: { date: string; by: string; text: string }[];
  /** Entrées créées dans le dossier de chaque collaborateur à la clôture, modifiables ensuite par les RH. */
  applied: Record<string, Applied>;
};
export type Applied = {
  cycle: string; ctry: Ctry; cur: Cur; date: string; from: number; to: number; pct: number; promo?: boolean;
  bonus: number | null; bonusYear: number; bonusDate: string; prevBonus: number | null; createdAt: string;
  edits: { by: string; date: string; text: string }[];
};
const init = (): CompState => ({ cfg: DEFAULT_CFG(), campaigns: [], entries: {}, sheets: {}, log: [], applied: {} });
let st: CompState = init();
const subs = new Set<() => void>();
const emit = () => subs.forEach(f => f());
export const getComp = () => st;
export function setComp(u: (s: CompState) => CompState) { st = u(st); emit(); }
export function resetComp() { st = init(); emit(); }
// La réinitialisation de la démo (store principal) remet aussi la revue à zéro.
if (typeof window !== 'undefined') window.addEventListener('vela-reset', resetComp);
export function useComp() { return useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => st, () => st); }

export const patchCfg = (p: Partial<CompCfg>) => setComp(s => ({ ...s, cfg: { ...s.cfg, ...p } }));
export const patchCountry = (c: Ctry, p: Partial<CompCfg['country']['FR']>) => setComp(s => ({ ...s, cfg: { ...s.cfg, country: { ...s.cfg.country, [c]: { ...s.cfg.country[c], ...p } } } }));
export const patchBonus = (c: Ctry, p: Partial<CompCfg['country']['FR']['bonus']>) => setComp(s => ({ ...s, cfg: { ...s.cfg, country: { ...s.cfg.country, [c]: { ...s.cfg.country[c], bonus: { ...s.cfg.country[c].bonus, ...p } } } } }));
export const setEntry = (id: string, p: Partial<Entry>) => setComp(s => ({ ...s, entries: { ...s.entries, [id]: { ...(s.entries[id] ?? {}), ...p } } }));
export const logComp = (by: string, text: string, date: string) => setComp(s => ({ ...s, log: [{ date, by, text }, ...s.log].slice(0, 30) }));

export function launch(c: Ctry, by: string, today: string, dates: Partial<Campaign> = {}) {
  const base = CAMP_DEFAULTS[c];
  const camp: Campaign = { ...base, ...dates, id: `${base.cycle}-${c}`, status: 'ouverte', launchedAt: today, by };
  setComp(s => ({ ...s, campaigns: [...s.campaigns.filter(x => x.id !== camp.id), camp] }));
  return camp;
}
/** Clôture : chaque proposition retenue devient une entrée datée (salaire et bonus) dans le dossier de la personne. */
export function closeCycle(cycle: string, s: State) {
  const cs = getComp();
  const applied: Record<string, Applied> = {};
  for (const r of rowsIn(s, cs, { launchedOnly: true })) {
    const c = campOf(cs, r.ctry);
    if (!c || c.cycle !== cycle) continue;
    const l = lineOf(cs, r, s.today);
    applied[r.id] = { cycle, ctry: r.ctry, cur: r.cur, date: c.effective, from: r.salary, to: l.newSal, pct: l.e?.pct ?? 0, promo: l.e?.promo,
      bonus: l.bonus.on ? Math.round(l.bonus.amount) : null, bonusYear: cs.cfg.country[r.ctry].bonus.year, bonusDate: c.bonusPay, prevBonus: prevBonusOf(r, cs.cfg)?.amount ?? null, createdAt: s.today, edits: [] };
  }
  setComp(x => ({ ...x, applied: { ...x.applied, ...applied }, campaigns: x.campaigns.map(c => c.cycle === cycle ? { ...c, status: 'cloturee' } : c) }));
  return Object.keys(applied).length;
}
/** Correction par les RH d'une entrée créée par la revue (montant, pourcentage, date ou bonus), tracée. */
export function editApplied(id: string, p: Partial<Pick<Applied, 'to' | 'date' | 'bonus'>>, by: string, today: string, text: string) {
  setComp(x => {
    const a = x.applied[id]; if (!a) return x;
    const to = p.to ?? a.to;
    return { ...x, applied: { ...x.applied, [id]: { ...a, ...p, to, pct: a.from ? Math.round((to / a.from - 1) * 1000) / 10 : 0, edits: [...a.edits, { by, date: today, text }] } } };
  });
}

// ---------- Lectures ----------

export const campOf = (cs: CompState, c: Ctry) => cs.campaigns.find(x => x.ctry === c && x.cycle === '2027');
/** Lignes éligibles des campagnes lancées, avec leur compensation manager. */
export function rowsIn(s: State, cs: CompState, opt: { ctry?: Ctry; cm?: string; launchedOnly?: boolean } = {}) {
  return population(s).filter(r => eligible(r, cs.cfg) && (!opt.launchedOnly || campOf(cs, r.ctry)) && (!opt.ctry || r.ctry === opt.ctry) && (!opt.cm || cmOf(r, cs.cfg).key === opt.cm));
}
export function sheetOf(cs: CompState, cm: string, today: string): Sheet {
  const ov = cs.sheets[cm];
  if (ov) return ov;
  const seeded = seededSheet(cm, today);
  return { status: seeded === 'submitted' ? 'submitted' : 'draft', approvals: [] };
}
export function entryOf(cs: CompState, r: CRow, today: string): Entry | undefined {
  if (cs.entries[r.id]) return cs.entries[r.id];
  const cm = cmOf(r, cs.cfg).key;
  if (cs.sheets[cm]) return undefined; // feuille reprise en main : seules les saisies comptent
  return seededEntry(r, cs.cfg, seededSheet(cm, today));
}

export type Line = { r: CRow; e?: Entry; amount: number; newSal: number; guide: [number, number]; out: boolean; bonus: ReturnType<typeof bonusOf>; cm: { key: string; name: string } };
export function lineOf(cs: CompState, r: CRow, today: string): Line {
  const e = entryOf(cs, r, today);
  const p = e?.pct ?? 0;
  const amount = Math.round(r.salary * p / 100);
  const guide = e?.promo ? PROMO_RANGE : guideOf(r, cs.cfg);
  const out = e?.pct !== undefined && (p < guide[0] - 0.001 || p > guide[1] + 0.001);
  return { r, e, amount, newSal: r.salary + amount, guide, out, bonus: bonusOf(r, e, cs.cfg), cm: cmOf(r, cs.cfg) };
}

/** Budget et consommation d'un ensemble de lignes (dans la devise de l'entité, ou en euros pour la consolidation). */
export function budgetOf(cs: CompState, lines: Line[], eur = false) {
  const conv = (n: number, l: Line) => (eur ? toEur(n, l.r.cur) : n);
  const base = lines.reduce((a, l) => a + conv(l.r.salary * l.r.fte, l), 0);
  const merit = lines.reduce((a, l) => a + conv(l.r.salary * l.r.fte * cs.cfg.country[l.r.ctry].meritPct / 100, l), 0);
  const promoB = lines.reduce((a, l) => a + (cs.cfg.country[l.r.ctry].promoOn ? conv(l.r.salary * l.r.fte * cs.cfg.country[l.r.ctry].promoPct / 100, l) : 0), 0);
  const usedMerit = lines.reduce((a, l) => a + (l.e?.promo && cs.cfg.country[l.r.ctry].promoOn ? 0 : conv(l.amount * l.r.fte, l)), 0);
  const usedPromo = lines.reduce((a, l) => a + (l.e?.promo && cs.cfg.country[l.r.ctry].promoOn ? conv(l.amount * l.r.fte, l) : 0), 0);
  const bonus = lines.reduce((a, l) => a + (l.bonus.on ? conv(l.bonus.amount, l) : 0), 0);
  const bonusTarget = lines.reduce((a, l) => a + (l.bonus.on ? conv(l.bonus.target, l) : 0), 0);
  const filled = lines.filter(l => l.e?.pct !== undefined).length;
  const budgetOn = lines.some(l => cs.cfg.country[l.r.ctry].budgetOn);
  return { base, merit, promoB, usedMerit, usedPromo, used: usedMerit + usedPromo, bonus, bonusTarget, filled, n: lines.length, budgetOn, avg: base ? (usedMerit + usedPromo) / base * 100 : 0 };
}

/** Route de validation d'une feuille, selon le paramétrage et son contenu. */
export function routeOf(cs: CompState, cm: { key: string; name: string }, lines: Line[]) {
  const chain = lines[0]?.r.chain ?? [];
  const idx = chain.findIndex(c => c.key === cm.key);
  const boss = idx >= 0 ? chain[idx + 1] : undefined;
  const out: { id: StepId; who: string; why?: string }[] = [];
  for (const sp of cs.cfg.steps) {
    if (!sp.on) continue;
    if (sp.id === 'mgr' && boss) out.push({ id: 'mgr', who: boss.name });
    if (sp.id === 'hrbp') out.push({ id: 'hrbp', who: ['Produit', 'Tech', 'Marketing'].includes(lines[0]?.r.dept ?? '') ? 'Inès Haddad' : 'Romain Giraud' });
    if (sp.id === 'drh' && lines.some(l => (l.e?.pct ?? 0) > (sp.pct ?? 6))) out.push({ id: 'drh', who: 'Hélène Marchal', why: `au moins une augmentation au-delà de ${sp.pct ?? 6} %` });
    if (sp.id === 'ceo' && lines.some(l => l.r.gr >= Number((sp.grade ?? 'G11').replace(/\D/g, '')) && (l.e?.pct ?? 0) > 0) && !out.some(o => o.who === 'Thomas Bernard')) out.push({ id: 'ceo', who: 'Thomas Bernard', why: `grade ${sp.grade ?? 'G11'} ou plus` });
  }
  return out;
}

export function submitSheet(cm: string, today: string) {
  setComp(s => ({ ...s, sheets: { ...s.sheets, [cm]: { status: 'submitted', submittedAt: today, approvals: [] } } }));
}
export function approveSheet(cm: string, step: StepId, by: string, today: string, last: boolean) {
  setComp(s => { const sh = s.sheets[cm] ?? { status: 'submitted' as const, approvals: [] }; return { ...s, sheets: { ...s.sheets, [cm]: { ...sh, status: last ? 'approved' : 'submitted', approvals: [...sh.approvals, { step, by, date: today }] } } }; });
}
/** Reprend une feuille simulée pour pouvoir la modifier (les propositions deviennent des saisies). */
export function takeOver(s: State, cm: string) {
  const cs = getComp();
  const lines = rowsIn(s, cs, { cm }).map(r => lineOf(cs, r, s.today));
  setComp(x => ({ ...x, entries: { ...Object.fromEntries(lines.filter(l => l.e).map(l => [l.r.id, { ...l.e! }])), ...x.entries }, sheets: { ...x.sheets, [cm]: x.sheets[cm] ?? sheetOf(x, cm, s.today) } }));
}
