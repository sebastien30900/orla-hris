// Ajout de candidats avec Orla : lecture d'un profil LinkedIn copié ou d'un CV, rattachement à l'offre la plus proche,
// détection des doublons, demande d'accord RGPD envoyée au candidat, cooptation par un collaborateur, visibilité des offres.
import type { State, Job } from './store';
import { removedCand } from './store';
import type { Candidate } from './data';
import { PEOPLE } from './data';
import { JOB_SKILLS } from './skills';
import { addDays, norm, firstName, fmtDate } from './util';

export type Visibility = 'externe' | 'interne_dabord' | 'interne';
export type Consent = NonNullable<Candidate['consent']>;
export type Parsed = {
  name?: string; headline?: string; current?: string; company?: string; location?: string; years?: number;
  skills: string[]; exp: string[]; email?: string; phone?: string; linkedin?: string; fromLinkedin: boolean; fromCv: boolean;
};

/** Réglages par défaut (Administration > Recrutement > Candidats et RGPD, Cooptation). */
export const DEFAULT_CANDS = { consentDays: 30, reminderDays: 7, keepMonths: 24, autoDelete: true };
export const DEFAULT_REFERRAL = { on: true, bonus: 1000, afterTrial: true, waitConsent: true };
export const DEFAULT_INTERNAL_DAYS = 15;

// ---------- Visibilité des offres ----------
export const visOf = (j: Pick<Job, 'visibility' | 'internalOnly'>): Visibility => j.visibility ?? (j.internalOnly ? 'interne' : 'externe');
/** Date à laquelle une offre « interne d'abord » part sur les job boards. */
export const externalFrom = (j: Job) => (visOf(j) === 'interne_dabord' && j.publishedAt ? addDays(j.publishedAt, j.internalDays ?? DEFAULT_INTERNAL_DAYS) : j.publishedAt);
/** L'offre est visible hors d'Orféo (job boards, cooptation de personnes extérieures). */
export const isExternalNow = (s: Pick<State, 'today'>, j: Job) => j.status === 'publiee' && visOf(j) !== 'interne' && (visOf(j) === 'externe' || (externalFrom(j) ?? '9999') <= s.today);
export const VIS_LABEL: Record<Visibility, string> = { externe: 'Interne et externe', interne_dabord: 'Interne d’abord', interne: 'Interne uniquement' };
/** Offres ouvertes que les collaborateurs voient (espace Offres ouvertes). */
export const publishedJobs = (s: State) => s.jobs.filter(j => j.status === 'publiee' && (!j.publishedAt || j.publishedAt <= s.today));

// ---------- Accord RGPD ----------
export function consentOf(s: Pick<State, 'today'>, c: Candidate): 'none' | 'attente' | 'accepte' | 'refuse' | 'expire' {
  const k = c.consent; if (!k) return 'none';
  if (k.status === 'attente' && s.today > k.deadline) return 'expire';
  return k.status;
}
/** Profil retiré de la base : refus du candidat, ou pas de réponse dans le délai tant que personne ne l'a rencontré. */
export const isGone = removedCand;
/** Profils proposés par cooptation et pas encore acceptés : le recruteur ne les voit qu'après l'accord du candidat. */
export const waitsForConsent = (s: State, c: Candidate) => !!c.referral && (s.config.referral?.waitConsent ?? true) && consentOf(s, c) !== 'accepte';

export function consentPill(s: State, c: Candidate): { cls: string; label: string } | null {
  const st = consentOf(s, c);
  if (st === 'none') return null;
  if (st === 'accepte') return { cls: 'good', label: `Accord RGPD jusqu’au ${fmtDate(c.consent!.until!, { short: true })}` };
  if (st === 'refuse') return { cls: 'bad', label: 'Accord refusé, profil supprimé' };
  if (st === 'expire') return { cls: 'bad', label: 'Sans réponse, profil supprimé' };
  return { cls: 'warn', label: `Accord RGPD demandé, réponse avant le ${fmtDate(c.consent!.deadline, { short: true })}` };
}

