// Support produit et boîte à idées : tout part d'une phrase dite à Orla (question, bug ou idée).
// Les idées et les bugs sont partagés entre tous les clients de Orla (données fictives, clients anonymisés),
// la roadmap et les notes de version sont publiées par l'équipe produit (vue éditeur simulée).
import type { Role } from './data';
import { norm } from './util';

export type IdeaStatus = 'etude' | 'prevue' | 'en_cours' | 'livree' | 'pas_maintenant';
export type Idea = {
  id: string; title: [string, string]; desc: [string, string]; module: string;
  /** Votes des autres clients (simulés), en plus de ceux des utilisateurs d'Orféo enregistrés dans ideaVotes. */
  base: number; companies: number; status: IdeaStatus; created: string;
  /** Mots qui servent au rapprochement avec une nouvelle suggestion (sans accents). */
  keys: string[];
  mine?: boolean; by?: string; reply?: [string, string]; merged?: number; mrr?: number;
};
export type IdeaVote = { idea: string; who: string; month: string };

export type TicketStatus = 'nouveau' | 'analyse' | 'prevu' | 'corrige';
export type Severity = 'bloquant' | 'genant' | 'mineur';
export type Ticket = {
  id: string; title: [string, string]; module: string; severity: Severity; companies: number; reports: number;
  status: TicketStatus; created: string; keys: string[];
  /** Personnes d'Orféo qui ont signalé le bug ou demandé à être prévenues. */
  followers: string[]; page?: string; fixDate?: string; prio?: 'P1' | 'P2' | 'P3' | 'P4'; backlog?: string; detail?: string;
};

export type RoadCol = 'now' | 'next' | 'later';
export type RoadItem = { id: string; title: [string, string]; desc: [string, string]; module: string; col: RoadCol; when: [string, string]; idea?: string; published: boolean };
export type Release = { id: string; date: string; label: [string, string]; items: { ico: string; module: string; title: [string, string]; text: [string, string]; idea?: string; votes?: number }[] };

export type IdeasCfg = { on: boolean; roles: Role[]; votes: number; bugs: boolean };
export const DEFAULT_IDEAS: IdeasCfg = { on: true, roles: ['rh', 'drh', 'hrbp', 'ceo'], votes: 3, bugs: true };
export const IDEA_ROLES: [Role, string, string][] = [
  ['collab', 'Collaborateurs', 'Employees'], ['manager', 'Managers', 'Managers'], ['recruteur', 'Recruteurs', 'Recruiters'],
  ['hrbp', 'HRBP', 'HRBP'], ['drh', 'DRH', 'HR Director'], ['rh', 'Admin HRIS', 'HRIS admin'], ['ceo', 'Direction', 'Leadership'],
];

export const STATUS_L: Record<IdeaStatus, [string, string]> = {
  etude: ['À l’étude', 'Under review'], prevue: ['Prévue', 'Planned'], en_cours: ['En cours', 'In progress'], livree: ['Livrée', 'Shipped'], pas_maintenant: ['Pas pour l’instant', 'Not now'],
};
export const TSTATUS_L: Record<TicketStatus, [string, string]> = {
  nouveau: ['Reçu', 'Received'], analyse: ['En analyse', 'Investigating'], prevu: ['Correctif prévu', 'Fix scheduled'], corrige: ['Corrigé', 'Fixed'],
};
export const SEV_L: Record<Severity, [string, string]> = { bloquant: ['Bloquant', 'Blocking'], genant: ['Gênant', 'Annoying'], mineur: ['Mineur', 'Minor'] };
export const MODULE_L: Record<string, string> = {
  'Absences': 'Time off', 'Core HR': 'Core HR', 'Notes de frais': 'Expenses', 'Organisation': 'Organisation', 'Onboarding': 'Onboarding', 'Performance': 'Performance',
  'Engagement': 'Engagement', 'Mobile': 'Mobile', 'Recrutement': 'Recruiting', 'Rémunération': 'Compensation', 'Reporting': 'Reporting', 'Orla et voix': 'Orla and voice', 'Formation': 'Learning', 'Général': 'General',
};

