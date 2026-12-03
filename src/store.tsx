import React, { createContext, useContext, useRef, useState, useCallback, useEffect } from 'react';
import { Candidate, Config, DEFAULT_CONFIG, Position, Role, SEED_CANDIDATES, SEED_POSITIONS, TODAY, personById, PEOPLE, GRADES } from './data';
import { addDays, fmtDate, nextBusinessDay, uid, firstName, prevBusinessDay } from './util';

export interface Mail {
  id: string; date: string; to: string; toLabel: string; subject: string; body: string;
  kind: string; batch?: string; cta?: string; audience?: Role | 'candidat' | 'it' | 'autre';
}

export interface Job {
  id: string; title: string; positionIds: string[]; status: 'brouillon' | 'publiee' | 'pourvue';
  body: { intro: string; mission: string; profil: string; perks: string[]; process: string[] };
  channels: { linkedin: boolean; wttj: boolean; indeed: boolean };
  publishedAt?: string; filled: number; location: string; contract: string; grade: string;
}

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
  today: string; role: Role; page: string; pageArg?: string;
  positions: Position[]; jobs: Job[]; candidates: Candidate[]; mails: Mail[];
  onboarding?: Onboarding; notifs: Notif[]; aiLog: AiLog[]; config: Config;
  linkedinSent: string[]; toasts: Toast[]; nextCode: number;
}

const initial = (): State => ({
  today: TODAY, role: 'rh', page: 'accueil',
  positions: SEED_POSITIONS, jobs: [], candidates: SEED_CANDIDATES.map(c => ({ ...c })), mails: [],
  notifs: [
    { id: 'n0', date: TODAY, role: 'manager', text: 'Demain, Sami Benali fête son anniversaire.', page: 'accueil' },
  ],
  aiLog: [], config: JSON.parse(JSON.stringify(DEFAULT_CONFIG)), linkedinSent: [], toasts: [], nextCode: 300,
});

export const ROLE_PERSON: Record<Role, string> = { rh: 'camille', recruteur: 'lucie', drh: 'helene', ceo: 'thomas', manager: 'marc', journeh: 'journeh' };
export const ROLE_LABEL: Record<Role, string> = { rh: 'Camille, RH (accès complet)', recruteur: 'Lucie, chargée de recrutement', drh: 'Hélène, DRH', ceo: 'Thomas, CEO', manager: 'Marc, manager', journeh: 'Journeh, nouvelle arrivante' };

export const gradeRank = (g: string) => Number(g.replace(/\D/g, ''));
export const needsCeo = (grade: string, cfg: Config) => gradeRank(grade) >= gradeRank(cfg.ceoGradeThreshold);

// ---------- Automatisations planifiées ----------

