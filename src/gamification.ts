// Reconnaissance : kudos rattachés aux valeurs, badges de compétence, rythme d'apprentissage hebdomadaire.
// Principe : le jeu sert la personne, jamais la surveillance. Pas de classement, pas de points, rien de visible
// par le manager ou les RH sur le rythme d'apprentissage.
import type { State } from './store';
import { ROLE_PERSON } from './store';
import type { BadgeDef } from './gamifConfig';
import { byId, hash, ACTIVE } from './team';
import { addDays, diffDays, weekday, firstName, norm } from './util';
import { entriesOf, catOf, mondayOf } from './absences';
import type { Role } from './data';
import { LANG, t as tx } from './i18n';
const EN = () => LANG === 'en';

export type { Kudo, BadgeGrant, Prefs } from './gamifConfig';
export { SEED_KUDOS, SEED_GRANTS } from './gamifConfig';
import type { Kudo } from './gamifConfig';

/** Personne courante (Leïla pour le rôle nouvelle arrivante). */
export const meOf = (s: State) => ROLE_PERSON[s.role];
export const nameOf = (id: string) => (id === 'journeh' ? 'Leïla Karimi' : byId(id)?.name ?? id);
export const roleOf = (pid: string): Role | undefined => (Object.entries(ROLE_PERSON) as [Role, string][]).find(([, p]) => p === pid)?.[0];

// ---------- Kudos ----------

/** Kudos visibles par la personne connectée : publics, ou privés si elle est l'auteur, le destinataire ou son manager. */
export function kudosVisible(s: State, k: Kudo) {
  const me = meOf(s);
  return k.pub || k.from === me || k.to === me || byId(k.to)?.managerId === me || ['rh', 'drh', 'hrbp'].includes(s.role);
}
export const kudosTo = (s: State, who: string) => s.kudos.filter(k => k.to === who && k.date <= s.today && kudosVisible(s, k)).sort((a, b) => b.date.localeCompare(a.date));

/** Équipe du manager sans retour positif depuis N jours (signal privé, rien n'est publié). */
export function kudosNudge(s: State): { id: string; name: string; days: number | null }[] {
  const c = s.config.gamif.kudos;
  if (!c.on || !c.nudge || s.role !== 'manager') return [];
  const me = meOf(s);
  return ACTIVE.filter(p => p.managerId === me && (!p.hireDate || p.hireDate <= s.today)).map(p => {
    const last = s.kudos.filter(k => k.to === p.id && k.date <= s.today).map(k => k.date).sort().pop();
    return { id: p.id, name: p.name, days: last ? diffDays(s.today, last) : null };
  }).filter(x => x.days === null || x.days > c.nudgeDays);
}

/** Aide de Vela : un kudo utile dit ce qui a fait la différence et ce que ça a changé. */
export function improveKudo(s: State, to: string, text: string, value?: string): { specific: boolean; tip: string; suggestion: string } {
  const t = norm(text);
  const specific = text.trim().length >= 70 && (/\d/.test(t) || /grace|parce|ce qui|resultat|client|a permis|change|gagne|moins|plus de/.test(t));
  const fn = firstName(nameOf(to));
  const obj = (s.objectives[to] ?? []).filter(o => o.active).sort((a, b) => b.progress - a.progress)[0];
  const core = text.trim().replace(/^(merci|bravo|kudos)[^a-z]*/i, '').replace(/[.!\s]+$/, '');
  const base = core ? core.charAt(0).toLowerCase() + core.slice(1) : EN() ? 'your help this week' : 'ton aide cette semaine';
  const suggestion = EN()
    ? `Thank you ${fn} for ${base}${obj ? `, on "${tx(obj.title)}"` : ''}. What it changed: [a result, a customer, a deadline].${value ? ` That is exactly what we mean by "${tx(value)}".` : ''}`
    : `Merci ${fn} pour ${base}${obj ? `, sur « ${obj.title} »` : ''}. Ce que ça a changé : [un résultat, un client, un délai].${value ? ` C’est exactement ce qu’on appelle « ${value} ».` : ''}`;
  const tip = specific ? 'Ton message est précis : il dit ce qui a été fait et ce que ça a changé.' : `Un merci précis compte plus qu’un merci fréquent. Dis ce que ${fn} a fait et ce que ça a changé : un résultat, un client, un délai.`;
  return { specific, tip, suggestion };
}

// ---------- Badges ----------

export type Earned = { def: BadgeDef; date: string; until?: string; note?: string; by?: string };