const I = (id: string, fr: string, en: string, dfr: string, den: string, module: string, base: number, companies: number, status: IdeaStatus, created: string, keys: string[], more: Partial<Idea> = {}): Idea =>
  ({ id, title: [fr, en], desc: [dfr, den], module, base, companies, status, created, keys, ...more });

export const SEED_IDEAS: Idea[] = [
  I('i-frais', 'Notes de frais avec photo du ticket', 'Expense claims from a receipt photo', 'Prendre le ticket en photo, Orla lit le montant, la TVA et la catégorie, le manager valide.', 'Snap the receipt, Orla reads the amount, VAT and category, the manager approves.', 'Notes de frais', 63, 21, 'prevue', '2026-09-14', ['frais', 'note de frais', 'ticket', 'recu', 'facture', 'depense', 'expense', 'receipt', 'remboursement'], { mrr: 41000, merged: 4, reply: ['Prévu au premier trimestre 2027, avec lecture automatique du ticket.', 'Planned for Q1 2027, with automatic receipt reading.'] }),
  I('i-tt-demi', 'Télétravail par demi-journée', 'Half-day remote work', 'Pouvoir déclarer un matin ou un après-midi de télétravail, avec le planning d’équipe à jour.', 'Declare a morning or an afternoon working from home, with the team planning updated.', 'Absences', 46, 14, 'en_cours', '2026-08-02', ['teletravail', 'demi', 'demi-journee', 'demi journee', 'matin', 'apres-midi', 'apres midi', 'half', 'half-day', 'remote', 'home', 'wfh'], { mrr: 28000, merged: 3, reply: ['En cours de développement, mise en production prévue mi-décembre.', 'In development, going live mid-December.'] }),
  I('i-agenda', 'Absences synchronisées avec Outlook et Google Agenda', 'Time off synced with Outlook and Google Calendar', 'Une absence validée apparaît dans l’agenda et met une réponse automatique.', 'An approved absence shows in the calendar and sets an out-of-office reply.', 'Absences', 37, 16, 'prevue', '2026-07-21', ['agenda', 'outlook', 'google', 'calendrier', 'synchro', 'synchronis', 'calendar', 'out of office', 'absence du bureau', 'reponse automatique'], { mrr: 30000 }),
  I('i-bureau', 'Réserver un bureau les jours sur site', 'Book a desk on office days', 'Voir qui vient au bureau et réserver un poste ou une salle depuis le planning.', 'See who is in the office and book a desk or a room from the planning.', 'Absences', 34, 11, 'etude', '2026-10-03', ['bureau', 'poste de travail', 'reservation', 'reserver', 'flex', 'desk', 'book', 'booking', 'salle', 'office', 'sur site', 'presence'], { mrr: 19000 }),
  I('i-avenant', 'Signature électronique des avenants', 'E-signature for contract amendments', 'Générer l’avenant depuis l’événement RH (promotion, changement de temps de travail) et le faire signer.', 'Generate the amendment from the HR event (promotion, working time change) and have it signed.', 'Core HR', 31, 12, 'etude', '2026-09-30', ['signature', 'avenant', 'contrat', 'signer', 'esign', 'amendment', 'yousign', 'docusign'], { mrr: 24000 }),
  I('i-bilan', 'Bilan de rémunération globale pour chaque salarié', 'Total reward statement for every employee', 'Salaire, variable, avantages, épargne salariale et part employeur, sur une page claire et partageable.', 'Salary, bonus, benefits, profit sharing and employer contributions on one clear page.', 'Rémunération', 28, 9, 'etude', '2026-10-19', ['remuneration globale', 'total reward', 'avantages', 'package', 'bilan social', 'bsi', 'statement', 'remuneration totale'], { mrr: 15000 }),
  I('i-essai', 'Rappel au manager avant la fin de la période d’essai', 'Manager reminder before probation ends', 'Un rappel 3 semaines avant, avec le formulaire de fin de période d’essai à remplir.', 'A reminder 3 weeks before, with the end of probation form to fill in.', 'Onboarding', 29, 13, 'livree', '2026-05-11', ['periode d essai', 'periode d\'essai', 'essai', 'probation', 'fin d essai', 'rappel'], { reply: ['Livré en octobre 2026, réglable dans Actions RH.', 'Shipped in October 2026, set in HR actions.'] }),
  I('i-orga-ppt', 'Exporter l’organigramme en PowerPoint ou PDF', 'Export the org chart to PowerPoint or PDF', 'Pour les comités de direction : un organigramme propre, par département, en un clic.', 'For leadership meetings: a clean org chart, by department, in one click.', 'Organisation', 22, 10, 'livree', '2026-04-08', ['organigramme', 'org chart', 'powerpoint', 'ppt', 'pdf', 'export'], { reply: ['Livré en novembre 2026.', 'Shipped in November 2026.'] }),
  I('i-cv-mail', 'Importer les CV reçus par mail', 'Import CVs received by email', 'Une adresse de collecte par annonce : les CV reçus par mail arrivent dans le pipeline, déjà lus par Orla.', 'One collection address per job ad: CVs sent by email land in the pipeline, already read by Orla.', 'Recrutement', 24, 8, 'etude', '2026-11-02', ['cv', 'mail', 'email', 'import', 'candidature', 'recrutement', 'boite mail', 'inbox'], { mrr: 12000 }),
  I('i-pulse', 'Sondage d’engagement court chaque mois', 'Short monthly engagement pulse', 'Trois questions anonymes sur mobile, résultats par équipe au-dessus du seuil de confidentialité.', 'Three anonymous questions on mobile, results by team above the confidentiality threshold.', 'Engagement', 19, 7, 'prevue', '2026-10-27', ['sondage', 'pulse', 'engagement', 'enquete', 'anonyme', 'survey', 'barometre', 'climat'], { mrr: 11000 }),
  I('i-widget', 'Solde de congés en widget sur le téléphone', 'Leave balance as a phone widget', 'Voir ses jours restants sans ouvrir l’application.', 'See remaining days without opening the app.', 'Mobile', 17, 6, 'pas_maintenant', '2026-08-15', ['widget', 'mobile', 'telephone', 'ecran', 'solde', 'compteur', 'phone', 'balance'], { reply: ['Pas prévu pour l’instant : Orla donne déjà le solde à la voix en une phrase.', 'Not planned for now: Orla already gives the balance by voice in one sentence.'] }),
  I('i-tt-dup', 'Demi-journées de télétravail', 'Remote work by half days', 'Les salariés à temps partiel ont besoin de déclarer le télétravail le matin seulement.', 'Part-time staff need to declare remote work for the morning only.', 'Absences', 6, 2, 'etude', '2026-11-28', ['teletravail', 'demi', 'demi-journee', 'demi journee', 'matin', 'half', 'remote', 'temps partiel']),
  I('i-etonnement', 'Rapport d’étonnement dicté à Orla', 'Fresh-eyes report dictated to Orla', 'Le nouvel arrivant raconte ses premières semaines à la voix, Orla structure le rapport pour le manager.', 'New joiners talk through their first weeks, Orla structures the report for the manager.', 'Onboarding', 8, 3, 'etude', '2026-11-24', ['rapport d etonnement', 'etonnement', 'nouvel arrivant', 'dicte', 'voix', 'onboarding'], { mine: true, by: 'camille' }),
];

