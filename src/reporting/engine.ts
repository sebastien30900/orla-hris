import { LANG } from '../i18n';
// Données fictives d'Orféo et moteur d'indicateurs RH.
// Règles reprises de la spec « Dashboard RH de direction » (chapitre 3) :
// attrition annualisée depuis janvier, turnover des moins d'un an, seuils de confidentialité, comparaisons N-1 et référence.

export const MIN_GROUP = 5;
export const PAY_MIN = 10;
export const GAP_MIN = 5;
export const mIdx = (y: number, mo: number) => y * 12 + mo - 1; // mo : 1 à 12
export const K0 = mIdx(2024, 1);
export const A = mIdx(2026, 11); // données au 30 novembre 2026 (fin du mois précédent)
export const MONTHS = A - K0 + 1;
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const MOIS_L = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const mLabel = (m: number, long = false) => `${(long ? MOIS_L : MOIS)[m % 12]} ${Math.floor(m / 12)}`;
export const mShort = (m: number) => `${MOIS[m % 12]} ${String(Math.floor(m / 12)).slice(2)}`;

export const DEPTS = ['Produit', 'Tech', 'Sales', 'Marketing', 'Customer Success', 'Finance', 'RH', 'Opérations'];
export const SITES = ['Lyon', 'Paris', 'Nantes', 'Londres'];
export const COUNTRY_OF_SITE = ['France', 'France', 'France', 'Royaume-Uni'];
export const COUNTRIES = ['France', 'Royaume-Uni'];
export const CONTRACTS = ['CDI', 'CDD', 'Alternance', 'Stage'];
export const CT_DEFAULT = [0, 1];
export const JF_OF_DEPT: Record<number, string[]> = {
  0: ['Product Management', 'Design'], 1: ['Ingénierie logicielle', 'Data'], 2: ['Ventes'], 3: ['Marketing'],
  4: ['Customer Success'], 5: ['Finance'], 6: ['Ressources humaines'], 7: ['Opérations'],
};
export const JOB_FAMILIES = Array.from(new Set(Object.values(JF_OF_DEPT).flat()));
export const GRADES = [6, 7, 8, 9, 10, 11, 12];
const BASE: Record<number, number> = { 6: 34000, 7: 42000, 8: 49000, 9: 57000, 10: 67000, 11: 84000, 12: 115000 };
export const SENIOR_GRADE = 10; // équivalent « GG15+ » : grade G10 et plus

export interface Row {
  i: number; d: number; s: number; co: number; jf: number; ct: number; g: 0 | 1; gr: number; fte: number;
  dob: number; h: number; t: number; rt: number; mgr: number; sal: number;
  abs: Uint8Array; // jours de maladie et accident par mois (index m - K0)
  tr: Uint8Array;  // 1 si présent à une session présentielle ce mois-ci
  th: Uint8Array;  // heures de formation x 2 par mois
}
export interface Manager { id: number; name: string; title: string; d: number; parent: number }

function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const HEADS = ['Marc Dubois', 'Claire Moreau', 'Julien Roux', 'Nora Lemaire', 'Yasmine Benali', 'Pierre Delmas', 'Hélène Marchal', 'Bruno Caron'];
const LEADS = ['Léa Fontaine', 'Hugo Martin', 'Antoine Girard', 'Sarah Cohen', 'Mehdi Amrani', 'Julie Perrot', 'Thibault Roy', 'Inès Lopez', 'Oscar Lambert', 'Emma Weber', 'Lucas Morin', 'Chloé Garnier', 'Rachid Toumi', 'Anna Schmidt', 'Victor Blanc', 'Manon Faure', 'Ethan Clarke', 'Jade Mercier', 'Romain Petit', 'Zoé André'];
const SIZE = [25, 96, 73, 23, 48, 19, 15, 36];
const EXIT_P = [0.0125, 0.0085, 0.0145, 0.009, 0.012, 0.006, 0.005, 0.0095];
const WOMEN_P = [0.5, 0.24, 0.42, 0.62, 0.6, 0.55, 0.78, 0.4];
const SITE_P: number[][] = [[0.7, 0.3, 0, 0], [0.55, 0.15, 0.3, 0], [0.15, 0.55, 0, 0.3], [0.6, 0.4, 0, 0], [0.1, 0.1, 0.7, 0.1], [1, 0, 0, 0], [0.85, 0.15, 0, 0], [0.7, 0, 0.3, 0]];

