// Arrivées à venir et retours des questionnaires de satisfaction à 3 mois (données fictives).
import type { State } from './store';
import { addDays, diffDays, fmtDate } from './util';

export const ONB_STEPS = ['Promesse signée', 'Informations personnelles', 'Contrat et DPAE', 'Matériel IT commandé', 'Accès créés', 'Buddy désigné', 'Checklist manager', 'E-learnings du premier jour'];

/** Responsable et échéance de chaque étape, en jours par rapport à l'arrivée (-15 = 15 jours avant). Même ordre que ONB_STEPS. */
export const STEP_RULES: { owner: 'arrivant' | 'paie' | 'it' | 'manager'; due: number }[] = [
  { owner: 'arrivant', due: -45 }, { owner: 'arrivant', due: -21 }, { owner: 'paie', due: -8 }, { owner: 'it', due: -15 },
  { owner: 'it', due: -3 }, { owner: 'manager', due: -10 }, { owner: 'manager', due: 0 }, { owner: 'arrivant', due: 7 },
];
export const OWNER_L = { arrivant: 'Nouvel arrivant', paie: 'Équipe paie', it: 'Équipe IT', manager: 'Manager' } as const;

export type Arrival = { id: string; name: string; title: string; dept: string; site: string; start: string; manager: string; recruiter: string; done: number[]; hue: number };

const STATIC: Arrival[] = [
  { id: 'yann', name: 'Yann Fabre', title: 'Product owner', dept: 'Produit', site: 'Lyon', start: '2026-11-23', manager: 'lea', recruiter: 'lucie', done: [0, 1, 2, 3, 4, 5], hue: 200 },
  { id: 'nora', name: 'Nora Benali', title: 'Développeuse back-end', dept: 'Tech', site: 'Nantes', start: '2026-12-07', manager: 'claire', recruiter: 'lucie', done: [0, 1], hue: 300 },
  { id: 'eva', name: 'Eva Lambert', title: 'Business developer', dept: 'Sales', site: 'Paris', start: '2026-12-14', manager: 'julien', recruiter: 'camille', done: [0, 2], hue: 95 },
  { id: 'clara', name: 'Clara Vidal', title: 'Account Executive', dept: 'Sales', site: 'Paris', start: '2027-01-04', manager: 'julien', recruiter: 'camille', done: [0, 1, 2, 3, 4, 5], hue: 355 },
  { id: 'lucas', name: 'Lucas Petitjean', title: 'Ingénieur data', dept: 'Tech', site: 'Nantes', start: '2027-01-11', manager: 'claire', recruiter: 'lucie', done: [0, 1, 2, 3], hue: 230 },
  { id: 'mehdi', name: 'Mehdi Saïd', title: 'Customer Success Manager', dept: 'Customer Success', site: 'Nantes', start: '2027-02-01', manager: 'jade', recruiter: 'lucie', done: [0, 1], hue: 145 },
  { id: 'tom', name: 'Tom Becker', title: 'Product designer', dept: 'Produit', site: 'Lyon', start: '2027-02-15', manager: 'marc', recruiter: 'lucie', done: [0], hue: 35 },
];

export function arrivalsOf(s: State): Arrival[] {
  const o = s.onboarding;
  const list = [...STATIC];
  if (o?.employeeId || o) {
    const done: number[] = [];
    if (o!.esigned) done.push(0);
    if (o!.info) done.push(1);
    if (o!.hr?.salary) done.push(2);
    if (o!.sent.it) done.push(3, 4);
    if (o!.events.length) done.push(5);
    if (o!.checklist.length && o!.checklist.every(c => c.done)) done.push(6);
    if (o!.elearning.onboarding >= 100 && o!.elearning.securite >= 100) done.push(7);
    list.push({ id: 'journeh', name: 'Leïla Karimi', title: 'Product project manager', dept: 'Produit', site: 'Lyon', start: o!.startDate, manager: 'marc', recruiter: 'lucie', done, hue: 12 });
  }
  return list.sort((a, b) => a.start.localeCompare(b.start));
}