export const SEED_IDEA_VOTES: IdeaVote[] = [
  { idea: 'i-agenda', who: 'camille', month: '2026-12' },
  { idea: 'i-etonnement', who: 'camille', month: '2026-11' },
  { idea: 'i-frais', who: 'helene', month: '2026-11' },
  { idea: 'i-orga-ppt', who: 'camille', month: '2026-06' },
  { idea: 'i-tt-demi', who: 'ines', month: '2026-11' },
];

const T = (id: string, fr: string, en: string, module: string, severity: Severity, companies: number, reports: number, status: TicketStatus, created: string, keys: string[], more: Partial<Ticket> = {}): Ticket =>
  ({ id, title: [fr, en], module, severity, companies, reports, status, created, keys, followers: [], ...more });

export const SEED_TICKETS: Ticket[] = [
  T('BUG-1031', 'L’export Excel du reporting perd les accents', 'Reporting Excel export loses accents', 'Reporting', 'genant', 4, 9, 'prevu', '2026-11-26', ['export', 'excel', 'accent', 'caractere', 'csv', 'xlsx'], { followers: ['camille'], fixDate: '2026-12-09', prio: 'P2', backlog: 'ORLA-2214' }),
  T('BUG-1036', 'Le micro ne démarre pas sur Firefox Android', 'Microphone does not start on Firefox Android', 'Orla et voix', 'genant', 2, 3, 'analyse', '2026-11-29', ['micro', 'microphone', 'voix', 'firefox', 'android', 'dictee', 'parler'], { prio: 'P2', backlog: 'ORLA-2221' }),
  T('BUG-1039', 'Solde de RTT à zéro après un changement de site', 'RTT balance shows zero after a site change', 'Absences', 'bloquant', 1, 2, 'nouveau', '2026-12-02', ['rtt', 'solde', 'zero', 'site', 'compteur'], {}),
  T('BUG-1040', 'Photo floue dans l’organigramme sur mobile', 'Blurry photo in the mobile org chart', 'Organisation', 'mineur', 5, 6, 'corrige', '2026-11-18', ['photo', 'floue', 'organigramme', 'mobile', 'avatar', 'image'], { prio: 'P3', backlog: 'ORLA-2190', fixDate: '2026-11-30' }),
  T('BUG-1042', 'Le filtre manager N-2 oublie les postes vacants', 'Manager N-2 filter misses vacant positions', 'Reporting', 'mineur', 2, 2, 'nouveau', '2026-12-03', ['filtre', 'n-2', 'vacant', 'manager', 'reporting'], {}),
];