export function generate() {
  const r = rng(20261130);
  const pick = (p: number[]) => { let x = r(), a = 0; for (let i = 0; i < p.length; i++) { a += p[i]; if (x < a) return i; } return p.length - 1; };
  const rows: Row[] = [];
  const mgrs: Manager[] = [{ id: 0, name: 'Thomas Bernard', title: 'CEO', d: -1, parent: -1 }];
  HEADS.forEach((n, d) => mgrs.push({ id: mgrs.length, name: n, title: 'Directeur ' + DEPTS[d], d, parent: 0 }));
  let li = 0;
  const leadsOf: number[][] = DEPTS.map((_, d) => {
    const n = Math.max(1, Math.round(SIZE[d] / 11));
    return Array.from({ length: n }, () => { const id = mgrs.length; mgrs.push({ id, name: LEADS[li++ % LEADS.length], title: 'Manager ' + DEPTS[d], d, parent: d + 1 }); return id; });
  });
  if (mgrs[1 + 8]) { mgrs[9].title = 'Cheffe de produit senior'; }

  const make = (d: number, h: number): Row => {
    const s = pick(SITE_P[d]);
    const ct = r() < 0.86 ? 0 : r() < 0.45 ? 1 : r() < 0.6 ? 2 : 3;
    const gr = ct >= 2 ? 6 : Math.min(12, Math.max(6, Math.round(8 + (r() - 0.45) * 4.2)));
    const g: 0 | 1 = r() < WOMEN_P[d] ? 0 : 1;
    const ageY = ct >= 2 ? 21 + r() * 3 : 24 + (gr - 6) * 2.6 + r() * 14;
    const leads = leadsOf[d];
    const sal = Math.round(BASE[gr] * (0.9 + r() * 0.22) * (g === 0 && (d === 2 || d === 1) ? 0.95 : 1) * (s === 3 ? 1.12 : 1) / 100) * 100;
    return {
      i: rows.length, d, s, co: s === 3 ? 1 : 0, jf: JOB_FAMILIES.indexOf(JF_OF_DEPT[d][r() < 0.8 ? 0 : JF_OF_DEPT[d].length - 1]), ct, g, gr,
      fte: r() < 0.08 ? 0.8 : 1, dob: h - Math.round(ageY * 12), h, t: -1, rt: 0, mgr: leads[Math.floor(r() * leads.length)], sal,
      abs: new Uint8Array(MONTHS), tr: new Uint8Array(MONTHS), th: new Uint8Array(MONTHS),
    };
  };

  // Population en place fin 2023
  DEPTS.forEach((_, d) => {
    const n0 = Math.round(SIZE[d] * 0.86);
    for (let k = 0; k < n0; k++) rows.push(make(d, K0 - 1 - Math.floor(r() * r() * 120)));
  });
  // Mois par mois : départs puis embauches pour suivre une croissance
  for (let m = K0; m <= A; m++) {
    const active = rows.filter(x => x.h <= m - 1 && (x.t === -1 || x.t > m - 1));
    for (const x of active) {
      const tenure = m - x.h;
      let p = EXIT_P[x.d] * 0.74 * (tenure < 12 ? 1.35 : 1) * (x.ct === 1 ? 1.8 : 1) * (Math.floor(m / 12) === 2026 ? 1.08 : 1);
      if (x.ct === 3 && tenure >= 6) p = 0.6;
      if (r() < p) { x.t = m; const u = r(); x.rt = x.ct >= 1 && u < 0.5 ? 2 : u < 0.66 ? 1 : u < 0.88 ? 2 : u < 0.96 ? 3 : 0; if (x.ct === 3) x.rt = 0; }
    }
    DEPTS.forEach((_, d) => {
      const target = SIZE[d] * (0.86 + 0.14 * (m - K0 + 1) / MONTHS);
      const cur = rows.filter(x => x.d === d && x.h <= m && (x.t === -1 || x.t > m)).length;
      let need = Math.round(target - cur + (r() < 0.3 ? 1 : 0));
      if (m % 12 === 8) need += r() < 0.5 ? 1 : 0; // rentrée : alternants
      for (let k = 0; k < need; k++) rows.push(make(d, m));
    });
  }
  // Absences et formation, mois par mois
  for (const x of rows) {
    for (let m = Math.max(K0, x.h); m <= A && (x.t === -1 || m <= x.t); m++) {
      const k = m - K0;
      const winter = [0, 1, 11].includes(m % 12) ? 1.6 : 1;
      if (r() < 0.16 * winter * (x.d === 4 || x.d === 7 ? 1.3 : 1)) x.abs[k] = 1 + Math.floor(r() * r() * 7);
      if (r() < 0.004) x.abs[k] = 15 + Math.floor(r() * 6);
      const trP = 0.045 * (Math.floor(m / 12) === 2026 ? 1.25 : 1) * (x.d === 0 || x.d === 1 ? 1.2 : 1);
      if (r() < trP) { x.tr[k] = 1; x.th[k] = 2 * (3 + Math.floor(r() * 12)); }
      if (r() < 0.16) x.th[k] += Math.round(r() * 4);
    }
  }
  return { rows, mgrs };
}

