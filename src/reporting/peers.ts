// Benchmark entre entreprises : chaque client de Vela (tenant) peut comparer ses indicateurs à ceux d'autres
// entreprises du même secteur et/ou de la même tranche d'effectif. Les autres entreprises sont fictives et anonymes.
// Règles : donnant-donnant (il faut partager ses agrégats pour voir ceux des autres), définitions standard
// uniquement, aucun résultat sous 5 entreprises, rémunération jamais visible des managers.
import type { RepRole } from './catalog';
import { A, DEFAULT_FILTERS, select, kpis, comp, pay, engagement } from './engine';

export type PeerGroup = 'secteur' | 'taille' | 'both';
export interface PeerCfg { on: boolean; share: boolean; roles: RepRole[] }
export const DEFAULT_PEER: PeerCfg = { on: true, share: true, roles: ['manager', 'hrbp', 'drh', 'rh', 'ceo'] };
/** Seuil fixe : aucun indicateur comparé sous 5 entreprises. */
export const MIN_CO = 5;

export const SECTORS = ['Logiciel et SaaS', 'Transport et logistique', 'Industrie', 'Services aux entreprises', 'Commerce et distribution', 'Santé et action sociale'];
export const SIZES = ['50 à 199 salariés', '200 à 499 salariés', '500 à 999 salariés', '1 000 salariés et plus'];
/** Fiche du tenant Orféo, telle que la voit le back-office Vela. */
export const TENANT = { id: 'orfeo-7f3a', region: 'Paris (eu-west-3)', sector: 0, naf: '58.29C', size: 1, since: '2026-09-01', lastPush: '2026-12-01', pushTime: '02:10', key: 'Clé de chiffrement propre au tenant (KMS)' };

/** Indicateurs comparables : ceux du catalogue standard et ceux de l'enquête d'engagement. */
export type PeerKey = 'hc' | 'women' | 'age' | 'sen' | 'attr' | 'vattr' | 'early' | 'w10' | 'absRate' | 'absDays' | 'trained' | 'hours'
  | 'mass' | 'median' | 'compa' | 'incAvg' | 'below' | 'promo' | 'gap' | 'incW' | 'engE' | 'engIts' | 'engInc' | 'engWb';