export const SEED_ROADMAP: RoadItem[] = [
  { id: 'r-tt', title: ['Télétravail par demi-journée', 'Half-day remote work'], desc: ['Matin ou après-midi, à la voix comme à l’écran.', 'Morning or afternoon, by voice or on screen.'], module: 'Absences', col: 'now', when: ['Mi-décembre', 'Mid-December'], idea: 'i-tt-demi', published: true },
  { id: 'r-voix', title: ['Orla en mains libres sur mobile', 'Hands-free Orla on mobile'], desc: ['Parler à Orla sans toucher l’écran, réponses lues à voix haute.', 'Talk to Orla without touching the screen, answers read aloud.'], module: 'Orla et voix', col: 'now', when: ['Janvier', 'January'], published: true },
  { id: 'r-frais', title: ['Notes de frais avec photo du ticket', 'Expense claims from a receipt photo'], desc: ['Orla lit le ticket, le manager valide, l’export paie suit.', 'Orla reads the receipt, the manager approves, payroll export follows.'], module: 'Notes de frais', col: 'next', when: ['T1 2027', 'Q1 2027'], idea: 'i-frais', published: true },
  { id: 'r-agenda', title: ['Synchronisation des agendas', 'Calendar sync'], desc: ['Outlook et Google Agenda, avec réponse d’absence automatique.', 'Outlook and Google Calendar, with automatic out-of-office.'], module: 'Absences', col: 'next', when: ['T1 2027', 'Q1 2027'], idea: 'i-agenda', published: true },
  { id: 'r-pulse', title: ['Sondages d’engagement courts', 'Short engagement pulses'], desc: ['Trois questions par mois, résultats par équipe.', 'Three questions a month, results by team.'], module: 'Engagement', col: 'next', when: ['T2 2027', 'Q2 2027'], idea: 'i-pulse', published: true },
  { id: 'r-uk', title: ['Paie britannique en export natif', 'Native UK payroll export'], desc: ['Format des principaux prestataires de paie au Royaume-Uni.', 'Format of the main UK payroll providers.'], module: 'Core HR', col: 'later', when: ['2027', '2027'], published: true },
  { id: 'r-de', title: ['Allemagne et Espagne', 'Germany and Spain'], desc: ['Champs, absences et jours fériés par pays.', 'Fields, time off and public holidays per country.'], module: 'Core HR', col: 'later', when: ['2027', '2027'], published: true },
  { id: 'r-sso', title: ['Refonte des droits par position', 'Position-based rights overhaul'], desc: ['Chantier interne, pas encore annoncé.', 'Internal work, not announced yet.'], module: 'Général', col: 'next', when: ['T1 2027', 'Q1 2027'], published: false },
];