/** Mail de demande d'accord : information (article 14 du RGPD) et accord pour garder le profil dans la base candidats. */
export function consentMail(s: State, c: { name: string }, job: Job | undefined, by: { referrer?: string; recruiter: string }) {
  const days = s.config.cands?.consentDays ?? DEFAULT_CANDS.consentDays;
  const keep = s.config.cands?.keepMonths ?? DEFAULT_CANDS.keepMonths;
  const origin = by.referrer
    ? `${by.referrer}, qui travaille chez Orféo, nous a recommandé votre profil${job ? ` pour le poste de ${job.title}` : ''}.`
    : `${by.recruiter}, de l’équipe recrutement d’Orféo, a repéré votre profil professionnel public${job ? ` et pense à vous pour le poste de ${job.title}` : ''}.`;
  const body = `Bonjour ${firstName(c.name)},\n\n${origin}\n\nPour vous proposer ce poste et d’autres opportunités, nous souhaitons enregistrer votre profil (nom, coordonnées, parcours et compétences) dans notre base candidats.\n\nAvec votre accord, nous le conservons ${keep} mois. Vous pouvez à tout moment le consulter, le corriger ou le supprimer depuis le lien ci-dessous, ou en écrivant à dpo@orfeo.io.\n\nSans réponse de votre part sous ${days} jours, votre profil sera supprimé.\n\nBien cordialement,\n${by.recruiter}, recrutement Orféo`;
  return { subject: 'Orféo : pouvons-nous garder votre profil ?', body, cta: 'Donner mon accord' };
}

// ---------- Lecture d'un profil collé ou d'un CV ----------
const CITIES = ['Lyon', 'Paris', 'Nantes', 'Londres', 'London', 'Bordeaux', 'Lille', 'Marseille', 'Toulouse', 'Grenoble', 'Rennes', 'Strasbourg', 'Nice', 'Montpellier', 'Barcelone', 'Manchester', 'Villeurbanne'];
export const SKILL_WORDS = ['SQL', 'Python', 'Power BI', 'Looker', 'Tableau', 'dbt', 'Excel', 'Figma', 'Salesforce', 'HubSpot', 'Prospection', 'Négociation', 'Démonstrations', 'Analyse de données', 'Tableaux de bord', 'Vulgarisation', 'Discovery produit', 'Priorisation', 'Optimisation de tournées', 'Animation d’atelier', 'Rédaction de specs', 'Recherche utilisateur', 'Prototypage', 'TypeScript', 'Management d’équipe', 'Acquisition payante', 'Anglais', 'Supply chain', 'Transport', 'Logistique', 'SaaS', 'Account management', 'Cold calling', 'Google Analytics', 'Amplitude'];
const JUNK = /^(se connecter|message|messages|plus|more|suivre|follow|connect|coordonn|contact info|voir le profil|afficher|show all|\d+ ?(relations|abonnés|connections|followers|\+)|ouvert aux|open to|à propos|about|activité|activity|ajouter|recommandations?$|intérêts|interests|langues|languages|accueil|home|réseau|emplois|jobs|notifications|vous$|me$)/i;
const SECTION = /^(exp[ée]riences?|experience|formation|education|compétences|skills|certifications?|langues|languages|bénévolat|volunteering|projets|projects|résumé|summary|profil|profile)\b/i;
const YEAR = /\b(19[89]\d|20[0-3]\d)\b/g;
const YEAR1 = /\b(19[89]\d|20[0-3]\d)\b/;
const isPlace = (l: string) => CITIES.some(c => l.startsWith(c)) && /,|·/.test(l) && !/\d{4}/.test(l);

