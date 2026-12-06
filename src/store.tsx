import { seedEnvs, EnvState, CfgChange } from './envs';
import { DEFAULT_NUDGES, NudgeState } from './nudges';
import type { AuditEntry, EnvId } from './audit';
import type { Done } from './journey';
import type { RepConfig, Ind, RepRole } from './reporting/catalog';
import { DEFAULT_PEER, PeerCfg } from './reporting/peers';
import { PolicyDoc, PolicyQ, SEED_POLICIES, SEED_POLICY_QS, sameQ } from './policies';
import React, { createContext, useContext, useRef, useState, useCallback, useEffect } from 'react';
import { ALUMNI, Alumnus, anonymizeCand, purgeDue, anonAlumnus } from './privacy';
import { Candidate, Config, DEFAULT_CONFIG, Offer, Position, Role, SEED_CANDIDATES, SEED_BD_CANDIDATES, SEED_DATA_CANDIDATES, SEEDED_JOBS, SEED_POSITIONS, TODAY, personById, PEOPLE, GRADES, SUGGESTIONS } from './data';
import type { Mini } from './team';
import { byId as teamById } from './team';
import { seedObjectives, seedTeamObjs, Obj, TeamObj } from './objectives';
import { seedForms, FormInst } from './forms';
import { COURSES, SEED_ENROLL, Course, Enroll, AbsFile } from './catalog';
import { addDays, fmtDate, nextBusinessDay, uid, firstName, prevBusinessDay, norm } from './util';
import { SEED_KUDOS, SEED_GRANTS, Kudo, BadgeGrant, Prefs } from './gamifConfig';
import { initialTalent, Talent, SkillE, Endorse, Aspiration, SkillCfg, MOB_JOB, Level, sameSkill, skillsOf } from './skills';
import { seedTalentReview, TRState, TRCfg, TReview, Draft, Risk } from './talentReview';
import { SEED_IDEAS, SEED_IDEA_VOTES, SEED_TICKETS, SEED_ROADMAP, RELEASES, Idea, IdeaVote, Ticket, RoadItem, Release, monthOf, usedVotes } from './ideas';

export interface Mail {
  id: string; date: string; to: string; toLabel: string; subject: string; body: string;
  kind: string; batch?: string; cta?: string; audience?: Role | 'candidat' | 'it' | 'autre';
}

export interface Job {
  id: string; title: string; positionIds: string[]; status: 'brouillon' | 'publiee' | 'pourvue';
  body: { intro: string; mission: string; profil: string; perks: string[]; process: string[] };
  channels: { linkedin: boolean; wttj: boolean; indeed: boolean };
  publishedAt?: string; filled: number; location: string; contract: string; grade: string;
  /** Ouverte d'abord en mobilité interne, sans diffusion externe. */
  internalOnly?: boolean;
  /** Qui voit l'offre : interne et externe, interne d'abord pendant internalDays jours, ou interne uniquement. */
  visibility?: 'externe' | 'interne_dabord' | 'interne'; internalDays?: number;
}

/** Candidats rattachés à une offre : ceux sans jobId appartiennent à l'offre du scénario de démo. */
export const candsOf = (s: { candidates: Candidate[]; today: string; config?: Config }, job: { id: string }) =>
  s.candidates.filter(c => (c.jobId ? c.jobId === job.id : !SEEDED_JOBS.includes(job.id)) && s.today >= c.appliedAt && !removedCand(s, c) && !(c.referral && (s.config?.referral?.waitConsent ?? true) && c.consent?.status !== 'accepte'));
/** Profil retiré de la base : refus de l'accord RGPD, ou pas de réponse dans le délai tant que personne ne l'a rencontré (voir candidates.ts). */
export const removedCand = (s: { today: string; config?: Config }, c: Candidate) => !!c.consent && (c.consent.status === 'refuse' || (c.consent.status === 'attente' && s.today > c.consent.deadline && (s.config?.cands?.autoDelete ?? true) && ['nouveau', 'preselection'].includes(c.stage)));
export const isDemoCand = (c: Candidate) => !c.jobId;

/** Remplit un modèle ({prenom}, {poste}...) avec les valeurs données. */
export const fillTpl = (tpl: string, v: Record<string, string>) => tpl.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);

export interface Onboarding {
  candidateId: string; employeeId?: string; hireDate: string; startDate: string;
  sent: Record<string, string>;
  esigned?: string; videoSeen?: boolean;
  info?: Record<string, string>;
  dependents: { name: string; relation: string; birth: string }[];
  hr?: { salary?: string; bonus?: string; policy?: string; subreason?: string; contract?: string };
  checklist: { label: string; done: boolean }[];
  events: { id: string; title: string; date: string; time: string; place: string; invitees: string[] }[];
  elearning: { onboarding: number; securite: number };
  presentationSeen?: boolean;
  survey?: Record<number, string>;
}

export interface Notif { id: string; date: string; role: Role; text: string; read?: boolean; page?: string }
export interface AiLog { id: string; date: string; role: Role; text: string }
export interface Toast { id: string; text: string }

export interface State {
  today: string; role: Role; page: string; pageArg?: string; from?: string; fromArg?: string; proxyFrom?: Role; seenMails?: string[]; tourDone?: boolean; tourSeen?: boolean;
  positions: Position[]; jobs: Job[]; candidates: Candidate[]; mails: Mail[];
  onboarding?: Onboarding; notifs: Notif[]; aiLog: AiLog[]; config: Config;
  linkedinSent: string[]; toasts: Toast[]; nextCode: number;
  objectives: Record<string, Obj[]>; teamObjs: TeamObj[]; forms: FormInst[];
  /** Anciens salariés, purgés (anonymisés) après la durée de conservation de leur pays. */
  alumni: Alumnus[];
  org: OrgPatch; pub?: Record<string, Record<string, unknown>>; hipo: string[]; leaders: string[]; seenCands: string[]; reorgs: { date: string; label: string; by: Role }[];
  /** Campagnes d'évaluation lancées par un HRBP ou la DRH sur leur périmètre. */
  campaigns: Campaign[]; policies: PolicyDoc[]; policyQs: PolicyQ[]; guards: Record<string, boolean>;
  /** Reporting : formules modifiées, indicateurs ajoutés et affichage par rôle, réglés par l'Admin HRIS. */
  report: RepConfig;
  /** Benchmark entre entreprises (Administration > Reporting > Benchmark entreprises). */
  peer: PeerCfg;
  mine: Mine;
  journey: { at: number; done: Done };
  /** Décisions du manager sur les demandes de l'équipe (absences, formations, notes de frais). */
  decided: Record<string, 'ok' | 'ko'>;
  learning: { courses: Course[]; enroll: Enroll[] };
  /** Reconnaissance : kudos, badges attribués à la main, préférences personnelles (rythme, notifications). */
  kudos: Kudo[]; badgeGrants: BadgeGrant[]; prefs: Record<string, Prefs>;
  /** Compétences, recommandations, envies d'évolution et mobilité interne. */
  talent: Talent;
  /** Talent review : grille performance / potentiel, séances, positions datées, successeurs, risque de départ. */
  talentReview: TRState;
  /** Environnements du client (prod, préprod, test) et copie de paramétrage. */
  envs: EnvState;
  /** Journal d'audit des actions faites pendant la session (le reste vient de l'historique d'Orféo). */
  audit: AuditEntry[]; auditQ?: { q?: string; kind?: string; via?: string; env?: string };
  /** Support produit : idées de tous les clients, votes des utilisateurs d'Orféo, bugs signalés, roadmap publiée. */
  ideas: Idea[]; ideaVotes: IdeaVote[]; tickets: Ticket[]; roadmap: RoadItem[]; releases: Release[];
}

/** Libre-service collaborateur : demandes faites via Orla pendant la démo. */
export interface LeaveReq { id: string; who: string; type: string; from: string; to: string; days: number; date: string; status?: 'en_attente' | 'validee' | 'refusee' | 'annulee'; half?: 'am' | 'pm'; comment?: string; file?: AbsFile }
export interface Mine { addr: Record<string, string>; leaves: LeaveReq[]; requests: { who: string; label: string; date: string }[] }

/** Modifications d'organisation appliquées pendant la démo (réorganisations). */
export interface OrgPatch { moves: Record<string, string>; titles: Record<string, string>; depts: Record<string, string>; added: Mini[]; removed: string[] }

const initial = (): State => ({
  today: TODAY, role: 'manager', page: 'accueil',
  positions: SEED_POSITIONS, jobs: [seedJobBd(), seedJobData()], candidates: [...SEED_CANDIDATES, ...SEED_BD_CANDIDATES, ...SEED_DATA_CANDIDATES].map(c => ({ ...c })), mails: [],
  notifs: [
    { id: 'n0', date: TODAY, role: 'manager', text: 'Demain, Sami Benali fête son anniversaire.', page: 'accueil' },
    { id: 'n-idea', date: '2026-11-30', role: 'rh', text: 'Bonne nouvelle : l’idée « Exporter l’organigramme en PowerPoint ou PDF », pour laquelle tu avais voté, est livrée.', page: 'idees' },
  ],
  aiLog: [], config: JSON.parse(JSON.stringify(DEFAULT_CONFIG)), linkedinSent: [], toasts: [], nextCode: 300,
  objectives: seedObjectives(), teamObjs: seedTeamObjs(), forms: seedForms(), alumni: ALUMNI.map(a => ({ ...a })),
  org: { moves: {}, titles: {}, depts: {}, added: [], removed: [] }, campaigns: [], policies: SEED_POLICIES.map(d => ({ ...d, rules: [...d.rules] })), policyQs: SEED_POLICY_QS.map(q => ({ ...q })), guards: {}, peer: { ...DEFAULT_PEER, roles: [...DEFAULT_PEER.roles] }, report: { formulas: {}, custom: [], vis: {} }, seenCands: [...SEED_CANDIDATES, ...SEED_BD_CANDIDATES, ...SEED_DATA_CANDIDATES].filter(c => c.stage !== 'nouveau').map(c => c.id), hipo: ['lea', 'malik', 'zoe', 'sami'], leaders: ['thomas', 'helene', 'marc', 'claire', 'julien', 'kevin', 'agnes'], reorgs: [],
  mine: { addr: {}, leaves: [], requests: [] },
  journey: { at: 0, done: {} },
  decided: {},
  learning: { courses: COURSES.map(c => ({ ...c, sessions: c.sessions?.map(x => ({ ...x })) })), enroll: SEED_ENROLL.map(e => ({ ...e })) },
  kudos: SEED_KUDOS.map(k => ({ ...k })), badgeGrants: SEED_GRANTS.map(g => ({ ...g })), prefs: {},
  talent: initialTalent(),
  talentReview: seedTalentReview(),
  envs: seedEnvs(), audit: [],
  ideas: SEED_IDEAS.map(i => ({ ...i })), ideaVotes: SEED_IDEA_VOTES.map(v => ({ ...v })), tickets: SEED_TICKETS.map(t => ({ ...t, followers: [...t.followers] })), roadmap: SEED_ROADMAP.map(r => ({ ...r })), releases: RELEASES.map(r => ({ ...r, items: [...r.items] })),
});