/** Badges obtenus : formations terminées, module sécurité de l'arrivée, attributions manuelles. */
export function badgesOf(s: State, who: string): Earned[] {
  const c = s.config.gamif.badges;
  if (!c.on) return [];
  const out: Earned[] = [];
  const until = (d: BadgeDef, date: string) => (d.expires ? addDays(date, Math.round(d.expires * 30.44)) : undefined);
  for (const d of c.defs.filter(x => x.on)) {
    if (d.rule.kind === 'course') {
      const course = d.rule.course;
      const e = s.learning.enroll.filter(x => x.who === who && x.course === course && x.status === 'termine' && (x.done ?? x.date) <= s.today).sort((a, b) => (b.done ?? b.date).localeCompare(a.done ?? a.date))[0];
      if (e) out.push({ def: d, date: e.done ?? e.date, until: until(d, e.done ?? e.date) });
    } else if (d.rule.kind === 'onboarding') {
      const o = s.onboarding;
      if (who === 'journeh' && o && o.elearning.securite >= 100) { const date = s.journey.done.secu ? s.today : o.startDate; out.push({ def: d, date: date > s.today ? s.today : date, until: until(d, date) }); }
    }
    for (const g of s.badgeGrants.filter(g => g.who === who && g.badge === d.id && g.date <= s.today)) out.push({ def: d, date: g.date, until: until(d, g.date), note: g.note, by: g.by });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}
export const badgeFor = (s: State, course: string) => s.config.gamif.badges.on ? s.config.gamif.badges.defs.find(d => d.on && d.rule.kind === 'course' && d.rule.course === course) : undefined;

// ---------- Rythme d'apprentissage ----------

export type Week = { monday: string; state: 'ok' | 'pause' | 'miss' | 'now' | 'future' };

export const rhythmOn = (s: State, who: string) => {
  const c = s.config.gamif.rhythm;
  if (!c.on) return false;
  const p = s.prefs[who]?.rhythm;
  return p ?? c.defaultOn;
};

/** Semaines d'apprentissage : une activité suffit ; une semaine d'absence met la série en pause sans la casser. */
export function rhythmOf(s: State, who: string, n = 16): { weeks: Week[]; streak: number; thisWeek: boolean; paused: number } {
  const cur = mondayOf(s.today);
  const abs = entriesOf(s, who).filter(e => e.status === 'validee' && catOf(s, e.type) !== 'teletravail');
  const offDays = (mon: string) => { let k = 0; for (let i = 0; i < 5; i++) { const d = addDays(mon, i); if (abs.some(e => e.from <= d && e.to >= d)) k++; } return k; };
  const real = (mon: string) => s.learning.enroll.some(e => e.who === who && [e.date, e.done].some(d => d && d >= mon && d <= addDays(mon, 6) && d <= s.today))
    || (who === 'journeh' && !!s.onboarding && s.onboarding.elearning.securite >= 100 && mondayOf(s.onboarding.startDate) === mon);
  const start = who === 'journeh' && s.onboarding ? mondayOf(s.onboarding.startDate) : '';
  const weeks: Week[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const mon = addDays(cur, -7 * i);
    if (start && mon < start) continue;
    const r = real(mon);
    if (mon === cur) { weeks.push({ monday: mon, state: r ? 'ok' : 'now' }); continue; }
    if (offDays(mon) >= 3) { weeks.push({ monday: mon, state: 'pause' }); continue; }
    const sim = who !== 'journeh' && hash(who + mon) < 0.8;
    weeks.push({ monday: mon, state: r || sim ? 'ok' : 'miss' });
  }
  let streak = 0;
  for (let i = weeks.length - 1; i >= 0; i--) { const w = weeks[i]; if (w.state === 'now' || w.state === 'pause') continue; if (w.state === 'ok') streak++; else break; }
  return { weeks, streak, thisWeek: weeks[weeks.length - 1]?.state === 'ok', paused: weeks.filter(w => w.state === 'pause').length };
}

/** Heure d'envoi des notifications : jamais hors plage ni le week-end (droit à la déconnexion). */
export function sendWindow(s: State, who: string): string {
  const c = s.config.gamif.notif;
  const cty = byId(who)?.location === 'Londres' ? 'UK' : 'FR';
  const h = c.hours[cty];
  return EN() ? `${c.weekend ? 'every day' : 'Monday to Friday'}, ${h.from}:00 to ${h.to}:00` : `${c.weekend ? 'tous les jours' : 'du lundi au vendredi'}, de ${h.from} h à ${h.to} h`;
}
export const isWeekend = (d: string) => [0, 6].includes(weekday(d));
