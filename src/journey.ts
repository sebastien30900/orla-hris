// Parcours de Leïla Karimi : de l'expression du besoin à sa réembauche au Royaume-Uni.
import type { Step } from './team';
// Les étapes sont datées ; chaque étape peut être « jouée » (date simulée + étapes précédentes complétées).
import type { State } from './store';
import { SEED_POSITIONS, DEFAULT_CONFIG } from './data';
import { addDays } from './util';
import { applyInternalS, bookMeetingS } from './store';
import { MOB_DATE, MOB_JOB, matchJob, draftMotivation, levelL, reasonsOf, gapsOf } from './skills';

export const START = '2027-02-01';
export type JLens = 'collab' | 'manager' | 'recruteur' | 'rh' | 'admin';

export type Chapter = { id: string; n: number; date: string; title: string; short: string; story: string; tag: string };
export const CHAPTERS: Chapter[] = [
  { id: 'besoin', date: '2026-12-03', title: 'Le besoin', short: 'Besoin', tag: 'Position', story: 'Marc a besoin de deux product project managers. Il le dit à Orla, qui crée les positions. En G8, sous le seuil de validation du CEO (G10), la DRH valide seule.' },
  { id: 'recrut', date: '2026-12-10', title: 'Le recrutement', short: 'Recrutement', tag: 'Recrutement', story: 'Lucie publie l’annonce, trie les candidatures avec Orla, fait passer les entretiens. Leïla Karimi est retenue, les autres reçoivent une réponse.' },
  { id: 'onb', date: START, title: 'L’arrivée', short: 'Onboarding', tag: 'Onboarding', story: 'Promesse signée, informations collectées, matériel prêt, checklist du manager. Leïla arrive le 1er février 2027.' },
  { id: 'secu', date: '2027-02-15', title: 'La formation sécurité obligatoire', short: 'Sécurité', tag: 'Formation', story: 'Comme tous les nouveaux, Leïla doit suivre le module « Reconnaître un phishing » dans ses 15 premiers jours.' },
  { id: 'enq', date: '2027-05-03', title: 'L’enquête à 3 mois', short: 'Enquête 3 mois', tag: 'Onboarding', story: 'Trois mois après son arrivée, Leïla donne son avis sur son intégration. Ses réponses restent confidentielles, seules les synthèses sont visibles.' },
  { id: 'conges', date: '2027-06-14', title: 'Ses premiers congés', short: 'Premiers congés', tag: 'Absences', story: 'Leïla demande à Orla de lui poser ses vacances d’été. Marc valide en voyant le planning de l’équipe.' },
  { id: 'skills', date: '2027-10-04', title: 'Ses compétences reconnues', short: 'Compétences', tag: 'Compétences', story: 'Leïla complète son profil : Orla lui propose ses compétences d’après son poste et son CV, en trois niveaux. Marc et ses collègues la recommandent avec des exemples. Le test d’un e-learning valide une compétence et en ajoute une nouvelle.' },
  { id: 'anniv', date: '2028-02-01', title: 'Son premier anniversaire chez Orféo', short: '1 an', tag: 'Moment clé', story: 'Un an chez Orféo. Le fil d’actualité le célèbre, l’équipe envoie des kudos et Leïla retrouve son année en chiffres.' },
  { id: 'revue', date: '2028-02-15', title: 'La revue annuelle', short: 'Revue annuelle', tag: 'Performance', story: 'Camille lance la campagne d’évaluation. Avant de s’évaluer, Leïla suit le module « Donner du feedback à son manager ». Elle fait son auto-évaluation et son feedback ascendant, puis Marc l’évalue.' },
  { id: 'augm', date: '2028-03-20', title: 'L’augmentation', short: 'Augmentation', tag: 'Rémunération', story: 'Camille lance la campagne de rémunération. Le bonus 2027 de Leïla est calculé au prorata de ses deux salaires de l’année (revalorisation au 1er mai). Marc propose une augmentation, Inès et Hélène valident dans l’enveloppe.' },
  { id: 'key', date: '2028-04-12', title: 'Identifiée comme key people', short: 'Key people', tag: 'Talent', story: 'En revue des talents, Leïla est placée en haut à droite de la matrice. Les RH la marquent High potential, une information qu’elle ne voit pas.' },
  { id: 'path', date: '2028-05-02', title: 'Le parcours futurs managers', short: 'Parcours manager', tag: 'Formation', story: 'Six modules sur six mois pour préparer son premier rôle de manager : posture, feedback, recrutement, pilotage, droit social, conduite du changement.' },
  { id: 'mobilite', date: '2028-09-06', title: 'L’offre de mobilité interne', short: 'Mobilité interne', tag: 'Mobilité', story: 'Un poste de Product manager s’ouvre, d’abord en interne. Orla le pousse à Leïla : ses compétences et son envie correspondent. La politique de mobilité l’invite à en parler d’abord à Marc, Orla cale le point, puis elle postule et entre dans le recrutement de Lucie.' },
  { id: 'promo', date: '2028-11-02', title: 'La promotion', short: 'Promotion', tag: 'Mobilité', story: 'Leïla est retenue sur le poste ouvert en interne et devient Product manager (G9). Marc la propose, Hélène valide, son titre et son salaire changent partout, l’organigramme aussi.' },
  { id: 'move', date: '2029-02-11', title: 'Le déménagement', short: 'Déménagement', tag: 'Libre-service', story: 'Leïla déménage et change de banque. Elle règle tout avec Orla en deux minutes : adresse, RIB, jour de congé.' },
  { id: 'newhr', date: '2029-04-02', title: 'Une nouvelle HRBP pour le Marketing', short: 'Nouvelle HRBP', tag: 'Administration', story: 'Sophie Arnaud rejoint les RH. Camille, Admin HRIS, lui ouvre ses droits : HRBP sur le département Marketing uniquement, par un périmètre organisationnel.' },
  { id: 'reorg', date: '2029-06-04', title: 'La réorganisation', short: 'Réorganisation', tag: 'Organisation', story: 'Marc quitte Orféo : la moitié de son équipe rejoint Léa, l’autre moitié, dont Leïla, Claire. Produit et Tech fusionnent en Product & Engineering, et Marketing et Branding en un seul pôle. Camille applique la réorganisation et Sophie hérite du nouveau pôle en devenant HRBP de la position de son manager.' },
  { id: 'engag', date: '2029-09-20', title: 'Le suivi de l’engagement', short: 'Engagement', tag: 'Engagement', story: 'Le baromètre trimestriel montre une baisse dans le nouveau département. Les RH voient un signal de risque sur des key people, sans jamais voir de réponse individuelle.' },
  { id: 'depart', date: '2030-01-14', title: 'Le départ', short: 'Départ', tag: 'Offboarding', story: 'Leïla démissionne pour un projet à Londres. Préavis, passation, restitution du matériel et questionnaire de départ.' },
  { id: 'rehire', date: '2031-03-03', title: 'La réembauche au Royaume-Uni', short: 'Réembauche UK', tag: 'Recrutement', story: 'Un an plus tard, Orféo ouvre un poste à Londres. Lucie retrouve Leïla dans le vivier des alumni. Elle revient chez Orféo UK Ltd, avec un contrat britannique.' },
].map((c, i) => ({ ...c, n: i + 1 }));