/** Questionnaire à 3 mois : notes sur 5 par question, réponses individuelles jamais affichées. */
export const Q3M = ['Accueil le premier jour', 'Matériel et accès prêts', 'Poste conforme à l’annonce', 'Intégration dans l’équipe', 'Process de recrutement'];
export type Hire = { name: string; title: string; dept: string; start: string; recruiter: string; scores?: number[]; enps?: number };
export const HIRES: Hire[] = [
  { name: 'Sarah Lemaire', title: 'Développeuse front', dept: 'Tech', start: '2026-09-14', recruiter: 'lucie' },
  { name: 'Ana Costa', title: 'Développeuse mobile', dept: 'Tech', start: '2026-10-05', recruiter: 'lucie' },
  { name: 'Paul Mercier', title: 'Product Owner', dept: 'Produit', start: '2025-12-08', recruiter: 'lucie', scores: [5, 4, 4, 5, 5], enps: 10 },
  { name: 'Jade Mercier', title: 'Customer Success Manager', dept: 'Customer Success', start: '2025-12-04', recruiter: 'lucie', scores: [4, 3, 5, 4, 4], enps: 9 },
  { name: 'Romane Petit', title: 'Développeuse back-end', dept: 'Tech', start: '2026-03-02', recruiter: 'lucie', scores: [5, 3, 4, 5, 4], enps: 9 },
  { name: 'Adam Roussel', title: 'Data engineer', dept: 'Tech', start: '2026-04-13', recruiter: 'lucie', scores: [4, 2, 4, 4, 5], enps: 7 },
  { name: 'Léna Morin', title: 'Product marketing manager', dept: 'Marketing', start: '2026-05-04', recruiter: 'camille', scores: [5, 4, 3, 4, 4], enps: 8 },
  { name: 'Victor Lemoine', title: 'Ingénieur SRE', dept: 'Tech', start: '2026-06-01', recruiter: 'lucie', scores: [4, 4, 4, 4, 5], enps: 9 },
  { name: 'Inès Barbier', title: 'Chargée de paie', dept: 'RH', start: '2026-06-15', recruiter: 'camille', scores: [5, 5, 4, 5, 4], enps: 10 },
  { name: 'Hamza Belaid', title: 'Account Executive', dept: 'Sales', start: '2026-07-06', recruiter: 'camille', scores: [4, 3, 3, 4, 3], enps: 6 },
  { name: 'Maëlle Dupuis', title: 'UX designer', dept: 'Produit', start: '2026-08-24', recruiter: 'lucie' , scores: [5, 4, 5, 4, 5], enps: 10 },
];
export const VERBATIMS = [
  { q: 1, t: 'Mon ordinateur est arrivé le troisième jour, j’ai perdu du temps au démarrage.' },
  { q: 3, t: 'Le buddy a vraiment fait la différence pendant les premières semaines.' },
  { q: 4, t: 'Process rapide et transparent, j’avais la fourchette de salaire dès le premier échange.' },
  { q: 2, t: 'Le poste est un peu plus orienté delivery que ce qui était décrit.' },
];

export type LateStep = { a: Arrival; i: number; step: string; owner: keyof typeof OWNER_L; key: string; who: string; due: string; late: number };

/** Étapes de checklist non faites dont l'échéance est passée, les plus en retard d'abord. */
export function lateSteps(today: string, arr: Arrival[], nameOf: (id: string) => string | undefined): LateStep[] {
  const out: LateStep[] = [];
  for (const a of arr) ONB_STEPS.forEach((step, i) => {
    if (a.done.includes(i)) return;
    const r = STEP_RULES[i]; const due = addDays(a.start, r.due);
    if (due >= today) return;
    const who = r.owner === 'arrivant' ? a.name : r.owner === 'manager' ? nameOf(a.manager) ?? OWNER_L.manager : OWNER_L[r.owner];
    const key = r.owner === 'arrivant' ? 'a:' + a.id : r.owner === 'manager' ? 'm:' + a.manager : r.owner;
    out.push({ a, i, step, owner: r.owner, key, who, due, late: diffDays(today, due) });
  });
  return out.sort((x, y) => y.late - x.late);
}

/** Échéance d'une étape pour une arrivée. */
export const stepDue = (a: Arrival, i: number) => addDays(a.start, STEP_RULES[i].due);

export type LateGroup = { key: string; who: string; owner: LateStep['owner']; items: LateStep[] };
/** Regroupe les étapes en retard par responsable, dans l'ordre du retard le plus fort. */
export function groupLate(steps: LateStep[]): LateGroup[] {
  const groups: LateGroup[] = [];
  for (const x of steps) { const g = groups.find(g => g.key === x.key); if (g) g.items.push(x); else groups.push({ key: x.key, who: x.who, owner: x.owner, items: [x] }); }
  return groups;
}
/** Mail de relance d'un responsable. */
export function reminderMail(g: LateGroup): { to: { email: string; name: string }; subject: string; body: string } {
  const email = g.owner === 'it' ? 'it@orfeo.io' : g.owner === 'paie' ? 'paie@orfeo.io' : g.who.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ /g, '.') + (g.owner === 'arrivant' ? '@gmail.com' : '@orfeo.io');
  const n = g.items.length;
  return { to: { email, name: g.who }, subject: `Onboarding : ${n} étape${n > 1 ? 's' : ''} en retard`,
    body: `Bonjour,\n\nCes étapes de la checklist d’onboarding sont en retard :\n${g.items.map(x => `- ${x.step}, pour ${x.a.name} (arrivée le ${fmtDate(x.a.start, { day: true })}), prévue le ${fmtDate(x.due, { short: true })}`).join('\n')}\n\nTu peux les cocher directement dans Orla.\n\nMerci,\nL’équipe RH` };
}
/** Arrivées visibles selon le rôle : recruteur pour ses recrutements, HRBP pour Produit et Tech, DRH et Admin SIRH pour tous. */
export const onbScope = (role: string, a: { dept: string; recruiter: string }) => role === 'recruteur' ? a.recruiter === 'lucie' : role === 'hrbp' ? a.dept === 'Produit' || a.dept === 'Tech' : true;

/** Actions du manager pour l'arrivée en cours : tirées du plan d'onboarding de l'Admin HRIS, datées par rapport au jour d'arrivée. */
export function mgrOnbTasks(s: { onboarding?: { startDate: string; checklist: { label: string; done: boolean }[] }; config: { journeyPlans: { onboarding: { id: string; title: string; offset: number; owner: string }[] } }; today: string }) {
  const o = s.onboarding; if (!o) return [];
  return s.config.journeyPlans.onboarding.filter(a => a.owner === 'manager').sort((a, b) => a.offset - b.offset).map(a => {
    const due = addDays(o.startDate, a.offset);
    const done = !!o.checklist.find(c => c.label === a.title)?.done;
    return { id: a.id, title: a.title, due, done, late: !done && due < s.today, soon: !done && due >= s.today && diffDays(due, s.today) <= 21 };
  });
}
