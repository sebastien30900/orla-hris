// Talent review : grille performance / potentiel (9 ou 12 cases, même grille pour toute l'entreprise),
// successeurs avec horizon, risque de départ, séances datées et compte rendu.
import type { State } from './store';
import type { Role } from './data';
import { ALL, Mini, PROFILES, hash } from './team';
import { orgPeople } from './OrgChart';
import { PERF_L, pastReviewYears, pastPerf } from './forms';
import { fullProfile } from './profile';
import { addDays, norm, weekday } from './util';

export type Horizon = 'now' | '1-2' | '3-5';
export const HORIZON_L: Record<Horizon, string> = { now: 'Prêt maintenant', '1-2': 'Dans 1 à 2 ans', '3-5': 'Dans 3 à 5 ans' };
export const HORIZONS: Horizon[] = ['now', '1-2', '3-5'];
export type Risk = 1 | 2 | 3;
export const RISK_L = ['', 'Faible', 'Moyen', 'Élevé'];

export type Succ = { id: string; h: Horizon };
/** Décision enregistrée pour une personne, datée (record date) et rattachée à une séance. */
export type Placement = { pid: string; perf: number; pot: number; date: string; review: string; by: string; note?: string; successors: Succ[]; risk?: Risk };
export type RiskEntry = { level: Risk; date: string; by: string; src: string };

export type TRScope = { kind: 'dept'; dept: string } | { kind: 'mgr'; mgr: string; depth: 1 | 2 | 9 };
export type TReview = {
  id: string; label: string; scope: TRScope; scopeLabel: string; people: string[]; createdAt: string; session: string; by: Role;
  status: 'preparee' | 'cloturee'; closedAt?: string; minutes?: string; sentTo?: string[]; participants: string[];
};
export type Draft = { perf: number; pot: number; successors: Succ[]; note: string; risk?: Risk; touched?: boolean };
export type TRCfg = {
  /** 3 colonnes (9 cases) ou 4 colonnes (12 cases) de performance, toujours 3 lignes de potentiel. */
  cols: 3 | 4;
  xLabel: string; yLabel: string; xLevels: string[]; yLevels: string[];
  /** Noms des cases, ligne du haut (potentiel fort) en premier. */
  boxes: string[][];
  /** Rôles qui voient la talent review dans le profil privé (position, successeurs, risque). Jamais le collaborateur. */
  succRoles: ('drh' | 'hrbp' | 'rh' | 'ceo' | 'manager' | 'manager2')[];
  riskInForm: boolean; riskOnProfile: boolean;
};
export type TRState = { cfg: TRCfg; reviews: TReview[]; history: Placement[]; risk: Record<string, RiskEntry[]>; session?: { id: string; idx: number; drafts: Record<string, Draft>; done?: boolean } };

export const LEVELS3 = ['Faible', 'Moyenne', 'Forte'];
export const LEVELS4 = ['Insuffisante', 'Partielle', 'Conforme', 'Remarquable'];
export const POT3 = ['Faible', 'Moyen', 'Fort'];
export const BOXES9 = [['Talent à révéler', 'Fort potentiel', 'Étoile'], ['À accompagner', 'Contributeur solide', 'Haut performeur'], ['Sous-performance', 'Contributeur efficace', 'Expert de confiance']];
export const BOXES12 = [['Talent à révéler', 'Potentiel émergent', 'Fort potentiel', 'Étoile'], ['À accompagner', 'En progression', 'Contributeur solide', 'Haut performeur'], ['Sous-performance', 'À consolider', 'Contributeur efficace', 'Expert de confiance']];
export const SUCC_ROLE_L: Record<TRCfg['succRoles'][number], string> = { drh: 'DRH', hrbp: 'HRBP du périmètre', rh: 'Admin HRIS', ceo: 'CEO', manager: 'Manager direct', manager2: 'Manager N+2' };

export const DEFAULT_TR_CFG: TRCfg = { cols: 3, xLabel: 'Performance', yLabel: 'Potentiel', xLevels: LEVELS3, yLevels: POT3, boxes: BOXES9, succRoles: ['drh', 'hrbp', 'rh', 'ceo'], riskInForm: true, riskOnProfile: true };

