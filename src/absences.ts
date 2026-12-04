// Absences : demandes de l'équipe, historique, télétravail habituel et statut d'une personne pour un jour donné.
import type { State } from './store';
import { REQUESTS, PROFILES, Mini, hash } from './team';
import { AbsType, AbsCat, AbsFile } from './catalog';
import { isWorkday } from './selfservice';
import { weekday, addDays } from './util';

export type AbsStatus = 'en_attente' | 'validee' | 'refusee' | 'annulee';
export type AbsEntry = { id: string; who: string; type: string; from: string; to: string; days: number; status: AbsStatus; half?: 'am' | 'pm'; src: 'req' | 'mine' | 'hist'; comment?: string; file?: AbsFile };

/** Absences passées ou déjà validées, pour que les calendriers aient de la matière dès le début de la démo. */
const HIST: AbsEntry[] = [
  { id: 'h1', who: 'elise', type: 'Enfant malade', from: '2026-12-03', to: '2026-12-03', days: 1, status: 'validee', src: 'hist' },
  { id: 'h2', who: 'hugo', type: 'Congés payés', from: '2026-11-16', to: '2026-11-20', days: 5, status: 'validee', src: 'hist' },
  { id: 'h3', who: 'louis', type: 'Congés payés', from: '2026-08-03', to: '2026-08-21', days: 15, status: 'validee', src: 'hist' },
  { id: 'h4', who: 'louis', type: 'RTT', from: '2026-11-13', to: '2026-11-13', days: 1, status: 'validee', src: 'hist' },
  { id: 'h5', who: 'louis', type: 'Congés payés', from: '2026-12-28', to: '2026-12-31', days: 4, status: 'validee', src: 'hist' },
  { id: 'h6', who: 'lea', type: 'RTT', from: '2026-11-27', to: '2026-11-27', days: 1, status: 'validee', src: 'hist' },
  { id: 'h7', who: 'sami', type: 'Congés payés', from: '2026-10-26', to: '2026-10-30', days: 5, status: 'validee', src: 'hist' },
  { id: 'h8', who: 'marc', type: 'Congés payés', from: '2026-12-28', to: '2027-01-01', days: 4, status: 'validee', src: 'hist' },
  { id: 'h9', who: 'yanis', type: 'Arrêt maladie', from: '2026-12-01', to: '2026-12-04', days: 4, status: 'validee', src: 'hist' },
  { id: 'h10', who: 'paul', type: 'Congés payés', from: '2026-12-03', to: '2026-12-04', days: 2, status: 'validee', src: 'hist' },
  { id: 'h11', who: 'chloe', type: 'RTT', from: '2026-12-03', to: '2026-12-03', days: 1, status: 'validee', src: 'hist' },
  { id: 'h12', who: 'ines', type: 'Congés payés', from: '2026-12-21', to: '2026-12-24', days: 4, status: 'validee', src: 'hist' },
  { id: 'h13', who: 'malik', type: 'Congés payés', from: '2026-12-14', to: '2026-12-18', days: 5, status: 'validee', src: 'hist' },
];

export const countryOf = (p?: Mini) => (p?.location === 'Londres' ? 'UK' : 'FR') as 'FR' | 'UK';
export const typesFor = (s: State, p?: Mini): AbsType[] => s.config.absTypes.filter(t => t.country === countryOf(p));
export const typeByLabel = (s: State, label: string): AbsType | undefined => s.config.absTypes.find(t => t.label === label) ?? (/t[ée]l[ée]travail/i.test(label) ? s.config.absTypes.find(t => t.id === 'tt') : undefined);
export const catOf = (s: State, label: string): AbsCat => typeByLabel(s, label)?.cat ?? 'evenement';

/** Toutes les demandes connues : demandes de l'équipe (validées par le manager), demandes faites pendant la démo, historique. */
export function entriesOf(s: State, who?: string): AbsEntry[] {
  const req: AbsEntry[] = REQUESTS.filter(r => r.cat === 'Absence' || r.cat === 'Télétravail').map(r => ({
    id: r.id, who: r.who, type: r.cat === 'Télétravail' ? 'Télétravail' : r.kind, from: r.from, to: r.to ?? r.from, days: Number((r.days ?? '1').replace(/\D/g, '')) || 1,
    status: s.decided[r.id] === 'ok' ? 'validee' : s.decided[r.id] === 'ko' ? 'refusee' : 'en_attente', src: 'req', comment: r.detail,
  }));
  const mine: AbsEntry[] = s.mine.leaves.map(l => ({ id: l.id, who: l.who, type: l.type, from: l.from, to: l.to, days: l.days, status: l.status ?? 'en_attente', half: l.half, src: 'mine', comment: l.comment, file: l.file }));
  return [...req, ...mine, ...HIST].filter(e => !who || e.who === who).sort((a, b) => b.from.localeCompare(a.from));
}

