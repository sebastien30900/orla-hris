// Formation : règles partagées entre la page, Vela et les tableaux de bord.
import type { State } from './store';
import { ROLE_PERSON } from './store';
import { Course, Enroll, EnrollStatus } from './catalog';
import { orgPeople } from './OrgChart';
import { Mini, hash } from './team';

export const meId = (s: State) => ROLE_PERSON[s.role];
export const courseOf = (s: State, id: string) => s.learning.courses.find(c => c.id === id);
export const enrollOf = (s: State, who: string) => s.learning.enroll.filter(e => e.who === who && e.status !== 'annule');
export const ACTIVE: EnrollStatus[] = ['a_faire', 'en_attente', 'inscrit', 'liste', 'en_cours'];

/** Statut d'une personne sur un module obligatoire : inscription réelle, sinon état simulé stable. */
export function mandatoryStatus(s: State, who: string, c: Course): EnrollStatus {
  const e = s.learning.enroll.find(x => x.who === who && x.course === c.id && x.status !== 'annule');
  if (e) return e.status;
  const h = hash(who + c.id);
  return h < 0.62 ? 'termine' : h < 0.82 ? 'en_cours' : 'a_faire';
}

/** Personnes du périmètre formation : équipe Produit et Tech pour Inès, toute l'entreprise pour la DRH. */
export function scopePeople(s: State): Mini[] {
  const all = orgPeople(s).filter(p => (!p.hireDate || p.hireDate <= s.today) && !(p.exitDate && p.exitDate < s.today) && p.id !== 'journeh');
  return s.role === 'drh' ? all : all.filter(p => ['Produit', 'Tech'].includes(p.dept));
}

/** Nombre de formations terminées dans l'année, réelles ou simulées pour l'historique. */
export const doneCount = (s: State, who: string) => s.learning.enroll.filter(e => e.who === who && e.status === 'termine' && (e.done ?? '') >= '2026-01-01').length + Math.floor(hash(who + 'tr') * 3);

export const sessionOf = (c: Course, id?: string) => c.sessions?.find(x => x.id === id);
export const seatsLeft = (c: Course, id?: string) => { const x = sessionOf(c, id); return x ? Math.max(0, x.seats - x.taken) : Infinity; };

/** Trouve une formation par mots du titre, pour Vela. */
export function findCourse(s: State, text: string): Course | undefined {
  const t = text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const keys: [RegExp, string][] = [[/phishing|fraude|hameconn/, 'phishing'], [/rgpd|donnees perso/, 'rgpd'], [/feedback/, 'feedback'], [/prise de parole|parler en public/, 'parole'], [/ideation/, 'ideation'], [/data|donnees/, 'data'], [/futurs? managers?|parcours manager/, 'manager'], [/nego/, 'nego'], [/sql/, 'sql'], [/temps|priorit/, 'temps'], [/anglais|english/, 'anglais'], [/discovery/, 'discovery']];
  const k = keys.find(([re]) => re.test(t));
  if (k) return courseOf(s, k[1]);
  return s.learning.courses.find(c => t.includes(c.title.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').slice(0, 14)));
}

export const isLearningAdmin = (s: State) => s.role === 'hrbp';
export type { Enroll };