/** Passe la grille en 9 ou 12 cases : niveaux et noms des cases préremplis par Orla. */
export function gridOf(cols: 3 | 4, cur: TRCfg): Partial<TRCfg> {
  return { cols, xLevels: cols === 4 ? LEVELS4 : LEVELS3, boxes: cols === 4 ? BOXES12 : BOXES9, yLevels: cur.yLevels.length === 3 ? cur.yLevels : POT3 };
}
export const boxName = (c: TRCfg, perf: number, pot: number) => c.boxes[2 - pot]?.[perf] ?? '';
/** Couleur de la case : vert en haut à droite, rouge en bas à gauche. */
export const boxTone = (c: TRCfg, perf: number, pot: number) => { const v = perf / (c.cols - 1) + pot / 2; return v >= 1.5 ? 'top' : v >= 1 ? 'good' : v >= 0.5 ? 'mid' : 'low'; };

// ---------- Données de démo (fictives) ----------
const D25 = '2025-11-20';
const SEED_25: [string, number, number, Succ[]?][] = [
  ['marc', 2, 1, [{ id: 'lea', h: '1-2' }, { id: 'hugo', h: '3-5' }]], ['lea', 2, 1, [{ id: 'paul', h: '3-5' }]], ['hugo', 1, 1], ['sami', 1, 2], ['elise', 1, 1], ['yanis', 1, 0],
  ['claire', 2, 1, [{ id: 'malik', h: '3-5' }]], ['malik', 2, 1, [{ id: 'chloe', h: '3-5' }]], ['oscar', 2, 0], ['chloe', 1, 1], ['nora', 1, 1], ['theo', 1, 0],
];
export function seedTalentReview(): TRState {
  const review: TReview = { id: 'tr-2025', label: 'Talent review Produit et Tech 2025', scope: { kind: 'mgr', mgr: 'thomas', depth: 9 }, scopeLabel: 'Produit et Tech', people: SEED_25.map(x => x[0]), createdAt: '2025-11-03', session: D25, by: 'hrbp', status: 'cloturee', closedAt: D25, participants: ['ines', 'helene', 'marc', 'claire'], sentTo: ['ines', 'helene', 'marc', 'claire'],
    minutes: 'Talent review Produit et Tech du 20 novembre 2025. 12 personnes revues. Successeurs identifiés pour le Head of Product et la CTO. Actions : plan de développement pour Malik Diallo, mentorat de Léa Fontaine par Marc Dubois.' };
  return {
    cfg: { ...DEFAULT_TR_CFG, succRoles: [...DEFAULT_TR_CFG.succRoles] },
    reviews: [review],
    history: SEED_25.map(([pid, perf, pot, successors]) => ({ pid, perf, pot, date: D25, review: review.id, by: 'ines', successors: successors ?? [] })),
    risk: {
      hugo: [{ level: 3, date: '2026-11-18', by: 'marc', src: 'Profil' }],
      yanis: [{ level: 2, date: '2026-10-02', by: 'lea', src: 'Profil' }],
      theo: [{ level: 3, date: '2026-09-15', by: 'claire', src: 'Profil' }],
      lea: [{ level: 1, date: '2026-06-30', by: 'marc', src: 'Revue de mi-année' }],
      sami: [{ level: 2, date: '2026-11-25', by: 'marc', src: 'Profil' }],
    },
  };
}

// ---------- Lecture ----------
export const lastPlacement = (tr: TRState, pid: string) => tr.history.filter(h => h.pid === pid).sort((a, b) => b.date.localeCompare(a.date))[0];
export const riskOf = (tr: TRState, pid: string) => (tr.risk[pid] ?? []).slice().sort((a, b) => b.date.localeCompare(a.date))[0];
/** Successeurs actuels d'une personne (dernière séance où elle a été revue). */
export const successorsOf = (tr: TRState, pid: string) => lastPlacement(tr, pid)?.successors ?? [];
/** Postes auxquels une personne est identifiée comme successeur. */
export const canSucceed = (tr: TRState, pid: string) => {
  const latest = new Map<string, Placement>();
  for (const h of tr.history) { const c = latest.get(h.pid); if (!c || h.date > c.date) latest.set(h.pid, h); }
  return [...latest.values()].flatMap(h => h.successors.filter(x => x.id === pid).map(x => ({ of: h.pid, h: x.h })));
};