export type Campaign = { id: string; label: string; scope: string; by: Role; launchedAt: string; open: string; selfDue: string; mgrDue: string; calib: string; people: number; managers: number; joiners: number; upward: boolean };
/** Compétences de départ d'une personne, pour la première modification. */
const skillsSeed = (s: State, who: string): SkillE[] => skillsOf(s, who);
export const ROLE_PERSON: Record<Role, string> = { rh: 'camille', hrbp: 'ines', recruteur: 'lucie', drh: 'helene', ceo: 'thomas', manager: 'marc', collab: 'louis', journeh: 'journeh' };
export const ROLE_LABEL: Record<Role, string> = { manager: 'Marc, manager', collab: 'Louis, collaborateur', journeh: 'Leïla, nouvelle arrivante', hrbp: 'Inès, HRBP', drh: 'Hélène, DRH', recruteur: 'Lucie, recruteuse', rh: 'Camille, Admin HRIS', ceo: 'Thomas, CEO' };

export const gradeRank = (g: string) => Number(g.replace(/\D/g, ''));
export const needsCeo = (grade: string, cfg: Config) => gradeRank(grade) >= gradeRank(cfg.ceoGradeThreshold);

// ---------- Automatisations planifiées ----------

export function schedule(s: State) {
  const o = s.onboarding; if (!o) return [];
  const cfg = s.config;
  const infoDate = addDays(o.startDate, -cfg.infoRequestDaysBefore) < o.hireDate ? o.hireDate : addDays(o.startDate, -cfg.infoRequestDaysBefore);
  const atLeastHire = (d: string) => (d < o.hireDate ? o.hireDate : d);
  return [
    { key: 'welcome', date: addDays(o.hireDate, cfg.welcomeDelayDays), label: 'Mail de bienvenue et signature de la promesse', who: 'Leïla', cfgKey: 'welcomeDelayDays', rule: `${cfg.welcomeDelayDays} j après l'embauche` },
    { key: 'info', date: infoDate, label: 'Demande des informations de contrat, création du profil en préboarding', who: 'Leïla', cfgKey: 'infoRequestDaysBefore', rule: `${cfg.infoRequestDaysBefore} j avant l'arrivée, immédiat si moins` },
    { key: 'manager', date: atLeastHire(addDays(o.startDate, -cfg.managerBriefDaysBefore)), label: 'Consignes d’accueil et checklist envoyées au manager', who: 'Marc Dubois', cfgKey: 'managerBriefDaysBefore', rule: `${cfg.managerBriefDaysBefore} j avant l'arrivée` },
    { key: 'it', date: atLeastHire(addDays(o.startDate, -cfg.itListDaysBefore)), label: 'Liste des arrivées et départs à l’IT et au workplace', who: 'Kevin Lambert, Sonia Petit', cfgKey: 'itListDaysBefore', rule: `${cfg.itListDaysBefore} j avant l'arrivée` },
    { key: 'day1', date: o.startDate, label: 'Premier jour : présentation et e-learnings disponibles', who: 'Leïla', cfgKey: '', rule: 'Date d’arrivée' },
    { key: 'survey', date: addDays(o.startDate, cfg.surveyDaysAfter), label: 'Questionnaire d’onboarding à 3 mois', who: 'Leïla', cfgKey: 'surveyDaysAfter', rule: `${cfg.surveyDaysAfter} j après l'arrivée` },
  ];
}

function automate(s: State): State {
  if (!s.onboarding) return s;
  let o = { ...s.onboarding, sent: { ...s.onboarding.sent } };
  const mails = [...s.mails]; const notifs = [...s.notifs];
  const cand = s.candidates.find(c => c.id === o.candidateId)!;
  const fn = firstName(cand.name);
  const marc = personById('marc')!;
  for (const ev of schedule({ ...s, onboarding: o })) {
    if (o.sent[ev.key] || ev.date > s.today) continue;
    o.sent[ev.key] = s.today;
    const d = s.today;
    if (ev.key === 'welcome') {
      mails.push({ id: uid('m'), date: d, to: 'leila.karimi@gmail.com', toLabel: cand.name, audience: 'journeh', kind: 'Bienvenue', cta: 'Signer ma promesse d’embauche',
        subject: `Bienvenue chez Orféo, ${fn} !`,
        body: `Bonjour ${fn},\n\nToute l'équipe est ravie que tu rejoignes Orféo en tant que product project manager le ${fmtDate(o.startDate, { day: true })}.\n\nTon espace d'arrivée est ouvert : connecte-toi avec cette adresse mail, tu reçois un code, pas de mot de passe à créer. Tu y signes ta promesse d'embauche et tu donnes les informations nécessaires à ton contrat.\n\nLe message de l'équipe et la vidéo de bienvenue se regardent aussi sans connexion, depuis ce lien personnel : orla.orfeo.io/bienvenue\n\nÀ très vite,\nCamille Laurent, recrutement` });
      notifs.push({ id: uid('n'), date: d, role: 'journeh', text: 'Ta promesse d’embauche est prête à être signée.', page: 'portail' });
    }
    if (ev.key === 'info') {
      o.employeeId = 'emp-journeh';
      mails.push({ id: uid('m'), date: d, to: 'leila.karimi@gmail.com', toLabel: cand.name, audience: 'journeh', kind: 'Préboarding', cta: 'Compléter mes informations',
        subject: 'Quelques informations pour préparer ton contrat',
        body: `Bonjour ${fn},\n\nPour établir ton contrat et préparer ton arrivée, merci de compléter tes informations personnelles (identité, numéro de sécurité sociale, adresse, personnes à charge) dans ton espace Orla.\n\nCela prend environ 5 minutes. Une bonne partie est déjà pré-remplie à partir de ton CV.\n\nCamille` });
      notifs.push({ id: uid('n'), date: d, role: 'rh', text: `Profil de ${cand.name} créé en préboarding dans le core HR.`, page: 'salarie' });
      notifs.push({ id: uid('n'), date: d, role: 'journeh', text: 'Complète tes informations personnelles pour ton contrat.', page: 'portail' });
    }
    if (ev.key === 'manager') {
      o.checklist = s.config.managerChecklist.map(label => ({ label, done: false }));
      mails.push({ id: uid('m'), date: d, to: marc.email, toLabel: marc.name, audience: 'manager', kind: 'Consignes manager', cta: 'Ouvrir ma checklist',
        subject: `${cand.name} arrive le ${fmtDate(o.startDate)} : préparez son accueil`,
        body: `Bonjour Marc,\n\n${cand.name} rejoint ton équipe le ${fmtDate(o.startDate, { day: true })} comme cheffe de produit.\n\nTa checklist d'accueil est disponible dans ton espace manager : ${s.config.managerChecklist.length} actions, dont le choix d'un buddy et l'organisation d'un moment d'accueil avec l'équipe. Tu peux y créer directement un événement et inviter les bonnes personnes.\n\nBonne préparation,\nL'équipe RH` });
      notifs.push({ id: uid('n'), date: d, role: 'manager', text: `Checklist d'accueil de ${fn} disponible.`, page: 'equipe' });
    }
    if (ev.key === 'it') {
      const list = `Arrivées\n${cand.name}, product project manager, Produit, Lyon, arrivée le ${fmtDate(o.startDate)}, poste portable macOS, accès Jira, Figma, Notion, Metabase\nAntoine Petit, account executive, Sales, Paris, arrivée le ${fmtDate(addDays(o.startDate, 0))}\n\nDéparts\nGaëlle Simon, comptable, Finance, Lyon, départ le ${fmtDate(addDays(o.startDate, -3))}, restitution du matériel`;
      for (const pid of ['kevin', 'sonia']) {
        const pp = personById(pid)!;
        mails.push({ id: uid('m'), date: d, to: pp.email, toLabel: pp.name, audience: 'it', kind: 'Liste IT et workplace', batch: 'it-' + d,
          subject: `Arrivées et départs du mois de ${fmtDate(o.startDate).split(' ')[1]}`,
          body: `Bonjour ${firstName(pp.name)},\n\nVoici les mouvements à préparer.\n\n${list}\n\nMerci de confirmer dans Orla une fois le matériel et le poste de travail prêts.` });
      }
    }
    if (ev.key === 'day1') {
      notifs.push({ id: uid('n'), date: d, role: 'journeh', text: 'Bienvenue ! Ta présentation d’Orféo et tes e-learnings sont disponibles.', page: 'portail' });
      notifs.push({ id: uid('n'), date: d, role: 'manager', text: `${fn} arrive aujourd'hui dans ton équipe.`, page: 'equipe' });
    }
    if (ev.key === 'survey') {
      notifs.push({ id: uid('n'), date: d, role: 'journeh', text: 'Un mois déjà ! Réponds au questionnaire d’onboarding (2 min).', page: 'portail' });
      mails.push({ id: uid('m'), date: d, to: 'leila.karimi@orfeo.io', toLabel: cand.name, audience: 'journeh', kind: 'Questionnaire', cta: 'Répondre',
        subject: 'Ton avis sur tes trois premiers mois chez Orféo', body: `Bonjour ${fn},\n\nCela fait trois mois que tu as rejoint Orféo. Prends 2 minutes pour nous dire comment s'est passée ton arrivée : 5 questions, tes réponses aident à améliorer l'accueil des prochains arrivants.\n\nMerci !` });
    }
  }
  return { ...s, onboarding: o, mails, notifs };
}

// ---------- Rédaction de l'annonce ----------

export function buildJobBody(pos: Position, cfg: Config) {
  const parts = pos.jobDesc.split(/\n\s*\n/);
  const get = (h: string) => parts.find(x => x.startsWith(h))?.split('\n').slice(1).join('\n') ?? '';
  return {
    intro: cfg.adTemplate.intro,
    mission: (get('Mission') + '\n\n' + get('Responsabilités')).trim() || pos.jobDesc,
    profil: get('Profil recherché') || 'Profil à préciser.',
    perks: [...cfg.adTemplate.perks],
    process: [...cfg.adTemplate.process],
  };
}