export const RELEASES: Release[] = [
  { id: 'rel-2026-12a', date: '2026-12-01', label: ['Semaine du 1er décembre', 'Week of 1 December'], items: [
    { ico: '📊', module: 'Reporting', title: ['Se comparer aux autres entreprises', 'Compare with other companies'], text: ['Chaque indicateur affiche la médiane des entreprises de votre secteur et de votre taille, à partir de 5 entreprises.', 'Each KPI shows the median of companies in your sector and size band, from 5 companies.'] },
    { ico: '🏠', module: 'Général', title: ['Une page d’accueil à votre main', 'A home page you control'], text: ['Liens utiles et anniversaires réglables par rôle, en une phrase à Orla.', 'Useful links and birthdays set per role, in one sentence to Orla.'] },
    { ico: '🎯', module: 'Talent', title: ['Compétences prouvées et mobilité interne', 'Proven skills and internal mobility'], text: ['Compétences en trois niveaux recommandées par les collègues et le manager, validées par les tests de formation. Orla pousse les postes internes qui vous correspondent.', 'Skills on three levels, endorsed by colleagues and the manager, validated by training tests. Orla suggests the internal jobs that fit you.'] },
    { ico: '🔌', module: 'Général', title: ['API ouverte et export complet', 'Open API and full export'], text: ['Clés en lecture seule, webhooks et export CSV ou Parquet de toutes vos données.', 'Read-only keys, webhooks and CSV or Parquet export of all your data.'] },
  ] },
  { id: 'rel-2026-11b', date: '2026-11-17', label: ['Semaine du 17 novembre', 'Week of 17 November'], items: [
    { ico: '🗂️', module: 'Organisation', title: ['Organigramme en PowerPoint ou PDF', 'Org chart to PowerPoint or PDF'], text: ['Un organigramme propre par département, prêt pour le comité de direction.', 'A clean org chart per department, ready for the leadership meeting.'], idea: 'i-orga-ppt', votes: 22 },
    { ico: '✨', module: 'Engagement', title: ['Kudos et badges', 'Kudos and badges'], text: ['Des mercis rattachés aux valeurs de l’entreprise, et des badges de compétence sur le profil.', 'Thank-yous tied to company values, and skill badges on the profile.'] },
  ] },
  { id: 'rel-2026-10b', date: '2026-10-20', label: ['Semaine du 20 octobre', 'Week of 20 October'], items: [
    { ico: '⏰', module: 'Onboarding', title: ['Fin de période d’essai rappelée au manager', 'Probation end reminder for managers'], text: ['Trois semaines avant, avec le formulaire prêt à remplir.', 'Three weeks before, with the form ready to fill in.'], idea: 'i-essai', votes: 29 },
    { ico: '🎙️', module: 'Orla et voix', title: ['Formulaires remplis à la voix', 'Forms filled in by voice'], text: ['Dictez l’évaluation, Orla reformule et traduit.', 'Dictate the review, Orla rephrases and translates.'] },
  ] },
];