/** Les rôles autorisés voient la talent review dans le profil privé ; le collaborateur ne la voit jamais. */
export function canSeeTalent(s: State, pid: string, me: string) {
  if (pid === me) return false;
  const r = s.talentReview.cfg.succRoles;
  if (s.role === 'drh' && r.includes('drh')) return true;
  if (s.role === 'hrbp' && r.includes('hrbp')) return true;
  if (s.role === 'rh' && r.includes('rh')) return true;
  if (s.role === 'ceo' && r.includes('ceo')) return true;
  if (s.role === 'manager') {
    const ppl = orgPeople(s); const p = ppl.find(x => x.id === pid); const m = ppl.find(x => x.id === p?.managerId);
    if (r.includes('manager') && p?.managerId === me) return true;
    if (r.includes('manager2') && m?.managerId === me) return true;
  }
  return false;
}
/** Le risque de départ se met à jour sur le profil par le manager direct et les RH, si l'option est active. */
export function canEditRisk(s: State, pid: string, me: string) {
  if (!s.talentReview.cfg.riskOnProfile || pid === me) return false;
  if (['drh', 'hrbp', 'rh'].includes(s.role)) return true;
  return s.role === 'manager' && orgPeople(s).find(x => x.id === pid)?.managerId === me;
}

// ---------- Périmètre ----------
const active = (s: State) => orgPeople(s).filter(p => !(p.exitDate && p.exitDate < s.today) && !(p.hireDate && p.hireDate > s.today));
export function scopePeopleTR(s: State, sc: TRScope): Mini[] {
  const ppl = active(s);
  // Le responsable du département anime la séance avec les RH : il est revu au niveau au-dessus.
  if (sc.kind === 'dept') return ppl.filter(p => p.dept === sc.dept && ppl.find(m => m.id === p.managerId)?.dept === sc.dept);
  const out: Mini[] = []; let lvl = [sc.mgr];
  for (let d = 0; d < sc.depth && lvl.length; d++) { const nx = ppl.filter(p => p.managerId && lvl.includes(p.managerId)); out.push(...nx); lvl = nx.map(p => p.id); }
  return out;
}
export function scopeLabel(s: State, sc: TRScope) {
  if (sc.kind === 'dept') return `Département ${sc.dept}`;
  const m = orgPeople(s).find(p => p.id === sc.mgr); const fn = m?.name.split(' ')[0] ?? '';
  return sc.depth === 1 ? `Équipe directe de ${fn} (N-1)` : sc.depth === 2 ? `N-1 et N-2 de ${fn}` : `Toute la ligne de ${fn}`;
}
const DEPT_RE: [RegExp, string][] = [[/produit|product/, 'Produit'], [/\btech\b|technique|engineering|ingenierie/, 'Tech'], [/marketing|branding/, 'Marketing'], [/\bsales\b|ventes|commercial/, 'Sales'], [/customer success|\bcs\b/, 'Customer Success'], [/\brh\b|ressources humaines|\bhr\b/, 'RH']];
/** Lit un périmètre dans une phrase : « département Produit », « équipe de Claire », « N-2 de Thomas », « toute la ligne de Marc ». */
export function parseScope(s: State, t: string): TRScope | null {
  const ppl = active(s).concat(ALL.filter(p => ['thomas'].includes(p.id)));
  const who = ppl.find(p => new RegExp(`\\b${norm(p.name.split(' ')[0])}\\b`).test(t));
  if (who && /(equipe|team|n ?- ?1|n ?- ?2|n2|n1|ligne|line|organisation|org|sous|under|reports?|direct)/.test(t)) {
    const depth: 1 | 2 | 9 = /(toute la ligne|toute l.organisation|whole|entire|all levels|tous les niveaux|n ?- ?n)/.test(t) ? 9 : /(n ?- ?2|n2|deux niveaux|two levels)/.test(t) ? 2 : 1;
    return { kind: 'mgr', mgr: who.id, depth };
  }
  const d = DEPT_RE.find(([re]) => re.test(t));
  if (d) return { kind: 'dept', dept: d[1] };
  if (who) return { kind: 'mgr', mgr: who.id, depth: 1 };
  return null;
}
/** Prochain jeudi après une semaine : le temps que les managers complètent le risque de départ. */
export function sessionDate(today: string) { let d = addDays(today, 7); while (weekday(d) !== 4) d = addDays(d, 1); return d; }