export const ix = (id: string) => CHAPTERS.findIndex(c => c.id === id);
export const chapterAt = (today: string) => { let k = 0; CHAPTERS.forEach((c, i) => { if (c.date <= today) k = i; }); return k; };

export type Done = {
  secu?: boolean; survey?: boolean; leaveAsked?: boolean; leaveOk?: boolean; annivKudos?: boolean; fbTraining?: boolean; selfReview?: { perf: number; text: string }; upward?: string; mgrReview?: number;
  raiseProposed?: number; raiseOk?: boolean; keyNom?: boolean; hipo?: boolean; pathOn?: boolean; pathApproved?: boolean; pathDone?: number;
  promoProposed?: boolean; promoOk?: boolean; promoKind?: 'promotion' | 'evolution' | 'mobilite'; moved?: boolean; iban?: boolean; reorg?: boolean; pulse?: number[]; stay?: boolean;
  evalCampaign?: boolean; compCampaign?: boolean; sophieMkt?: boolean; teamMoved?: boolean; mktMerge?: boolean; sophiePos?: boolean;
  resigned?: boolean; offChecklist?: string[]; offSurvey?: Record<string, string>; alumni?: boolean; rehireOffer?: boolean; rehired?: boolean;
  /** Compétences et mobilité : points forts choisis par Marc en revue, formation avec test, envie, offre interne. */
  strengths?: string[]; skillsOn?: boolean; testDone?: boolean;
};