export function parseProfile(raw: string, today = '2026-12-03'): Parsed {
  const text = raw.replace(/\r/g, '');
  const lines = text.split(/\n+/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const p: Parsed = { skills: [], exp: [], fromLinkedin: /linkedin|relations|abonnés|connections|followers|· 1er|· 2e|· 3e|1st|2nd|3rd/i.test(text), fromCv: /curriculum|\bcv\b|exp[ée]riences? professionnelles?/i.test(text) };
  const em = text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/); if (em) p.email = em[0].toLowerCase();
  const li = text.match(/linkedin\.com\/in\/([\w%-]+)/i); if (li) p.linkedin = li[1];
  const ph = text.match(/(?:\+33\s?|0)[1-9](?:[\s.]?\d{2}){4}/); if (ph) p.phone = ph[0];
  const labelled = (k: RegExp) => { const l = lines.find(x => k.test(x)); return l ? l.replace(k, '').replace(/^\s*[:：-]\s*/, '').trim() : undefined; };
  // Nom : « Nom : … », sinon la première ligne qui ressemble à un prénom et un nom.
  const nameLike = (l: string) => l !== l.toUpperCase() && /^[A-ZÀ-ÖØ-Ý][\p{L}'’-]+(?: [A-ZÀ-ÖØ-Ý][\p{L}'’-]+){1,3}$/u.test(l) && !SECTION.test(l) && !JUNK.test(l) && !CITIES.some(c => l === c) && !/\b(chez|at|SAS|SA|Group|Software|Systèmes)\b/.test(l);
  p.name = labelled(/^(nom|name|candidat|candidate)\b/i) ?? lines.find(nameLike);
  if (p.name) p.name = p.name.replace(/\s*\((?:il|elle|he|she)[^)]*\)/i, '').replace(/\s*[·•].*$/, '').trim();
  const iName = p.name ? lines.indexOf(lines.find(l => l.startsWith(p.name!))!) : -1;
  // Titre : la ligne qui suit le nom, ou « X chez Y » / « X at Y » / « X | Y ».
  const head = lines.slice(Math.max(0, iName + 1), iName + 4).find(l => !JUNK.test(l) && !/@/.test(l) && !CITIES.some(c => l.startsWith(c)) && l.length > 4) ?? lines.find(l => /\b(chez|at)\b/.test(l));
  if (head && !SECTION.test(head)) {
    p.headline = head;
    const m = head.match(/^(.+?)\s+(?:chez|at|@|\||-|,)\s+(.+?)(?:\s+[|·•].*)?$/i);
    if (m) { p.current = m[1].trim(); p.company = m[2].trim(); } else p.current = head.split(/\s+[|·•]\s+/)[0];
  }
  const loc = lines.find(l => CITIES.some(c => new RegExp(`\\b${c}\\b`).test(l)) && l.length < 80 && !/\b(chez|at)\b/.test(l));
  if (loc) p.location = CITIES.find(c => new RegExp(`\\b${c}\\b`).test(loc))!.replace('London', 'Londres');
  // Expérience : lignes de la section, et années vues dans les dates.
  const expYears: number[] = [];
  const iExp = lines.findIndex(l => /^(exp[ée]riences?( professionnelles?)?|experience)\b/i.test(l));
  if (iExp >= 0) {
    const end = lines.findIndex((l, i) => i > iExp && SECTION.test(l) && !/^exp/i.test(l));
    const block = lines.slice(iExp + 1, end > 0 ? end : iExp + 14).filter(l => !JUNK.test(l) && !isPlace(l));
    // Regroupe « poste / entreprise / dates » sur une ligne.
    const out: string[] = []; let cur: string[] = [];
    for (const l of block) { cur.push(l); if (YEAR1.test(l)) { out.push(cur.join(', ').replace(/\s*·\s*/g, ', ')); cur = []; } }
    expYears.push(...block.flatMap(l => [...l.matchAll(YEAR)].map(m => Number(m[1]))));
    if (cur.length && out.length < 4) out.push(cur.join(', '));
    p.exp = out.slice(0, 4);
    if (!p.company && out[0]) { const parts = out[0].split(', '); if (parts.length > 1) { p.current ||= parts[0]; p.company = parts[1].replace(/\s*[·•].*$/, ''); } }
  }
  const ys = (expYears.length ? expYears : [...text.matchAll(YEAR)].map(m => Number(m[1]))).filter(y => y <= Number(today.slice(0, 4)));
  const ansXp = text.match(/(\d{1,2})\s*(?:ans|years?)\s*(?:d.exp|of exp)/i);
  if (ansXp) p.years = Number(ansXp[1]);
  else if (ys.length) p.years = Math.max(1, Math.min(25, Number(today.slice(0, 4)) - Math.min(...ys)));
  // Compétences : section dédiée, puis mots connus.
  const iSk = lines.findIndex(l => /^(compétences|skills|compétences clés|top skills)\b/i.test(l));
  const fromSec = iSk >= 0 ? lines.slice(iSk, iSk + 4).join(' · ').replace(/^(compétences( clés)?|skills|top skills)\s*:?\s*·?\s*/i, '').split(/\s*[·•,;|]\s*/).filter(x => x && x.length < 30 && !SECTION.test(x)) : [];
  const known = SKILL_WORDS.filter(w => new RegExp(`(^|[^\\p{L}])${norm(w).replace(/[’']/g, '.')}([^\\p{L}]|$)`, 'u').test(norm(text)));
  const seen = new Set<string>();
  p.skills = [...fromSec, ...known].filter(x => { const k = norm(x); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 8);
  return p;
}

