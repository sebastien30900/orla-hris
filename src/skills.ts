// Compétences et mobilité interne.
// Principe : trois niveaux seulement (débutant, avancé, expert), aucun référentiel à paramétrer avant de démarrer
// (Orla propose les compétences à partir du poste et du CV), et trois preuves qui rendent une compétence crédible :
// les recommandations des collègues, celle du manager et un test réussi en formation.
// La mobilité interne croise ces compétences et les envies de la personne avec les offres ouvertes.
import type { State } from './store';
import { ROLE_PERSON } from './store';
import type { Mini } from './team';
import { hash } from './team';
import { orgPeople } from './OrgChart';
import { norm, addDays, diffDays, nextBusinessDay, weekday } from './util';
import { LANG, tr } from './i18n';
import { badgesOf } from './gamification';

export type Level = 1 | 2 | 3;
export const LEVELS = ['', 'Débutant', 'Avancé', 'Expert'] as const;
export const LEVELS_EN = ['', 'Beginner', 'Advanced', 'Expert'] as const;
export const levelL = (l: number) => (LANG === 'en' ? LEVELS_EN : LEVELS)[l] ?? '';

export type SkillE = { name: string; level: Level; added: string; src?: 'moi' | 'orla' | 'formation' };
export type Endorse = { id: string; who: string; skill: string; from: string; date: string; comment?: string; mgr?: boolean };
export type Aspiration = { text: string; targets: string[]; open: boolean; date: string };
export type MobApp = { id: string; who: string; job: string; date: string; msg: string; score: number };
export type MobMeeting = { id: string; who: string; with: string; slot: string; date: string; job?: string };
export type SkillCfg = {
  /** Recommandations par les collègues et le manager. */
  endorse: boolean; colleagues: boolean;
  /** Revue des points forts dans la revue annuelle. */
  review: boolean; nStrengths: number; aiSuggest: boolean;
  /** Mobilité interne. */
  mobility: boolean; minMonths: number; /** Seuil de correspondance pour pousser une offre (60 % par défaut). */ minScore?: number; notifyMgr: 'candidature' | 'entretien'; meetFirst: boolean;
  /** Une formation avec test réussi renforce ou ajoute une compétence. */
  fromTraining: boolean;
};
export const DEFAULT_SKILL_CFG: SkillCfg = { endorse: true, colleagues: true, review: true, nStrengths: 3, aiSuggest: true, mobility: true, minMonths: 18, minScore: 60, notifyMgr: 'entretien', meetFirst: true, fromTraining: true };

export type Talent = { cfg: SkillCfg; skills: Record<string, SkillE[]>; endorse: Endorse[]; asp: Record<string, Aspiration>; apps: MobApp[]; meetings: MobMeeting[]; dismissed: string[] };

// ---------- Données de départ (fictives) ----------