export const BASE_SALARY = 50000;
/** Revalorisation à la fin de la période d'essai, au 1er mai 2027 : Leïla a eu deux salaires en 2027. */
export const TRIAL_RAISE_DATE = '2027-05-01';
export const SAL2 = Math.round(BASE_SALARY * 1.03 / 100) * 100;
/** Bonus 2027 de Leïla : cible 5 %, au prorata de ses deux salaires et de sa présence (février à décembre). */
export function bonus2027(achievement = 1.1) { const base = BASE_SALARY * 3 / 12 + SAL2 * 8 / 12; return { base: Math.round(base), target: Math.round(base * 0.05), paid: Math.round(base * 0.05 * achievement), achievement }; }
export type Leila = { title: string; grade: string; salary: number; currency: '€' | '£'; managerId: string; dept: string; location: string; entity: string; status: 'candidat' | 'preboarding' | 'actif' | 'parti' | 'alumni'; lastDay?: string; start: string };

export function leilaOf(s: State): Leila {
  const d = s.journey.done;
  const start = s.onboarding?.startDate ?? START;
  let L: Leila = { title: 'Product project manager', grade: 'G8', salary: Number(s.onboarding?.hr?.salary) || BASE_SALARY, currency: '€', managerId: 'marc', dept: 'Produit', location: 'Lyon', entity: 'Orféo SAS', status: 'candidat', start };
  if (s.onboarding?.employeeId) L.status = s.today < start ? 'preboarding' : 'actif';
  if (L.status === 'actif' && s.today >= TRIAL_RAISE_DATE) L.salary = Math.round(L.salary * 1.03 / 100) * 100;
  if (d.raiseOk) L.salary = Math.round(L.salary * (1 + (d.raiseProposed ?? 6) / 100) / 100) * 100;
  if (d.promoOk) { L = { ...L, title: 'Product manager', grade: 'G9', salary: Math.round(L.salary * 1.08 / 100) * 100 }; }
  if (d.teamMoved) L = { ...L, managerId: 'claire' };
  if (d.reorg) L = { ...L, managerId: 'claire', dept: 'Product & Engineering' };
  if (d.resigned) { L.lastDay = '2030-04-12'; if (s.today > L.lastDay) L.status = 'alumni'; }
  if (d.rehired) { L = { ...L, title: 'Senior product manager', grade: 'G10', salary: 64000, currency: '£', location: 'Londres', entity: 'Orféo UK Ltd', managerId: 'claire', status: s.today >= '2031-04-01' ? 'actif' : 'preboarding', start: '2031-04-01', lastDay: undefined }; }
  return L;
}