export const L2 = (x: [string, string], en: boolean) => (en ? x[1] : x[0]);
export const monthOf = (iso: string) => iso.slice(0, 7);
/** Votes d'une idée : ceux des autres clients plus ceux des utilisateurs d'Orféo. */
export const votesOf = (i: Idea, votes: IdeaVote[]) => i.base + votes.filter(v => v.idea === i.id).length;
export const usedVotes = (votes: IdeaVote[], who: string, today: string) => votes.filter(v => v.who === who && v.month === monthOf(today)).length;
export const hasVoted = (votes: IdeaVote[], who: string, idea: string) => votes.some(v => v.who === who && v.idea === idea);
export const canIdeas = (cfg: IdeasCfg, role: Role) => cfg.on && cfg.roles.includes(role === 'journeh' ? 'collab' : role);
export const nextMonthFirst = (today: string) => { const [y, m] = today.split('-').map(Number); return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`; };

const STOP = new Set(['les', 'des', 'une', 'pour', 'avec', 'dans', 'que', 'qui', 'pas', 'plus', 'sur', 'par', 'est', 'aux', 'the', 'and', 'for', 'with', 'that', 'this', 'would', 'could', 'pouvoir', 'faire', 'avoir', 'etre', 'idee', 'idea', 'suggestion', 'serait', 'bien', 'nice', 'great', 'orla', 'outil', 'tool']);
const words = (t: string) => norm(t).replace(/[^a-z0-9' -]/g, ' ').split(/[\s']+/).filter(w => w.length > 2 && !STOP.has(w));

/** Rapprochement d'une suggestion avec les idées existantes : mots-clés de l'idée et mots du titre. */
export function similar(text: string, ideas: Idea[]): { idea: Idea; score: number }[] {
  const t = ' ' + norm(text).replace(/[’]/g, "'") + ' ';
  const ws = new Set(words(text));
  return ideas.map(idea => {
    let score = 0;
    for (const k of idea.keys) if (k.includes(' ') ? t.includes(k) : new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(t)) score += k.includes(' ') ? 2 : 1;
    for (const w of words(idea.title[0] + ' ' + idea.title[1])) if (ws.has(w)) score += 0.5;
    return { idea, score };
  }).filter(x => x.score >= 2).map(x => ({ ...x, rank: x.score + Math.log10(x.idea.base + 1) })).sort((a, b) => b.rank - a.rank).map(({ idea, score }) => ({ idea, score }));
}

/** Bug déjà connu : mêmes mots-clés que le texte de l'utilisateur. */
export function knownBug(text: string, tickets: Ticket[]) {
  const t = ' ' + norm(text) + ' ';
  const hits = tickets.filter(x => x.status !== 'corrige').map(x => ({ x, n: x.keys.filter(k => t.includes(k)).length })).filter(h => h.n >= 2).sort((a, b) => b.n - a.n);
  return hits[0]?.x;
}

/** Module deviné à partir de la phrase, pour classer une idée ou un bug. */
export function guessModule(text: string, page?: string): string {
  const t = norm(text);
  const R: [RegExp, string][] = [
    [/(conge|absence|rtt|teletravail|planning|vacances|leave|holiday|remote)/, 'Absences'], [/(frais|ticket|depense|expense)/, 'Notes de frais'],
    [/(recrut|candidat|annonce|cv|offre|hiring|candidate)/, 'Recrutement'], [/(onboarding|arrivee|essai|bienvenue|joiner)/, 'Onboarding'],
    [/(objectif|evaluation|entretien annuel|feedback|formulaire|review|goal)/, 'Performance'], [/(salaire|remuneration|bonus|augmentation|paie|pay|salary)/, 'Rémunération'],
    [/(reporting|indicateur|kpi|tableau de bord|export|dashboard)/, 'Reporting'], [/(organigramme|position|org chart|reorg)/, 'Organisation'],
    [/(formation|e-learning|cours|training|course)/, 'Formation'], [/(micro|voix|orla|dictee|voice|assistant)/, 'Orla et voix'], [/(mobile|telephone|appli|phone|app)/, 'Mobile'],
    [/(sondage|engagement|kudos|enquete|survey)/, 'Engagement'], [/(contrat|dossier|adresse|rib|signature)/, 'Core HR'],
  ];
  for (const [re, m] of R) if (re.test(t)) return m;
  const P: Record<string, string> = { absences: 'Absences', recrutement: 'Recrutement', onboarding: 'Onboarding', reporting: 'Reporting', positions: 'Organisation', orga: 'Organisation', formation: 'Formation', benchmark: 'Rémunération', formulaire: 'Performance' };
  return (page && P[page]) || 'Général';
}

/** Titre court et propre tiré de la phrase de l'utilisateur (ce que ferait l'IA en reformulant). */
export function ideaTitle(text: string): string {
  let t = text.trim().replace(/\s+/g, ' ');
  t = t.replace(/^(?:j['’]?ai une (?:idée|suggestion|amélioration)(?: d['’]amélioration)?|j['’]aurais une (?:idée|suggestion)|une (?:idée|suggestion)|idée|suggestion|i have an idea|idea|suggestion|feature request)\s*[:,.!-]?\s*/i, '');
  t = t.replace(/^(?:ce serait (?:bien|top|pratique|génial|super)|il faudrait|ça serait bien|it would be (?:nice|great|good|useful)|i wish (?:we could|i could|i could)?|could you|can you)\s*(?:de |d['’]|que |qu['’]|si |to |if |we could )?/i, '');
  t = t.replace(/^(?:pouvoir|on puisse|on pourrait|be able to|we could)\s+/i, '');
  t = t.replace(/[.!?]+$/, '');
  if (t.length > 80) t = t.slice(0, 78).replace(/\s+\S*$/, '') + '…';
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function guessSeverity(text: string): Severity {
  const t = norm(text);
  if (/(bloque|bloquant|impossible|plante|crash|perdu|rien ne marche|ne peux (pas|plus)|can.t|cannot|blocked|lost|down)/.test(t)) return 'bloquant';
  if (/(petit|leger|minor|cosmetic|faute|typo|decale|alignement)/.test(t)) return 'mineur';
  return 'genant';
}

/** Priorité proposée par Orla à l'équipe produit : gravité, nombre de clients touchés, signalements. */
export function suggestPrio(t: Ticket): { prio: 'P1' | 'P2' | 'P3' | 'P4'; why: [string, string] } {
  const score = (t.severity === 'bloquant' ? 3 : t.severity === 'genant' ? 2 : 1) * 2 + Math.min(t.companies, 5) + Math.min(t.reports, 10) / 3;
  const prio = score >= 10 ? 'P1' : score >= 7 ? 'P2' : score >= 4.5 ? 'P3' : 'P4';
  const sev = SEV_L[t.severity];
  return { prio, why: [`${sev[0]}, ${t.companies} client${t.companies > 1 ? 's' : ''}, ${t.reports} signalement${t.reports > 1 ? 's' : ''}`, `${sev[1]}, ${t.companies} customer${t.companies > 1 ? 's' : ''}, ${t.reports} report${t.reports > 1 ? 's' : ''}`] };
}

/** Score de priorisation d'une idée pour l'équipe produit : votes, nombre de clients, revenu des clients demandeurs. */
export const ideaScore = (i: Idea, votes: IdeaVote[]) => Math.round(votesOf(i, votes) * 1 + i.companies * 2 + (i.mrr ?? 0) / 2000);