const S = (name: string, level: Level, added = '2025-06-02'): SkillE => ({ name, level, added, src: 'moi' });
const SEED_SKILLS: Record<string, SkillE[]> = {
  louis: [S('Acquisition payante', 3), S('Analyse de campagnes', 2), S('Tableaux de bord', 2), S('SQL', 1, '2026-09-14'), S('Analyse de données', 1, '2026-11-20')],
  lea: [S('Discovery produit', 3), S('Priorisation', 3), S('Animation d’atelier', 2), S('SQL', 2)],
  hugo: [S('Priorisation', 2), S('Rédaction de specs', 3), S('SQL', 1)],
  sami: [S('Figma', 3), S('Prototypage', 2), S('Recherche utilisateur', 2)],
  elise: [S('Recherche utilisateur', 3), S('Animation d’atelier', 3), S('Figma', 1)],
  marc: [S('Management d’équipe', 3), S('Stratégie produit', 3), S('Optimisation de tournées', 2)],
  tom: [S('Figma', 2), S('Design system', 2)],
};
export const SEED_ENDORSE: Endorse[] = [
  { id: 'en1', who: 'louis', skill: 'Acquisition payante', from: 'bastien', date: '2026-10-02', mgr: true, comment: 'Louis a divisé par deux le coût par lead sur LinkedIn Ads en un trimestre.' },
  { id: 'en2', who: 'louis', skill: 'Acquisition payante', from: 'hugo', date: '2026-09-18' },
  { id: 'en3', who: 'louis', skill: 'Analyse de campagnes', from: 'lea', date: '2026-11-04', comment: 'Ses bilans de campagne sont les plus clairs que je reçoive.' },
  { id: 'en4', who: 'lea', skill: 'Discovery produit', from: 'marc', date: '2026-06-11', mgr: true, comment: 'Léa a structuré la discovery de toute l’équipe Produit.' },
  { id: 'en5', who: 'lea', skill: 'Discovery produit', from: 'elise', date: '2026-07-01' },
  { id: 'en6', who: 'lea', skill: 'Priorisation', from: 'hugo', date: '2026-08-21' },
  { id: 'en7', who: 'sami', skill: 'Figma', from: 'elise', date: '2026-05-12', comment: 'Ses maquettes sont prêtes à tester en une journée.' },
  { id: 'en8', who: 'hugo', skill: 'Rédaction de specs', from: 'marc', date: '2026-04-09', mgr: true },
];
export const SEED_ASP: Record<string, Aspiration> = {
  louis: { text: 'Me rapprocher de la data et de l’analyse produit', targets: ['data', 'analyse', 'analyst'], open: true, date: '2026-09-14' },
  hugo: { text: 'Prendre un périmètre produit plus large d’ici deux ans', targets: ['product manager', 'senior'], open: false, date: '2026-03-02' },
};
export const initialTalent = (): Talent => ({ cfg: { ...DEFAULT_SKILL_CFG }, skills: {}, endorse: SEED_ENDORSE.map(e => ({ ...e })), asp: JSON.parse(JSON.stringify(SEED_ASP)), apps: [], meetings: [], dismissed: [] });

/** Compétences attendues par poste : base des suggestions d'Orla quand le profil est vide. */
const BY_TITLE: [RegExp, [string, Level][]][] = [
  [/product project|chef(fe)? de produit|product manager|product owner|lead pm/i, [['Discovery produit', 2], ['Priorisation', 2], ['SQL', 2], ['Animation d’atelier', 2], ['Rédaction de specs', 2]]],
  [/designer|design/i, [['Figma', 2], ['Prototypage', 2], ['Recherche utilisateur', 2], ['Design system', 1]]],
  [/research/i, [['Recherche utilisateur', 3], ['Animation d’atelier', 2], ['Synthèse d’entretiens', 2]]],
  [/acquisition|marketing|contenu|brand/i, [['Acquisition payante', 2], ['Analyse de campagnes', 2], ['Marketing automation', 1], ['Contenus B2B', 2]]],
  [/data|analyst/i, [['SQL', 3], ['Analyse de données', 2], ['Tableaux de bord', 2], ['Vulgarisation', 2]]],
  [/développeur|developer|ingénieur|devops|tech lead|engineer/i, [['TypeScript', 2], ['Revue de code', 2], ['Architecture cloud', 1], ['Tests automatisés', 2]]],
  [/sales|commercial|business developer|account/i, [['Prospection', 2], ['Négociation', 2], ['Démonstrations', 2], ['Salesforce', 1]]],
  [/hrbp|rh|recrut|talent/i, [['Recrutement', 2], ['Droit social', 1], ['Conduite du changement', 2], ['Entretiens difficiles', 2]]],
];
const DEFAULT_SUG: [string, Level][] = [['Gestion de projet', 2], ['Organisation', 2], ['Animation de réunions', 2], ['Relation client', 1]];
/** Compétences tirées du CV de Leïla, avec le niveau qu'Orla propose. */
const LEILA_CV: [string, Level][] = [['Optimisation de tournées', 3], ['Discovery produit', 2], ['SQL', 2], ['Priorisation', 2], ['Figma', 1]];

