// Données personnelles : anonymisation d'un dossier candidat (à la demande de l'admin) et purge automatique des anciens
// salariés après une durée de conservation réglée par pays, avec blocage possible par personne. Dans les deux cas, on
// efface ce qui identifie la personne et on garde ce qui sert aux statistiques (source, étapes, dates, poste, rémunération, motif).
import type { Candidate } from './data';
import { LANG } from './i18n';
import { addDays } from './util';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
const code = (id: string) => { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h.toString(16).toUpperCase().slice(-4).padStart(4, '0'); };

/** Ce qui est effacé et ce qui est gardé, affiché sur la carte de confirmation et dans l'admin. */
export const CAND_ERASED = () => L('Nom, prénom, mail, téléphone, profil LinkedIn, CV, employeur actuel, comptes rendus écrits et notes libres de la fiche d’entretien', 'First and last name, email, phone, LinkedIn profile, CV, current employer, written feedback and free notes in the interview sheet');
export const CAND_KEPT = () => L('Offre, source, étapes franchies et dates, % de correspondance, note d’entretien, rémunération actuelle et prétentions (benchmark), motif de refus', 'Job, source, stages and dates, match %, interview rating, current pay and expectations (benchmark), rejection reason');

export const isAnon = (c: { anon?: unknown }) => !!c.anon;
export const anonName = (id: string) => L(`Candidat anonymisé ${code(id)}`, `Anonymised candidate ${code(id)}`);

/** Dossier candidat anonymisé : irréversible, les statistiques restent justes. */
export function anonymizeCand(c: Candidate, today: string, by: string): Candidate {
  const keep = ['note', 'remu_actuelle', 'variable_actuel', 'pretentions', 'employeur', 'fourchette'];
  const form = c.interview?.form ? Object.fromEntries(Object.entries(c.interview.form).filter(([k]) => keep.includes(k))) : undefined;
  return {
    ...c, name: anonName(c.id), company: '', location: c.location, email: undefined, phone: undefined, linkedin: undefined, cv: undefined,
    reasons: [], gaps: [], hue: 0, referral: c.referral ? { ...c.referral, why: '' } : undefined,
    interview: c.interview ? { slot: c.interview.slot, form } : undefined,
    notes: c.notes?.map(n => ({ ...n, text: '' })),
    offer: c.offer ? { ...c.offer, letter: '' } : undefined,
    anon: { date: today, by },
  } as Candidate;
}

// Anciens salariés (fictifs) : de quoi montrer la purge sur plusieurs pays.
export type Alumnus = { id: string; uid: string; name: string; country: 'FR' | 'UK'; job: string; dept: string; hired: string; left: string; reason: string; grade: string; salary: number; payrollIds: string[]; anon?: { date: string } };
export const ALUMNI: Alumnus[] = [
  { id: 'al1', uid: 'ORF-000184', name: 'Bastien Ollier', country: 'FR', job: 'Développeur back-end', dept: 'Tech', hired: '2015-03-02', left: '2020-06-30', reason: 'Démission, évolution de carrière', grade: 'G8', salary: 46000, payrollIds: ['FR-10184'] },
  { id: 'al2', uid: 'ORF-000203', name: 'Nathalie Brunet', country: 'FR', job: 'Comptable', dept: 'Finance', hired: '2012-09-17', left: '2021-01-15', reason: 'Rupture conventionnelle', grade: 'G7', salary: 39000, payrollIds: ['FR-10203'] },
  { id: 'al3', uid: 'ORF-000219', name: 'Owen Gallagher', country: 'UK', job: 'Account executive', dept: 'Sales', hired: '2016-05-09', left: '2020-08-31', reason: 'Resignation, relocation', grade: 'G8', salary: 52000, payrollIds: ['UK-2219'] },
  { id: 'al4', uid: 'ORF-000231', name: 'Romain Teyssier', country: 'FR', job: 'Chef de projet', dept: 'Opérations', hired: '2014-01-06', left: '2021-11-30', reason: 'Licenciement', grade: 'G9', salary: 55000, payrollIds: ['FR-10231'] },
  { id: 'al5', uid: 'ORF-000247', name: 'Priya Natarajan', country: 'UK', job: 'Data engineer', dept: 'Tech', hired: '2018-02-12', left: '2021-12-17', reason: 'Resignation, career move', grade: 'G9', salary: 61000, payrollIds: ['UK-2247', 'FR-10399'] },
  { id: 'al6', uid: 'ORF-000262', name: 'Inès Garnier', country: 'FR', job: 'Chargée de recrutement', dept: 'RH', hired: '2019-04-01', left: '2023-03-31', reason: 'Démission', grade: 'G7', salary: 41000, payrollIds: ['FR-10262'] },
];

export type PurgeCfg = { on: boolean; years: Record<'FR' | 'UK', number>; blocks: Record<string, { reason: string; by: string; date: string }> };
export const DEFAULT_PURGE: PurgeCfg = { on: true, years: { FR: 5, UK: 6 }, blocks: { al4: { reason: 'Contentieux prud’homal en cours', by: 'Camille Laurent', date: '2026-10-12' } } };
export const COUNTRY_L = (c: 'FR' | 'UK') => (c === 'FR' ? L('France', 'France') : L('Royaume-Uni', 'United Kingdom'));
export const PURGE_WHY: Record<'FR' | 'UK', () => string> = {
  FR: () => L('5 ans : durée de prescription des actions liées au contrat et durée de conservation du registre du personnel.', '5 years: limitation period for claims on the employment contract and retention period of the staff register.'),
  UK: () => L('6 ans : délai de prescription des actions contractuelles retenu par la plupart des employeurs britanniques.', '6 years: limitation period for contract claims used by most UK employers.'),
};

/** Date de purge d'un ancien salarié selon la durée de son pays. */
export const purgeDate = (a: Alumnus, cfg: PurgeCfg) => addDays(a.left, Math.round(cfg.years[a.country] * 365.25));
/** Anciens salariés dont la durée est dépassée et qui ne sont ni anonymisés ni bloqués. */
export const purgeDue = (list: Alumnus[], cfg: PurgeCfg, today: string) => list.filter(a => !a.anon && !cfg.blocks[a.id] && purgeDate(a, cfg) <= today);
/** Prochain passage de la purge automatique : le 1er du mois suivant. */
export const nextRun = (today: string) => { const [y, m] = today.split('-').map(Number); return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`; };
export const anonAlumnus = (a: Alumnus, today: string): Alumnus => ({ ...a, name: L(`Ancien salarié ${a.uid}`, `Former employee ${a.uid}`), anon: { date: today } });
export const ALUMNI_ERASED = () => L('Nom, prénom, date de naissance, adresse, coordonnées, RIB, numéro de sécurité sociale, documents, comptes rendus et commentaires', 'Name, date of birth, address, contact details, bank details, social security number, documents, written reviews and comments');
export const ALUMNI_KEPT = () => L('Identifiant unique, pays, entité, poste, département, grade, dates d’entrée et de sortie, motif de départ, rémunération (pour les statistiques et les benchmarks)', 'Unique ID, country, entity, job, department, grade, start and leave dates, reason for leaving, pay (for statistics and benchmarks)');