type Share = 'core' | 'pay' | 'band' | 'eng';
const DEF: Record<PeerKey, { base: number; share: Share; sd?: number }> = {
  hc: { base: 0, share: 'core' }, women: { base: 0.45, share: 'core', sd: 0.12 }, age: { base: 39, share: 'core', sd: 0.06 }, sen: { base: 5.2, share: 'core', sd: 0.2 },
  attr: { base: 0.13, share: 'core' }, vattr: { base: 0.085, share: 'core' }, early: { base: 0.18, share: 'core' }, w10: { base: 0.3, share: 'core' },
  absRate: { base: 0.045, share: 'core' }, absDays: { base: 8.6, share: 'core' }, trained: { base: 0.55, share: 'core', sd: 0.14 }, hours: { base: 11, share: 'core' },
  mass: { base: 0, share: 'pay' }, median: { base: 43000, share: 'pay', sd: 0.08 }, compa: { base: 1, share: 'band', sd: 0.03 }, incAvg: { base: 0.033, share: 'pay', sd: 0.12 },
  below: { base: 0, share: 'band' }, promo: { base: 0.07, share: 'pay' }, gap: { base: 0.05, share: 'band', sd: 0.3 }, incW: { base: 0.031, share: 'pay', sd: 0.14 },
  engE: { base: 0.7, share: 'eng', sd: 0.06 }, engIts: { base: 0.66, share: 'eng', sd: 0.07 }, engInc: { base: 0.73, share: 'eng', sd: 0.05 }, engWb: { base: 0.64, share: 'eng', sd: 0.07 },
};
export const PEER_KEYS = Object.keys(DEF) as PeerKey[];
/** Écart au secteur de référence, par secteur (les autres indicateurs valent 1). */
const SEC_F: Partial<Record<PeerKey, number>>[] = [
  { women: 0.85, age: 0.9, sen: 0.75, attr: 1.25, vattr: 1.3, early: 1.15, absRate: 0.68, absDays: 0.7, trained: 1.12, hours: 1.25, median: 1.15, promo: 1.2, gap: 0.9, engE: 1.03 },
  { women: 0.6, age: 1.08, sen: 1.15, attr: 1.05, absRate: 1.45, absDays: 1.4, trained: 0.95, hours: 0.8, median: 0.82, w10: 0.7, gap: 1.2, engE: 0.95 },
  { women: 0.55, age: 1.1, sen: 1.4, attr: 0.7, vattr: 0.65, absRate: 1.25, absDays: 1.25, hours: 1.1, median: 0.92, w10: 0.65, gap: 1.1 },
  { women: 1.05, age: 0.95, attr: 1.15, vattr: 1.2, absRate: 0.9, median: 1.05, promo: 1.1 },
  { women: 1.25, age: 0.95, sen: 0.9, attr: 1.35, early: 1.3, absRate: 1.2, absDays: 1.2, trained: 0.85, median: 0.8, gap: 1.15 },
  { women: 1.55, age: 1.05, attr: 1.1, absRate: 1.6, absDays: 1.55, trained: 1.1, median: 0.84, w10: 1.4, engWb: 0.92 },
];
const SIZE_F: Partial<Record<PeerKey, number>>[] = [
  { trained: 0.85, hours: 0.8, absRate: 0.9, promo: 1.1, sen: 0.85 },
  {},
  { trained: 1.08, hours: 1.12, absRate: 1.05, sen: 1.08, median: 1.03 },
  { trained: 1.15, hours: 1.25, absRate: 1.1, sen: 1.15, median: 1.06, gap: 0.9 },
];
const HC_RANGE = [[60, 199], [200, 499], [500, 999], [1000, 4200]];
const COUNT: number[][] = [ // entreprises par secteur (lignes) et tranche d'effectif (colonnes)
  [14, 9, 6, 5], [9, 11, 7, 6], [8, 10, 9, 7], [10, 8, 5, 3], [7, 7, 6, 5], [5, 6, 4, 3],
];

function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = (r: () => number) => (r() + r() + r() + r() - 2) / 0.577; // loi normale centrée réduite, approchée

interface Peer { id: string; sector: number; size: number; hc: number; shares: Record<Share, boolean>; v: Partial<Record<PeerKey, number>> }
/** Les autres tenants qui partagent leurs agrégats : identifiants pseudonymes, jamais de nom. */
export const PEERS: Peer[] = (() => {
  const r = rng(20261204); const out: Peer[] = [];
  COUNT.forEach((row, sec) => row.forEach((n, size) => {
    for (let i = 0; i < n; i++) {
      const [lo, hi] = HC_RANGE[size]; const hc = Math.round(lo + (hi - lo) * Math.pow(r(), 1.4));
      // Même secteur et même taille qu'Orféo : 9 entreprises, dont 7 partagent la rémunération, 6 les bandes et 4 seulement l'engagement.
      const mine = sec === TENANT.sector && size === TENANT.size;
      const shares: Record<Share, boolean> = { core: true, pay: mine ? i < 7 : r() < 0.72, band: mine ? i < 6 : r() < 0.6, eng: mine ? i % 2 === 0 && i < 8 : r() < 0.55 };
      const v: Partial<Record<PeerKey, number>> = {};
      for (const k of PEER_KEYS) {
        if (k === 'hc') { v.hc = hc; continue; }
        if (k === 'mass' || k === 'below') continue;
        const d = DEF[k]; const f = (SEC_F[sec][k] ?? 1) * (SIZE_F[size][k] ?? 1);
        let x = d.base * f * (1 + (d.sd ?? 0.18) * gauss(r));
        if (d.base < 1) x = Math.max(0.001, Math.min(0.98, x));
        v[k] = x;
      }
      v.mass = hc * (v.median ?? 43000) * 1.04;
      v.below = Math.max(0, Math.round(hc * 0.045 * (1 + 0.6 * gauss(r))));
      out.push({ id: `t-${(sec + 1) * 1000 + size * 100 + i}`, sector: sec, size, hc, shares, v });
    }
  }));
  return out;
})();