/** Compétences demandées par les offres ouvertes à la mobilité. */
export const JOB_SKILLS: Record<string, string[]> = {
  'job-data': ['SQL', 'Analyse de données', 'Tableaux de bord', 'Vulgarisation'],
  'job-bd': ['Prospection', 'Négociation', 'Démonstrations', 'Salesforce'],
  'job-pm': ['Discovery produit', 'Priorisation', 'Optimisation de tournées', 'Animation d’atelier', 'SQL'],
};
/** Offre interne du parcours de Leïla : un poste de Product manager ouvert dans l'équipe de Marc. */
export const MOB_DATE = '2028-09-06';
export const MOB_JOB = {
  id: 'job-pm', title: 'Product manager, optimisation de tournées', positionIds: ['pos-pm-int'], status: 'publiee' as const, publishedAt: MOB_DATE, filled: 0, location: 'Lyon', contract: 'CDI', grade: 'G9', internalOnly: true,
  channels: { linkedin: false, wttj: false, indeed: false },
  body: {
    intro: 'Poste ouvert d’abord en mobilité interne pendant 3 semaines.',
    mission: 'Tu prends en charge le module d’optimisation de tournées : discovery avec les transporteurs, priorisation avec la tech, lancement et adoption.',
    profil: 'Expérience produit B2B, connaissance du transport, à l’aise avec la donnée et l’animation d’ateliers clients.',
    perks: ['Équipe de Marc Dubois, Lyon', '2 jours de télétravail'], process: ['Échange avec Lucie, recrutement (20 min)', 'Entretien avec Marc, Head of Product (45 min)', 'Décision sous 10 jours'],
  },
};

// ---------- Lecture ----------

const same = (a: string, b: string) => { const x = norm(a), y = norm(b); return x === y || (x.length > 4 && y.length > 4 && (x.startsWith(y) || y.startsWith(x))); };
export const sameSkill = same;
const people = (s: State) => orgPeople(s);
export const personOf = (s: State, id: string) => people(s).find(p => p.id === id);

/** Compétences d'une personne : celles qu'elle a saisies, sinon un profil de départ déterministe (fictif). */
export function skillsOf(s: State, who: string): SkillE[] {
  const own = s.talent.skills[who];
  if (own) return own;
  if (who === 'journeh') return [];
  if (SEED_SKILLS[who]) return SEED_SKILLS[who];
  const p = personOf(s, who); if (!p) return [];
  const base = (BY_TITLE.find(([re]) => re.test(p.title))?.[1] ?? DEFAULT_SUG);
  const r = hash(p.id + 'sk');
  return base.slice(0, 3).map(([name, l], i) => ({ name, level: Math.max(1, Math.min(3, l + (((r * 10 + i) | 0) % 3 === 0 ? 1 : 0))) as Level, added: '2025-06-02', src: 'moi' }));
}

export type Proof = { endorse: Endorse[]; mgr?: Endorse; test?: { course: string; title: string; score: number; date: string }; badge?: { id: string; label: string; ico: string; date: string; until?: string }; review?: string };
/** Ce qui rend une compétence crédible : recommandations, recommandation du manager, test réussi, point fort en revue. */
export function proofOf(s: State, who: string, skill: string, opts: { review?: boolean } = {}): Proof {
  const endorse = s.talent.endorse.filter(e => e.who === who && same(e.skill, skill) && e.date <= s.today);
  const mgrId = personOf(s, who)?.managerId;
  const mgr = endorse.find(e => e.mgr || e.from === mgrId);
  const test = s.talent.cfg.fromTraining ? testsOf(s, who).find(t => same(t.skill, skill)) : undefined;
  const review = opts.review ? s.forms.find(f => f.person === who && f.tpl === 'revue' && String(f.ans?.['sk:top'] ?? '').split('|').some(x => same(x, skill))) : undefined;
  const revJ = opts.review && who === 'journeh' && s.journey.done.strengths?.some(x => same(x, skill));
  const bd = badgeProof(s, who, skill);
  return { endorse, mgr, test: test && { course: test.course, title: test.title, score: test.score, date: test.date }, badge: bd, review: review ? (review.label ?? 'Revue annuelle 2026') : revJ ? 'Revue annuelle 2027' : undefined };
}
/** Poids d'une compétence pour trier et pour la correspondance avec une offre. */
export const weight = (sk: SkillE, p: Proof) => sk.level + Math.min(3, p.endorse.length) * 0.4 + (p.mgr ? 0.8 : 0) + (p.test ? 1 : p.badge ? 0.6 : 0);

/** Badge obtenu par une formation qui développe cette compétence : il devient une preuve sur la compétence. */
export function badgeProof(s: State, who: string, skill: string): Proof['badge'] {
  for (const b of badgesOf(s, who)) {
    if (b.def.rule.kind !== 'course') continue;
    const course = s.learning.courses.find(c => c.id === (b.def.rule as { course: string }).course);
    if (course?.skills?.some(k => same(k.name, skill))) return { id: b.def.id, label: b.def.label, ico: b.def.ico, date: b.date, until: b.until };
  }
  return undefined;
}
/** Badges qui ne prouvent aucune compétence du profil : certifications, formations obligatoires, accompagnement. */
export function otherBadges(s: State, who: string) {
  const used = new Set(skillsOf(s, who).map(k => badgeProof(s, who, k.name)?.id).filter(Boolean));
  return badgesOf(s, who).filter(b => !used.has(b.def.id));
}