/** Ce qui doit être vrai quand on « joue » une étape : les étapes précédentes sont faites. */
const AUTO: Record<string, (s: State) => State> = {
  onb: s => ensureHired(s),
  secu: s => ({ ...s, onboarding: s.onboarding && { ...s.onboarding, elearning: { onboarding: 100, securite: 100 } }, journey: dn(s, { secu: true }) }),
  enq: s => ({ ...s, onboarding: s.onboarding && { ...s.onboarding, survey: s.onboarding.survey ?? { 0: '5', 1: 'En partie', 2: '4', 3: '5', 4: 'Avoir mon ordinateur dès le premier jour.' } }, journey: dn(s, { survey: true }) }),
  conges: s => ({ ...s, mine: { ...s.mine, leaves: s.mine.leaves.some(l => l.who === 'journeh' && l.from === '2027-07-19') ? s.mine.leaves : [...s.mine.leaves, { id: 'lv-leila', who: 'journeh', type: 'Congés payés', from: '2027-07-19', to: '2027-07-30', days: 10, date: '2027-06-14', status: 'validee' }] }, journey: dn(s, { leaveAsked: true, leaveOk: true }) }),
  skills: s => skillsDone(s),
  mobilite: s => mobDone(s),
  anniv: s => ({ ...s, journey: dn(s, { annivKudos: true }) }),
  newhr: s => ({ ...s, journey: dn(s, { sophieMkt: true }) }),
  revue: s => ({ ...s, journey: dn(s, { evalCampaign: true, fbTraining: true, selfReview: s.journey.done.selfReview ?? { perf: 4, text: 'J’ai livré la refonte du suivi des livraisons et mené 14 entretiens clients.' }, upward: s.journey.done.upward ?? 'Merci pour la clarté des priorités. J’aimerais être associée plus tôt aux arbitrages.', mgrReview: 4 }) }),
  augm: s => ({ ...s, journey: dn(s, { compCampaign: true, raiseProposed: s.journey.done.raiseProposed ?? 6, raiseOk: true }) }),
  key: s => ({ ...s, hipo: s.hipo.includes('journeh') ? s.hipo : [...s.hipo, 'journeh'], journey: dn(s, { keyNom: true, hipo: true }) }),
  path: s => ({ ...s, journey: dn(s, { pathOn: true, pathApproved: true, pathDone: 6 }) }),
  promo: s => ({ ...s, candidates: s.candidates.map(c => c.id === 'cand-int-journeh-job-pm' ? { ...c, stage: 'embauche' } : c), jobs: s.jobs.map(j => j.id === 'job-pm' ? { ...j, status: 'pourvue', filled: 1 } : j), journey: dn(s, { promoProposed: true, promoOk: true }) }),
  move: s => ({ ...s, mine: { ...s.mine, addr: { ...s.mine.addr, journeh: '8 rue Michel Servient, 69003 Lyon' } }, journey: dn(s, { moved: true, iban: true }) }),
  reorg: s => ({ ...s, journey: dn(s, { reorg: true, teamMoved: true, mktMerge: true, sophiePos: true }) }),
  engag: s => ({ ...s, journey: dn(s, { pulse: s.journey.done.pulse ?? [6, 5, 6, 4, 5], stay: true }) }),
  depart: s => ({ ...s, journey: dn(s, { resigned: true, offChecklist: ['laptop', 'passation', 'acces', 'entretien'], offSurvey: s.journey.done.offSurvey ?? { raison: 'Projet personnel à l’étranger', revenir: 'Oui' } }) }),
  rehire: s => ({ ...s, journey: dn(s, { alumni: true, rehireOffer: true, rehired: true }) }),
};
/** Compétences de Leïla : proposées par Orla, recommandées, et le test de l'e-learning sur la discovery. */
export const LEILA_SKILLS = [['Optimisation de tournées', 3], ['Discovery produit', 2], ['SQL', 2], ['Priorisation', 2], ['Figma', 1]] as const;
export function skillsDone(s: State): State {
  const t = s.talent;
  const skills = t.skills.journeh?.length ? t.skills.journeh : LEILA_SKILLS.map(([name, level]) => ({ name, level, added: '2027-10-04', src: 'orla' as const }));
  const withTest = skills.some(k => k.name === 'Animation d’atelier') ? skills : [...skills, { name: 'Animation d’atelier', level: 2 as const, added: '2027-10-06', src: 'formation' as const }];
  const E = (id: string, skill: string, from: string, date: string, comment?: string, mgr?: boolean) => ({ id, who: 'journeh', skill, from, date, comment, mgr });
  const seed = [
    E('ej1', 'Optimisation de tournées', 'marc', '2027-10-05', 'Ses tournées test chez deux transporteurs ont réduit de 12 % les kilomètres à vide.', true),
    E('ej2', 'SQL', 'hugo', '2027-10-07', 'Elle a écrit seule les requêtes du tableau de bord d’adoption.'),
    E('ej3', 'Discovery produit', 'elise', '2027-10-11', 'Ses 14 entretiens clients ont recadré la refonte du suivi.'),
    E('ej4', 'Optimisation de tournées', 'lea', '2027-10-12'),
  ].filter(e => !t.endorse.some(x => x.who === 'journeh' && x.from === e.from && x.skill === e.skill));
  const hasTest = s.learning.enroll.some(e => e.who === 'journeh' && e.course === 'entretien' && e.status === 'termine');
  return {
    ...s,
    talent: { ...t, skills: { ...t.skills, journeh: withTest }, endorse: [...t.endorse, ...seed], asp: { ...t.asp, journeh: t.asp.journeh ?? { text: 'Devenir product manager d’ici deux ans', targets: ['product manager'], open: true, date: '2027-10-04' } } },
    learning: hasTest ? s.learning : { ...s.learning, enroll: [...s.learning.enroll, { id: 'en-leila-disco', course: 'entretien', who: 'journeh', status: 'termine', date: '2027-10-06', done: '2027-10-06', progress: 100, score: 100 }] },
    journey: dn(s, { skillsOn: true, testDone: true }),
  };
}
/** Mobilité : point avec Marc puis candidature interne au poste de Product manager. */
export function mobDone(s: State): State {
  let n = s.talent.meetings.some(m => m.who === 'journeh') ? s : { ...bookMeetingS({ ...s, today: '2028-09-07' }, 'journeh', 'marc', '2028-09-08T10:00', 'job-pm'), today: s.today };
  if (!n.talent.apps.some(a => a.who === 'journeh' && a.job === 'job-pm')) {
    const m = matchJob({ ...n, today: MOB_DATE }, 'journeh', MOB_JOB);
    const reasons = reasonsOf(m);
    n = { ...applyInternalS({ ...n, today: '2028-09-11' }, 'journeh', 'job-pm', draftMotivation({ ...n, today: MOB_DATE }, 'journeh', m), m.score, reasons, gapsOf(m)), today: n.today };
  }
  return n;
}
const dn = (s: State, p: Partial<Done>) => ({ ...s.journey, done: { ...s.journey.done, ...p } });