function seedJobBd(): Job {
  const pos = SEED_POSITIONS.find(p => p.id === 'pos-006')!;
  return {
    id: 'job-bd', title: pos.title, positionIds: [pos.id], status: 'publiee', publishedAt: '2026-11-10', filled: 0, location: pos.location, contract: pos.contract, grade: pos.grade,
    channels: { linkedin: true, wttj: true, indeed: true },
    body: {
      intro: DEFAULT_CONFIG.adTemplate.intro,
      mission: "Tu développes notre portefeuille de chargeurs et de transporteurs en Île-de-France : prospection, rendez-vous de découverte, démonstrations et signature, en binôme avec un account executive.",
      profil: "2 à 5 ans en développement commercial, idéalement en SaaS B2B. Goût pour la prospection et le terrain. La connaissance du transport ou de la logistique est un plus.",
      perks: [...DEFAULT_CONFIG.adTemplate.perks],
      process: ['Échange avec Lucie, recrutement (30 min)', 'Entretien et mise en situation avec Julien, VP Sales (1 h)', 'Offre'],
    },
  };
}

function seedJobData(): Job {
  const pos = SEED_POSITIONS.find(p => p.id === 'pos-007')!;
  return {
    id: 'job-data', title: pos.title, positionIds: [pos.id], status: 'publiee', publishedAt: '2026-11-12', filled: 0, location: pos.location, contract: pos.contract, grade: pos.grade,
    channels: { linkedin: true, wttj: false, indeed: true },
    body: {
      intro: DEFAULT_CONFIG.adTemplate.intro,
      mission: "Tu mesures l’usage de nos modules, construis les tableaux de bord de l’équipe Produit et aides les product managers à décider à partir des données.",
      profil: "2 à 4 ans en analyse de données, SQL indispensable, idéalement sur un produit SaaS. Goût pour la vulgarisation.",
      perks: [...DEFAULT_CONFIG.adTemplate.perks],
      process: ['Échange avec Lucie, recrutement (30 min)', 'Cas pratique avec Léa, Product lead (1 h 30)', 'Offre'],
    },
  };
}


/** Point de 30 minutes avec le manager avant une candidature interne (politique de mobilité). */
export function bookMeetingS(s: State, who: string, withId: string, slot: string, job?: string): State {
      const role = (Object.keys(ROLE_PERSON) as Role[]).find(r => ROLE_PERSON[r] === withId);
      const name = who === 'journeh' ? 'Leïla Karimi' : teamById(who)?.name ?? '';
      const mgr = teamById(withId);
      const when = fmtDate(slot.slice(0, 10), { day: true }) + ' à ' + slot.slice(11).replace(':', ' h ').replace(' h 00', ' h');
      return { ...s, talent: { ...s.talent, meetings: [...s.talent.meetings.filter(m => m.who !== who || m.job !== job), { id: uid('mt'), who, with: withId, slot, date: s.today, job }] },
        notifs: role ? [...s.notifs, { id: uid('n'), date: s.today, role, text: `${name} t’a invité à un point de 30 minutes sur son évolution, ${when}.`, page: 'accueil' }] : s.notifs,
        mails: [...s.mails, { id: uid('m'), date: s.today, to: (mgr as { email?: string } | undefined)?.email ?? withId + '@orfeo.io', toLabel: mgr?.name ?? withId, audience: role ?? 'autre', kind: 'Invitation', subject: `Point évolution avec ${name}`, body: `Bonjour ${firstName(mgr?.name ?? '')},\n\n${firstName(name)} souhaite échanger avec toi sur son évolution${job ? ' et une offre interne' : ''}, ${when} (30 minutes, Teams).\n\nOrla, pour ${name}` }] };
}

/** Candidature interne : elle entre dans le pipeline de recrutement avec les compétences et leurs preuves. */
export function applyInternalS(s: State, who: string, jobId: string, msg: string, score: number, reasons: string[], gaps: string[]): State {
      const p = who === 'journeh' ? { name: 'Leïla Karimi', title: s.journey.done.promoOk ? 'Product manager' : 'Product project manager', location: 'Lyon', hue: 12, managerId: s.journey.done.reorg ? 'claire' : 'marc', hireDate: s.onboarding?.startDate ?? '2027-02-01' } : teamById(who)!;
      const jobs = s.jobs.some(j => j.id === jobId) || jobId !== MOB_JOB.id ? s.jobs : [...s.jobs, { ...MOB_JOB, positionIds: [...MOB_JOB.positionIds], channels: { ...MOB_JOB.channels }, body: { ...MOB_JOB.body, perks: [...MOB_JOB.body.perks], process: [...MOB_JOB.body.process] } }];
      const job = jobs.find(j => j.id === jobId)!;
      const years = Math.max(1, Math.round((Date.parse(s.today) - Date.parse(p.hireDate ?? '2021-01-04')) / 31557600000));
      const cand: Candidate = { id: 'cand-int-' + who + '-' + jobId, name: p.name, current: p.title, company: 'Orféo, mobilité interne', location: p.location, years, source: 'Mobilité interne', stars: score >= 85 ? 5 : 4, match: score, reasons, gaps, stage: 'nouveau', hue: p.hue, appliedAt: s.today, jobId, internal: who, cv: [msg] };
      const mgrRole = (Object.keys(ROLE_PERSON) as Role[]).find(r => ROLE_PERSON[r] === p.managerId);
      const notifs = [...s.notifs, { id: uid('n'), date: s.today, role: 'recruteur' as Role, text: `Candidature interne : ${p.name} pour ${job.title}.`, page: 'recrutement' },
        ...(s.talent.cfg.notifyMgr === 'candidature' && mgrRole ? [{ id: uid('n'), date: s.today, role: mgrRole, text: `${p.name} a candidaté en interne au poste ${job.title}.`, page: 'equipe' }] : [])];
      return { ...s, jobs, candidates: [...s.candidates.filter(c => c.id !== cand.id), cand], notifs, talent: { ...s.talent, apps: [...s.talent.apps.filter(a => !(a.who === who && a.job === jobId)), { id: uid('ap'), who, job: jobId, date: s.today, msg, score }] } };
}

// ---------- Store ----------

type Updater = (s: State) => State;
interface Ctx { s: State; set: (u: Updater) => void; get: () => State; act: ReturnType<typeof makeActions> }
const StoreCtx = createContext<Ctx | null>(null);