/** Ce qui manque pour créer le profil, dans l'ordre où Orla le demande. */
export const missingOf = (p: Parsed, needMail: boolean) => (!p.name ? 'name' : !p.current ? 'current' : needMail && !p.email ? 'email' : null);

// ---------- Offre la plus proche ----------
const TITLE_WORDS: Record<string, string[]> = {
  'job-data': ['data', 'donnees', 'analyst', 'analyste', 'bi', 'sql', 'looker', 'tableaux'],
  'job-bd': ['business', 'developer', 'commercial', 'sales', 'account', 'prospection', 'vente', 'bizdev'],
};
export function jobScore(job: Job, p: Parsed) {
  const hay = norm([p.headline, p.current, ...p.skills, ...p.exp].join(' '));
  const req = JOB_SKILLS[job.id] ?? [];
  const words = [...(TITLE_WORDS[job.id] ?? norm(job.title).split(/[^a-z]+/).filter(w => w.length > 3))];
  const have = req.filter(r => hay.includes(norm(r)));
  const tw = words.filter(w => new RegExp(`\\b${w}\\b`).test(hay)).length;
  const score = Math.round(Math.min(96, 30 + tw * 12 + (req.length ? (have.length / req.length) * 40 : 10) + (p.location && p.location === job.location ? 6 : 0)));
  return { score, have, missing: req.filter(r => !have.includes(r)) };
}
export function bestJobs(s: State, p: Parsed, opts: { externalOnly?: boolean } = {}) {
  return s.jobs.filter(j => j.status === 'publiee' && (!opts.externalOnly || isExternalNow(s, j)))
    .map(j => ({ job: j, ...jobScore(j, p) })).sort((a, b) => b.score - a.score);
}
/** Offre citée dans la phrase (« pour l'offre data analyst »). */
export function jobIn(s: State, t: string): Job | undefined {
  const n = norm(t);
  return s.jobs.filter(j => j.status !== 'pourvue').find(j => n.includes(norm(j.title)))
    ?? s.jobs.filter(j => j.status !== 'pourvue').find(j => (TITLE_WORDS[j.id] ?? norm(j.title).split(/[^a-z]+/).filter(w => w.length > 3)).filter(w => new RegExp(`\\b${w}\\b`).test(n)).length >= (TITLE_WORDS[j.id] ? 1 : 2));
}

// ---------- Doublons ----------
export function duplicateOf(s: State, p: Parsed): { kind: 'cand'; c: Candidate } | { kind: 'emp'; id: string; name: string } | null {
  if (!p.name && !p.email) return null;
  const n = p.name ? norm(p.name) : '';
  const emp = n ? PEOPLE.find(x => norm(x.name) === n) : undefined;
  if (emp) return { kind: 'emp', id: emp.id, name: emp.name };
  const c = s.candidates.find(x => !isGone(s, x) && ((n && norm(x.name) === n) || (p.email && x.email === p.email)));
  return c ? { kind: 'cand', c } : null;
}