// ---------- Propositions d'Orla ----------
/** Note de performance retenue la plus récente (revue 2026 calibrée, sinon la dernière revue signée). */
export function lastRating(s: State, pid: string): { v: number; label: string } | null {
  const cur = s.forms.find(f => f.person === pid && f.tpl === 'revue' && !f.past && f.mgrPerf && f.mgrStatus === 'termine');
  if (cur) return { v: cur.mgrPerf!, label: 'Revue annuelle 2026' };
  const past = s.forms.filter(f => f.person === pid && f.tpl === 'revue' && f.past && f.mgrPerf).sort((a, b) => b.past!.localeCompare(a.past!))[0];
  if (past) return { v: past.mgrPerf!, label: past.label ?? `Revue ${past.past}` };
  const p = ALL.find(x => x.id === pid); const ys = p?.hireDate ? pastReviewYears(pid, p.hireDate) : [];
  return ys.length ? { v: pastPerf(pid, ys[ys.length - 1]), label: `Revue annuelle ${ys[ys.length - 1]}` } : null;
}
/** Les deux dernières évaluations (en cours comprise si le manager a noté). */
export function lastTwoReviews(s: State, pid: string) {
  return s.forms.filter(f => f.person === pid && f.tpl === 'revue' && f.mgrPerf && (f.past || f.mgrStatus !== 'a_faire'))
    .map(f => ({ label: f.past ? f.label ?? `Revue ${f.past}` : 'Revue annuelle 2026', year: f.past ?? '2026', perf: f.mgrPerf!, self: f.selfPerf, done: !!f.past || f.mgrStatus === 'termine' }))
    .sort((a, b) => b.year.localeCompare(a.year)).slice(0, 2);
}
export const perfCol = (v: number, cols: 3 | 4) => cols === 4 ? (v <= 2 ? 0 : v - 2) : v <= 2 ? 0 : v === 3 ? 1 : 2;

export function propose(s: State, pid: string): Draft & { why: string[] } {
  const c = s.talentReview.cfg; const tr = s.talentReview;
  const why: string[] = [];
  const r = lastRating(s, pid);
  const perf = r ? perfCol(r.v, c.cols) : Math.min(c.cols - 1, 1);
  if (r) why.push(`${r.label} : ${r.v}/5, ${PERF_L[r.v].toLowerCase()}`);
  const prev = lastPlacement(tr, pid);
  let pot = prev ? prev.pot : 1;
  if (prev) why.push(`Potentiel ${c.yLevels[prev.pot].toLowerCase()} à la talent review du ${prev.date.slice(8, 10)}/${prev.date.slice(5, 7)}/${prev.date.slice(0, 4)}`);
  if (s.hipo.includes(pid) && pot < 2) { pot = 2; why.push('Flag High potential posé par les RH'); }
  else if (s.hipo.includes(pid)) why.push('Flag High potential posé par les RH');
  const asp = aspirationOf(s, pid);
  if (asp?.open && pot < 2 && !prev) { pot = Math.min(2, pot + 1); why.push('Aspiration à évoluer exprimée par la personne'); }
  const rk = riskOf(tr, pid);
  if (rk && rk.level >= 2) why.push(`Risque de départ ${RISK_L[rk.level].toLowerCase()}, évalué le ${rk.date.slice(8, 10)}/${rk.date.slice(5, 7)}`);
  return { perf, pot, successors: prev?.successors.map(x => ({ ...x })) ?? [], note: '', risk: rk?.level, why };
}