/** Place la démo au début de l'étape i : date simulée et étapes précédentes complétées. */
export function playTo(s: State, i: number): State {
  let n = s;
  if (i >= 2) n = ensureHired(n);
  for (let k = 0; k < i; k++) { const f = AUTO[CHAPTERS[k].id]; if (f) n = f(n); }
  return { ...n, today: CHAPTERS[i].date, journey: { ...n.journey, at: i } };
}

/** Crée directement l'état « Leïla embauchée et arrivée » si le scénario de recrutement n'a pas été joué. */
export function ensureHired(s: State): State {
  if (s.onboarding?.employeeId) return s;
  const tpl = SEED_POSITIONS.find(p => p.id === 'pos-003')!;
  const pos = { ...tpl, id: 'pos-leila', code: 'POS-0290', title: 'Product project manager', grade: 'G8', status: 'pourvue' as const, holderId: 'emp-journeh', recruiterId: 'lucie', createdAt: '2026-12-03',
    approvals: [{ by: 'helene', role: 'DRH', date: '2026-12-04', decision: 'ok' as const }] };
  const sent: Record<string, string> = { welcome: '2026-12-19', info: '2027-01-04', manager: '2027-01-18', it: '2027-01-18', day1: START };
  return {
    ...s,
    positions: s.positions.some(p => p.id === 'pos-leila') ? s.positions : [...s.positions, pos as any],
    candidates: s.candidates.map(c => c.id === 'cand-journeh' ? { ...c, stage: 'embauche' } : c),
    onboarding: {
      candidateId: 'cand-journeh', employeeId: 'emp-journeh', hireDate: '2026-12-18', startDate: START, sent, esigned: '2026-12-19', videoSeen: true, presentationSeen: true,
      info: { address: '3 rue Paul Bert, 69003 Lyon', ssn: '2 91 04 69 ••• •••' }, dependents: [],
      hr: { salary: String(BASE_SALARY), bonus: '5', policy: 'cadre-fj', subreason: 'Création de poste', contract: 'CDI' },
      // Au jour d'arrivée, les actions du manager prévues avant sont faites, celles d'après restent à faire.
      checklist: s.config.journeyPlans.onboarding.filter(x => x.owner === 'manager').map(x => ({ label: x.title, done: x.offset < 0 })), events: [], elearning: { onboarding: 100, securite: 0 },
    },
  };
}