/** Formations terminées avec un test réussi, et les compétences qu'elles valident. */
export function testsOf(s: State, who: string) {
  const out: { skill: string; level: Level; course: string; title: string; score: number; date: string }[] = [];
  for (const e of s.learning.enroll.filter(x => x.who === who && x.status === 'termine' && (x.done ?? x.date) <= s.today)) {
    const c = s.learning.courses.find(x => x.id === e.course);
    if (!c?.quiz?.length || (e.score ?? 0) < 60) continue;
    for (const k of c.skills) out.push({ skill: k.name, level: courseLevel(k.level), course: c.id, title: c.title, score: e.score ?? 100, date: e.done ?? e.date });
  }
  return out;
}
export const courseLevel = (l: string): Level => (/maitrise|expert|reference/.test(norm(l)) ? 3 : /decouverte|debutant|initiation/.test(norm(l)) ? 1 : 2);

/** Compétences validées par un test mais absentes du profil : Orla propose de les ajouter. */
export const toAdd = (s: State, who: string) => (s.talent.cfg.fromTraining ? testsOf(s, who).filter(t => diffDays(s.today, t.date) <= 90 && !skillsOf(s, who).some(k => same(k.name, t.skill)) && !s.talent.dismissed.includes(who + ':' + norm(t.skill))) : []);

/** Suggestions d'Orla : CV pour Leïla, sinon les compétences attendues pour le poste, sans celles déjà saisies. */
export function suggestFor(s: State, who: string): { name: string; level: Level; why: string }[] {
  const p = personOf(s, who);
  const mine = skillsOf(s, who);
  const cv = who === 'journeh' ? LEILA_CV.map(([n, l]) => ({ name: n, level: l, why: 'D’après ton CV' })) : [];
  const job = (BY_TITLE.find(([re]) => re.test(p?.title ?? ''))?.[1] ?? DEFAULT_SUG).map(([n, l]) => ({ name: n, level: l, why: 'Attendue pour ton poste' }));
  const out: { name: string; level: Level; why: string }[] = [];
  for (const x of [...cv, ...job]) if (!mine.some(k => same(k.name, x.name)) && !out.some(k => same(k.name, x.name))) out.push(x);
  return out.slice(0, 5);
}

/** Pour la revue annuelle : compétences du profil triées par preuves, sinon suggestions d'Orla d'après le poste. */
export function strengthCandidates(s: State, who: string): { name: string; level?: Level; ai: boolean; why: string }[] {
  const l = skillsOf(s, who).map(k => ({ k, p: proofOf(s, who, k.name) })).sort((a, b) => weight(b.k, b.p) - weight(a.k, a.p));
  if (l.length) return l.map(({ k, p }) => ({ name: k.name, level: k.level, ai: false, why: proofLine(p) }));
  return s.talent.cfg.aiSuggest ? suggestFor(s, who).map(x => ({ name: x.name, ai: true, why: 'Suggérée par Orla d’après le poste' })) : [];
}

/** Résumé court des preuves d'une compétence. */
export function proofLine(p: Proof) {
  const n = p.endorse.length;
  const EN = LANG === 'en';
  const parts = [n ? (EN ? `${n} endorsement${n > 1 ? 's' : ''}` : `${n} recommandation${n > 1 ? 's' : ''}`) : '', p.mgr ? (EN ? 'manager included' : 'dont le manager') : '', p.test ? (EN ? `test passed (${p.test.score}%)` : `test réussi (${p.test.score} %)`) : ''];
  if (p.badge && !p.test) parts.push(EN ? `badge ${tr(p.badge.label) ?? p.badge.label}` : `badge ${p.badge.label}`);
  return parts.filter(Boolean).join(', ') || (EN ? 'Self-declared' : 'Déclarée');
}