/** Jours de télétravail habituels (1 = lundi), déduits du rythme de la personne. */
export function ttWeekdays(p: Mini): number[] {
  const w = PROFILES[p.id]?.work ?? '';
  const n = /2 (jours )?(en )?t[ée]l[ée]travail|2 jours de t/.test(w) ? 2 : /1 jour/.test(w) ? 1 : /4 jours au bureau/.test(w) ? 1 : p.dept === 'Tech' ? 2 : p.id === 'louis' ? 2 : 1 + (hash(p.id + 'tt') > 0.6 ? 1 : 0);
  const start = 1 + Math.floor(hash(p.id + 'wd') * 5);
  return Array.from({ length: n }, (_, i) => ((start - 1 + i * 2) % 5) + 1);
}

export type DayKind = '' | 'we' | 'ferie' | 'abs' | 'pending' | 'tt';
export function dayInfo(s: State, p: Mini, d: string, list = entriesOf(s, p.id)): { k: DayKind; label?: string; half?: 'am' | 'pm' } {
  const wd = weekday(d);
  if (wd === 0 || wd === 6) return { k: 'we' };
  if (!isWorkday(d)) return { k: 'ferie', label: 'Jour férié' };
  if (p.away && d >= p.away.from && (!p.away.to || d <= p.away.to)) return { k: 'abs', label: p.away.label };
  const e = list.find(x => d >= x.from && d <= x.to && x.status !== 'refusee' && x.status !== 'annulee');
  if (e) return { k: catOf(s, e.type) === 'teletravail' ? 'tt' : e.status === 'en_attente' ? 'pending' : 'abs', label: e.type, half: e.half };
  if (ttWeekdays(p).includes(wd)) return { k: 'tt', label: 'Télétravail habituel' };
  return { k: '' };
}

export const STATUS_L: Record<AbsStatus, [string, string]> = { en_attente: ['En attente', 'warn'], validee: ['Validée', 'good'], refusee: ['Refusée', 'bad'], annulee: ['Annulée', ''] };

/** Type télétravail du pays de la personne et son plafond hebdomadaire (réglé par l'Admin SIRH). */
export const ttType = (s: State, p?: Mini) => typesFor(s, p).find(t => t.cat === 'teletravail');
export const mondayOf = (d: string) => addDays(d, -((weekday(d) + 6) % 7));

/** Jours de télétravail d'une semaine (habituels et déclarés), une demi-journée comptant pour 0,5. */
export function ttWeek(s: State, p: Mini, monday: string, list = entriesOf(s, p.id)): { count: number; days: string[] } {
  let count = 0; const days: string[] = [];
  for (let i = 0; i < 5; i++) { const d = addDays(monday, i); const inf = dayInfo(s, p, d, list); if (inf.k === 'tt') { count += inf.half ? 0.5 : 1; days.push(d); } }
  return { count, days };
}

/** Vérifie le plafond de télétravail pour une demande : renvoie la première semaine qui le dépasserait, ou null. */
export function ttOverCap(s: State, p: Mini, from: string, to: string, half?: 'am' | 'pm'): null | { max: number; week: string; count: number; days: string[] } {
  const max = ttType(s, p)?.maxPerWeek;
  if (!max) return null;
  const list = entriesOf(s, p.id);
  const req: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) if (isWorkday(d)) req.push(d);
  for (const w of [...new Set(req.map(mondayOf))]) {
    let count = 0; const days: string[] = [];
    for (let i = 0; i < 5; i++) {
      const d = addDays(w, i);
      if (req.includes(d)) { count += half && from === to ? 0.5 : 1; days.push(d); continue; }
      const inf = dayInfo(s, p, d, list);
      if (inf.k === 'tt') { count += inf.half ? 0.5 : 1; days.push(d); }
    }
    if (count > max) return { max, week: w, count, days };
  }
  return null;
}