export function schedule(s: State) {
  const o = s.onboarding; if (!o) return [];
  const cfg = s.config;
  const infoDate = addDays(o.startDate, -cfg.infoRequestDaysBefore) < o.hireDate ? o.hireDate : addDays(o.startDate, -cfg.infoRequestDaysBefore);
  const atLeastHire = (d: string) => (d < o.hireDate ? o.hireDate : d);
  return [
    { key: 'welcome', date: addDays(o.hireDate, cfg.welcomeDelayDays), label: 'Mail de bienvenue et signature de la promesse', who: 'Journeh', cfgKey: 'welcomeDelayDays', rule: `${cfg.welcomeDelayDays} j après l'embauche` },
    { key: 'info', date: infoDate, label: 'Demande des informations de contrat, création du profil en préboarding', who: 'Journeh', cfgKey: 'infoRequestDaysBefore', rule: `${cfg.infoRequestDaysBefore} j avant l'arrivée, immédiat si moins` },
    { key: 'manager', date: atLeastHire(addDays(o.startDate, -cfg.managerBriefDaysBefore)), label: 'Consignes d’accueil et checklist envoyées au manager', who: 'Marc Dubois', cfgKey: 'managerBriefDaysBefore', rule: `${cfg.managerBriefDaysBefore} j avant l'arrivée` },
    { key: 'it', date: atLeastHire(addDays(o.startDate, -cfg.itListDaysBefore)), label: 'Liste des arrivées et départs à l’IT et au workplace', who: 'Kevin Lambert, Sonia Petit', cfgKey: 'itListDaysBefore', rule: `${cfg.itListDaysBefore} j avant l'arrivée` },
    { key: 'day1', date: o.startDate, label: 'Premier jour : présentation et e-learnings disponibles', who: 'Journeh', cfgKey: '', rule: 'Date d’arrivée' },
    { key: 'survey', date: addDays(o.startDate, cfg.surveyDaysAfter), label: 'Questionnaire d’onboarding à 1 mois', who: 'Journeh', cfgKey: 'surveyDaysAfter', rule: `${cfg.surveyDaysAfter} j après l'arrivée` },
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
      mails.push({ id: uid('m'), date: d, to: 'journeh.karimi@gmail.com', toLabel: cand.name, audience: 'journeh', kind: 'Bienvenue', cta: 'Signer ma promesse d’embauche',
        subject: `Bienvenue chez Orféo, ${fn} !`,
        body: `Bonjour ${fn},\n\nToute l'équipe est ravie que tu rejoignes Orféo en tant que cheffe de produit le ${fmtDate(o.startDate, { day: true })}.\n\nPremière étape : signe électroniquement ta promesse d'embauche depuis ton espace. Une fois signée, tu découvriras une courte vidéo de présentation de l'entreprise.\n\nÀ très vite,\nCamille Laurent, recrutement` });
      notifs.push({ id: uid('n'), date: d, role: 'journeh', text: 'Ta promesse d’embauche est prête à être signée.', page: 'portail' });
    }
    if (ev.key === 'info') {
      o.employeeId = 'emp-journeh';
      mails.push({ id: uid('m'), date: d, to: 'journeh.karimi@gmail.com', toLabel: cand.name, audience: 'journeh', kind: 'Préboarding', cta: 'Compléter mes informations',
        subject: 'Quelques informations pour préparer ton contrat',
        body: `Bonjour ${fn},\n\nPour établir ton contrat et préparer ton arrivée, merci de compléter tes informations personnelles (identité, numéro de sécurité sociale, adresse, personnes à charge) dans ton espace Vela.\n\nCela prend environ 5 minutes. Une bonne partie est déjà pré-remplie à partir de ton CV.\n\nCamille` });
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
      const list = `Arrivées\n${cand.name}, cheffe de produit, Produit, Lyon, arrivée le ${fmtDate(o.startDate)}, poste portable macOS, accès Jira, Figma, Notion, Metabase\nAntoine Petit, account executive, Sales, Paris, arrivée le ${fmtDate(addDays(o.startDate, 0))}\n\nDéparts\nGaëlle Simon, comptable, Finance, Lyon, départ le ${fmtDate(addDays(o.startDate, -3))}, restitution du matériel`;
      for (const pid of ['kevin', 'sonia']) {
        const pp = personById(pid)!;
        mails.push({ id: uid('m'), date: d, to: pp.email, toLabel: pp.name, audience: 'it', kind: 'Liste IT et workplace', batch: 'it-' + d,
          subject: `Arrivées et départs du mois de ${fmtDate(o.startDate).split(' ')[1]}`,
          body: `Bonjour ${firstName(pp.name)},\n\nVoici les mouvements à préparer.\n\n${list}\n\nMerci de confirmer dans Vela une fois le matériel et le poste de travail prêts.` });
      }
    }
    if (ev.key === 'day1') {
      notifs.push({ id: uid('n'), date: d, role: 'journeh', text: 'Bienvenue ! Ta présentation d’Orféo et tes e-learnings sont disponibles.', page: 'portail' });
      notifs.push({ id: uid('n'), date: d, role: 'manager', text: `${fn} arrive aujourd'hui dans ton équipe.`, page: 'equipe' });
    }
    if (ev.key === 'survey') {
      notifs.push({ id: uid('n'), date: d, role: 'journeh', text: 'Un mois déjà ! Réponds au questionnaire d’onboarding (2 min).', page: 'portail' });
      mails.push({ id: uid('m'), date: d, to: 'journeh.karimi@orfeo.io', toLabel: cand.name, audience: 'journeh', kind: 'Questionnaire', cta: 'Répondre',
        subject: 'Ton avis sur ton premier mois chez Orféo', body: `Bonjour ${fn},\n\nCela fait un mois que tu as rejoint Orféo. Prends 2 minutes pour nous dire comment s'est passée ton arrivée : 5 questions, tes réponses aident à améliorer l'accueil des prochains arrivants.\n\nMerci !` });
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
    go: (page: string, pageArg?: string) => set(s => ({ ...s, page, pageArg })),
    setRole: (role: Role) => set(s => ({ ...s, role, pageArg: undefined, page: role === 'journeh' ? 'portail' : role === 'ceo' ? 'reporting' : 'accueil' })),
    setDate: (d: string) => set(s => automate({ ...s, today: d })),
    reset: () => set(() => initial()),
    setConfig: (patch: Partial<Config>) => set(s => ({ ...s, config: { ...s.config, ...patch } })),

    createPositions: (data: Partial<Position> & { title: string }, count: number, submit = true) => {
      const ids: string[] = [];
      set(s => {
        const list: Position[] = [];
        for (let i = 0; i < count; i++) {
          const id = uid('pos'); ids.push(id);
          list.push({
            id, code: 'POS-0' + (s.nextCode + i), title: data.title, jobFamily: data.jobFamily || 'Product Management', grade: data.grade || 'G9',
            dept: data.dept || 'Produit', costCenter: data.costCenter || 'CC-410', location: data.location || 'Lyon', contract: data.contract || 'CDI',
            managerId: data.managerId || 'marc', hrbpId: data.hrbpId || 'ines', compManagerId: data.compManagerId || data.managerId || 'marc',
            jobDesc: data.jobDesc || '', status: submit ? 'validation_drh' : 'brouillon', createdAt: s.today, approvals: [], duplicatedFrom: data.duplicatedFrom,
          });
        }
        return { ...s, positions: [...s.positions, ...list], nextCode: s.nextCode + count, notifs: submit ? [...s.notifs, { id: uid('n'), date: s.today, role: 'drh', text: `${count > 1 ? count + ' positions' : 'Une position'} « ${data.title} » à valider.`, page: 'positions' }] : s.notifs };
      });
      toast(count > 1 ? `${count} positions créées et envoyées à la DRH` : 'Position créée et envoyée à la DRH');
      return ids;
    },
    duplicatePosition: (id: string) => {
      const src = get().positions.find(p => p.id === id); if (!src) return;
      const { id: _i, code: _c, status: _s, approvals: _a, holderId: _h, jobId: _j, ...rest } = src;
      a.createPositions({ ...rest, duplicatedFrom: src.code }, 1, false);
      toast(`Position ${src.code} dupliquée en brouillon`);
    },
    submitPosition: (id: string) => set(s => ({ ...s, positions: s.positions.map(p => p.id === id ? { ...p, status: 'validation_drh' } : p), notifs: [...s.notifs, { id: uid('n'), date: s.today, role: 'drh', text: 'Une position est à valider.', page: 'positions' }] })),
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
      toast(`Annonce diffusée sur ${ch}`);
    },
    sendInmail: (liId: string) => { set(s => ({ ...s, linkedinSent: [...s.linkedinSent, liId] })); toast('Message envoyé via LinkedIn'); },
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
    saveInterview: (candId: string, form: Record<string, string>, transcript?: string) => {
      set(s => ({ ...s, candidates: s.candidates.map(x => x.id === candId ? { ...x, interview: { ...x.interview, form, transcript: transcript ?? x.interview?.transcript } } : x) }));
      toast('Fiche d’entretien enregistrée');
    },
    sendManagerUpdate: (body: string, subject: string) => {
      set(s => ({ ...s, mails: [...s.mails, { id: uid('m'), date: s.today, to: personById('marc')!.email, toLabel: 'Marc Dubois', audience: 'manager', kind: 'Point recrutement', subject, body }], notifs: [...s.notifs, { id: uid('n'), date: s.today, role: 'manager', text: 'Camille t’a envoyé un point sur le recrutement Chef de produit.', page: 'recrutement' }] }));
      toast('Point envoyé à Marc Dubois');
    },
    hire: (candId: string, startDate: string) => {
      set(s => {
        const c = s.candidates.find(x => x.id === candId)!;
        const job = s.jobs.find(j => j.status === 'publiee') ?? s.jobs[0];
        if (!job) return s;
        const pid = job.positionIds.find(id => s.positions.find(p => p.id === id)?.status !== 'pourvue');
        const next: State = {
          ...s,
          candidates: s.candidates.map(x => x.id === candId ? { ...x, stage: 'embauche' } : x),
          jobs: s.jobs.map(j => j.id === job.id ? { ...j, filled: j.filled + 1, status: j.filled + 1 >= j.positionIds.length ? 'pourvue' : 'publiee' } : j),
          positions: s.positions.map(p => p.id === pid ? { ...p, status: 'pourvue', holderId: candId === 'cand-journeh' ? 'emp-journeh' : candId } : p),
          onboarding: candId === 'cand-journeh' || !s.onboarding ? { candidateId: candId, hireDate: s.today, startDate, sent: {}, dependents: [], checklist: [], events: [], elearning: { onboarding: 0, securite: 0 } } : s.onboarding,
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
          const vu = x.stage === 'entretien' || !!x.interview?.form;
          mails.push({ id: uid('m'), date: s.today, to: x.name.toLowerCase().replace(/ /g, '.') + '@gmail.com', toLabel: x.name, audience: 'candidat', kind: vu ? 'Refus après entretien' : 'Refus sur dossier', batch,
            subject: 'Votre candidature chez Orféo', body: (vu ? tplVu : tplNonVu).replace(/\{prenom\}/g, firstName(x.name)) });
          return { ...x, stage: 'refuse' as const, rejectedKind: vu ? 'vu' as const : 'non_vu' as const };
        });
        return { ...s, candidates, mails };
      });
      toast(`${ids.length} candidats prévenus, l'offre reste ouverte pour le second poste`);
    },
    updateOnb: (patch: Partial<Onboarding>) => set(s => s.onboarding ? { ...s, onboarding: { ...s.onboarding, ...patch } } : s),
    sign: () => { set(s => s.onboarding ? { ...s, onboarding: { ...s.onboarding, esigned: s.today }, notifs: [...s.notifs, { id: uid('n'), date: s.today, role: 'rh', text: 'Journeh Karimi a signé sa promesse d’embauche.', page: 'onboarding' }] } : s); toast('Promesse signée électroniquement'); },
    addEvent: (ev: Omit<Onboarding['events'][number], 'id'>) => {
      set(s => s.onboarding ? { ...s, onboarding: { ...s.onboarding, events: [...s.onboarding.events, { ...ev, id: uid('ev') }] },
        mails: [...s.mails, ...ev.invitees.map(pid => { const pp = personById(pid) ?? { email: 'journeh.karimi@orfeo.io', name: 'Journeh Karimi' } as any; return { id: uid('m'), date: s.today, to: pp.email, toLabel: pp.name, audience: (pid === 'journeh' ? 'journeh' : 'autre') as Mail['audience'], kind: 'Invitation', batch: 'ev-' + ev.title, subject: `Invitation : ${ev.title}`, body: `${ev.title}\n${fmtDate(ev.date, { day: true })} à ${ev.time}, ${ev.place}\n\nOrganisé par Marc Dubois pour l'arrivée de Journeh Karimi.` }; })] } : s);
      toast(`Événement « ${ev.title} » créé, ${ev.invitees.length} invitations envoyées`);
    },
  };
  return a;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [s, setS] = useState<State>(initial);
  const ref = useRef(s); ref.current = s;
  const set = useCallback((u: Updater) => setS(prev => { const n = u(prev); ref.current = n; return n; }), []);
  const get = useCallback(() => ref.current, []);
  const actRef = useRef<ReturnType<typeof makeActions>>();
  if (!actRef.current) actRef.current = makeActions(set, get);
  useEffect(() => { window.scrollTo?.(0, 0); }, [s.page]);
  return <StoreCtx.Provider value={{ s, set, get, act: actRef.current }}>{children}</StoreCtx.Provider>;
}

export const useStore = () => useContext(StoreCtx)!;

// ---------- Aides ----------

export const JOURNEH_PROFILE = {
  name: 'Journeh Karimi', email: 'journeh.karimi@gmail.com', phone: '06 12 48 90 33',
  education: 'Master Management de la supply chain, emlyon business school (2018)',
  experience: ['Product owner, Kardinal, 2022 à 2026', 'Chef de projet produit, Hardis Group, 2020 à 2022', 'Analyste supply chain, Fnac Darty, 2018 à 2020'],
  skills: ['Discovery', 'SQL', 'Optimisation de tournées', 'Figma', 'Anglais C1', 'Persan natif'],
};

export function gradeOf(code: string) { return GRADES.find(g => g.code === code); }
export { PEOPLE, prevBusinessDay, nextBusinessDay };