export const DATA = generate();

/** Descendants (N-1 à N-n) d'un manager dans l'arbre des managers. */
export function managerScope(id: number, direct: boolean): Set<number> {
  const out = new Set<number>([id]);
  if (direct) return out;
  let added = true;
  while (added) { added = false; for (const m of DATA.mgrs) if (!out.has(m.id) && out.has(m.parent)) { out.add(m.id); added = true; } }
  return out;
}

export interface Filters { d: number[]; co: number[]; s: number[]; jf: number[]; ct: number[]; g: number[]; gr: number[]; mgr: number | null; direct: boolean }
export const DEFAULT_FILTERS: Filters = { d: [], co: [], s: [], jf: [], ct: [...CT_DEFAULT], g: [], gr: [], mgr: null, direct: false };
export const isScoped = (f: Filters) => f.d.length > 0 || f.co.length > 0 || f.s.length > 0 || f.mgr !== null;

export function select(f: Filters, ignoreScope = false): Row[] {
  const scope = f.mgr !== null && !ignoreScope ? managerScope(f.mgr, f.direct) : null;
  const headOnly = f.mgr !== null && f.mgr > 0 && f.mgr <= 8 && !f.direct; // directeur : tout son département
  return DATA.rows.filter(x =>
    (ignoreScope || !f.d.length || f.d.includes(x.d)) && (ignoreScope || !f.co.length || f.co.includes(x.co)) && (ignoreScope || !f.s.length || f.s.includes(x.s)) &&
    (!f.jf.length || f.jf.includes(x.jf)) && (!f.ct.length || f.ct.includes(x.ct)) && (!f.g.length || f.g.includes(x.g)) && (!f.gr.length || f.gr.includes(x.gr)) &&
    (!scope || (headOnly ? x.d === (f.mgr! - 1) : f.mgr === 0 || scope.has(x.mgr))));
}

export const active = (x: Row, m: number) => x.h <= m && (x.t === -1 || x.t > m);
const avg = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);

export interface K {
  hc: number; women: number | null; age: number | null; sen: number | null; hires: number; leavers: number;
  attr: number | null; vattr: number | null; iattr: number | null; rattr: number | null; early: number | null;
  w10: number | null; n10: number; trained: number | null; hours: number | null; absRate: number | null; absDays: number | null;
}