/** Successeurs suggérés : même département, potentiel moyen ou fort, aspiration compatible, hors manager de la personne. */
export function suggestSuccessors(s: State, pid: string, taken: string[] = []) {
  const ppl = active(s); const p = ppl.find(x => x.id === pid); if (!p) return [];
  const tr = s.talentReview;
  const gr = (m: Mini) => Number(fullProfile(m, s).grade.replace(/\D/g, '')) || 0;
  const g0 = gr(p);
  return ppl.filter(x => x.id !== pid && x.id !== p.managerId && !taken.includes(x.id) && (x.dept === p.dept || x.managerId === pid) && gr(x) <= g0)
    .map(x => {
      const lp = lastPlacement(tr, x.id); const pot = lp?.pot ?? (s.hipo.includes(x.id) ? 2 : 1);
      const asp = aspirationOf(s, x.id); const wants = !!asp && norm(asp.text).includes(norm(p.title.split(' ')[0]));
      const score = pot * 2 + (x.managerId === pid ? 1.5 : 0) + (wants ? 2 : 0) + (s.hipo.includes(x.id) ? 1 : 0) + hash(x.id + pid) * 0.3;
      const h: Horizon = score >= 6 ? '1-2' : score >= 4.5 ? '3-5' : '3-5';
      return { id: x.id, h, score, why: [wants ? 'aspiration exprimée' : '', x.managerId === pid ? 'dans son équipe' : 'même département', pot === 2 ? 'potentiel fort' : ''].filter(Boolean).join(', ') };
    })
    .sort((a, b) => b.score - a.score).slice(0, 3);
}

// ---------- One pager : parcours avant Orféo, compétences, aspirations ----------
/** Expériences avant Orféo (entreprises fictives). */
export const PRIOR: Record<string, string[]> = {
  journeh: ['Product owner, Cargolis, 2022 à 2026', 'Chef de projet produit, Transpark, 2020 à 2022', 'Analyste supply chain, Logivia, 2018 à 2020'],
  marc: ['Product director, Fretly, 2017 à 2021', 'Chef de produit senior, Logivia, 2013 à 2017'],
  lea: ['Product owner, Cargolis, 2019 à 2022', 'Consultante supply chain, Nexum Conseil, 2016 à 2019'],
  hugo: ['Chef de produit, Transpark, 2020 à 2023', 'Business analyst, Datanord, 2018 à 2020'],
  sami: ['Designer UX, Studio Alto, 2021 à 2024'],
  elise: ['UX researcher, Mobilink, 2020 à 2023', 'Chargée d’études, Panelia, 2018 à 2020'],
  paul: ['Product owner, Fretly, 2022 à 2025', 'Alternant chef de projet, Logivia, 2020 à 2022'],
  yanis: ['Data analyst, Datanord, 2019 à 2022'],
  claire: ['VP Engineering, Routinx, 2016 à 2020', 'Lead developer, Nexum, 2011 à 2016'],
  malik: ['Développeur senior, Transpark, 2016 à 2020', 'Développeur, Agence Pixelo, 2013 à 2016'],
  oscar: ['Administrateur systèmes, Hébergia, 2017 à 2021'],
  chloe: ['Développeuse front, Studio Alto, 2020 à 2023'],
  nora: ['Développeuse back-end, Cargolis, 2017 à 2021'],
  theo: ['Testeur logiciel, Qualitix, 2020 à 2023'],
  agnes: ['Directrice marketing, Mobilink, 2014 à 2019'], zoe: ['Chef de projet marque, Agence Lumen, 2019 à 2022'], bastien: ['Growth manager, Fretly, 2017 à 2021'],
  julien: ['Head of Sales France, Routinx, 2015 à 2020'], ethan: ['Account manager, Shiply UK, 2021 à 2024'], jade: ['Customer success manager, Logivia, 2021 à 2025'],
};
const COMPANIES = ['Logivia', 'Cargolis', 'Transpark', 'Datanord', 'Mobilink', 'Fretly', 'Nexum', 'Routinx'];
export function priorOf(p: Mini) {
  if (PRIOR[p.id]) return PRIOR[p.id];
  const r = hash(p.id + 'prior'); const y = Number((p.hireDate ?? '2021-01-01').slice(0, 4));
  return [`${p.title}, ${COMPANIES[Math.floor(r * COMPANIES.length)]}, ${y - 3} à ${y}`];
}