export const groupOf = (g: PeerGroup) => PEERS.filter(p => (g === 'taille' || p.sector === TENANT.sector) && (g === 'secteur' || p.size === TENANT.size));
export const groupLabel = (g: PeerGroup) => g === 'secteur' ? SECTORS[TENANT.sector] : g === 'taille' ? SIZES[TENANT.size] : `${SECTORS[TENANT.sector]}, ${SIZES[TENANT.size]}`;
export const groupShort = (g: PeerGroup) => g === 'secteur' ? 'Même secteur' : g === 'taille' ? 'Même taille' : 'Secteur et taille';

export interface PeerStat { n: number; ok: boolean; med: number; p25: number; p75: number }
const quant = (xs: number[], q: number) => { const s = [...xs].sort((a, b) => a - b); const i = (s.length - 1) * q; const lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
export function peerStat(k: PeerKey, g: PeerGroup): PeerStat {
  const xs = groupOf(g).filter(p => p.shares[DEF[k].share]).map(p => p.v[k]).filter((x): x is number => x !== undefined);
  if (xs.length < MIN_CO) return { n: xs.length, ok: false, med: 0, p25: 0, p75: 0 };
  const rd = (x: number) => (k === 'hc' || k === 'below' ? Math.round(x) : x);
  return { n: xs.length, ok: true, med: rd(quant(xs, 0.5)), p25: rd(quant(xs, 0.25)), p75: rd(quant(xs, 0.75)) };
}
export const isPayKey = (k: PeerKey) => DEF[k].share === 'pay' || DEF[k].share === 'band';

/** Position d'une valeur dans le groupe : 1 = quart le plus bas, 4 = quart le plus haut. */
export const quartile = (v: number, st: PeerStat) => (v < st.p25 ? 1 : v < st.med ? 2 : v <= st.p75 ? 3 : 4);
export function posText(v: number, st: PeerStat) {
  const q = quartile(v, st);
  return q === 1 ? 'dans le quart le plus bas' : q === 2 ? 'sous la médiane' : q === 3 ? 'au-dessus de la médiane' : 'dans le quart le plus haut';
}
/** Mieux ou moins bien que la médiane, selon le sens d'amélioration de l'indicateur. */
export const better = (v: number, st: PeerStat, good: 'up' | 'down' | 'none') => (good === 'none' || Math.abs(v - st.med) < 1e-9 ? null : (v > st.med) === (good === 'up'));

export const canPeer = (cfg: PeerCfg, role: string) => cfg.on && cfg.roles.includes(role as RepRole);

/** Nombres bruts (effectif, masse salariale, nombre de personnes) : rien à comparer d'une entreprise à l'autre. Seuls les ratios, pourcentages et moyennes par personne le sont. */
export const RAW_KEYS: PeerKey[] = ['hc', 'mass', 'below'];
export const isRawKey = (k: string) => (RAW_KEYS as string[]).includes(k);
export const CMP_KEYS = PEER_KEYS.filter(k => !isRawKey(k));
/** Groupe le plus fin d'abord (secteur et taille), puis le secteur, puis la taille, quand il manque des entreprises. */
export const LEVELS: PeerGroup[] = ['both', 'secteur', 'taille'];
export type AutoStat = PeerStat & { g: PeerGroup; fine: boolean };
export function autoStat(k: PeerKey): AutoStat {
  for (const g of LEVELS) { const st = peerStat(k, g); if (st.ok) return { ...st, g, fine: g === 'both' }; }
  return { ...peerStat(k, 'both'), g: 'both', fine: true };
}
/** Précision affichée quand la comparaison n'a pas pu se faire au niveau le plus fin. */
export const fallbackText = (st: AutoStat, en: boolean) => st.fine || !st.ok ? '' : st.g === 'secteur'
  ? (en ? 'same sector only: not enough companies of the same size' : 'même secteur seulement : pas assez d’entreprises de même taille')
  : (en ? 'same size only: not enough companies in the sector' : 'même taille seulement : pas assez d’entreprises du secteur');

/** Libellés et sens des indicateurs comparables (pour la voix et le tableau de l'administration). */
export const PEER_META: Record<PeerKey, { label: string; unit: 'nb' | 'pct' | 'eur' | 'ans' | 'jours' | 'heures' | 'ratio'; good: 'up' | 'down' | 'none'; sec: string }> = {
  hc: { label: 'Effectif fin de mois', unit: 'nb', good: 'none', sec: 'Effectifs' }, women: { label: 'Part de femmes', unit: 'pct', good: 'none', sec: 'Effectifs' },
  age: { label: 'Âge moyen', unit: 'ans', good: 'none', sec: 'Effectifs' }, sen: { label: 'Ancienneté moyenne', unit: 'ans', good: 'none', sec: 'Effectifs' },
  attr: { label: 'Attrition annualisée', unit: 'pct', good: 'down', sec: 'Rétention' }, vattr: { label: 'Dont volontaire', unit: 'pct', good: 'down', sec: 'Rétention' },
  early: { label: 'Turnover moins d’un an', unit: 'pct', good: 'down', sec: 'Rétention' }, w10: { label: 'Femmes en G10 et plus', unit: 'pct', good: 'up', sec: 'Rétention' },
  absRate: { label: 'Absentéisme maladie', unit: 'pct', good: 'down', sec: 'Absences et formation' }, absDays: { label: 'Jours d’absence par personne', unit: 'jours', good: 'down', sec: 'Absences et formation' },
  trained: { label: 'Salariés formés', unit: 'pct', good: 'up', sec: 'Absences et formation' }, hours: { label: 'Heures de formation par personne', unit: 'heures', good: 'up', sec: 'Absences et formation' },
  mass: { label: 'Masse salariale annuelle', unit: 'eur', good: 'none', sec: 'Rémunération et égalité' }, median: { label: 'Salaire médian', unit: 'eur', good: 'none', sec: 'Rémunération et égalité' },
  compa: { label: 'Compa-ratio moyen', unit: 'ratio', good: 'none', sec: 'Rémunération et égalité' }, incAvg: { label: 'Augmentation moyenne', unit: 'pct', good: 'none', sec: 'Rémunération et égalité' },
  below: { label: 'Sous le minimum de bande', unit: 'nb', good: 'down', sec: 'Rémunération et égalité' }, promo: { label: 'Taux de promotion', unit: 'pct', good: 'none', sec: 'Rémunération et égalité' },
  gap: { label: 'Écart femmes hommes à grade égal', unit: 'pct', good: 'down', sec: 'Rémunération et égalité' }, incW: { label: 'Augmentation des femmes', unit: 'pct', good: 'none', sec: 'Rémunération et égalité' },
  engE: { label: 'Engagement', unit: 'pct', good: 'up', sec: 'Engagement' }, engIts: { label: 'Intention de rester', unit: 'pct', good: 'up', sec: 'Engagement' },
  engInc: { label: 'Sentiment d’inclusion', unit: 'pct', good: 'up', sec: 'Engagement' }, engWb: { label: 'Bien-être', unit: 'pct', good: 'up', sec: 'Engagement' },
};

/** Valeurs d'Orféo (définitions standard), pour tout Orféo ou pour la ligne du manager. */
export function ownValues(manager: boolean): Partial<Record<PeerKey, number | null>> {
  const f = manager ? { ...DEFAULT_FILTERS, mgr: 1 } : DEFAULT_FILTERS;
  const rows = select(f); const k = kpis(rows, A); const c = manager ? null : comp(rows, A); const p = manager ? null : pay(rows, A);
  const e = engagement(manager ? [0] : []);
  return {
    hc: k.hc, women: k.women, age: k.age, sen: k.sen, attr: k.attr, vattr: k.vattr, early: k.early, w10: k.w10, absRate: k.absRate, absDays: k.absDays, trained: k.trained, hours: k.hours,
    mass: c?.mass ?? null, median: c?.median ?? null, compa: c?.compa ?? null, incAvg: c?.incAvg ?? null, below: c?.belowN ?? null, promo: c?.promo ?? null, gap: p?.gap ?? null, incW: c?.incW ?? null,
    engE: e?.e[0] ?? null, engIts: e?.its[0] ?? null, engInc: e?.inc[0] ?? null, engWb: e?.wb[0] ?? null,
  };
}
