// Suggestions proactives d'Orla : catalogue des types d'alertes poussées aux utilisateurs.
// Orla propose de nouveaux types dans l'Administration, l'Admin HRIS décide de les afficher ou non,
// et chaque utilisateur peut ne plus voir un type quand l'Admin HRIS l'autorise.
import { LANG } from './i18n';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);

export type NudgeRole = 'manager' | 'hrbp' | 'drh' | 'rh' | 'recruteur' | 'collab' | 'ceo';
export type NudgeDef = {
  id: string; fr: string; en: string; roles: NudgeRole[];
  /** Exemple montré dans l'administration. */
  exFr: string; exEn: string;
  /** Mots qui désignent ce type à la voix (texte normalisé, sans accents). */
  kw: RegExp;
  /** Type proposé par Orla, en attente de la décision de l'Admin HRIS. */
  orla?: { whyFr: string; whyEn: string; date: string };
};

export const NUDGES: NudgeDef[] = [
  { id: 'conges', fr: 'Congés à solder avant échéance', en: 'Leave to use before it expires', roles: ['manager', 'collab'], exFr: '16 jours à solder avant le 31 mai pour Léa et Hugo', exEn: '16 days to use before 31 May for Léa and Hugo', kw: /(conges? a solder|solder|leave to use|unused leave|conges? perdus|rappel(s)? (de|des|pour les?) conges|conges)/ },
  { id: 'salaire', fr: 'Salaire sous la médiane d’un collaborateur performant', en: 'Salary below the median for a strong performer', roles: ['manager', 'hrbp', 'drh'], exFr: 'Hugo Martin est sous la médiane de son grade (compa-ratio 0,91)', exEn: 'Hugo Martin is below his grade median (compa-ratio 0.91)', kw: /(salaire|remuneration|mediane|compa|positionnement salarial|salary)/ },
  { id: 'egalite', fr: 'Écart de salaire entre femmes et hommes', en: 'Gender pay gap', roles: ['manager', 'hrbp', 'drh'], exFr: 'Écart de 6 % à poste comparable dans l’équipe', exEn: '6% gap for comparable roles in the team', kw: /(egalite|femmes? hommes?|ecart femmes|gender|parite)/ },
  { id: 'turnover', fr: 'Turnover au-dessus des équipes comparables', en: 'Turnover above comparable teams', roles: ['manager', 'hrbp', 'drh'], exFr: '14 % sur 12 mois contre 9 % pour les équipes produit', exEn: '14% over 12 months vs 9% for product teams', kw: /(turnover|depart|attrition|rotation)/ },
  { id: 'essai', fr: 'Fin de période d’essai', en: 'End of probation', roles: ['manager', 'hrbp'], exFr: 'La période d’essai de Yanis se termine dans 15 jours', exEn: 'Yanis’s probation ends in 15 days', kw: /(periode d.essai|essai|probation)/ },
  { id: 'smart', fr: 'Objectifs non SMART', en: 'Goals that are not SMART', roles: ['manager', 'collab'], exFr: '« Améliorer la qualité » n’a ni cible ni échéance', exEn: '“Improve quality” has no target or deadline', kw: /(smart|objectifs? (flous?|non))/ },
  { id: 'ecart', fr: 'Écart entre auto-évaluation et évaluation du manager', en: 'Gap between self-review and manager review', roles: ['manager'], exFr: 'Écart de 2 points avec l’auto-évaluation de Leïla', exEn: '2-point gap with Leïla’s self-review', kw: /(auto.?evaluation|ecart (de|d.)? ?(note|evaluation)|self.?review)/ },
  { id: 'vivier', fr: 'Vivier trop maigre sur une offre', en: 'Thin candidate pipeline on a job', roles: ['recruteur'], exFr: 'Business developer : 3 candidatures en 3 semaines', exEn: 'Business developer: 3 applications in 3 weeks', kw: /(vivier|pipeline|candidatures?)/ },
  { id: 'bloque', fr: 'Validations bloquées', en: 'Stuck approvals', roles: ['hrbp', 'drh', 'rh'], exFr: '4 validations attendent depuis plus de 5 jours', exEn: '4 approvals waiting for more than 5 days', kw: /(validations? bloquees?|bloque|stuck)/ },
  { id: 'oneone', fr: 'Pas de point individuel depuis 6 semaines', en: 'No one-to-one for 6 weeks', roles: ['manager'], exFr: 'Tu n’as pas vu Sami en tête-à-tête depuis le 14 octobre', exEn: 'You haven’t had a one-to-one with Sami since 14 October', kw: /(1.?1|one.?to.?one|tete.?a.?tete|point individuel)/,
    orla: { whyFr: 'Repéré dans les agendas connectés : 14 managers n’ont pas vu au moins une personne de leur équipe en tête-à-tête depuis 6 semaines. Dans ces équipes, l’engagement est plus bas de 9 points.', whyEn: 'Spotted in connected calendars: 14 managers have not had a one-to-one with at least one team member for 6 weeks. Engagement is 9 points lower in those teams.', date: '2026-12-01' } },
  { id: 'repos', fr: 'Aucun congé posé depuis 6 mois', en: 'No time off for 6 months', roles: ['manager'], exFr: 'Sami n’a posé aucun jour depuis juin', exEn: 'Sami hasn’t taken a day off since June', kw: /(aucun conge|repos|surcharge|epuisement|burn.?out|no time off)/,
    orla: { whyFr: '21 personnes n’ont posé aucun jour depuis juin. C’est un signal de surcharge connu, et ces jours risquent d’être perdus au 31 mai.', whyEn: '21 people have not taken a day off since June. It is a known overload signal, and those days may be lost on 31 May.', date: '2026-12-02' } },
  { id: 'obligatoire', fr: 'Formation obligatoire en retard dans l’équipe', en: 'Mandatory training overdue in the team', roles: ['manager'], exFr: 'Le module phishing 2026 est en retard pour 2 personnes de ton équipe', exEn: 'The 2026 phishing module is overdue for 2 people in your team', kw: /(formations? obligatoires?|phishing|conformite|mandatory)/,
    orla: { whyFr: 'Le module phishing 2026 est en retard pour 37 personnes, et seuls les RH le voient aujourd’hui. Les relances venant du manager sont suivies deux fois plus vite.', whyEn: 'The 2026 phishing module is overdue for 37 people, and only HR can see it today. Reminders from the manager get acted on twice as fast.', date: '2026-12-03' } },
];

