import { LANG } from './i18n';
export const addDays = (iso: string, n: number) => {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export const diffDays = (a: string, b: string) =>
  Math.round((Date.parse(a + 'T12:00:00Z') - Date.parse(b + 'T12:00:00Z')) / 864e5);

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOIS_C = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

export const fmtDate = (iso: string, opts: { day?: boolean; short?: boolean; year?: boolean } = {}) => {
  if (!iso) return '';
  const d = new Date(iso + 'T12:00:00Z');
  if (LANG === 'en') {
    const m = d.toLocaleString('en-GB', { month: opts.short ? 'short' : 'long', timeZone: 'UTC' });
    const s = `${d.getUTCDate()} ${m}${opts.year === false ? '' : ' ' + d.getUTCFullYear()}`;
    return opts.day ? `${d.toLocaleString('en-GB', { weekday: 'long', timeZone: 'UTC' })} ${s}` : s;
  }
  const m = opts.short ? MOIS_C[d.getUTCMonth()] : MOIS[d.getUTCMonth()];
  const s = `${d.getUTCDate()} ${m}${opts.year === false ? '' : ' ' + d.getUTCFullYear()}`;
  return opts.day ? `${JOURS[d.getUTCDay()]} ${s}` : s;
};

export const weekday = (iso: string) => new Date(iso + 'T12:00:00Z').getUTCDay();

export const nextBusinessDay = (iso: string, n = 1) => {
  let d = iso; let k = 0;
  while (k < n) { d = addDays(d, 1); const w = weekday(d); if (w !== 0 && w !== 6) k++; }
  return d;
};

export const prevBusinessDay = (iso: string) => {
  let d = addDays(iso, -1);
  while (weekday(d) === 0 || weekday(d) === 6) d = addDays(d, -1);
  return d;
};

// Devise d'affichage choisie dans les réglages. Les montants sont stockés en euros, convertis au taux du jour (fictif).
export type Cur = 'EUR' | 'GBP';
let savedCur: string | null = null;
try { savedCur = localStorage.getItem('vela-cur'); } catch { /* stockage indisponible */ }
export let CUR: Cur = savedCur === 'GBP' ? 'GBP' : 'EUR';
export const EUR_GBP = 0.85;
const curSubs = new Set<(c: Cur) => void>();
export function onCur(f: (c: Cur) => void) { curSubs.add(f); return () => { curSubs.delete(f); }; }
export function setCur(c: Cur) { CUR = c; try { localStorage.setItem('vela-cur', c); } catch { /* ignore */ } curSubs.forEach(f => f(c)); }
export const money = (n: number, from: Cur = 'EUR') => {
  const v = from === CUR ? n : from === 'EUR' ? n * EUR_GBP : n / EUR_GBP;
  const sym = CUR === 'GBP' ? '£' : '€';
  const num = new Intl.NumberFormat(LANG === 'en' ? 'en-GB' : 'fr-FR', { maximumFractionDigits: 0 }).format(Math.round(v));
  return LANG === 'en' || CUR === 'GBP' ? sym + num : num + ' ' + sym;
};
export const euros = (n: number) => money(n, 'EUR');

export const uid = (p = 'id') => p + '-' + Math.random().toString(36).slice(2, 8);

export const firstName = (n: string) => n.split(' ')[0];

export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