/** Qui maîtrise une compétence (recherche de talents par un manager ou les RH). */
export function whoKnows(s: State, skill: string, min: Level = 2) {
  const ids = new Set([...Object.keys(s.talent.skills), ...Object.keys(SEED_SKILLS), ...people(s).map(p => p.id)]);
  const out: { p: Mini; k: SkillE; proof: Proof; w: number }[] = [];
  for (const id of ids) {
    const p = personOf(s, id); if (!p) continue;
    const k = skillsOf(s, id).find(x => same(x.name, skill));
    if (!k || k.level < min) continue;
    const proof = proofOf(s, id, k.name);
    out.push({ p, k, proof, w: weight(k, proof) });
  }
  return out.sort((a, b) => b.w - a.w);
}

// ---------- Mobilité ----------

/** Depuis quand la personne occupe son poste actuel. */
export function roleSince(s: State, who: string) {
  if (who === 'journeh') return s.journey.done.promoOk ? '2028-11-02' : s.onboarding?.startDate ?? '2027-02-01';
  return personOf(s, who)?.hireDate ?? '2021-01-04';
}
export const monthsInRole = (s: State, who: string) => Math.max(0, Math.floor(diffDays(s.today, roleSince(s, who)) / 30.44));

type JobLike = { id: string; title: string; location: string; grade: string; status: string; publishedAt?: string; positionIds: string[]; internalOnly?: boolean };
/** Offres ouvertes à la mobilité interne (offre du parcours de Leïla comprise, dès sa date). */
export function openJobs(s: State): JobLike[] {
  const l: JobLike[] = s.jobs.filter(j => j.status === 'publiee' && (!j.publishedAt || j.publishedAt <= s.today) && JOB_SKILLS[j.id]);
  if (s.today >= MOB_DATE && !l.some(j => j.id === MOB_JOB.id) && !s.jobs.some(j => j.id === MOB_JOB.id)) l.push(MOB_JOB);
  return l;
}

export type Match = { job: JobLike; score: number; have: { name: string; level: Level; proof: Proof }[]; missing: string[]; asp: boolean; months: number; applied?: MobApp;
  /** Part compétences (0 à 100) et proximité entre la fiche de poste actuelle et la description de l'offre (0 à 100). */
  skillPct: number; desc: number; common: string[] };

// ---------- Fiche de poste actuelle et description de l'offre ----------

/** Fiches de poste de référence par intitulé, quand la position n'a pas de description saisie (données fictives). */
const FICHES: [RegExp, string][] = [
  [/acquisition|growth/i, 'Pilotage des campagnes d’acquisition, analyse des données de performance, requêtes SQL, tableaux de bord, tests A/B, vulgarisation des résultats auprès des équipes marketing et produit'],
  [/product owner|product manager|head of product|product lead/i, 'Discovery produit avec les clients et les transporteurs, priorisation du backlog avec la tech, animation d’ateliers, lancement de fonctionnalités, suivi de l’adoption et des indicateurs, optimisation de tournées'],
  [/data/i, 'Analyse de données produit, requêtes SQL, tableaux de bord, mesure de l’usage, vulgarisation des résultats auprès des équipes produit'],
  [/ux|design/i, 'Recherche utilisateur, ateliers avec les clients, prototypes, tests d’usage, parcours des utilisateurs terrain'],
  [/account|sales|business dev|commercial|vp sales/i, 'Prospection de chargeurs et de transporteurs, démonstrations, négociation, signature, pipeline commercial dans Salesforce'],
  [/develop|engineer|tech|cto|front|back/i, 'Développement, revue de code, qualité, mise en production, architecture des services'],
  [/marketing|brand/i, 'Campagnes, contenus, lancements, positionnement de la marque, génération de leads'],
  [/rh|hr|recrut|talent|people/i, 'Recrutement, accompagnement des managers, droit social, conduite du changement, entretiens'],
  [/customer|success|support/i, 'Accompagnement des clients, déploiement, adoption, renouvellement, résolution des incidents'],
];
const STOP = new Set('avec dans pour plus tous toutes leurs notre votre entre depuis apres avant equipe equipes poste offre chez sont tres aussi faire etre ainsi cette comme dont mais your with from that this team role and the'.split(' '));
/** Racines des mots significatifs (5 lettres ou plus, sigles comme SQL compris), tronquées à 7 lettres. */
const stems = (t: string) => new Set([
  ...(t.match(/\b[A-Z]{2,5}\b/g) ?? []).map(w => w.toLowerCase()),
  ...norm(t).replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w.length >= 5 && !STOP.has(w)).map(w => w.slice(0, 7)),
]);