/** État d'un type : affiché ou non, masquable ou non par l'utilisateur, ou proposé par Orla en attente. */
export type NudgeState = { on: boolean; hide: boolean; status: 'ok' | 'propose' | 'refuse' };
export type NudgesCfg = Record<string, NudgeState>;
export const DEFAULT_NUDGES: NudgesCfg = Object.fromEntries(NUDGES.map(n => [n.id, n.orla ? { on: false, hide: true, status: 'propose' } : { on: true, hide: !['egalite', 'essai'].includes(n.id), status: 'ok' }]));

export const nudgeLabel = (n: NudgeDef) => L(n.fr, n.en);
export const nudgeById = (id: string) => NUDGES.find(n => n.id === id);
const cfgOf = (s: { config: { nudges?: NudgesCfg } }, id: string): NudgeState => s.config.nudges?.[id] ?? DEFAULT_NUDGES[id];
/** Affiché par l'Admin HRIS (et pas en attente de décision). */
export const nudgeOn = (s: { config: { nudges?: NudgesCfg } }, id: string) => { const c = cfgOf(s, id); return c.status === 'ok' && c.on; };
export const nudgeHideable = (s: { config: { nudges?: NudgesCfg } }, id: string) => cfgOf(s, id).hide;
/** Visible pour cette personne : affiché par l'admin et pas masqué par elle (si elle en a le droit). */
export const nudgeVisible = (s: { config: { nudges?: NudgesCfg }; prefs: Record<string, { nudgeOff?: string[] }> }, id: string, who: string) =>
  nudgeOn(s, id) && !(nudgeHideable(s, id) && (s.prefs[who]?.nudgeOff ?? []).includes(id));
export const pendingNudges = (s: { config: { nudges?: NudgesCfg } }) => NUDGES.filter(n => cfgOf(s, n.id).status === 'propose');
export const ROLE_L: Record<NudgeRole, [string, string]> = { manager: ['Managers', 'Managers'], hrbp: ['HRBP', 'HRBPs'], drh: ['DRH', 'HR director'], rh: ['Admin HRIS', 'HRIS admin'], recruteur: ['Recruteurs', 'Recruiters'], collab: ['Collaborateurs', 'Employees'], ceo: ['CEO', 'CEO'] };
export const rolesLabel = (n: NudgeDef) => n.roles.map(r => L(...ROLE_L[r])).join(', ');
/** Le persona journeh (Leïla) reçoit les suggestions des collaborateurs. */
export const nudgeRole = (role: string): NudgeRole => (role === 'journeh' ? 'collab' : role) as NudgeRole;
export const nudgesFor = (role: string) => NUDGES.filter(n => n.roles.includes(nudgeRole(role)));