/** Indicateurs au mois e, depuis janvier de l'année de e (règles du chapitre 3). */
export function kpis(rows: Row[], e: number): K {
  const span = (e % 12) + 1, ss = e - span + 1, ann = 12 / span;
  const a = rows.filter(x => active(x, e));
  const n = a.length;
  const dec = rows.filter(x => active(x, ss - 1)).length;
  const avgHc = (dec + n) / 2;
  const leavers = rows.filter(x => x.t >= ss && x.t <= e);
  const ok = avgHc >= MIN_GROUP;
  const byR = (c: number) => (ok ? (leavers.filter(x => x.rt === c).length / avgHc) * ann : null);
  const y1 = (m: number) => rows.filter(x => active(x, m) && m - x.h < 12).length;
  const avg1 = (y1(ss - 1) + y1(e)) / 2;
  const early = leavers.filter(x => x.t - x.h < 12).length;
  const hi = a.filter(x => x.gr >= SENIOR_GRADE);
  let tr = 0, hrs = 0, absD = 0, theo = 0;
  const trained = new Set<number>();
  for (const x of a) for (let m = Math.max(ss, K0); m <= e; m++) { const k = m - K0; if (x.tr[k]) trained.add(x.i); hrs += x.th[k] / 2; }
  for (const x of rows) for (let m = Math.max(ss, K0, x.h); m <= e; m++) { if (x.t !== -1 && m > x.t) break; const k = m - K0; absD += x.abs[k]; theo += 21.7 * x.fte; }
  tr = trained.size;
  return {
    hc: n,
    women: n >= MIN_GROUP ? a.filter(x => x.g === 0).length / n : null,
    age: n >= MIN_GROUP ? avg(a.map(x => (e - x.dob) / 12)) : null,
    sen: n >= MIN_GROUP ? avg(a.map(x => (e - x.h) / 12)) : null,
    hires: rows.filter(x => x.h >= ss && x.h <= e).length, leavers: leavers.length,
    attr: ok ? (leavers.length / avgHc) * ann : null, vattr: byR(1), iattr: byR(2), rattr: byR(3),
    early: avg1 >= MIN_GROUP ? (early / avg1) * ann : null,
    w10: hi.length >= MIN_GROUP ? hi.filter(x => x.g === 0).length / hi.length : null, n10: hi.length,
    trained: n >= MIN_GROUP && ss >= K0 ? tr / n : null, hours: n >= MIN_GROUP && ss >= K0 ? hrs / n : null,
    absRate: n >= 10 && theo > 0 ? absD / theo : null, absDays: n >= 10 ? absD / Math.max(1, (dec + n) / 2) : null,
  };
}

export function headcountSeries(rows: Row[], from: number, to: number) { const out: number[] = []; for (let m = from; m <= to; m++) out.push(rows.filter(x => active(x, m)).length); return out; }
export function flowSeries(rows: Row[], from: number, to: number) { const out: { m: number; hires: number; exits: number }[] = []; for (let m = from; m <= to; m++) out.push({ m, hires: rows.filter(x => x.h === m).length, exits: rows.filter(x => x.t === m).length }); return out; }
export function absSeries(rows: Row[], from: number, to: number) {
  const out: (number | null)[] = [];
  for (let m = from; m <= to; m++) { if (m < K0) { out.push(null); continue; } let d = 0, t = 0, n = 0; for (const x of rows) if (active(x, m)) { d += x.abs[m - K0]; t += 21.7 * x.fte; n++; } out.push(n >= 10 ? d / t : null); }
  return out;
}

export function pay(rows: Row[], e: number) {
  const a = rows.filter(x => active(x, e) && x.ct <= 1);
  if (a.length < PAY_MIN) return null;
  const sal = (x: Row) => salAt(x, e);
  const mass = a.reduce((s, x) => s + sal(x) * x.fte, 0);
  const fte = a.reduce((s, x) => s + x.fte, 0);
  let wsum = 0, gsum = 0; const byGrade: { gr: number; gap: number | null; n: number }[] = [];
  for (const gr of GRADES) {
    const c = a.filter(x => x.gr === gr); const f = c.filter(x => x.g === 0), h = c.filter(x => x.g === 1);
    if (f.length >= GAP_MIN && h.length >= GAP_MIN) { const gap = 1 - avg(f.map(sal)) / avg(h.map(sal)); byGrade.push({ gr, gap, n: c.length }); wsum += c.length; gsum += gap * c.length; }
    else byGrade.push({ gr, gap: null, n: c.length });
  }
  return { mass: Math.round(mass / 1e5) * 1e5, avgBase: Math.round(mass / fte / 1000) * 1000, gap: wsum ? gsum / wsum : null, byGrade, n: a.length };
}