/** Fiche de poste de la position occupée : description saisie, sinon fiche de référence d'après l'intitulé. */
export function ficheOf(s: State, who: string): string {
  const pos = s.positions.find(p => p.holderId === who);
  if (pos?.jobDesc) return pos.jobDesc;
  const title = personOf(s, who)?.title ?? pos?.title ?? '';
  return FICHES.find(([re]) => re.test(title))?.[1] ?? title;
}
/** Texte de l'offre : intitulé, mission, profil recherché et compétences demandées. */
function jobText(s: State, job: JobLike) {
  const full = s.jobs.find(j => j.id === job.id) ?? (job.id === MOB_JOB.id ? MOB_JOB : undefined);
  return [job.title, full?.body?.mission, full?.body?.profil, ...(JOB_SKILLS[job.id] ?? [])].filter(Boolean).join(' ');
}
/** Proximité entre la fiche de poste actuelle et l'offre (mots significatifs en commun), de 0 à 100. */
export function descMatch(s: State, who: string, job: JobLike): { pct: number; common: string[] } {
  const a = stems(ficheOf(s, who)); const raw = jobText(s, job).split(/[^\p{L}0-9]+/u).filter(Boolean);
  const b = stems(jobText(s, job));
  const shared = [...a].filter(x => b.has(x));
  const pct = a.size && b.size ? Math.min(100, Math.round((shared.length / Math.min(a.size, b.size)) * 160)) : 0;
  const words = shared.map(x => { const w = raw.find(y => norm(y).startsWith(x)); return !w ? x : w.length <= 5 && w === w.toUpperCase() ? w : w.toLowerCase(); }).filter((w, i, l) => l.indexOf(w) === i);
  return { pct, common: words.slice(0, 4) };
}
/** Correspondance d'une personne avec une offre : compétences (preuves comprises) et envies. */
export function matchJob(s: State, who: string, job: JobLike): Match {
  const req = JOB_SKILLS[job.id] ?? [];
  const mine = skillsOf(s, who);
  const have: Match['have'] = []; const missing: string[] = [];
  let pts = 0;
  for (const r of req) {
    const k = mine.find(x => same(x.name, r));
    if (!k) { missing.push(r); continue; }
    const proof = proofOf(s, who, k.name);
    have.push({ name: k.name, level: k.level, proof });
    pts += Math.min(1, 0.55 + k.level * 0.12 + (proof.endorse.length ? 0.08 : 0) + (proof.test ? 0.1 : 0) + (proof.mgr ? 0.05 : 0));
  }
  const a = s.talent.asp[who];
  const asp = !!a && a.targets.some(t => norm(job.title).includes(norm(t)));
  const p = personOf(s, who);
  const skillPct = req.length ? Math.round((pts / req.length) * 100) : 45;
  const d = descMatch(s, who, job);
  // Compétences 60 %, fiche de poste contre description de l'offre 25 %, envies 12 %, même ville 3 %.
  const score = Math.round(Math.min(98, skillPct * 0.6 + d.pct * 0.25 + (asp ? 12 : 0) + (p && p.location === job.location ? 3 : 0)));
  return { job, score, have, missing, asp, months: monthsInRole(s, who), applied: s.talent.apps.find(x => x.who === who && x.job === job.id), skillPct, desc: d.pct, common: d.common };
}

/** Offres poussées à une personne : mobilité activée, ancienneté dans le poste suffisante, correspondance au moins égale au seuil (60 % par défaut). */
export function offersFor(s: State, who: string): Match[] {
  const c = s.talent.cfg;
  if (!c.mobility) return [];
  const p = personOf(s, who); if (!p) return [];
  if (who === 'journeh' && (!s.onboarding?.employeeId || s.journey.done.resigned)) return [];
  const months = monthsInRole(s, who);
  if (months < c.minMonths) return [];
  return openJobs(s).filter(j => !j.title.toLowerCase().startsWith(p.title.toLowerCase())).map(j => matchJob(s, who, j)).filter(m => m.score >= (c.minScore ?? 60)).sort((a, b) => b.score - a.score);
}
export const meId = (s: State) => ROLE_PERSON[s.role];
/** L'offre est-elle poussée à cette personne (et donc expliquée par « Pourquoi Orla te la propose ») ? */
export const isPushed = (s: State, who: string, jobId: string) => offersFor(s, who).some(m => m.job.id === jobId);