/** Compétences : source provisoire, remplacée par le module Compétences quand il est présent. */
const SKILLS_DEPT: Record<string, string[]> = {
  Produit: ['Discovery', 'Priorisation', 'SQL', 'Animation d’ateliers', 'Figma', 'Optimisation de tournées'],
  Tech: ['TypeScript', 'Architecture', 'Tests automatisés', 'Kubernetes', 'Revue de code', 'Mentorat'],
  Marketing: ['Brand content', 'Acquisition payante', 'Analyse de campagnes', 'Rédaction', 'Événementiel'],
  Sales: ['Négociation', 'Prospection', 'Salesforce', 'Grands comptes', 'Anglais'],
  'Customer Success': ['Onboarding client', 'Gestion de l’attrition', 'Formation', 'Zendesk'],
  default: ['Gestion de projet', 'Communication', 'Excel avancé', 'Anglais'],
};
export type SkillLite = { name: string; level: 1 | 2 | 3 };
export function skillsLite(s: State, pid: string): SkillLite[] {
  const ext = (s as unknown as { talent?: { skills?: Record<string, { name: string; level: number }[]> } }).talent?.skills?.[pid];
  if (ext?.length) return ext.slice(0, 5).map(x => ({ name: x.name, level: Math.max(1, Math.min(3, x.level)) as 1 | 2 | 3 }));
  if (pid === 'journeh') return [{ name: 'Discovery', level: 3 }, { name: 'SQL', level: 2 }, { name: 'Optimisation de tournées', level: 3 }, { name: 'Figma', level: 2 }, { name: 'Anglais', level: 3 }];
  const p = ALL.find(x => x.id === pid); const l = SKILLS_DEPT[p?.dept ?? ''] ?? SKILLS_DEPT.default;
  return l.slice(0, 4 + Math.floor(hash(pid + 'sk') * 2)).map((name, i) => ({ name, level: (1 + Math.floor(hash(pid + name) * 2.6 + (i === 0 ? 0.6 : 0))) as 1 | 2 | 3 })).map(x => ({ ...x, level: Math.min(3, x.level) as 1 | 2 | 3 }));
}
const ASP: Record<string, { text: string; open: boolean }> = {
  journeh: { text: 'Devenir product manager senior, puis encadrer une petite équipe produit', open: true },
  lea: { text: 'Devenir Head of Product d’ici deux ans, en gardant un pied dans la discovery', open: true },
  hugo: { text: 'Évoluer vers un rôle de product lead, ouvert à une mobilité à Londres', open: true },
  sami: { text: 'Prendre le lead du design system et encadrer un designer junior', open: true },
  elise: { text: 'Approfondir la recherche utilisateur quantitative, pas de management souhaité', open: false },
  paul: { text: 'Gagner en autonomie sur une équipe produit complète, viser chef de produit', open: true },
  yanis: { text: 'Se spécialiser en data science appliquée aux tournées', open: true },
  malik: { text: 'Devenir engineering manager, prêt à suivre un parcours management', open: true },
  chloe: { text: 'Devenir tech lead front', open: true },
  oscar: { text: 'Rester expert plateforme, intéressé par l’architecture cloud', open: false },
  marc: { text: 'Élargir son périmètre au design et à la data', open: true },
  claire: { text: 'Rejoindre le comité de direction élargi sur la stratégie produit', open: true },
};
export function aspirationOf(s: State, pid: string): { text: string; open: boolean } | undefined {
  const ext = (s as unknown as { talent?: { asp?: Record<string, { text: string; open?: boolean }> } }).talent?.asp?.[pid];
  if (ext?.text) return { text: ext.text, open: ext.open !== false };
  return ASP[pid];
}
export const priorOrfeo = (s: State, p: Mini) => fullProfile(p, s).timeline.slice().sort((a, b) => b.date.localeCompare(a.date));
export const hasProfile = (pid: string) => !!PROFILES[pid];