// Engagement (dernière enquête octobre 2026 vs octobre 2025), agrégats par département
export const ENG: Record<number, { n: number; e: [number, number]; its: [number, number]; inc: [number, number]; wb: [number, number] }> = {
  0: { n: 21, e: [0.71, 0.78], its: [0.62, 0.74], inc: [0.8, 0.81], wb: [0.66, 0.7] },
  1: { n: 84, e: [0.76, 0.74], its: [0.73, 0.71], inc: [0.78, 0.76], wb: [0.69, 0.68] },
  2: { n: 61, e: [0.69, 0.72], its: [0.64, 0.69], inc: [0.74, 0.75], wb: [0.6, 0.64] },
  3: { n: 20, e: [0.81, 0.79], its: [0.77, 0.76], inc: [0.83, 0.82], wb: [0.72, 0.7] },
  4: { n: 41, e: [0.73, 0.7], its: [0.7, 0.66], inc: [0.79, 0.77], wb: [0.63, 0.6] },
  5: { n: 16, e: [0.79, 0.8], its: [0.81, 0.8], inc: [0.82, 0.83], wb: [0.74, 0.73] },
  6: { n: 13, e: [0.84, 0.83], its: [0.8, 0.82], inc: [0.88, 0.86], wb: [0.7, 0.71] },
  7: { n: 30, e: [0.7, 0.71], its: [0.68, 0.7], inc: [0.75, 0.74], wb: [0.61, 0.63] },
};
export function engagement(depts: number[]) {
  const ds = depts.length ? depts : Object.keys(ENG).map(Number);
  const n = ds.reduce((s, d) => s + ENG[d].n, 0);
  if (n < MIN_GROUP) return null;
  const w = (k: 'e' | 'its' | 'inc' | 'wb', i: 0 | 1) => ds.reduce((s, d) => s + ENG[d][k][i] * ENG[d].n, 0) / n;
  return { n, e: [w('e', 0), w('e', 1)], its: [w('its', 0), w('its', 1)], inc: [w('inc', 0), w('inc', 1)], wb: [w('wb', 0), w('wb', 1)] };
}

// Performance (revue annuelle) : répartition 4-5 / 3 / 1-2, 2025 vs 2024
export function performance(depts: number[]) {
  const ds = depts.length ? depts : DEPTS.map((_, i) => i);
  const base = [[0.31, 0.56, 0.13], [0.28, 0.58, 0.14]];
  const tilt = ds.reduce((s, d) => s + (d === 0 ? 0.03 : d === 2 ? -0.02 : 0), 0) / ds.length;
  return { y: [2025, 2024], dist: base.map(([a, b, c]) => [a + tilt, b - tilt, c]), wb: [6.8, 6.9], wbHigh: [0.34, 0.37], wbLow: [0.18, 0.15] };
}

export interface Facts { scope: string; month: string; k: K; ly: K; ref: K | null; refLabel: string; pay: ReturnType<typeof pay>; eng: ReturnType<typeof engagement> }