export const JOURNEY_STEPS = (s: State) => {
  const d = s.journey.done; const L = leilaOf(s);
  const out: Step[] = [];
  if (!s.onboarding?.employeeId) return out;
  out.push({ date: s.onboarding.hireDate, kind: 'poste', title: 'Embauche', detail: 'Product project manager, G8, CDI, Lyon' });
  out.push({ date: s.onboarding.startDate, kind: 'entree', title: 'Arrivée chez Orféo', detail: 'Équipe de Marc Dubois' });
  if (d.secu) out.push({ date: '2027-02-15', kind: 'formation', title: 'Formation sécurité obligatoire', detail: 'Reconnaître un phishing, validée' });
  if (d.testDone) out.push({ date: '2027-10-06', kind: 'formation', title: 'Mener un entretien de découverte client', detail: 'Test réussi, Discovery produit validée, Animation d’atelier ajoutée' });
  if (s.talent.apps.some(a => a.who === 'journeh' && a.job === 'job-pm')) out.push({ date: s.talent.apps.find(a => a.who === 'journeh' && a.job === 'job-pm')!.date, kind: 'mobilite', title: 'Candidature interne', detail: 'Product manager, optimisation de tournées' });
  if (d.fbTraining) out.push({ date: '2028-02-08', kind: 'formation', title: 'Donner du feedback à son manager', detail: 'E-learning, 20 min' });
  if (d.mgrReview) out.push({ date: '2028-02-28', kind: 'revue', title: 'Revue annuelle 2027', detail: 'Au-dessus des attentes' });
  if (d.raiseOk) out.push({ date: '2028-04-01', kind: 'rem', title: `Augmentation de ${d.raiseProposed ?? 6} %`, detail: 'Revue de rémunération 2028' });
  if (d.pathDone && d.pathDone >= 6) out.push({ date: '2028-10-27', kind: 'formation', title: 'Parcours futurs managers terminé', detail: '6 modules sur 6 mois' });
  if (d.promoOk) out.push({ date: '2028-11-02', kind: 'promo', title: d.promoKind === 'evolution' ? 'Évolution Product manager' : d.promoKind === 'mobilite' ? 'Mobilité Product manager' : 'Promotion Product manager', detail: 'G8 vers G9, +8 %' });
  if (d.reorg) out.push({ date: '2029-06-04', kind: 'mobilite', title: 'Rattachée à Claire Moreau', detail: 'Fusion Produit et Tech en Product & Engineering' });
  if (d.resigned) out.push({ date: '2030-04-12', kind: 'poste', title: 'Départ d’Orféo', detail: 'Démission, alumni' });
  if (d.rehired) out.push({ date: '2031-04-01', kind: 'entree', title: 'Retour chez Orféo UK Ltd', detail: 'Senior product manager, Londres' });
  void L; void addDays;
  return out;
};