function makeActions(set: (u: Updater) => void, get: () => State) {
  const toast = (text: string) => {
    const id = uid('t');
    set(s => ({ ...s, toasts: [...s.toasts, { id, text }].slice(-2) }));
    setTimeout(() => set(s => ({ ...s, toasts: s.toasts.filter(t => t.id !== id) })), 3000);
  };
  const log = (text: string) => set(s => ({ ...s, aiLog: [{ id: uid('l'), date: s.today, role: s.role, text }, ...s.aiLog] }));
  const notify = (role: Role, text: string, page?: string) => set(s => ({ ...s, notifs: [...s.notifs, { id: uid('n'), date: s.today, role, text, page }] }));

  const a = {
    toast, log, notify,
    go: (page: string, pageArg?: string) => set(s => ({ ...s, page, pageArg, ...(s.page !== page ? { from: s.page, fromArg: s.pageArg } : {}) })),
    setRole: (role: Role) => set(s => ({ ...s, role, proxyFrom: undefined, pageArg: undefined, page: 'accueil' })),
    proxy: (role: Role) => set(s => ({ ...s, proxyFrom: s.proxyFrom ?? s.role, role, pageArg: undefined, page: 'accueil' })),
    endProxy: () => set(s => ({ ...s, role: s.proxyFrom ?? s.role, proxyFrom: undefined, pageArg: undefined, page: 'accueil' })),
    markAllRead: (notifIds: string[], mailIds: string[]) => set(s => ({ ...s, notifs: s.notifs.map(n => notifIds.includes(n.id) ? { ...n, read: true } : n), seenMails: [...(s.seenMails ?? []), ...mailIds] })),
    setDate: (d: string) => set(s => automate({ ...s, today: d })),
    envOpen: (id: EnvId) => set(s => ({ ...s, envs: { ...s.envs, current: id } })),
    envSet: (id: EnvId, patch: Partial<EnvState['info']['prod']>) => set(s => ({ ...s, envs: { ...s.envs, info: { ...s.envs.info, [id]: { ...s.envs.info[id], ...patch } } } })),
    envRefresh: (id: EnvId, mask?: boolean) => {
      set(s => ({ ...s, envs: { ...s.envs, info: { ...s.envs.info, [id]: { ...s.envs.info[id], refreshing: 1, mask: mask ?? s.envs.info[id].mask } } } }));
      setTimeout(() => {
        set(s => ({ ...s, envs: { ...s.envs, pending: id === 'preprod' ? [] : s.envs.pending, info: { ...s.envs.info, [id]: { ...s.envs.info[id], refreshing: undefined, refreshedAt: s.today } } },
          notifs: [...s.notifs, { id: uid('n'), date: s.today, role: 'rh', text: id === 'preprod' ? 'La préproduction est prête : données et paramétrage de production du jour.' : 'L’environnement de test est prêt : paramétrage de production, données fictives.', page: 'parametrage' }] }));
        toast(id === 'preprod' ? 'Préproduction rafraîchie' : 'Environnement de test rafraîchi');
      }, 2200);
    },
    envCopy: (items: { id: string; choice?: string; choiceL?: [string, string] }[]) => set(s => {
      const take = items.filter(i => i.choice !== 'skip' && i.choice !== 'prod');
      const ids = new Set(items.filter(i => i.choice !== 'skip').map(i => i.id));
      const restore: CfgChange[] = s.envs.pending.filter(p => ids.has(p.id));
      const rec = { id: uid('cp'), date: s.today, by: ROLE_PERSON[s.role], items: restore.map(p => ({ label: p.label, choice: items.find(i => i.id === p.id)?.choiceL })), restore };
      void take;
      return { ...s, envs: { ...s.envs, pending: s.envs.pending.filter(p => !ids.has(p.id)), copies: [rec, ...s.envs.copies] } };
    }),
    envUndo: (copyId: string) => set(s => {
      const c = s.envs.copies.find(x => x.id === copyId); if (!c || c.undone) return s;
      return { ...s, envs: { ...s.envs, pending: [...c.restore, ...s.envs.pending], copies: s.envs.copies.map(x => x.id === copyId ? { ...x, undone: true } : x) } };
    }),
    auditFilter: (q: State['auditQ']) => set(s => ({ ...s, auditQ: q })),
    reset: () => { window.dispatchEvent(new Event('vela-reset')); set(() => initial()); },
    setConfig: (patch: Partial<Config>) => set(s => ({ ...s, config: { ...s.config, ...patch } })),

    createPositions: (data: Partial<Position> & { title: string }, count: number, submit: boolean | 'approved' = true) => {
      const ids: string[] = [];
      set(s => {
        const list: Position[] = [];
        for (let i = 0; i < count; i++) {
          const id = uid('pos'); ids.push(id);
          list.push({
            id, code: 'POS-0' + (s.nextCode + i), title: data.title, jobFamily: data.jobFamily || 'Product Management', grade: data.grade || 'G9',
            dept: data.dept || 'Produit', costCenter: data.costCenter || 'CC-410', location: data.location || 'Lyon', contract: data.contract || 'CDI',
            managerId: data.managerId || 'marc', hrbpId: data.hrbpId || 'ines', recruiterId: data.recruiterId || 'lucie', compManagerId: data.compManagerId || data.managerId || 'marc',
            jobDesc: data.jobDesc || '', status: submit === 'approved' ? 'approuvee' : submit ? 'validation_drh' : 'brouillon', createdAt: s.today, approvals: submit === 'approved' ? [{ by: ROLE_PERSON[s.role], role: 'DRH', date: s.today, decision: 'ok' as const, comment: 'Création directe, sans circuit de validation' }] : [], duplicatedFrom: data.duplicatedFrom, leadership: data.leadership,
          });
        }
        return { ...s, positions: [...s.positions, ...list], nextCode: s.nextCode + count, notifs: submit === true ? [...s.notifs, { id: uid('n'), date: s.today, role: 'drh', text: `${count > 1 ? count + ' positions' : 'Une position'} « ${data.title} » à valider.`, page: 'positions' }] : s.notifs };
      });
      if (submit !== 'approved') toast(count > 1 ? `${count} positions créées et envoyées à la DRH` : 'Position créée et envoyée à la DRH');
      return ids;
    },
    duplicatePosition: (id: string) => {
      const src = get().positions.find(p => p.id === id); if (!src) return;
      const { id: _i, code: _c, status: _s, approvals: _a, holderId: _h, jobId: _j, ...rest } = src;
      a.createPositions({ ...rest, duplicatedFrom: src.code }, 1, false);
      toast(`Position ${src.code} dupliquée en brouillon`);
    },
    submitPosition: (id: string) => set(s => ({ ...s, positions: s.positions.map(p => p.id === id ? { ...p, status: 'validation_drh' } : p), notifs: [...s.notifs, { id: uid('n'), date: s.today, role: 'drh', text: 'Une position est à valider.', page: 'positions' }] })),
    applyReorg: (patch: Partial<OrgPatch>, label: string) => set(s => ({ ...s,
      org: { moves: { ...s.org.moves, ...patch.moves }, titles: { ...s.org.titles, ...patch.titles }, depts: { ...s.org.depts, ...patch.depts }, added: [...s.org.added, ...(patch.added ?? [])], removed: [...s.org.removed, ...(patch.removed ?? [])] },
      reorgs: [...s.reorgs, { date: s.today, label, by: s.role }],
      notifs: [...s.notifs, { id: uid('n'), date: s.today, role: 'manager', text: `Réorganisation : ${label}`, page: 'equipe' }],
    })),
    updateObj: (pid: string, oid: string, patch: Partial<Obj>) => set(s => ({ ...s, objectives: { ...s.objectives, [pid]: (s.objectives[pid] ?? []).map(o => o.id === oid ? { ...o, ...patch } : o) } })),
    addObj: (pid: string, title: string, extra: Partial<Obj> = {}) => set(s => ({ ...s, objectives: { ...s.objectives, [pid]: [...(s.objectives[pid] ?? []), { id: uid('o'), title, weight: 20, progress: 0, due: '2027-06-30', period: 'S1-2027', setAt: s.today, active: true, comments: [], feedback: [], ...extra }] } })),
    addTeamObj: (owner: string, o: Omit<TeamObj, 'id' | 'owner'>) => { const id = 't-' + uid('x'); set(s => ({ ...s, teamObjs: [...s.teamObjs, { ...o, id, owner }] })); return id; },
    updateTeamObj: (id: string, patch: Partial<TeamObj>) => set(s => ({ ...s, teamObjs: s.teamObjs.map(t => t.id === id ? { ...t, ...patch } : t) })),
    removeTeamObj: (id: string) => set(s => ({ ...s, teamObjs: s.teamObjs.filter(t => t.id !== id).map(t => t.parent === id ? { ...t, parent: undefined } : t), objectives: Object.fromEntries(Object.entries(s.objectives).map(([k, l]) => [k, l.map(o => o.parent === id ? { ...o, parent: undefined } : o)])) })),
    commentObj: (pid: string, oid: string, text: string) => set(s => ({ ...s, objectives: { ...s.objectives, [pid]: (s.objectives[pid] ?? []).map(o => o.id === oid ? { ...o, comments: [...o.comments, { who: ROLE_PERSON[s.role], text, date: s.today }] } : o) } })),
    askFeedback: (pid: string, oid: string, who: string) => { set(s => ({ ...s, objectives: { ...s.objectives, [pid]: (s.objectives[pid] ?? []).map(o => o.id === oid ? { ...o, feedback: [...o.feedback, { who, status: 'demande' as const, date: s.today }] } : o) } })); toast('Demande de feedback envoyée'); },
    updateForm: (id: string, patch: Partial<FormInst>) => set(s => ({ ...s, forms: s.forms.map(f => f.id === id ? { ...f, ...patch } : f) })),
    setAddr: (who: string, addr: string) => set(s => ({ ...s, mine: { ...s.mine, addr: { ...s.mine.addr, [who]: addr } } })),
    addLeave: (l: Omit<LeaveReq, 'id' | 'date'>) => set(s => ({ ...s, mine: { ...s.mine, leaves: [...s.mine.leaves, { ...l, id: 'lv' + Date.now(), date: s.today }] } })),
    addRequest: (who: string, label: string) => set(s => ({ ...s, mine: { ...s.mine, requests: [...s.mine.requests, { who, label, date: s.today }] } })),
    jdone: (p: Partial<Done>) => set(s => ({ ...s, journey: { ...s.journey, done: { ...s.journey.done, ...p } } })),
    attachLeave: (id: string, file: AbsFile) => set(s => ({ ...s, mine: { ...s.mine, leaves: s.mine.leaves.map(l => l.id === id ? { ...l, file } : l) } })),
    setLeave: (id: string, status: 'validee' | 'refusee' | 'annulee') => set(s => ({ ...s, mine: { ...s.mine, leaves: s.mine.leaves.map(l => l.id === id ? { ...l, status } : l) } })),
    decideReq: (ids: string[], d: 'ok' | 'ko') => set(s => {
      const decided = { ...s.decided }; ids.forEach(id => (decided[id] = d));
      const enroll = s.learning.enroll.map(e => (e.req && ids.includes(e.req) && e.status === 'en_attente' ? { ...e, status: (d === 'ok' ? 'inscrit' : 'refuse') as Enroll['status'] } : e));
      return { ...s, decided, learning: { ...s.learning, enroll } };
    }),
    /** Inscription à une formation. by : qui inscrit (HRBP ou manager), ce qui contourne la validation. */
    enroll: (course: string, who: string, opt: { session?: string; by?: string } = {}) => {
      let out: Enroll['status'] = 'inscrit';
      set(s => {
        const c = s.learning.courses.find(x => x.id === course)!;
        const ses = c.sessions?.find(x => x.id === opt.session) ?? c.sessions?.find(x => x.date >= s.today && x.taken < x.seats) ?? c.sessions?.[0];
        const full = !!ses && ses.taken >= ses.seats;
        const needs = !opt.by && c.validation !== 'aucune';
        const self = ['elearning', 'linkedin', 'parcours'].includes(c.format) && !c.sessions?.length;
        out = needs ? 'en_attente' : full ? 'liste' : self ? (opt.by ? 'a_faire' : 'en_cours') : 'inscrit';
        const e: Enroll = { id: uid('en'), course, who, status: out, session: ses?.id, date: s.today, by: opt.by, progress: out === 'en_cours' ? 0 : undefined };
        const courses = out === 'inscrit' && ses ? s.learning.courses.map(x => x.id === course ? { ...x, sessions: x.sessions!.map(y => y.id === ses.id ? { ...y, taken: y.taken + 1 } : y) } : x) : s.learning.courses;
        const prev = s.learning.enroll.filter(x => !(x.course === course && x.who === who && ['a_faire', 'annule', 'refuse'].includes(x.status)));
        const notifs = needs ? [...s.notifs, { id: uid('n'), date: s.today, role: 'manager' as Role, text: `Demande de formation à valider : ${c.title}`, page: 'formation' }] : s.notifs;
        return { ...s, notifs, learning: { courses, enroll: [...prev, e] } };
      });
      return out as Enroll['status'];
    },
    setEnroll: (id: string, patch: Partial<Enroll>) => set(s => {
      const e0 = s.learning.enroll.find(e => e.id === id);
      const g = s.config.gamif;
      const badge = e0 && patch.status === 'termine' && e0.status !== 'termine' && g.badges.on ? g.badges.defs.find(d => d.on && d.rule.kind === 'course' && d.rule.course === e0.course) : undefined;
      const role = badge && (Object.keys(ROLE_PERSON) as Role[]).find(r => ROLE_PERSON[r] === e0!.who);
      const notifs = role && g.notif.badges && s.prefs[e0!.who]?.nBadges !== false ? [...s.notifs, { id: uid('n'), date: s.today, role, text: `Nouveau badge sur ton profil : ${badge!.label}.`, page: 'profil' }] : s.notifs;
      return { ...s, notifs, learning: { ...s.learning, enroll: s.learning.enroll.map(e => e.id === id ? { ...e, ...patch } : e) } };
    }),
    // Compétences et mobilité interne
    setSkill: (who: string, name: string, level: Level, src: SkillE['src'] = 'moi') => set(s => {
      const cur = s.talent.skills[who] ?? skillsSeed(s, who);
      const ex = cur.find(k => sameSkill(k.name, name));
      const list = ex ? cur.map(k => k === ex ? { ...k, level } : k) : [...cur, { name, level, added: s.today, src }];
      return { ...s, talent: { ...s.talent, skills: { ...s.talent.skills, [who]: list } } };
    }),
    setSkills: (who: string, list: SkillE[]) => set(s => ({ ...s, talent: { ...s.talent, skills: { ...s.talent.skills, [who]: list } } })),
    removeSkill: (who: string, name: string) => set(s => ({ ...s, talent: { ...s.talent, skills: { ...s.talent.skills, [who]: (s.talent.skills[who] ?? skillsSeed(s, who)).filter(k => !sameSkill(k.name, name)) } } })),
    dismissSkill: (key: string) => set(s => ({ ...s, talent: { ...s.talent, dismissed: [...s.talent.dismissed, key] } })),
    endorse: (e: Omit<Endorse, 'id' | 'date'>) => set(s => {
      const role = (Object.keys(ROLE_PERSON) as Role[]).find(r => ROLE_PERSON[r] === e.who);
      const from = e.from === 'journeh' ? 'Leïla' : firstName(teamById(e.from)?.name ?? '');
      const list = s.talent.endorse.filter(x => !(x.who === e.who && x.from === e.from && sameSkill(x.skill, e.skill)));
      return { ...s, talent: { ...s.talent, endorse: [...list, { ...e, id: uid('en'), date: s.today }] }, notifs: role ? [...s.notifs, { id: uid('n'), date: s.today, role, text: `${from} te recommande en ${e.skill}${e.comment ? ' avec un commentaire' : ''}.`, page: 'profil' }] : s.notifs };
    }),
    setAspiration: (who: string, a: Partial<Aspiration>) => set(s => ({ ...s, talent: { ...s.talent, asp: { ...s.talent.asp, [who]: { ...({ text: '', targets: [] as string[], open: true }), ...s.talent.asp[who], ...a, date: s.today } } } })),
    setSkillCfg: (patch: Partial<SkillCfg>) => set(s => ({ ...s, talent: { ...s.talent, cfg: { ...s.talent.cfg, ...patch } } })),
    bookMobMeeting: (who: string, withId: string, slot: string, job?: string) => set(s => bookMeetingS(s, who, withId, slot, job)),
    applyInternal: (who: string, jobId: string, msg: string, score: number, reasons: string[], gaps: string[]) => set(s => applyInternalS(s, who, jobId, msg, score, reasons, gaps)),
    /** Formation terminée avec son test (démo du parcours). */
    completeCourse: (course: string, who: string, score: number) => set(s => ({ ...s, learning: { ...s.learning, enroll: [...s.learning.enroll.filter(e => !(e.course === course && e.who === who)), { id: uid('en'), course, who, status: 'termine', date: s.today, done: s.today, progress: 100, score }] } })),
    // Reconnaissance
    giveKudo: (k: Omit<Kudo, 'id' | 'date'>) => set(s => {
      const role = (Object.keys(ROLE_PERSON) as Role[]).find(r => ROLE_PERSON[r] === k.to);
      const from = k.from === 'journeh' ? 'Leïla' : firstName(teamById(k.from)?.name ?? '');
      const notify = role && s.config.gamif.notif.kudos && s.prefs[k.to]?.nKudos !== false;
      return { ...s, kudos: [{ ...k, id: uid('k'), date: s.today }, ...s.kudos], notifs: notify ? [...s.notifs, { id: uid('n'), date: s.today, role: role!, text: `${from} t’a envoyé un kudo${k.value ? ` (${k.value})` : ''}.`, page: 'profil' }] : s.notifs };
    }),
    grantBadge: (g: Omit<BadgeGrant, 'date'>) => set(s => ({ ...s, badgeGrants: [...s.badgeGrants, { ...g, date: s.today }] })),
    setPrefs: (who: string, patch: Prefs) => set(s => ({ ...s, prefs: { ...s.prefs, [who]: { ...s.prefs[who], ...patch } } })),
    setApi: (patch: Partial<Config['api']>) => set(s => ({ ...s, config: { ...s.config, api: { ...s.config.api, ...patch } } })),
    pushMails: (l: Omit<Mail, 'id' | 'date'>[]) => set(s => ({ ...s, mails: [...s.mails, ...l.map((m, i) => ({ ...m, id: 'm' + Date.now() + i, date: s.today }))] })),
    anonymizeCand: (id: string, by: string) => set(s => ({ ...s, candidates: s.candidates.map(c => c.id === id && !c.anon ? anonymizeCand(c, s.today, by) : c), seenCands: s.seenCands })),
    setAccess: (patch: Partial<Config['access']>) => set(s => ({ ...s, config: { ...s.config, access: { ...s.config.access, ...patch } } })),
    setPurge: (patch: Partial<Config['purge']>) => set(s => ({ ...s, config: { ...s.config, purge: { ...s.config.purge, ...patch } } })),
    blockPurge: (id: string, reason: string | null, by: string) => set(s => { const b = { ...s.config.purge.blocks }; if (reason) b[id] = { reason, by, date: s.today }; else delete b[id]; return { ...s, config: { ...s.config, purge: { ...s.config.purge, blocks: b } } }; }),
    runPurge: () => set(s => { const due = new Set(purgeDue(s.alumni, s.config.purge, s.today).map(a => a.id)); return { ...s, alumni: s.alumni.map(a => due.has(a.id) ? anonAlumnus(a, s.today) : a) }; }),
    setNudge: (id: string, patch: Partial<NudgeState>) => set(s => ({ ...s, config: { ...s.config, nudges: { ...s.config.nudges, [id]: { ...(s.config.nudges[id] ?? DEFAULT_NUDGES[id]), ...patch } } } })),
    setHome: (patch: Partial<Config['home']>) => set(s => ({ ...s, config: { ...s.config, home: { ...s.config.home, ...patch } } })),
    setIdeasCfg: (patch: Partial<Config['ideas']>) => set(s => ({ ...s, config: { ...s.config, ideas: { ...s.config.ideas, ...patch } } })),
    /** Vote pour une idée : 3 votes par mois et par personne (réglable), un seul vote par idée. Renvoie false s'il n'en reste plus. */
    voteIdea: (idea: string, who: string) => {
      const s0 = get();
      if (s0.ideaVotes.some(v => v.who === who && v.idea === idea)) return true;
      if (usedVotes(s0.ideaVotes, who, s0.today) >= s0.config.ideas.votes) return false;
      set(s => s.ideaVotes.some(v => v.who === who && v.idea === idea) ? s : { ...s, ideaVotes: [...s.ideaVotes, { idea, who, month: monthOf(s.today) }] });
      return true;
    },
    /** Retirer son vote : possible le mois du vote seulement, le vote est rendu. */
    unvoteIdea: (idea: string, who: string) => set(s => ({ ...s, ideaVotes: s.ideaVotes.filter(v => !(v.who === who && v.idea === idea && v.month === monthOf(s.today))) })),
    addIdea: (i: Idea) => set(s => ({ ...s, ideas: [i, ...s.ideas] })),
    setIdea: (id: string, patch: Partial<Idea>) => set(s => {
      const prev = s.ideas.find(i => i.id === id);
      const shipped = prev && patch.status === 'livree' && prev.status !== 'livree';
      const voters = shipped ? [...new Set(s.ideaVotes.filter(v => v.idea === id).map(v => v.who))] : [];
      const roles = (Object.keys(ROLE_PERSON) as Role[]).filter(r => voters.includes(ROLE_PERSON[r]));
      const notifs = roles.length ? [...s.notifs, ...roles.map(role => ({ id: uid('n'), date: s.today, role, text: `Bonne nouvelle : l’idée « ${prev!.title[0]} », pour laquelle tu avais voté, est livrée.`, page: 'idees' }))] : s.notifs;
      return { ...s, notifs, ideas: s.ideas.map(i => i.id === id ? { ...i, ...patch } : i) };
    }),
    /** Fusion de doublons par l'équipe produit : les votes vont à l'idée gardée, sans compter deux fois la même personne. */
    mergeIdeas: (keep: string, drop: string) => set(s => {
      const k = s.ideas.find(i => i.id === keep); const d = s.ideas.find(i => i.id === drop); if (!k || !d) return s;
      const votes = s.ideaVotes.map(v => v.idea === drop ? { ...v, idea: keep } : v).filter((v, i, a) => a.findIndex(x => x.idea === v.idea && x.who === v.who) === i);
      return { ...s, ideaVotes: votes, ideas: s.ideas.filter(i => i.id !== drop).map(i => i.id === keep ? { ...i, base: i.base + d.base, companies: Math.max(i.companies, d.companies) + 1, merged: (i.merged ?? 0) + 1 + (d.merged ?? 0), keys: [...new Set([...i.keys, ...d.keys])] } : i) };
    }),
    addTicket: (t: Ticket) => set(s => ({ ...s, tickets: [t, ...s.tickets] })),
    followTicket: (id: string, who: string) => set(s => ({ ...s, tickets: s.tickets.map(t => t.id === id ? { ...t, reports: t.followers.includes(who) ? t.reports : t.reports + 1, followers: [...new Set([...t.followers, who])] } : t) })),
    setTicket: (id: string, patch: Partial<Ticket>) => set(s => {
      const prev = s.tickets.find(t => t.id === id);
      const fixed = prev && patch.status === 'corrige' && prev.status !== 'corrige';
      const roles = fixed ? (Object.keys(ROLE_PERSON) as Role[]).filter(r => prev!.followers.includes(ROLE_PERSON[r])) : [];
      const notifs = roles.length ? [...s.notifs, ...roles.map(role => ({ id: uid('n'), date: s.today, role, text: `Le bug que tu as signalé est corrigé : ${prev!.title[0]}.`, page: 'idees' }))] : s.notifs;
      return { ...s, notifs, tickets: s.tickets.map(t => t.id === id ? { ...t, ...patch } : t) };
    }),
    setRoad: (id: string, patch: Partial<RoadItem>) => set(s => ({ ...s, roadmap: s.roadmap.map(r => r.id === id ? { ...r, ...patch } : r) })),
    addRoad: (r: RoadItem) => set(s => ({ ...s, roadmap: [...s.roadmap, r] })),
    /** Mise en production d'un élément de la roadmap : il sort de la roadmap, entre dans les notes de version de la semaine, et l'idée liée passe en Livrée. */
    shipRoad: (id: string, ico: string, text: [string, string]) => {
      const r = get().roadmap.find(x => x.id === id); if (!r) return;
      if (r.idea) a.setIdea(r.idea, { status: 'livree', reply: ['Livré cette semaine, détails dans les nouveautés.', 'Shipped this week, details in what’s new.'] });
      set(s => {
        const idea = r.idea ? s.ideas.find(i => i.id === r.idea) : undefined;
        const votes = idea ? idea.base + s.ideaVotes.filter(v => v.idea === idea.id).length : undefined;
        const item = { ico, module: r.module, title: r.title, text, idea: r.idea, votes };
        const wk = s.releases[0]?.date === s.today ? s.releases : [{ id: uid('rel'), date: s.today, label: ['Cette semaine', 'This week'] as [string, string], items: [] }, ...s.releases];
        return { ...s, roadmap: s.roadmap.filter(x => x.id !== id), releases: wk.map((w, i) => i === 0 ? { ...w, items: [item, ...w.items] } : w) };
      });
    },
    setGamif: (patch: Partial<Config['gamif']>) => set(s => ({ ...s, config: { ...s.config, gamif: { ...s.config.gamif, ...patch } } })),
    decideEnroll: (id: string, ok: boolean) => set(s => {
      const e = s.learning.enroll.find(x => x.id === id); if (!e) return s;
      const c = s.learning.courses.find(x => x.id === e.course)!;
      const ses = c.sessions?.find(x => x.id === e.session);
      const full = !!ses && ses.taken >= ses.seats;
      const status: Enroll['status'] = !ok ? 'refuse' : full ? 'liste' : ses ? 'inscrit' : 'en_cours';
      const courses = status === 'inscrit' && ses ? s.learning.courses.map(x => x.id === c.id ? { ...x, sessions: x.sessions!.map(y => y.id === ses.id ? { ...y, taken: y.taken + 1 } : y) } : x) : s.learning.courses;
      return { ...s, decided: e.req ? { ...s.decided, [e.req]: ok ? 'ok' : 'ko' } : s.decided, learning: { courses, enroll: s.learning.enroll.map(x => x.id === id ? { ...x, status } : x) } };
    }),
    /** Annule une participation ; la première personne en liste d'attente récupère la place. */
    cancelEnroll: (id: string, reason: string) => {
      let promoted = '';
      set(s => {
        const e = s.learning.enroll.find(x => x.id === id); if (!e) return s;
        const freed = e.status === 'inscrit' && e.session;
        const next = freed ? s.learning.enroll.find(x => x.course === e.course && x.session === e.session && x.status === 'liste') : undefined;
        if (next) promoted = next.who;
        const enroll = s.learning.enroll.map(x => x.id === id ? { ...x, status: 'annule' as const, reason } : next && x.id === next.id ? { ...x, status: 'inscrit' as const } : x);
        const courses = freed && !next ? s.learning.courses.map(x => x.id === e.course ? { ...x, sessions: x.sessions!.map(y => y.id === e.session ? { ...y, taken: Math.max(0, y.taken - 1) } : y) } : x) : s.learning.courses;
        return { ...s, learning: { courses, enroll } };
      });
      return promoted as string;
    },
    saveCourse: (c: Course) => set(s => ({ ...s, learning: { ...s.learning, courses: s.learning.courses.some(x => x.id === c.id) ? s.learning.courses.map(x => x.id === c.id ? c : x) : [c, ...s.learning.courses] } })),
    setPub: (id: string, patch: Record<string, unknown>) => set(s => ({ ...s, pub: { ...(s.pub ?? {}), [id]: { ...((s.pub ?? {})[id] ?? {}), ...patch } } })),
    /** Vu ou non vu d'une candidature, comme un mail lu ou non lu. */
    launchCampaign: (c: Campaign) => set(s => ({ ...s, campaigns: [...s.campaigns.filter(x => x.id !== c.id), c] })),
    addPolicy: (d: PolicyDoc) => set(s => ({ ...s, policies: [d, ...s.policies.filter(x => x.id !== d.id)] })),
    updatePolicy: (id: string, patch: Partial<PolicyDoc>) => set(s => ({ ...s, policies: s.policies.map(d => d.id === id ? { ...d, ...patch } : d) })),
    removePolicy: (id: string) => set(s => ({ ...s, policies: s.policies.filter(d => d.id !== id) })),
    askPolicy: (q: string, who: string) => set(s => { const ex = s.policyQs.find(x => !x.answer && sameQ(x.q, q)); return { ...s, policyQs: ex ? s.policyQs.map(x => x === ex ? { ...x, n: x.n + 1, at: s.today } : x) : [{ id: 'pq' + Date.now(), q, who, at: s.today, n: 1 }, ...s.policyQs] }; }),
    setRepFormula: (id: string, src: string | null) => set(s => { const f = { ...s.report.formulas }; if (src === null) delete f[id]; else f[id] = src; return { ...s, report: { ...s.report, formulas: f } }; }),
    saveRepInd: (i: Ind) => set(s => ({ ...s, report: { ...s.report, custom: s.report.custom.some(x => x.id === i.id) ? s.report.custom.map(x => x.id === i.id ? i : x) : [...s.report.custom, i] } })),
    removeRepInd: (id: string) => set(s => { const vis = { ...s.report.vis }; delete vis[id]; return { ...s, report: { ...s.report, custom: s.report.custom.filter(x => x.id !== id), vis } }; }),
    setRepVis: (id: string, roles: RepRole[] | null) => set(s => { const vis = { ...s.report.vis }; if (roles === null) delete vis[id]; else vis[id] = roles; return { ...s, report: { ...s.report, vis } }; }),
    resetRepVis: () => set(s => ({ ...s, report: { ...s.report, vis: {} } })),
    setPeer: (p: Partial<PeerCfg>) => set(s => ({ ...s, peer: { ...s.peer, ...p } })),
    trCfg: (patch: Partial<TRCfg>) => set(s => ({ ...s, talentReview: { ...s.talentReview, cfg: { ...s.talentReview.cfg, ...patch } } })),
    trCreate: (r: TReview) => set(s => ({ ...s, talentReview: { ...s.talentReview, reviews: [...s.talentReview.reviews.filter(x => x.id !== r.id), r] } })),
    trStart: (id: string, drafts: Record<string, Draft>) => set(s => ({ ...s, talentReview: { ...s.talentReview, session: s.talentReview.session?.id === id ? s.talentReview.session : { id, idx: 0, drafts } } })),
    trDraft: (pid: string, patch: Partial<Draft>) => set(s => { const se = s.talentReview.session; if (!se) return s; return { ...s, talentReview: { ...s.talentReview, session: { ...se, drafts: { ...se.drafts, [pid]: { ...se.drafts[pid], ...patch, touched: true } } } } }; }),
    trGo: (idx: number, done = false) => set(s => { const se = s.talentReview.session; if (!se) return s; return { ...s, talentReview: { ...s.talentReview, session: { ...se, idx, done } } }; }),
    trQuit: () => set(s => ({ ...s, talentReview: { ...s.talentReview, session: undefined } })),
    trSetRisk: (pid: string, level: Risk, src: string) => set(s => ({ ...s, talentReview: { ...s.talentReview, risk: { ...s.talentReview.risk, [pid]: [...(s.talentReview.risk[pid] ?? []), { level, date: s.today, by: ROLE_PERSON[s.role], src }] } } })),
    /** Clôt la séance : chaque décision est enregistrée avec la date du jour, le compte rendu part aux participants. */
    trClose: (id: string, minutes: string, sendTo: string[]) => set(s => {
      const tr = s.talentReview; const se = tr.session; const r = tr.reviews.find(x => x.id === id); if (!se || !r) return s;
      const by = ROLE_PERSON[s.role];
      const history = [...tr.history.filter(h => !(h.review === id)), ...r.people.filter(pid => se.drafts[pid]).map(pid => { const d = se.drafts[pid]; return { pid, perf: d.perf, pot: d.pot, date: s.today, review: id, by, note: d.note || undefined, successors: d.successors, risk: d.risk }; })];
      const risk = { ...tr.risk };
      for (const pid of r.people) { const d = se.drafts[pid]; const cur = (risk[pid] ?? []).slice().sort((a, b) => b.date.localeCompare(a.date))[0]; if (d?.risk && d.risk !== cur?.level) risk[pid] = [...(risk[pid] ?? []), { level: d.risk, date: s.today, by, src: r.label }]; }
      const mails = [...s.mails, ...sendTo.map(pid => { const p = teamById(pid); return { id: uid('m'), date: s.today, to: pid + '@orfeo.io', toLabel: p?.name ?? pid, audience: 'autre' as const, kind: 'Talent review', subject: `Compte rendu : ${r.label}`, body: minutes }; })];
      return { ...s, mails, talentReview: { ...tr, history, risk, session: undefined, reviews: tr.reviews.map(x => x.id === id ? { ...x, status: 'cloturee' as const, closedAt: s.today, minutes, sentTo: sendTo } : x) } };
    }),
    setGuard: (id: string, on: boolean) => set(s => ({ ...s, guards: { ...s.guards, [id]: on } })),
    answerPolicyQ: (id: string, answer: string) => set(s => ({ ...s, policyQs: s.policyQs.map(x => x.id === id ? { ...x, answer, answeredAt: s.today } : x) })),
    markSeen: (id: string, seen = true) => set(s => (s.seenCands.includes(id) === seen ? s : { ...s, seenCands: seen ? [...s.seenCands, id] : s.seenCands.filter(x => x !== id) })),
    toggleHipo: (id: string) => set(s => ({ ...s, hipo: s.hipo.includes(id) ? s.hipo.filter(x => x !== id) : [...s.hipo, id] })),
    toggleLeader: (id: string) => set(s => ({ ...s, leaders: s.leaders.includes(id) ? s.leaders.filter(x => x !== id) : [...s.leaders, id] })),
    updatePosition: (id: string, patch: Partial<Position>) => set(s => ({ ...s, positions: s.positions.map(p => p.id === id ? { ...p, ...patch } : p) })),
    decide: (ids: string[], decision: 'ok' | 'ko', comment?: string) => {
      set(s => {
        const role = s.role; const notifs = [...s.notifs];
        const positions = s.positions.map(p => {
          if (!ids.includes(p.id)) return p;
          const ap = [...p.approvals, { by: ROLE_PERSON[role], role: role === 'drh' ? 'DRH' : 'CEO', date: s.today, decision, comment }];
          if (decision === 'ko') return { ...p, approvals: ap, status: 'refusee' as const };
          if (p.status === 'validation_drh') return { ...p, approvals: ap, status: (needsCeo(p.grade, s.config) ? 'validation_ceo' : 'approuvee') as Position['status'] };
          if (p.status === 'validation_ceo') return { ...p, approvals: ap, status: 'approuvee' as const };
          return p;
        });
        const sample = s.positions.find(p => ids.includes(p.id));
        const needC = sample ? needsCeo(sample.grade, s.config) : false;
        if (sample && decision === 'ok' && sample.status === 'validation_drh' && !needC) notifs.push({ id: uid('n'), date: s.today, role: 'rh', text: `${ids.length > 1 ? ids.length + ' positions' : 'La position'} « ${sample.title} » approuvée par la DRH (grade ${sample.grade}, sans validation CEO). L’annonce peut être générée.`, page: 'positions' });
        if (sample && decision === 'ok' && sample.status === 'validation_drh' && needC) notifs.push({ id: uid('n'), date: s.today, role: 'ceo', text: `${ids.length > 1 ? ids.length + ' positions' : 'Une position'} « ${sample.title} » validée par la DRH, en attente de ta décision.`, page: 'positions' });
        if (sample && decision === 'ok' && sample.status === 'validation_ceo') notifs.push({ id: uid('n'), date: s.today, role: 'rh', text: `${ids.length > 1 ? ids.length + ' positions' : 'La position'} « ${sample.title} » approuvée. L’annonce peut être générée.`, page: 'positions' });
        return { ...s, positions, notifs };
      });
      toast(decision === 'ok' ? 'Décision enregistrée, circuit de validation mis à jour' : 'Position refusée');
    },
    createJob: (positionIds: string[]) => {
      const s0 = get(); const pos = s0.positions.find(p => p.id === positionIds[0])!;
      const id = uid('job');
      const job: Job = { id, title: pos.title, positionIds, status: 'brouillon', body: buildJobBody(pos, s0.config), channels: { linkedin: true, wttj: true, indeed: true }, filled: 0, location: pos.location, contract: pos.contract, grade: pos.grade };
      set(s => ({ ...s, jobs: [...s.jobs, job], positions: s.positions.map(p => positionIds.includes(p.id) ? { ...p, jobId: id } : p), page: 'recrutement', pageArg: id }));
      toast(`Annonce générée pour ${positionIds.length} poste${positionIds.length > 1 ? 's' : ''} à partir du modèle Orféo`);
      return id;
    },
    updateJob: (id: string, patch: Partial<Job>) => set(s => ({ ...s, jobs: s.jobs.map(j => j.id === id ? { ...j, ...patch } : j) })),
    publishJob: (id: string) => {
      set(s => ({ ...s, jobs: s.jobs.map(j => j.id === id ? { ...j, status: 'publiee', publishedAt: s.today } : j) }));
      const j = get().jobs.find(x => x.id === id)!;
      const ch = [j.channels.linkedin && 'LinkedIn', j.channels.wttj && 'Welcome to the Jungle', j.channels.indeed && 'Indeed'].filter(Boolean).join(', ');
      const v = j.visibility ?? (j.internalOnly ? 'interne' : 'externe');
      toast(v === 'interne' ? 'Offre publiée en interne uniquement : Offres ouvertes et collaborateurs dont les compétences correspondent' : v === 'interne_dabord' ? `Offre publiée en interne, puis sur ${ch} le ${fmtDate(addDays(get().today, j.internalDays ?? 15), { short: true })}` : `Annonce diffusée sur ${ch}`);
    },
    /** Visibilité choisie à la création de l'offre. Interne uniquement : pas de job board ni de cooptation de personnes extérieures. */
    setJobVisibility: (id: string, v: 'externe' | 'interne_dabord' | 'interne', days?: number) => set(s => ({ ...s, jobs: s.jobs.map(j => j.id === id ? { ...j, visibility: v, internalOnly: v === 'interne', internalDays: v === 'interne_dabord' ? days ?? j.internalDays ?? 15 : j.internalDays } : j) })),
    /** Candidature déposée en conversation avec Orla sur le site carrière (veille du 6 déc.) : le candidat a donné son accord en postulant. */
    applyCandidate: (c: Candidate, via: 'orla' | 'form' = 'orla') => set(s => ({ ...s, candidates: [...s.candidates, c], notifs: [...s.notifs, { id: uid('n'), date: s.today, role: 'recruteur', text: via === 'orla' ? `Nouvelle candidature de ${c.name}, déposée avec Orla sur le site carrière.` : `Nouvelle candidature de ${c.name} sur le site carrière, CV lu par Orla.`, page: 'recrutement' }] })),
    /** Leïla postule sur le site carrière pendant la démo : sa candidature (déjà prévue au 8 déc.) arrive tout de suite. */
    leilaApplies: (note: string, via: 'orla' | 'form') => set(s => ({ ...s,
      candidates: s.candidates.map(c => c.id === 'cand-journeh' ? { ...c, source: 'Site carrière' as const, siteApplied: s.today, appliedAt: c.appliedAt > s.today ? s.today : c.appliedAt, notes: [...(c.notes ?? []), { stage: 'nouveau', by: 'orla', date: s.today, text: note }] } : c),
      notifs: [...s.notifs, { id: uid('n'), date: s.today, role: 'recruteur', text: via === 'orla' ? 'Nouvelle candidature de Leïla Karimi, déposée avec Orla sur le site carrière.' : 'Nouvelle candidature de Leïla Karimi sur le site carrière, CV lu par Orla.', page: 'recrutement' }] })),
    /** Mail libre (partage d'une offre à une adresse saisie). */
    addMail: (m: { to: string; toLabel: string; audience: 'autre'; kind: string; subject: string; body: string }) => set(s => ({ ...s, mails: [...s.mails, { id: uid('m'), date: s.today, ...m }] })),
    /** Candidat ajouté par un recruteur ou proposé par un collaborateur, avec la demande d'accord RGPD envoyée au candidat. */
    addCandidate: (c: Candidate, mail: { subject: string; body: string; cta: string }) => {
      set(s => {
        const job = s.jobs.find(j => j.id === c.jobId);
        const recruiter = job ? s.positions.find(p => p.id === job.positionIds[0])?.recruiterId : undefined;
        const notifs = [...s.notifs];
        if (c.referral) notifs.push({ id: uid('n'), date: s.today, role: recruiter === 'lucie' ? 'recruteur' : 'rh', text: `${personById(c.referral.by)?.name ?? 'Un collaborateur'} recommande ${c.name}${job ? ` pour l’offre ${job.title}` : ''}. Le profil arrive dans le pipeline dès que ${firstName(c.name)} donne son accord.`, page: 'recrutement' });
        return {
          ...s, candidates: [...s.candidates, c], notifs,
          mails: [...s.mails, { id: uid('m'), date: s.today, to: c.email ?? (c.linkedin ? 'InMail LinkedIn' : norm(c.name).replace(/[^a-z]+/g, '.') + '@exemple.fr'), toLabel: c.name, audience: 'candidat', kind: 'Accord RGPD', cta: mail.cta, batch: 'consent-' + c.id, subject: mail.subject, body: mail.body }],
        };
      });
    },
    /** Réponse du candidat à la demande d'accord (lien du mail, simulé dans la démo). */
    consentAnswer: (id: string, ok: boolean) => {
      const c0 = get().candidates.find(c => c.id === id);
      set(s => {
        const c = s.candidates.find(x => x.id === id); if (!c?.consent) return s;
        const keep = s.config.cands?.keepMonths ?? 24;
        const until = addDays(s.today, Math.round(keep * 30.44));
        const notifs = [...s.notifs];
        if (c.referral) {
          const role = (Object.entries(ROLE_PERSON).find(([, p]) => p === c.referral!.by)?.[0] ?? 'collab') as Role;
          notifs.push({ id: uid('n'), date: s.today, role, text: ok ? `${firstName(c.name)} a accepté : son profil est transmis au recrutement. Merci pour ta recommandation !` : `${firstName(c.name)} n’a pas souhaité donner suite. Son profil est supprimé.`, page: 'offres' });
          if (ok) notifs.push({ id: uid('n'), date: s.today, role: 'recruteur', text: `${c.name}, recommandé par ${personById(c.referral.by)?.name ?? 'un collaborateur'}, a donné son accord : nouveau profil dans le pipeline.`, page: 'recrutement' });
        }
        return { ...s, notifs, candidates: s.candidates.map(x => x.id === id ? { ...x, consent: { ...x.consent!, status: ok ? 'accepte' : 'refuse', answered: s.today, until: ok ? until : undefined } } : x) };
      });
      if (c0) toast(ok ? `${c0.name} a donné son accord` : `${c0.name} a refusé : profil supprimé`);
    },
    /** Relance des candidats qui n'ont pas répondu à la demande d'accord. */
    consentRemind: (ids: string[]) => {
      set(s => ({ ...s, candidates: s.candidates.map(c => ids.includes(c.id) && c.consent ? { ...c, consent: { ...c.consent, reminded: s.today } } : c),
        mails: [...s.mails, ...s.candidates.filter(c => ids.includes(c.id)).map(c => ({ id: uid('m'), date: s.today, to: c.email ?? 'InMail LinkedIn', toLabel: c.name, audience: 'candidat' as const, kind: 'Accord RGPD', cta: 'Donner mon accord', batch: 'consent-' + c.id, subject: 'Rappel : pouvons-nous garder votre profil ?', body: `Bonjour ${firstName(c.name)},\n\nPetit rappel : sans réponse de votre part avant le ${fmtDate(c.consent!.deadline)}, nous supprimerons votre profil de notre base candidats.\n\nBien cordialement,\nL’équipe recrutement Orféo` }))] }));
      toast(`${ids.length} relance${ids.length > 1 ? 's' : ''} envoyée${ids.length > 1 ? 's' : ''}`);
    },
    setCandCfg: (patch: Partial<Config['cands']>) => set(s => ({ ...s, config: { ...s.config, cands: { ...s.config.cands, ...patch } } })),
    setReferralCfg: (patch: Partial<Config['referral']>) => set(s => ({ ...s, config: { ...s.config, referral: { ...s.config.referral, ...patch } } })),
    /** Export d'un profil LinkedIn Recruiter vers le pipeline d'une annonce (One-Click Export de Recruiter System Connect). */
    exportLi: (sugId: string, jobId?: string) => {
      const p = Object.values(SUGGESTIONS).flat().find(x => x.id === sugId);
      if (!p?.li || get().candidates.some(c => c.id === 'cand-' + sugId)) return;
      const job = get().jobs.find(j => j.id === jobId);
      const cand: Candidate = { id: 'cand-' + sugId, name: p.name, current: p.title, company: p.company, location: p.li.location.split(',')[0], years: p.li.years, source: 'LinkedIn', stars: p.li.match >= 80 ? 4 : 3, match: p.li.match,
        reasons: [p.why], gaps: [], stage: 'nouveau', hue: p.hue, appliedAt: get().today, cv: [...p.li.exp, `Compétences : ${p.li.skills.join(', ')}. ${p.li.location.split(',')[0]}.`],
        ...(job ? { jobId: job.id } : {}) };
      set(s => ({ ...s, candidates: [...s.candidates, cand] }));
      toast(`${p.name} ajouté au pipeline${job ? ` ${job.title}` : ''}, depuis LinkedIn Recruiter`);
    },
    sendInmail: (liId: string, via: 'linkedin' | 'mail' = 'linkedin') => { set(s => ({ ...s, linkedinSent: [...s.linkedinSent, liId] })); toast(via === 'mail' ? 'Message envoyé par mail' : 'Message envoyé via LinkedIn'); },
    moveToInterview: (candId: string, slots: string[], body: string) => {
      set(s => {
        const c = s.candidates.find(x => x.id === candId)!;
        return {
          ...s,
          candidates: s.candidates.map(x => x.id === candId ? { ...x, stage: 'entretien', interview: { ...x.interview, slot: slots[0] } } : x),
          mails: [...s.mails, { id: uid('m'), date: s.today, to: c.name.toLowerCase().replace(/ /g, '.') + '@gmail.com', toLabel: c.name, audience: c.id === 'cand-journeh' ? 'journeh' : 'candidat', kind: 'Invitation entretien', cta: 'Choisir un créneau', subject: 'Orféo : choisissons un créneau pour échanger', body }],
        };
      });
      toast('Invitation envoyée avec 3 créneaux de ton agenda Outlook');
    },
    /** Mail à des destinataires hors annuaire (équipes, nouveaux arrivants). */
    sendMailTo: (to: { email: string; name: string }[], subject: string, body: string, kind: string) => set(s => ({ ...s, mails: [...s.mails, ...to.map(p => ({ id: uid('m'), date: s.today, to: p.email, toLabel: p.name, audience: 'autre' as const, kind, subject, body }))] })),
    sendMail: (toIds: string[], subject: string, body: string, kind: string) => {
      set(s => ({ ...s, mails: [...s.mails, ...toIds.map(id => { const t = personById(id) ?? teamById(id); const p = t ? { email: (t as any).email ?? t.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ /g, '.') + '@orfeo.io', name: t.name } : { email: id + '@orfeo.io', name: id }; return { id: uid('m'), date: s.today, to: p.email, toLabel: p.name, audience: 'autre' as const, kind, subject, body }; })] }));
    },
    moveStage: (candId: string, stage: string) => {
      set(s => ({ ...s, candidates: s.candidates.map(x => x.id === candId ? { ...x, stage } : x) }));
      const st = get().config.recruitStages.find(x => x.id === stage);
      toast(`${get().candidates.find(c => c.id === candId)!.name} passe à l’étape ${st?.label ?? stage}`);
    },
    addNote: (candId: string, stage: string, text: string, note?: number) => {
      set(s => ({ ...s, candidates: s.candidates.map(x => x.id === candId ? { ...x, notes: [...(x.notes ?? []), { stage, text, note, by: personById(ROLE_PERSON[s.role])?.name ?? 'Camille Laurent', date: s.today }] } : x) }));
      toast('Compte rendu enregistré');
    },
    makeOffer: (candId: string, o: Omit<Offer, 'sentAt' | 'status'>, mailBody: string) => {
      set(s => {
        const c = s.candidates.find(x => x.id === candId)!;
        return {
          ...s,
          candidates: s.candidates.map(x => x.id === candId ? { ...x, stage: 'offre', offer: { ...o, sentAt: s.today, status: 'envoyee' } } : x),
          mails: [...s.mails, { id: uid('m'), date: s.today, to: c.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ /g, '.') + '@gmail.com', toLabel: c.name, audience: c.id === 'cand-journeh' ? 'journeh' : 'candidat', kind: 'Offre', cta: 'Signer la lettre d’offre', subject: 'Orféo : votre proposition d’embauche', body: mailBody + '\n\n--- Lettre d’offre jointe ---\n\n' + o.letter }],
        };
      });
      toast(`Offre envoyée à ${get().candidates.find(c => c.id === candId)!.name}, lettre jointe à signer en ligne`);
    },
    saveInterview: (candId: string, form: Record<string, string>, transcript?: string) => {
      set(s => ({ ...s, candidates: s.candidates.map(x => x.id === candId ? { ...x, interview: { ...x.interview, form, transcript: transcript ?? x.interview?.transcript } } : x) }));
      toast('Fiche d’entretien enregistrée');
    },
    sendManagerUpdate: (body: string, subject: string, toId = 'marc') => {
      const to = personById(toId)!;
      set(s => ({ ...s, mails: [...s.mails, { id: uid('m'), date: s.today, to: to.email, toLabel: to.name, audience: toId === 'marc' ? 'manager' : 'autre', kind: 'Point recrutement', subject, body }], notifs: toId === 'marc' ? [...s.notifs, { id: uid('n'), date: s.today, role: 'manager', text: 'Camille t’a envoyé un point sur le recrutement Chef de produit.', page: 'recrutement' }] : s.notifs }));
      toast(`Point envoyé à ${to.name}`);
    },
    hire: (candId: string, startDate: string) => {
      set(s => {
        const c = s.candidates.find(x => x.id === candId)!;
        const job = c.jobId ? s.jobs.find(j => j.id === c.jobId) : (s.jobs.find(j => !SEEDED_JOBS.includes(j.id) && j.status === 'publiee') ?? s.jobs.find(j => !SEEDED_JOBS.includes(j.id)));
        if (!job) return s;
        const demo = !c.jobId;
        const off = c.offer;
        const pid = job.positionIds.find(id => s.positions.find(p => p.id === id)?.status !== 'pourvue');
        const next: State = {
          ...s,
          candidates: s.candidates.map(x => x.id === candId ? { ...x, stage: 'embauche', offer: x.offer ? { ...x.offer, status: 'acceptee' } : x.offer } : x),
          jobs: s.jobs.map(j => j.id === job.id ? { ...j, filled: j.filled + 1, status: j.filled + 1 >= j.positionIds.length ? 'pourvue' : 'publiee' } : j),
          positions: s.positions.map(p => p.id === pid ? { ...p, status: 'pourvue', holderId: candId === 'cand-journeh' ? 'emp-journeh' : demo ? candId : undefined } : p),
          onboarding: demo && (candId === 'cand-journeh' || !s.onboarding) ? { candidateId: candId, hireDate: s.today, startDate, sent: {}, dependents: [], checklist: [], events: [], elearning: { onboarding: 0, securite: 0 }, hr: off ? { salary: String(off.salary), bonus: String(off.bonus), contract: off.contract } : undefined } : s.onboarding,
        };
        return automate(next);
      });
      toast(`${get().candidates.find(c => c.id === candId)!.name} passe au statut embauche`);
    },
    rejectOthers: (jobId: string, ids: string[], tplVu: string, tplNonVu: string) => {
      const batch = uid('b');
      set(s => {
        const mails = [...s.mails];
        const candidates = s.candidates.map(x => {
          if (!ids.includes(x.id)) return x;
          const vu = !['nouveau', 'preselection'].includes(x.stage) || !!x.interview?.form || !!x.notes?.some(n => n.stage !== 'preselection');
          mails.push({ id: uid('m'), date: s.today, to: x.name.toLowerCase().replace(/ /g, '.') + '@gmail.com', toLabel: x.name, audience: 'candidat', kind: vu ? 'Refus après entretien' : 'Refus sur dossier', batch,
            subject: 'Votre candidature chez Orféo', body: (vu ? tplVu : tplNonVu).replace(/\{prenom\}/g, firstName(x.name)) });
          return { ...x, stage: 'refuse' as const, rejectedKind: vu ? 'vu' as const : 'non_vu' as const };
        });
        return { ...s, candidates, mails };
      });
      toast(ids.length === 1 ? `Candidature refusée, ${get().candidates.find(c => c.id === ids[0])!.name} est prévenu(e) par mail` : `${ids.length} candidats prévenus, l'offre reste ouverte pour le second poste`);
    },
    updateOnb: (patch: Partial<Onboarding>) => set(s => s.onboarding ? { ...s, onboarding: { ...s.onboarding, ...patch } } : s),
    sign: () => { set(s => s.onboarding ? { ...s, onboarding: { ...s.onboarding, esigned: s.today }, notifs: [...s.notifs, { id: uid('n'), date: s.today, role: 'rh', text: 'Leïla Karimi a signé sa promesse d’embauche.', page: 'onboarding' }] } : s); toast('Promesse signée électroniquement'); },
    addEvent: (ev: Omit<Onboarding['events'][number], 'id'>) => {
      set(s => s.onboarding ? { ...s, onboarding: { ...s.onboarding, events: [...s.onboarding.events, { ...ev, id: uid('ev') }] },
        mails: [...s.mails, ...ev.invitees.map(pid => { const pp = personById(pid) ?? { email: 'leila.karimi@orfeo.io', name: 'Leïla Karimi' } as any; return { id: uid('m'), date: s.today, to: pp.email, toLabel: pp.name, audience: (pid === 'journeh' ? 'journeh' : 'autre') as Mail['audience'], kind: 'Invitation', batch: 'ev-' + ev.title, subject: `Invitation : ${ev.title}`, body: `${ev.title}\n${fmtDate(ev.date, { day: true })} à ${ev.time}, ${ev.place}\n\nOrganisé par Marc Dubois pour l'arrivée de Leïla Karimi.` }; })] } : s);
      toast(`Événement « ${ev.title} » créé, ${ev.invitees.length} invitations envoyées`);
    },
  };
  return a;
}