/** Messages clés : 1 sur effectif et mouvements, 2 et 3 sur les deux signaux les plus forts d'autres thèmes. */
export function keyMessages(f: Facts): string[] {
  if (LANG === 'en') return keyMessagesEn(f);
  const pct = (v: number | null) => (v === null ? 'n/a' : (v * 100).toFixed(1).replace('.', ',') + ' %');
  const pts = (v: number) => (v >= 0 ? '+' : '') + (v * 100).toFixed(1).replace('.', ',') + ' pt';
  const { k, ly, ref } = f;
  const dHc = ly.hc ? (k.hc - ly.hc) / ly.hc : 0;
  let m1 = `L'effectif atteint ${k.hc} personnes fin ${f.month}, ${dHc >= 0 ? 'en hausse' : 'en baisse'} de ${Math.abs(dHc * 100).toFixed(1).replace('.', ',')} % sur un an (${ly.hc}). L'attrition annualisée depuis janvier est de ${pct(k.attr)} (${pct(ly.attr)} il y a un an${ref ? `, Orféo ${pct(ref.attr)}` : ''}).`;
  const comps: [string, number | null, number | null][] = [['volontaire', k.vattr, ly.vattr], ['involontaire', k.iattr, ly.iattr], ['réorganisation', k.rattr, ly.rattr]];
  const big = comps.filter(c => c[1] !== null && c[2] !== null).sort((a, b) => Math.abs(b[1]! - b[2]!) - Math.abs(a[1]! - a[2]!))[0];
  if (big && Math.abs(big[1]! - big[2]!) >= 0.01) m1 += ` La part ${big[0]} est celle qui bouge le plus (${pts(big[1]! - big[2]!)}).`;
  const sig: { score: number; text: string }[] = [];
  const cmpE = ref?.early ?? ly.early;
  if (k.early !== null && cmpE !== null) sig.push({ score: Math.abs(k.early - cmpE) / 0.05, text: `Le turnover des salariés de moins d'un an est de ${pct(k.early)}, ${k.early > cmpE ? 'au-dessus' : 'en dessous'} ${ref ? "de la moyenne Orféo" : "de l'an dernier"} (${pct(cmpE)}). ${k.early > cmpE ? "Le parcours d'intégration mérite une attention particulière." : "L'intégration des nouveaux arrivants fonctionne."}` });
  if (f.eng) { const d = f.eng.its[0] - f.eng.its[1]; sig.push({ score: Math.abs(d) / 0.05, text: `L'intention de rester atteint ${pct(f.eng.its[0])} dans la dernière enquête, ${d >= 0 ? 'en progression' : 'en recul'} de ${Math.abs(d * 100).toFixed(0)} points sur un an. L'engagement est à ${pct(f.eng.e[0])}.` }); }
  if (k.trained !== null && ly.trained !== null) sig.push({ score: Math.abs(k.trained - ly.trained) / 0.05, text: `${pct(k.trained)} des salariés ont suivi au moins une formation présentielle depuis janvier (${pct(ly.trained)} l'an dernier), soit ${k.hours!.toFixed(1).replace('.', ',')} heures par personne.` });
  if (k.w10 !== null && k.n10 >= 20 && (ref?.w10 ?? ly.w10) !== null) { const c = (ref?.w10 ?? ly.w10)!; sig.push({ score: Math.abs(k.w10 - c) / 0.05, text: `Les femmes représentent ${pct(k.w10)} des grades G10 et plus, contre ${pct(c)} ${ref ? 'pour Orféo' : "l'an dernier"}.` }); }
  if (f.pay?.gap !== null && f.pay?.gap !== undefined) sig.push({ score: Math.abs(f.pay.gap) / 0.03, text: `L'écart de salaire femmes hommes à grade égal est de ${pct(f.pay.gap)}${f.pay.gap > 0.03 ? ', au-dessus du seuil de vigilance de 3 %' : ''}.` });
  if (k.absRate !== null && ly.absRate !== null) sig.push({ score: Math.abs(k.absRate - ly.absRate) / 0.005, text: `Le taux d'absentéisme maladie et accident est de ${pct(k.absRate)} depuis janvier (${pct(ly.absRate)} l'an dernier).` });
  sig.sort((a, b) => b.score - a.score);
  return [m1, sig[0]?.text ?? '', sig[1]?.text ?? ''];
}