/** Actions du parcours à faire par chaque persona, affichées dans « À faire ». */
export function journeyTodos(s: State): { id: string; label: string; tag: string; arg: string }[] {
  if (!s.onboarding?.employeeId) return [];
  const d = s.journey.done; const r = s.role;
  const at = (id: string) => { const c = CHAPTERS.find(x => x.id === id)!; return s.today >= c.date ? CHAPTERS.indexOf(c) : -1; };
  const out: { id: string; label: string; tag: string; arg: string }[] = [];
  const add = (id: string, cond: boolean, label: string, tag: string, lens: JLens) => { const i = at(id); if (i >= 0 && cond) out.push({ id: 'j-' + id, label, tag, arg: `${i}:${lens}` }); };
  if (r === 'journeh') {
    add('secu', !d.secu, 'Formation obligatoire : reconnaître un phishing', 'Formation', 'collab');
    add('skills', !s.talent.skills.journeh?.length, 'Compléter tes compétences avec Orla', 'Compétences', 'collab');
    add('revue', !d.fbTraining || !d.selfReview || !d.upward, 'Revue annuelle : formation, auto-évaluation et feedback', 'Performance', 'collab');
    add('path', !d.pathOn, 'Invitation au parcours futurs managers', 'Formation', 'collab');
    add('engag', !d.pulse, 'Baromètre d’engagement du trimestre', 'Engagement', 'collab');
    add('depart', !!d.resigned && !d.offSurvey, 'Questionnaire de départ', 'Offboarding', 'collab');
  }
  if (r === 'manager') {
    add('conges', s.mine.leaves.some(l => l.who === 'journeh' && (!l.status || l.status === 'en_attente')), 'Valider les congés de Leïla', 'Absences', 'manager');
    add('skills', !!s.talent.skills.journeh?.length && !s.talent.endorse.some(e => e.who === 'journeh' && e.from === 'marc') && s.today < '2028-02-01', 'Recommander une compétence de Leïla', 'Compétences', 'manager');
    add('anniv', !d.annivKudos && s.today < '2028-02-15', 'Leïla fête ses 1 an chez Orféo', 'Moment clé', 'manager');
    add('revue', !d.mgrReview, 'Évaluer Leïla (revue annuelle)', 'Performance', 'manager');
    add('augm', !d.raiseProposed, 'Revue de rémunération : proposer pour ton équipe', 'Rémunération', 'manager');
    add('key', !d.keyNom, 'Revue des talents : proposer tes key people', 'Talent', 'manager');
    add('path', !!d.pathOn && !d.pathApproved, 'Valider l’inscription de Leïla au parcours manager', 'Formation', 'manager');
    add('promo', !d.promoProposed, 'Proposer la promotion de Leïla', 'Mobilité', 'manager');
  }
  if (r === 'hrbp' || r === 'drh') {
    add('augm', !!d.raiseProposed && !d.raiseOk, 'Valider la revue de rémunération', 'Rémunération', 'rh');
    add('key', !d.hipo, 'Revue des talents : placer les key people', 'Talent', 'rh');
    add('promo', !!d.promoProposed && !d.promoOk, 'Valider la promotion de Leïla', 'Mobilité', 'rh');
    add('reorg', !d.reorg, 'Réorganisation après le départ de Marc', 'Organisation', 'rh');
    add('engag', !d.stay, 'Signaux de départ sur des key people', 'Engagement', 'rh');
  }
  if (r === 'rh') {
    add('revue', !d.evalCampaign, 'Lancer la campagne d’évaluation 2027', 'Performance', 'admin');
    add('augm', !d.compCampaign, 'Lancer la campagne de rémunération 2028', 'Rémunération', 'admin');
    add('newhr', !d.sophieMkt, 'Ouvrir les droits de Sophie Arnaud (HRBP Marketing)', 'Accès', 'admin');
    add('reorg', !(d.teamMoved && d.mktMerge && d.sophiePos), 'Appliquer la réorganisation de juin', 'Organisation', 'admin');
  }
  if (r === 'recruteur') add('mobilite', s.candidates.some(c => c.id === 'cand-int-journeh-job-pm' && c.stage === 'nouveau'), 'Candidature interne : Leïla Karimi', 'Recrutement', 'recruteur');
  if (r === 'recruteur') add('rehire', !d.rehired, 'Poste à Londres : un alumni correspond', 'Recrutement', 'recruteur');
  return out;
}