type Act0 = ReturnType<typeof makeActions>;
let wrapper: ((a: Act0, get: () => State, set: (u: Updater) => void) => Act0) | null = null;
/** Le journal d'audit enveloppe les actions du store (voir audit.ts). */
export const setActionWrapper = (w: typeof wrapper) => { wrapper = w; };

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [s, setS] = useState<State>(initial);
  const ref = useRef(s); ref.current = s;
  const set = useCallback((u: Updater) => setS(prev => { const n = u(prev); ref.current = n; return n; }), []);
  const get = useCallback(() => ref.current, []);
  const actRef = useRef<ReturnType<typeof makeActions>>();
  if (!actRef.current) { const a = makeActions(set, get); actRef.current = wrapper ? wrapper(a, get, set) : a; }
  useEffect(() => { window.scrollTo?.(0, 0); }, [s.page]);
  return <StoreCtx.Provider value={{ s, set, get, act: actRef.current }}>{children}</StoreCtx.Provider>;
}

export const useStore = () => useContext(StoreCtx)!;

// ---------- Aides ----------

export const JOURNEH_PROFILE = {
  name: 'Leïla Karimi', email: 'leila.karimi@gmail.com', phone: '06 12 48 90 33',
  education: 'Master Management de la supply chain, emlyon business school (2018)',
  experience: ['Product owner, Kardinal, 2022 à 2026', 'Chef de projet produit, Hardis Group, 2020 à 2022', 'Analyste supply chain, Fnac Darty, 2018 à 2020'],
  skills: ['Discovery', 'SQL', 'Optimisation de tournées', 'Figma', 'Anglais C1', 'Persan natif'],
};

export function gradeOf(code: string) { return GRADES.find(g => g.code === code); }
export { PEOPLE, prevBusinessDay, nextBusinessDay };