const EN_MONTH: Record<string, string> = { janvier: 'January', février: 'February', mars: 'March', avril: 'April', mai: 'May', juin: 'June', juillet: 'July', août: 'August', septembre: 'September', octobre: 'October', novembre: 'November', décembre: 'December' };
function keyMessagesEn(f: Facts): string[] {
  const pct = (v: number | null) => (v === null ? 'n/a' : (v * 100).toFixed(1) + '%');
  const pts = (v: number) => (v >= 0 ? '+' : '') + (v * 100).toFixed(1) + ' pt';
  const { k, ly, ref } = f;
  const month = f.month.replace(/^(\S+)/, m => EN_MONTH[m] ?? m);
  const dHc = ly.hc ? (k.hc - ly.hc) / ly.hc : 0;
  let m1 = `Headcount reaches ${k.hc} people at the end of ${month}, ${dHc >= 0 ? 'up' : 'down'} ${Math.abs(dHc * 100).toFixed(1)}% over one year (${ly.hc}). Annualised attrition since January is ${pct(k.attr)} (${pct(ly.attr)} a year ago${ref ? `, Orféo ${pct(ref.attr)}` : ''}).`;
  const comps: [string, number | null, number | null][] = [['voluntary', k.vattr, ly.vattr], ['involuntary', k.iattr, ly.iattr], ['reorganisation', k.rattr, ly.rattr]];
  const big = comps.filter(c => c[1] !== null && c[2] !== null).sort((a, b) => Math.abs(b[1]! - b[2]!) - Math.abs(a[1]! - a[2]!))[0];
  if (big && Math.abs(big[1]! - big[2]!) >= 0.01) m1 += ` The ${big[0]} share moves the most (${pts(big[1]! - big[2]!)}).`;
  const sig: { score: number; text: string }[] = [];
  const cmpE = ref?.early ?? ly.early;
  if (k.early !== null && cmpE !== null) sig.push({ score: Math.abs(k.early - cmpE) / 0.05, text: `Turnover of employees under one year is ${pct(k.early)}, ${k.early > cmpE ? 'above' : 'below'} ${ref ? 'the Orféo average' : 'last year'} (${pct(cmpE)}). ${k.early > cmpE ? 'The onboarding path deserves close attention.' : 'Onboarding of new joiners is working.'}` });
  if (f.eng) { const d = f.eng.its[0] - f.eng.its[1]; sig.push({ score: Math.abs(d) / 0.05, text: `Intention to stay reaches ${pct(f.eng.its[0])} in the latest survey, ${d >= 0 ? 'up' : 'down'} ${Math.abs(d * 100).toFixed(0)} points over one year. Engagement is at ${pct(f.eng.e[0])}.` }); }
  if (k.trained !== null && ly.trained !== null) sig.push({ score: Math.abs(k.trained - ly.trained) / 0.05, text: `${pct(k.trained)} of employees took at least one classroom training since January (${pct(ly.trained)} last year), i.e. ${k.hours!.toFixed(1)} hours per person.` });
  if (k.w10 !== null && k.n10 >= 20 && (ref?.w10 ?? ly.w10) !== null) { const c = (ref?.w10 ?? ly.w10)!; sig.push({ score: Math.abs(k.w10 - c) / 0.05, text: `Women make up ${pct(k.w10)} of grades G10 and above, versus ${pct(c)} ${ref ? 'for Orféo' : 'last year'}.` }); }
  if (f.pay?.gap !== null && f.pay?.gap !== undefined) sig.push({ score: Math.abs(f.pay.gap) / 0.03, text: `The gender pay gap at equal grade is ${pct(f.pay.gap)}${f.pay.gap > 0.03 ? ', above the 3% alert threshold' : ''}.` });
  if (k.absRate !== null && ly.absRate !== null) sig.push({ score: Math.abs(k.absRate - ly.absRate) / 0.005, text: `The sickness and accident absenteeism rate is ${pct(k.absRate)} since January (${pct(ly.absRate)} last year).` });
  sig.sort((a, b) => b.score - a.score);
  return [m1, sig[0]?.text ?? '', sig[1]?.text ?? ''];
}