/** Trois créneaux de 30 minutes avec le manager, les prochains jours ouvrés. */
export function slotsFor(s: State): { iso: string; label: string }[] {
  const hours = ['10:00', '14:30', '11:00'];
  const out: { iso: string; label: string }[] = [];
  let d = s.today;
  for (let i = 0; i < 3; i++) { d = nextBusinessDay(d); if (weekday(d) === 0 || weekday(d) === 6) d = nextBusinessDay(d); out.push({ iso: `${d}T${hours[i]}`, label: hours[i].replace(':', ' h ').replace(' h 00', ' h') }); }
  return out;
}
export const meetingOf = (s: State, who: string, job?: string) => s.talent.meetings.find(m => m.who === who && (!job || !m.job || m.job === job));

const lowFirst = (x: string) => (x.length > 1 && x[1] === x[1].toUpperCase() && /[A-Z]/.test(x[1]) ? x : x.charAt(0).toLowerCase() + x.slice(1));
const txt = (x: string) => (LANG === 'en' ? tr(x) ?? x : x);
/** En anglais, traduit les noms de compétences, de postes et d'intitulés insérés dans une phrase composée. */
export function enNames(text: string, extra: string[] = []): string {
  if (LANG !== 'en' || !text) return text;
  const names = new Set<string>([...extra, ...LEILA_CV.map(x => x[0]), ...BY_TITLE.flatMap(([, l]) => l.map(x => x[0])), ...Object.values(JOB_SKILLS).flat(), ...Object.values(SEED_SKILLS).flat().map(k => k.name), MOB_JOB.title]);
  let out = text;
  [...names].filter(Boolean).sort((a, b) => b.length - a.length).forEach(n => {
    const e = tr(n); if (!e || e === n) return;
    const re = new RegExp(`(?<![\\p{L}])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'giu');
    out = out.replace(re, m => (m[0] !== m[0].toUpperCase() ? lowFirst(e) : e));
  });
  return out;
}

/** Message de motivation préparé par Orla à partir des compétences et des envies. */
export function draftMotivation(s: State, who: string, m: Match) {
  const p = personOf(s, who);
  const top = m.have.slice().sort((a, b) => (b.proof.test ? 1 : 0) + b.level - ((a.proof.test ? 1 : 0) + a.level)).slice(0, 3).map(h => lowFirst(LANG === 'en' ? txt(h.name) : h.name));
  const asp = s.talent.asp[who];
  const mo = m.months >= 24 ? `${Math.floor(m.months / 12)} ans` : `${m.months} mois`;
  if (LANG === 'en') return enNames(`Hello, I would like to apply for the ${txt(m.job.title)} role. In my ${m.months >= 24 ? Math.floor(m.months / 12) + ' years' : m.months + ' months'} as ${p ? lowFirst(txt(p.title)) : 'employee'}, I have built up ${top.join(', ')}.${asp ? ` It matches what I want next: ${lowFirst(txt(asp.text))}.` : ''} I have talked it over with my manager.`);
  return `Bonjour, je souhaite candidater au poste de ${m.job.title}. Depuis ${mo} comme ${p?.title.toLowerCase() ?? 'collaborateur'}, j’ai développé ${top.join(', ')}.${asp ? ` C’est le sens de mon envie : ${lowFirst(asp.text)}.` : ''} J’en ai parlé avec mon manager.`;
}

/** Raisons et manques d'une candidature interne, dans la langue de l'interface. */
export const reasonsOf = (m: Match) => m.have.map(h => { const n = h.proof.endorse.length; return LANG === 'en'
  ? `${txt(h.name)} (${levelL(h.level).toLowerCase()}${h.proof.test ? ', validated by a test' : ''}${n ? `, ${n} endorsement${n > 1 ? 's' : ''}` : ''})`
  : `${h.name} (${levelL(h.level).toLowerCase()}${h.proof.test ? ', validée par test' : ''}${n ? `, ${n} recommandation${n > 1 ? 's' : ''}` : ''})`; });
export const gapsOf = (m: Match) => m.missing.map(x => (LANG === 'en' ? `${txt(x)} to develop` : `${x} à développer`));
export { addDays };