// ---------- Création ----------
export function buildCandidate(s: State, p: Parsed, job: Job | undefined, extra: Partial<Candidate>): Candidate {
  const m = job ? jobScore(job, p) : { score: 50, have: [] as string[], missing: [] as string[] };
  const stars = m.score >= 85 ? 5 : m.score >= 72 ? 4 : m.score >= 55 ? 3 : 2;
  const days = s.config.cands?.consentDays ?? DEFAULT_CANDS.consentDays;
  const id = 'cand-add-' + norm(p.name ?? 'x').replace(/[^a-z]+/g, '-') + '-' + Math.random().toString(36).slice(2, 5);
  const hue = [...(p.name ?? 'x')].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 7);
  return {
    id, name: p.name ?? 'Candidat', current: p.current ?? 'Poste non précisé', company: p.company ?? 'Entreprise non précisée', location: p.location ?? job?.location ?? 'Lyon', years: p.years ?? 3,
    source: p.fromLinkedin ? 'LinkedIn' : 'Approche directe', stars, match: m.score,
    reasons: m.have.length ? [`Compétences attendues : ${m.have.join(', ')}`] : p.skills.length ? [`Compétences : ${p.skills.slice(0, 3).join(', ')}`] : [],
    gaps: m.missing.length ? [`À vérifier : ${m.missing.join(', ')}`] : [],
    stage: 'nouveau', hue, appliedAt: s.today, email: p.email, phone: p.phone, linkedin: p.linkedin,
    cv: [...p.exp, ...(p.skills.length ? [`Compétences : ${p.skills.join(', ')}.`] : []), ...(p.location ? [p.location + '.'] : [])].filter(Boolean),
    consent: { status: 'attente', sent: s.today, deadline: addDays(s.today, days) },
    ...(job ? { jobId: job.id } : {}),
    ...extra,
  };
}

// ---------- Suivi de la cooptation (ce que voit la personne qui recommande) ----------
export function referralStatus(s: State, c: Candidate): { label: string; cls: string } {
  const st = consentOf(s, c);
  if (st === 'refuse' || (st === 'expire' && isGone(s, c))) return { label: 'N’a pas souhaité donner suite', cls: '' };
  if (st === 'attente' || st === 'expire') return { label: 'Orla attend son accord', cls: 'warn' };
  if (c.stage === 'embauche') return { label: 'Embauché, merci !', cls: 'good' };
  if (c.stage === 'refuse') return { label: 'Pas retenu pour ce poste', cls: '' };
  if (c.stage === 'offre') return { label: 'Offre en cours', cls: 'info' };
  if (c.stage.startsWith('entretien')) return { label: 'En entretien', cls: 'info' };
  return { label: 'Chez le recrutement, à l’étude', cls: 'info' };
}
export const myReferrals = (s: State, who: string) => s.candidates.filter(c => c.referral?.by === who);

/** Profils de démonstration (fictifs) à coller dans Orla. */
export const SAMPLE_LI = `Nora Valette
Data analyst chez Kerlog Systèmes | SQL, Looker, données de transport
Lyon, Auvergne-Rhône-Alpes, France · Coordonnées
500+ relations
Message
Plus
Infos
J’aide les équipes produit à décider avec la donnée : tableaux de bord d’usage, analyses de tournées, vulgarisation auprès des clients transporteurs.
Expérience
Data analyst
Kerlog Systèmes · CDI
janv. 2023 - aujourd’hui · 3 ans
Lyon, Auvergne-Rhône-Alpes, France
Analyste BI
Transalys
sept. 2021 - déc. 2022 · 1 an 4 mois
Formation
Université Lyon 2
Master Statistique et informatique décisionnelle, 2019 - 2021
Compétences
SQL · Looker · Tableaux de bord · Python · Vulgarisation`;
export const SAMPLE_CV = `CURRICULUM VITAE
Yanis Ferrand
Business developer chez Sylvane Retail
Paris
yanis.ferrand@exemple.fr · 06 39 98 41 27
Expériences professionnelles
Business developer, Sylvane Retail, 2022 à aujourd’hui. Prospection de chaînes de magasins, 38 nouveaux comptes.
Account executive junior, Brevia Software, 2020 à 2022.
Formation
Master Commerce international, NEOMA, 2020
Compétences
Prospection, Négociation, Démonstrations, Salesforce, Anglais`;