// ---------- Rémunération : bandes, compa-ratio, revue salariale de mars 2026, promotions ----------
/** Bandes de salaire par grade (France), alignées sur Administration > Compensation. Royaume-Uni : +12 %. */
export const BANDS: Record<number, { min: number; mid: number; max: number }> = {
  6: { min: 30000, mid: 34000, max: 38000 }, 7: { min: 38000, mid: 43000, max: 48000 }, 8: { min: 45000, mid: 50000, max: 56000 },
  9: { min: 52000, mid: 58000, max: 64000 }, 10: { min: 60000, mid: 68000, max: 76000 }, 11: { min: 75000, mid: 85000, max: 95000 }, 12: { min: 100000, mid: 115000, max: 130000 },
};
export const REVIEW_M = mIdx(2026, 3);
export const REVIEW_BUDGET = 0.035;
const UK_F = 1.12;
const band = (x: Row) => { const b = BANDS[x.gr]; const f = x.co === 1 ? UK_F : 1; return { min: b.min * f, mid: b.mid * f, max: b.max * f }; };
/** Tirage stable par personne, pour des données fictives reproductibles. */
const hr = (i: number, k: number) => { let t = (Math.imul(i + 1, 7919) + Math.imul(k + 1, 104729) + 0x6d2b79f5) >>> 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const PERF_P = [0.04, 0.12, 0.5, 0.26, 0.08];
const MERIT = [0, 0.012, 0.027, 0.041, 0.056];
/** Revue de mars 2026 : note de performance, promotion et augmentation de chaque personne éligible (arrivée avant octobre 2025). */
export function reviewOf(x: Row) {
  const eligible = x.h <= mIdx(2025, 9) && x.ct <= 1;
  let a = 0, perf = 4; const r = hr(x.i, 1);
  for (let k = 0; k < 5; k++) { a += PERF_P[k]; if (r < a) { perf = k; break; } }
  const promo = eligible && perf >= 3 && hr(x.i, 2) < 0.2;
  const compaNow = x.sal / band(x).mid;
  const adj = compaNow < 0.92 ? 0.008 : compaNow > 1.08 ? -0.008 : 0;
  const inc = !eligible ? 0 : promo ? 0.085 : Math.max(0, MERIT[perf] + adj + (hr(x.i, 3) - 0.5) * 0.006);
  return { eligible, perf: perf + 1, promo, inc, prev: Math.round(x.sal / (1 + inc) / 100) * 100 };
}
export const salAt = (x: Row, m: number) => (m >= REVIEW_M ? x.sal : reviewOf(x).prev);
const q = (a: number[], p: number) => { if (!a.length) return 0; const s = [...a].sort((u, v) => u - v); const i = (s.length - 1) * p, lo = Math.floor(i); return s[lo] + (s[Math.min(s.length - 1, lo + 1)] - s[lo]) * (i - lo); };

export function comp(rows: Row[], e: number) {
  const at = (m: number) => rows.filter(x => active(x, m) && x.ct <= 1);
  const a = at(e), b = at(e - 12);
  if (a.length < PAY_MIN) return null;
  const sal = (m: number) => (x: Row) => salAt(x, m);
  const compa = (l: Row[], m: number) => (l.length ? avg(l.map(x => salAt(x, m) / band(x).mid)) : null);
  const mass = (l: Row[], m: number) => l.reduce((s, x) => s + salAt(x, m) * x.fte, 0);
  const cur = (x: Row) => salAt(x, e);
  const below = a.filter(x => cur(x) < band(x).min), above = a.filter(x => cur(x) > band(x).max);
  const rev = a.map(x => ({ x, r: reviewOf(x) })).filter(z => z.r.eligible && e >= REVIEW_M);
  const revBase = rev.reduce((s, z) => s + z.r.prev, 0);
  const incAvg = revBase ? rev.reduce((s, z) => s + z.r.prev * z.r.inc, 0) / revBase : null;
  const incOf = (l: typeof rev) => (l.length >= MIN_GROUP ? avg(l.map(z => z.r.inc)) : null);
  const byGrade = GRADES.map(gr => {
    const c = a.filter(x => x.gr === gr && x.co === 0);
    const b0 = BANDS[gr];
    return { gr, n: c.length, ...b0, p25: c.length >= MIN_GROUP ? q(c.map(cur), 0.25) : null, p50: c.length >= MIN_GROUP ? q(c.map(cur), 0.5) : null, p75: c.length >= MIN_GROUP ? q(c.map(cur), 0.75) : null };
  }).filter(g => g.n > 0);
  const cr = a.map(x => cur(x) / band(x).mid);
  const hist = [[0, 0.9], [0.9, 0.97], [0.97, 1.03], [1.03, 1.1], [1.1, 9]].map(([lo, hi]) => cr.filter(v => v >= lo && v < hi).length);
  const byPerf = [1, 2, 3, 4, 5].map(p => { const l = rev.filter(z => z.r.perf === p && !z.r.promo); return { perf: p, n: l.length, inc: incOf(l), guide: MERIT[p - 1] }; });
  const byDept = DEPTS.map((name, d) => ({ d, name, cur: mass(a.filter(x => x.d === d), e), ly: mass(b.filter(x => x.d === d), e - 12) })).filter(x => x.cur > 0);
  return {
    n: a.length, mass: mass(a, e), massLy: b.length ? mass(b, e - 12) : null,
    median: q(a.map(sal(e)), 0.5), medianLy: b.length ? q(b.map(sal(e - 12)), 0.5) : null,
    compa: compa(a, e), compaLy: compa(b, e - 12),
    below: below.length / a.length, belowN: below.length, belowW: below.filter(x => x.g === 0).length, belowCost: below.reduce((s, x) => s + (band(x).min - cur(x)) * x.fte, 0),
    above: above.length / a.length, aboveN: above.length,
    incAvg, budget: REVIEW_BUDGET, eligible: rev.length,
    promo: rev.length ? rev.filter(z => z.r.promo).length / rev.length : null, promoN: rev.filter(z => z.r.promo).length,
    incW: incOf(rev.filter(z => z.x.g === 0 && !z.r.promo)), incM: incOf(rev.filter(z => z.x.g === 1 && !z.r.promo)),
    promoW: rev.filter(z => z.r.promo && z.x.g === 0).length,
    byGrade, hist, byPerf, byDept,
  };
}