/** Points d'attention du manager de démo (Marc), dans l'ordre de l'accueil, filtrés selon les réglages. */
const MGR_POINTS: [string, string, string, string, string][] = [
  ['conges', 'des congés à solder avant le 31 mai', 'leave to use before 31 May', 'Léa et Hugo ont 16 jours de congés à solder avant le 31 mai', 'Léa and Hugo have 16 days of leave to use before 31 May'],
  ['salaire', 'le positionnement salarial de Hugo', 'Hugo’s pay positioning', 'Hugo est sous la médiane de son grade alors qu’il performe bien', 'Hugo is below his grade median while performing well'],
  ['egalite', 'un écart femmes hommes de 6 %', 'a 6% gender pay gap', 'l’écart femmes hommes de ton équipe est de 6 %', 'your team’s gender pay gap is 6%'],
  ['oneone', 'pas de tête-à-tête avec Sami depuis 6 semaines', 'no one-to-one with Sami for 6 weeks', 'tu n’as pas vu Sami en tête-à-tête depuis le 14 octobre', 'you haven’t had a one-to-one with Sami since 14 October'],
  ['repos', 'Sami sans congé depuis juin', 'Sami with no time off since June', 'Sami n’a posé aucun jour depuis juin', 'Sami hasn’t taken a day off since June'],
  ['obligatoire', 'le module phishing en retard pour 2 personnes', 'the phishing module overdue for 2 people', 'le module phishing 2026 est en retard pour Sami et Tom', 'the 2026 phishing module is overdue for Sami and Tom'],
];
type NS = { config: { nudges?: NudgesCfg }; prefs: Record<string, { nudgeOff?: string[] }> };
export const managerPoints = (s: NS, who: string) => MGR_POINTS.filter(p => nudgeVisible(s, p[0], who));
const NUM = ['Aucun', 'Un', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six'];
const and = (l: string[]) => (l.length <= 1 ? l.join('') : `${l.slice(0, -1).join(', ')}${L(' et ', ' and ')}${l[l.length - 1]}`);
/** Message d'accueil du panneau pour le manager. */
export const managerHello = (s: NS, who: string) => {
  const p = managerPoints(s, who);
  if (!p.length) return L('Bonjour Marc. Rien à signaler dans ton équipe ce matin. Dis-moi ce que tu veux faire.', 'Hi Marc. Nothing to flag in your team this morning. Tell me what you want to do.');
  return L(`Bonjour Marc. ${p.length === 1 ? 'Un point' : `${NUM[p.length] ?? p.length} points`} d’attention dans ton équipe : ${and(p.map(x => x[1]))}. Demande-moi le détail quand tu veux.`,
    `Hi Marc. ${p.length === 1 ? 'One thing' : `${p.length} things`} to watch in your team: ${and(p.map(x => x[2]))}. Ask me for details whenever you like.`);
};
/** Réponse à « Quelque chose à surveiller dans mon équipe ? ». */
export const managerWatch = (s: NS, who: string) => {
  const p = managerPoints(s, who);
  if (!p.length) return L('Rien à signaler cette semaine dans ton équipe.', 'Nothing to flag in your team this week.');
  const en = LANG === 'en';
  const ord = en ? ['One', 'Two', 'Three', 'Four', 'Five', 'Six'] : ['Un', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six'];
  const head = en ? (p.length === 1 ? 'One thing this week.' : `${ord[p.length - 1]} things this week.`) : (p.length === 1 ? 'Un point cette semaine.' : `${NUM[p.length]} points cette semaine.`);
  const d = (x: string[]) => { const v = en ? x[4] : x[3]; return v.charAt(0).toUpperCase() + v.slice(1); };
  return `${head} ${p.map((x, i) => `${p.length > 1 ? ord[i] + (en ? ': ' : ' : ') : ''}${d(x)}.`).join(' ')}${p.some(x => x[0] === 'conges') ? L(' Veux-tu que j’envoie le rappel de congés ?', ' Shall I send the leave reminder?') : ''}`;
};
