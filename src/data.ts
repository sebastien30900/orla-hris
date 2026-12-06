import { DEFAULT_PURGE, PurgeCfg } from './privacy';
import { DEFAULT_CAREERS, type CareersCfg } from './careersData';
import { DEFAULT_ACCESS, AccessCfg } from './access';
import { DEFAULT_MOVES, MoveCfg } from './moves';
import { DEFAULT_RETRO, RetroCfg } from './retro';
import { DEFAULT_GAMIF, GamifCfg } from './gamifConfig';
import { DEFAULT_NUDGES, NudgesCfg } from './nudges';
import { DEFAULT_TONE, ToneCfg } from './mailTone';
import { DEFAULT_HOME, HomeCfg } from './homeConfig';
import { DEFAULT_API, ApiCfg } from './apiConfig';
import { DEFAULT_IDEAS, IdeasCfg } from './ideas';
// Données fictives de l'entreprise Orféo (340 salariés) et du scénario Leïla.

export type Role = 'rh' | 'hrbp' | 'recruteur' | 'drh' | 'ceo' | 'manager' | 'collab' | 'journeh';

export interface Person {
  id: string;
  name: string;
  title: string;
  dept: string;
  location: string;
  email: string;
  managerId?: string;
  initials: string;
  hue: number;
  birth?: string; // MM-DD
  hireDate?: string;
}

export const COMPANY = {
  name: 'Orféo',
  headcount: 340,
  activity: 'Éditeur SaaS pour la logistique',
  sites: ['Lyon', 'Paris', 'Nantes', 'Londres'],
};

import { ABS_TYPES, AbsType, SURVEY_HOT, SURVEY_COLD, SURVEY_COLD_MGR } from './catalog';

const p = (id: string, name: string, title: string, dept: string, location: string, hue: number, extra: Partial<Person> = {}): Person => ({
  id, name, title, dept, location, hue,
  email: name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ /g, '.') + '@orfeo.io',
  initials: name.split(' ').map(s => s[0]).join('').slice(0, 2).toUpperCase(),
  ...extra,
});

export const PEOPLE: Person[] = [
  p('thomas', 'Thomas Bernard', 'CEO', 'Direction', 'Lyon', 210),
  p('helene', 'Hélène Marchal', 'DRH', 'RH', 'Lyon', 330, { managerId: 'thomas' }),
  p('camille', 'Camille Laurent', 'Responsable recrutement', 'RH', 'Lyon', 20, { managerId: 'helene' }),
  p('lucie', 'Lucie Garnier', 'Chargée de recrutement', 'RH', 'Paris', 350, { managerId: 'camille' }),
  p('ines', 'Inès Haddad', 'HRBP Produit et Tech', 'RH', 'Lyon', 280, { managerId: 'helene' }),
  p('romain', 'Romain Giraud', 'HRBP Sales et Opérations', 'RH', 'Paris', 160, { managerId: 'helene' }),
  p('nadia', 'Nadia Ferrand', 'Responsable C&B', 'RH', 'Lyon', 45, { managerId: 'helene' }),
  p('marc', 'Marc Dubois', 'Head of Product', 'Produit', 'Lyon', 190, { managerId: 'thomas', birth: '12-09', hireDate: '2021-12-06' }),
  p('lea', 'Léa Fontaine', 'Cheffe de produit senior', 'Produit', 'Lyon', 140, { managerId: 'marc', birth: '12-05', hireDate: '2022-03-14' }),
  p('hugo', 'Hugo Martin', 'Chef de produit', 'Produit', 'Paris', 100, { managerId: 'marc', birth: '04-22', hireDate: '2023-12-04' }),
  p('sami', 'Sami Benali', 'Product designer', 'Produit', 'Lyon', 300, { managerId: 'marc', birth: '12-04', hireDate: '2024-09-02' }),
  p('kevin', 'Kevin Lambert', 'Responsable IT', 'IT', 'Lyon', 230, { managerId: 'thomas' }),
  p('sonia', 'Sonia Petit', 'Workplace manager', 'Opérations', 'Lyon', 60, { managerId: 'thomas' }),
  p('claire', 'Claire Moreau', 'CTO', 'Tech', 'Lyon', 250, { managerId: 'thomas' }),
  p('julien', 'Julien Roux', 'VP Sales', 'Sales', 'Paris', 10, { managerId: 'thomas' }),
];

export const personById = (id?: string) => PEOPLE.find(x => x.id === id);

export const DEPARTMENTS = ['Produit', 'Tech', 'Sales', 'Marketing', 'Customer Success', 'Finance', 'RH', 'Opérations'];

export const COST_CENTERS = [
  { code: 'CC-410', label: 'Produit Lyon' },
  { code: 'CC-420', label: 'Produit Paris' },
  { code: 'CC-510', label: 'Tech Lyon' },
  { code: 'CC-610', label: 'Sales Paris' },
  { code: 'CC-710', label: 'Customer Success Nantes' },
  { code: 'CC-810', label: 'Sales Londres (UK Ltd)' },
  { code: 'CC-910', label: 'Fonctions support Lyon' },
];

export const JOB_FAMILIES = ['Product Management', 'Design', 'Ingénierie logicielle', 'Ventes', 'Customer Success', 'Finance', 'Ressources humaines'];

export const GRADES = [
  { code: 'G7', label: 'G7 Confirmé', min: 38000, mid: 43000, max: 48000 },
  { code: 'G8', label: 'G8 Expert', min: 45000, mid: 50000, max: 56000 },
  { code: 'G9', label: 'G9 Senior', min: 52000, mid: 58000, max: 64000 },
  { code: 'G10', label: 'G10 Lead', min: 60000, mid: 68000, max: 76000 },
  { code: 'G11', label: 'G11 Head of', min: 75000, mid: 85000, max: 95000 },
];

export const CONTRACTS = ['CDI', 'CDD', 'Alternance', 'Stage'];

export const SUBREASONS = ['Création de poste', 'Remplacement', 'Réorganisation', "Croissance d'activité", 'Internalisation'];

export const ABSENCE_POLICIES = [
  { id: 'cadre-fj', label: 'Cadre France, forfait 218 jours', counters: [{ name: 'Congés payés', perYear: 25 }, { name: 'RTT', perYear: 10 }] },
  { id: 'nc-35', label: 'Non cadre France, 35 h', counters: [{ name: 'Congés payés', perYear: 25 }] },
  { id: 'uk', label: 'Royaume-Uni, statutory leave', counters: [{ name: 'Annual leave', perYear: 25 }, { name: 'Bank holidays', perYear: 8 }] },
];

export const JOB_DESC_CDP = `Mission
Tu pilotes une partie de la plateforme Orféo (planification des tournées et suivi des livraisons) et tu fais le lien entre les clients logisticiens, les équipes tech et les équipes commerciales.

Responsabilités
Construire et prioriser la roadmap de ton périmètre à partir des retours clients et des données d'usage.
Rédiger les besoins, animer les ateliers de conception avec le design et la tech.
Suivre les indicateurs d'adoption et décider des itérations.
Accompagner les lancements avec le marketing et le customer success.

Profil recherché
4 à 7 ans d'expérience en product management, idéalement sur un produit B2B SaaS.
Aisance avec la donnée (SQL apprécié) et les méthodes de discovery.
Une expérience dans la logistique ou le transport est un vrai plus.
Anglais courant.`;

export interface Position {
  id: string;
  code: string;
  title: string;
  jobFamily: string;
  grade: string;
  dept: string;
  costCenter: string;
  location: string;
  contract: string;
  managerId: string;
  hrbpId: string;
  recruiterId?: string;
  compManagerId: string;
  jobDesc: string;
  status: 'brouillon' | 'validation_drh' | 'validation_ceo' | 'approuvee' | 'pourvue' | 'refusee';
  holderId?: string;
  leadership?: boolean;
  createdAt: string;
  approvals: { by: string; role: string; date: string; decision: 'ok' | 'ko'; comment?: string }[];
  duplicatedFrom?: string;
  jobId?: string;
}

export const SEED_POSITIONS: Position[] = [
  { id: 'pos-001', code: 'POS-0112', title: 'Head of Product', jobFamily: 'Product Management', grade: 'G11', dept: 'Produit', costCenter: 'CC-410', location: 'Lyon', contract: 'CDI', managerId: 'thomas', hrbpId: 'ines', compManagerId: 'thomas', jobDesc: '', status: 'pourvue', holderId: 'marc', createdAt: '2021-10-01', approvals: [] },
  { id: 'pos-002', code: 'POS-0187', title: 'Cheffe de produit senior', jobFamily: 'Product Management', grade: 'G10', dept: 'Produit', costCenter: 'CC-410', location: 'Lyon', contract: 'CDI', managerId: 'marc', hrbpId: 'ines', compManagerId: 'marc', jobDesc: '', status: 'pourvue', holderId: 'lea', createdAt: '2022-01-10', approvals: [] },
  { id: 'pos-003', code: 'POS-0214', title: 'Chef de produit', jobFamily: 'Product Management', grade: 'G9', dept: 'Produit', costCenter: 'CC-420', location: 'Paris', contract: 'CDI', managerId: 'marc', hrbpId: 'ines', compManagerId: 'marc', jobDesc: JOB_DESC_CDP, status: 'pourvue', holderId: 'hugo', createdAt: '2023-10-02', approvals: [] },
  { id: 'pos-004', code: 'POS-0251', title: 'Product designer', jobFamily: 'Design', grade: 'G8', dept: 'Produit', costCenter: 'CC-410', location: 'Lyon', contract: 'CDI', managerId: 'marc', hrbpId: 'ines', compManagerId: 'marc', jobDesc: '', status: 'pourvue', holderId: 'sami', createdAt: '2024-06-12', approvals: [] },
  { id: 'pos-005', code: 'POS-0263', title: 'Account executive', jobFamily: 'Ventes', grade: 'G8', dept: 'Sales', costCenter: 'CC-610', location: 'Paris', contract: 'CDI', managerId: 'julien', hrbpId: 'romain', recruiterId: 'camille', compManagerId: 'julien', jobDesc: '', status: 'approuvee', createdAt: '2026-11-18', approvals: [] },
  { id: 'pos-006', code: 'POS-0259', title: 'Business developer', jobFamily: 'Ventes', grade: 'G7', dept: 'Sales', costCenter: 'CC-610', location: 'Paris', contract: 'CDI', managerId: 'julien', hrbpId: 'romain', recruiterId: 'lucie', compManagerId: 'julien', jobDesc: '', status: 'approuvee', createdAt: '2026-11-04', approvals: [], jobId: 'job-bd' },
  { id: 'pos-007', code: 'POS-0256', title: 'Data analyst produit', jobFamily: 'Data', grade: 'G6', dept: 'Produit', costCenter: 'CC-410', location: 'Lyon', contract: 'CDI', managerId: 'lea', hrbpId: 'ines', recruiterId: 'lucie', compManagerId: 'marc', jobDesc: '', status: 'approuvee', createdAt: '2026-10-29', approvals: [], jobId: 'job-data' },
];

export interface Offer { contract: string; salary: number; bonus: number; start: string; sentAt: string; letter: string; status: 'envoyee' | 'acceptee' }

export interface Candidate {
  id: string;
  name: string;
  current: string;
  company: string;
  location: string;
  years: number;
  source: 'LinkedIn' | 'Welcome to the Jungle' | 'Indeed' | 'Approche directe' | 'Cooptation' | 'Mobilité interne' | 'Site carrière';
  /** Collaborateur d'Orféo qui candidate en mobilité interne. */
  internal?: string;
  stars: number;
  match: number;
  reasons: string[];
  gaps: string[];
  /** Identifiant d'étape du pipeline (paramétrable) : nouveau, preselection, entretien, entretien2, offre, embauche, refuse ou étape ajoutée. */
  stage: string;
  hue: number;
  interview?: { slot?: string; form?: Record<string, string>; transcript?: string };
  /** Offre à laquelle le candidat a postulé. Absent : l'offre du scénario de démo. */
  jobId?: string;
  /** Comptes rendus rattachés à une étape. */
  notes?: { stage: string; by: string; text: string; date: string; note?: number }[];
  offer?: Offer;
  rejectedKind?: 'vu' | 'non_vu';
  appliedAt: string;
  /** CV repris d'un profil exporté depuis LinkedIn Recruiter. */
  cv?: string[];
  /** Candidat du vivier Orféo (ancienne candidature, accord pour être recontacté) ou collaborateur en mobilité interne. */
  pool?: { kind: 'vivier' | 'interne'; job: string; date: string; outcome: string; until?: string };
  /** Coordonnées saisies à l'ajout (profil collé, CV ou dictée). */
  email?: string; phone?: string; linkedin?: string;
  /** Ajouté par un recruteur avec Orla (identifiant de la personne). */
  addedBy?: string;
  /** Accord RGPD demandé au candidat pour garder son profil dans la base. */
  consent?: { status: 'attente' | 'accepte' | 'refuse'; sent: string; deadline: string; until?: string; answered?: string; reminded?: string };
  /** Cooptation : collaborateur qui a proposé le profil, lien et avis. */
  referral?: { by: string; relation: string; why: string; date: string };
  /** Date à laquelle la candidature a été déposée en direct sur le site carrière pendant la démo (Leïla). */
  siteApplied?: string;
  /** Dossier anonymisé par l'admin : données personnelles effacées, statistiques gardées. */
  anon?: { date: string; by: string };
}

const c = (id: string, name: string, current: string, company: string, location: string, years: number, source: Candidate['source'], stars: number, match: number, reasons: string[], gaps: string[], hue: number, appliedAt: string): Candidate => ({ id, name, current, company, location, years, source, stars, match, reasons, gaps, stage: 'nouveau', hue, appliedAt });

export const SEED_CANDIDATES: Candidate[] = [
  c('cand-journeh', 'Leïla Karimi', 'Product owner', 'Kardinal (logistique)', 'Lyon', 6, 'Site carrière', 5, 94, ['6 ans de produit B2B SaaS', 'Optimisation de tournées chez Kardinal', 'SQL et discovery continue'], [], 12, '2026-12-08'),
  c('cand-paul', 'Paul Mercier', 'Chef de produit', 'Shippeo', 'Paris', 5, 'Welcome to the Jungle', 5, 91, ['Visibilité transport en temps réel', 'Lancements internationaux'], ['Mobilité sur Lyon à confirmer'], 205, '2026-12-07'),
  c('cand-amelie', 'Amélie Dufour', 'Product manager', 'Libeo', 'Lyon', 4, 'Indeed', 4, 84, ['SaaS B2B, cycles courts', 'Très orientée données'], ['Pas de logistique'], 330, '2026-12-08'),
  c('cand-yanis', 'Yanis Belkacem', 'Product owner', 'Geodis', 'Lyon', 7, 'Approche directe', 4, 82, ['Connaissance métier entrepôt', 'Pilotage de backlog'], ['Peu de discovery'], 160, '2026-12-09'),
  c('cand-sofia', 'Sofia Alvarez', 'Senior PM', 'Deliveroo', 'Londres', 6, 'LinkedIn', 4, 80, ['Last mile à grande échelle', 'Anglais et espagnol'], ['Basée à Londres'], 45, '2026-12-07'),
  c('cand-nicolas', 'Nicolas Perrin', 'Business analyst', 'Kuehne+Nagel', 'Lyon', 5, 'Indeed', 4, 76, ['Expertise supply chain', 'SQL avancé'], ['Pas encore de rôle PM'], 100, '2026-12-08'),
  c('cand-lina', 'Lina Haddad', 'Product manager', 'Alan', 'Paris', 3, 'Welcome to the Jungle', 3, 71, ['Excellente culture produit'], ['3 ans seulement', 'Hors logistique'], 280, '2026-12-09'),
  c('cand-thomasg', 'Thomas Garnier', 'Chef de projet digital', 'Leroy Merlin', 'Lille', 8, 'Indeed', 3, 68, ['Gestion de projets complexes'], ['Profil projet plus que produit'], 240, '2026-12-07'),
  c('cand-chloe', 'Chloé Bonnet', 'Product owner', 'Cdiscount', 'Bordeaux', 4, 'LinkedIn', 3, 67, ['E-commerce et livraison'], ['Mobilité à confirmer'], 350, '2026-12-08'),
  c('cand-adrien', 'Adrien Leroy', 'Consultant PMO', 'Capgemini', 'Lyon', 6, 'Welcome to the Jungle', 3, 63, ['Méthodes agiles'], ['Pas de rôle produit'], 190, '2026-12-09'),
  c('cand-manon', 'Manon Girard', 'Product analyst', 'Back Market', 'Paris', 2, 'Welcome to the Jungle', 3, 61, ['Analyse d’usage'], ['Junior pour le poste'], 310, '2026-12-08'),
  c('cand-karim', 'Karim Saïdi', 'Product manager', 'Sésame', 'Lyon', 3, 'Cooptation', 3, 60, ['Coopté par Hugo Martin'], ['Expérience courte en B2B'], 30, '2026-12-09'),
  c('cand-elise', 'Élise Morel', 'UX researcher', 'Doctolib', 'Paris', 5, 'LinkedIn', 2, 52, ['Discovery utilisateur'], ['Pas de pilotage de roadmap'], 260, '2026-12-07'),
  c('cand-maxime', 'Maxime Fabre', 'Développeur fullstack', 'Ornikar', 'Nantes', 6, 'Indeed', 2, 48, ['Bonne culture tech'], ['Pas d’expérience produit'], 120, '2026-12-08'),
  c('cand-ines', 'Inès Carpentier', 'Chargée de marketing produit', 'Ulys', 'Lyon', 3, 'Indeed', 2, 45, ['Lancements produit'], ['Profil marketing'], 0, '2026-12-09'),
  c('cand-romane', 'Romane Lefèvre', 'Assistante logistique', 'XPO', 'Lyon', 4, 'Indeed', 2, 41, ['Métier logistique'], ['Pas de produit ni de SaaS'], 80, '2026-12-08'),
  c('cand-victor', 'Victor Henry', 'Stagiaire PM', 'Qonto', 'Paris', 1, 'Welcome to the Jungle', 1, 30, ['Motivation forte'], ['Trop junior'], 220, '2026-12-09'),
  c('cand-ali', 'Ali Mansour', 'Commercial terrain', 'Chronopost', 'Lyon', 7, 'Indeed', 1, 27, ['Connaissance client'], ['Pas de produit'], 170, '2026-12-07'),
  c('cand-julie', 'Julie Barbier', 'Comptable', 'Fiducial', 'Lyon', 9, 'Indeed', 1, 18, [], ['Profil hors cible'], 300, '2026-12-08'),
  c('cand-ben', 'Benjamin Roche', 'Data analyst', 'Decathlon', 'Lille', 3, 'LinkedIn', 2, 50, ['SQL et dashboards'], ['Pas de pilotage produit'], 140, '2026-12-09'),
];


// Offre « Business developer » déjà en cours, affectée à Lucie (recruteuse), avec des candidats à toutes les étapes.
const bd = (id: string, name: string, current: string, company: string, years: number, source: Candidate['source'], stars: number, match: number, reasons: string[], gaps: string[], hue: number, appliedAt: string, stage: string, extra: Partial<Candidate> = {}): Candidate =>
  ({ id, name, current, company, location: 'Paris', years, source, stars, match, reasons, gaps, stage, hue, appliedAt, jobId: 'job-bd', ...extra });

export const SEED_BD_CANDIDATES: Candidate[] = [
  bd('bd-margaux', 'Margaux Lemaire', 'Account manager', 'Transporeon', 4, 'LinkedIn', 5, 92, ['Vente SaaS aux transporteurs', 'Cycle de vente de 3 mois'], [], 15, '2026-11-12', 'offre', {
    notes: [
      { stage: 'preselection', by: 'Lucie Garnier', date: '2026-11-14', text: 'CV très aligné, déjà en contact avec des chargeurs. À appeler en priorité.' },
      { stage: 'entretien', by: 'Lucie Garnier', date: '2026-11-19', note: 5, text: 'Très claire sur sa méthode de prospection. Rémunération actuelle 42 k€ fixe et 20 % de variable. Disponible sous 2 mois.' },
      { stage: 'entretien2', by: 'Julien Roux', date: '2026-11-26', note: 5, text: 'Excellente mise en situation sur un compte chargeur. Je veux avancer vite, on lui fait une offre.' },
    ],
    offer: { contract: 'CDI', salary: 46000, bonus: 20, start: '2027-02-01', sentAt: '2026-12-01', status: 'envoyee', letter: '' },
  }),
  bd('bd-hamza', 'Hamza Ouali', 'Business developer', 'Qonto', 3, 'Welcome to the Jungle', 4, 86, ['Prospection outbound', 'Très bon niveau d’anglais'], ['Pas de logistique'], 200, '2026-11-13', 'entretien2', {
    notes: [
      { stage: 'entretien', by: 'Lucie Garnier', date: '2026-11-21', note: 4, text: 'Énergique, bons résultats chiffrés. Prétentions 44 k€ fixe.' },
    ],
  }),
  bd('bd-clara', 'Camélia Rossi', 'Sales development rep', 'Shippeo', 2, 'LinkedIn', 4, 81, ['Connaît le marché du transport'], ['2 ans d’expérience'], 330, '2026-11-15', 'entretien', { interview: { slot: '8 déc. à 11 h 00' } }),
  bd('bd-theo', 'Théo Marchetti', 'Chargé d’affaires', 'Geodis', 5, 'Indeed', 4, 79, ['Réseau chez les logisticiens'], ['Pas de SaaS'], 95, '2026-11-16', 'entretien', {
    notes: [{ stage: 'entretien', by: 'Lucie Garnier', date: '2026-12-02', note: 3, text: 'Bon réseau, discours encore très orienté prestation. À confronter au cas pratique avec Julien.' }],
  }),
  bd('bd-nora', 'Sabrina Kacem', 'Inside sales', 'Swile', 3, 'Welcome to the Jungle', 3, 74, ['Volume d’appels élevé'], ['Cycle de vente court'], 280, '2026-11-20', 'preselection', {
    notes: [{ stage: 'preselection', by: 'Lucie Garnier', date: '2026-11-24', text: 'Profil intéressant, à qualifier par téléphone.' }],
  }),
  bd('bd-lucas', 'Lucas Fournier', 'Business developer', 'Ornikar', 2, 'Indeed', 3, 70, ['Prospection B2B'], ['Peu d’expérience grands comptes'], 140, '2026-11-22', 'preselection'),
  bd('bd-ines', 'Inès Royer', 'Commerciale', 'DHL Freight', 6, 'Cooptation', 4, 77, ['Cooptée par Julien Roux', 'Connaissance fret'], [], 50, '2026-11-28', 'nouveau'),
  bd('bd-samuel', 'Samuel Dupuis', 'Account executive', 'Payfit', 3, 'LinkedIn', 3, 68, ['Vente SaaS'], ['Hors secteur'], 240, '2026-12-01', 'nouveau'),
  bd('bd-emma', 'Elsa Collin', 'Assistante commerciale', 'Kuehne+Nagel', 2, 'Indeed', 2, 52, ['Connaît le secteur'], ['Pas de prospection'], 300, '2026-12-02', 'nouveau'),
  bd('bd-yann', 'Yann Robin', 'Technicien support', 'Sage', 4, 'Indeed', 1, 31, [], ['Profil hors cible'], 180, '2026-11-14', 'refuse', { rejectedKind: 'non_vu' }),
  bd('bd-alice', 'Alice Ferreira', 'Business developer', 'Malt', 3, 'LinkedIn', 3, 66, ['Prospection'], ['Mobilité Paris non confirmée'], 260, '2026-11-13', 'refuse', { rejectedKind: 'vu', notes: [{ stage: 'entretien', by: 'Lucie Garnier', date: '2026-11-20', note: 2, text: 'Souhaite rester à Bordeaux, pas de mobilité possible.' }] }),
];

/** Offres déjà en ligne au début de la démo, chacune avec ses propres candidats (les autres candidats sont ceux du scénario de Leïla). */
export const SEEDED_JOBS = ['job-bd', 'job-data'];
const dd = (id: string, name: string, current: string, company: string, years: number, source: Candidate['source'], stars: number, match: number, reasons: string[], gaps: string[], hue: number, appliedAt: string, stage: string, extra: Partial<Candidate> = {}): Candidate =>
  ({ id, name, current, company, location: 'Lyon', years, source, stars, match, reasons, gaps, stage, hue, appliedAt, jobId: 'job-data', ...extra });
/** Offre Data analyst : vivier volontairement maigre, pour l'alerte d’Orla au recruteur. */
export const SEED_DATA_CANDIDATES: Candidate[] = [
  dd('da-romane', 'Romane Vidal', 'Data analyst', 'Cdiscount', 3, 'LinkedIn', 4, 83, ['SQL, dbt et Looker', 'Analyses d’usage produit'], [], 25, '2026-11-18', 'entretien', { notes: [{ stage: 'entretien', by: 'Lucie Garnier', date: '2026-11-27', note: 4, text: 'Solide techniquement, curieuse du métier. À présenter à Léa.' }] }),
  dd('da-kevin', 'Kévin Morin', 'Contrôleur de gestion', 'Seb', 4, 'Indeed', 2, 48, ['Excel avancé'], ['Pas de SQL', 'Pas de produit'], 210, '2026-11-21', 'preselection'),
  dd('da-julie', 'Julie Bertin', 'Business analyst junior', 'Alten', 1, 'Welcome to the Jungle', 2, 51, ['Power BI'], ['1 an d’expérience'], 300, '2026-11-30', 'nouveau'),
];

/** Vivier Orféo : anciens candidats qui ont accepté d'être recontactés (accord RGPD de 2 ans), et collaborateurs en mobilité interne.
 *  Ils sont déjà dans la base : leur nom ouvre le CV, sans lien LinkedIn. */
export const POOL_CANDIDATES: Candidate[] = [
  { id: 'viv-hugo', name: 'Hugo Marchand', current: 'Product owner', company: 'Kerlog Systèmes', location: 'Lyon', years: 5, source: 'Welcome to the Jungle', stars: 4, match: 84, reasons: ['Logiciel d’entrepôt, 5 ans de produit', 'Basé à Lyon'], gaps: ['Pas encore de management'], stage: 'vivier', hue: 45, appliedAt: '2025-09-18',
    pool: { kind: 'vivier', job: 'Product manager', date: '2025-09-18', outcome: 'finaliste, le poste a été pourvu en interne', until: '2027-09-18' } },
  { id: 'viv-sarah', name: 'Sarah Lemoine', current: 'Cheffe de projet produit', company: 'Brevia Software', location: 'Lyon', years: 4, source: 'Cooptation', stars: 4, match: 79, reasons: ['SaaS B2B, discovery client', 'Recommandée par l’équipe Produit'], gaps: ['Découvre le transport'], stage: 'vivier', hue: 340, appliedAt: '2026-03-02',
    pool: { kind: 'vivier', job: 'Chef de projet produit', date: '2026-03-02', outcome: 'entretien final, a préféré une contre-offre de son employeur', until: '2028-03-02' } },
  { id: 'viv-adrien', name: 'Adrien Caron', current: 'Data analyst', company: 'Ardelis', location: 'Lyon', years: 3, source: 'Indeed', stars: 4, match: 80, reasons: ['Analyses d’usage d’une app B2B', 'Basé à Lyon'], gaps: ['Peu de dbt'], stage: 'vivier', hue: 30, appliedAt: '2025-11-20',
    pool: { kind: 'vivier', job: 'Data analyst', date: '2025-11-20', outcome: 'profil apprécié, il lui manquait un an d’expérience', until: '2027-11-20' } },
  { id: 'int-manon', name: 'Manon Lefèvre', current: 'Analyste BI', company: 'Orféo', location: 'Lyon', years: 4, source: 'Approche directe', stars: 4, match: 82, reasons: ['SQL et Looker au quotidien', 'Connaît nos données clients'], gaps: ['Pas encore d’analyse produit'], stage: 'vivier', hue: 140, appliedAt: '2022-09-05',
    pool: { kind: 'interne', job: 'Analyste BI, équipe Finance', date: '2022-09-05', outcome: 'a demandé à rejoindre le Produit lors de son entretien annuel' } },
];

/** Profil vu dans LinkedIn Recruiter (intégration Recruiter System Connect, simulée). Profils fictifs : rien ne s'ouvre sur linkedin.com. */
export interface LiProfile { slug: string; headline: string; location: string; exp: string[]; skills: string[]; years: number; match: number; open?: boolean }
export type SuggestOrigin = 'vivier' | 'interne' | 'linkedin';
export interface Suggestion { id: string; name: string; title: string; company: string; why: string; hue: number; origin: SuggestOrigin; candId?: string; li?: LiProfile }
const li = (id: string, name: string, title: string, company: string, why: string, hue: number, p: LiProfile): Suggestion => ({ id, name, title, company, why, hue, origin: 'linkedin', li: p });
const pool = (id: string, why: string): Suggestion => { const c = POOL_CANDIDATES.find(x => x.id === id)!; return { id, name: c.name, title: c.current, company: c.company, why, hue: c.hue, origin: c.pool!.kind, candId: id }; };

export const LINKEDIN_SUGGESTIONS: Suggestion[] = [
  li('li-1', 'Mathilde Vasseur', 'Senior product manager', 'Upply', 'Fret et transport, 6 ans de produit, basée à Lyon', 15, { slug: 'mathilde-vasseur-demo', years: 6, match: 86, headline: 'Senior product manager, fret et transport', location: 'Lyon, Auvergne-Rhône-Alpes', exp: ['Senior product manager, Upply, depuis 2023', 'Product manager, Transalys, 2020 à 2023', 'Business analyst, Novacap Conseil, 2018 à 2020'], skills: ['Discovery', 'API', 'Transport routier'], open: true }),
  li('li-2', 'Olivier Ngata', 'Product owner', 'Stuart', 'Livraison urbaine, pilotage d’API partenaires', 200, { slug: 'olivier-ngata-demo', years: 5, match: 78, headline: 'Product owner, plateforme partenaires', location: 'Paris, Île-de-France', exp: ['Product owner, Stuart, depuis 2022', 'Chef de projet digital, Sylvane Retail, 2019 à 2022'], skills: ['API', 'Scrum', 'Logistique urbaine'] }),
  li('li-3', 'Claire Dumas', 'Product manager', 'Hardis Group', 'WMS, connaît les entrepôts de nos clients', 320, { slug: 'claire-dumas-demo', years: 7, match: 82, headline: 'Product manager WMS', location: 'Grenoble, Auvergne-Rhône-Alpes', exp: ['Product manager, Hardis Group, depuis 2021', 'Consultante supply chain, Kerlog Systèmes, 2017 à 2021'], skills: ['WMS', 'Entrepôt', 'Roadmap'], open: true }),
  li('li-4', 'Rayan Toumi', 'Lead PM', 'Everoad', 'Marketplace transport, expérience de scale', 95, { slug: 'rayan-toumi-demo', years: 8, match: 80, headline: 'Lead product manager, marketplace transport', location: 'Lyon, Auvergne-Rhône-Alpes', exp: ['Lead PM, Everoad, depuis 2022', 'Product manager, Brevia Software, 2018 à 2022'], skills: ['Marketplace', 'Pricing', 'Management'] }),
];
/** Profils suggérés par annonce : d'abord le vivier Orféo et la mobilité interne, puis LinkedIn Recruiter. */
export const SUGGESTIONS: Record<string, Suggestion[]> = {
  default: [pool('viv-hugo', 'Finaliste en 2025 sur un poste proche, logiciel d’entrepôt'), pool('viv-sarah', 'Entretien final en mars, cooptée par l’équipe Produit'), ...LINKEDIN_SUGGESTIONS],
  'job-data': [
    pool('int-manon', 'Mobilité interne : SQL et Looker au quotidien, a demandé à rejoindre le Produit lors de son entretien'),
    pool('viv-adrien', 'Candidat en 2025, analyses d’usage d’une app B2B, basé à Lyon'),
    li('li-5', 'Sofia Mendes', 'Product analyst', 'Cegid', 'SaaS B2B lyonnais, tableaux de bord produit, 4 ans', 250, { slug: 'sofia-mendes-demo', years: 4, match: 81, headline: 'Product analyst, SaaS B2B', location: 'Lyon, Auvergne-Rhône-Alpes', exp: ['Product analyst, Cegid, depuis 2022', 'Data analyst junior, Ardelis, 2021 à 2022'], skills: ['SQL', 'Amplitude', 'Looker'], open: true }),
    li('li-6', 'Bastien Huet', 'Data analyst', 'Kardinal', 'Données de tournées et de livraisons, connaît nos clients', 190, { slug: 'bastien-huet-demo', years: 5, match: 77, headline: 'Data analyst, optimisation de tournées', location: 'Lyon, Auvergne-Rhône-Alpes', exp: ['Data analyst, Kardinal, depuis 2023', 'Analyste transport, Transalys, 2020 à 2023'], skills: ['Python', 'SQL', 'Transport'] }),
  ],
};
export const suggestionsFor = (jobId: string) => SUGGESTIONS[jobId] ?? SUGGESTIONS.default;

/** Champ de la fiche d'entretien : masquable sans être supprimé ; une liste propose des choix fermés. */
export type InterviewField = { id: string; label: string; type: 'texte' | 'note' | 'nombre' | 'liste'; on?: boolean; options?: string[] };
/** Remplaçant proposé par Orla pour les prétentions salariales. */
export const FOURCHETTE_FIELD: InterviewField = { id: 'fourchette', label: 'À l’aise avec la fourchette proposée', type: 'liste', options: ['Oui', 'Plutôt oui, à préciser', 'Non'] };

export const DEFAULT_CONFIG = {
  ceoGradeThreshold: 'G10',
  /** Suggestions proactives d'Orla : types affichés, masquables par l'utilisateur, ou proposés par Orla en attente (voir nudges.ts). */
  nudges: JSON.parse(JSON.stringify(DEFAULT_NUDGES)) as NudgesCfg,
  /** Ton commun des mails proposés par Orla et modèles modifiés par l'Admin HRIS (voir mailTone.ts). */
  tone: { ...DEFAULT_TONE } as ToneCfg,
  mailTpls: {} as Record<string, { subject?: string; body?: string }>,
  /** Candidats ajoutés par les recruteurs : délai de réponse à la demande d'accord, relance, durée de conservation, suppression automatique. */
  cands: { consentDays: 30, reminderDays: 7, keepMonths: 24, autoDelete: true },
  purge: DEFAULT_PURGE as PurgeCfg,
  /** Connexion par population, espace d'arrivée, identifiant unique et contrôle des doublons (voir access.ts). */
  access: JSON.parse(JSON.stringify(DEFAULT_ACCESS)) as AccessCfg,
  moves: DEFAULT_MOVES as MoveCfg,
  retro: DEFAULT_RETRO as RetroCfg,
  /** Tranches de positionnement marché (% de la médiane), réglées par l'Admin HRIS. */
  marketBands: [80, 90, 100, 110, 120],
  /** Cooptation : ouverte aux collaborateurs, prime après la période d'essai, profil transmis au recruteur après l'accord du candidat. */
  referral: { on: true, bonus: 1000, afterTrial: true, waitConsent: true },
  /** Repère sur les champs du dossier modifiés depuis moins de N jours (0 : désactivé). */
  fieldMarkDays: 90,
  /** Reconnaissance : kudos, badges de compétence, rythme d'apprentissage, notifications (voir gamifConfig.ts). */
  gamif: JSON.parse(JSON.stringify(DEFAULT_GAMIF)) as GamifCfg,
  /** Page d'accueil : liens utiles et anniversaires affichés par rôle (Administration > Général > Page d'accueil). */
  home: JSON.parse(JSON.stringify(DEFAULT_HOME)) as HomeCfg,
  /** Plateforme ouverte : clés d'API et webhooks (Administration > Intégrations). */
  api: JSON.parse(JSON.stringify(DEFAULT_API)) as ApiCfg,
  /** Support produit et boîte à idées (Administration > Général > Idées et support). */
  ideas: JSON.parse(JSON.stringify(DEFAULT_IDEAS)) as IdeasCfg,
  /** 1:1 préparés et résumés par Orla (veille du 5 déc. 2026). */
  oneOnOne: { on: true, freq: 'mensuel' as 'hebdo' | 'bimensuel' | 'mensuel', share: true, actionsHome: true },
  /** Brouillon de revue appuyé sur des faits : sources utilisées. */
  evidenceDraft: { on: true, objectives: true, kudos: true, feedback: true, oneOnOne: true },
  /** Contrôle d'impact avant d'appliquer une réorganisation. */
  impactCheck: { on: true, span: 8, block: false },
  /** Plan d'effectifs en scénarios : coefficient de charges et mois moyen d'arrivée. */
  workforcePlan: { on: true, loaded: 1.45, hireMonth: 6 },
  /** Serveur MCP : Orla dans les assistants IA de l'entreprise. */
  mcp: { on: true, clients: { claude: true, chatgpt: true, copilot: false } as Record<string, boolean>, write: true },
  /** Veille du 6 déc. 2026 : simplifications (profil en onglets, chronologie unique du périmètre, choix rapide du type d'absence). */
  simple6: { profileTabs: 'mobile' as 'mobile' | 'partout' | 'jamais', scopeTimeline: true, absenceQuick: true },
  /** Rubrique « Pour toi » de la liste À faire : tout afficher, laisser chacun choisir, ou seulement l'obligatoire (6 déc. 2026). */
  todoMust: { roles: { manager: 'choix', collab: 'tout', hrbp: 'tout', drh: 'tout', rh: 'tout', recruteur: 'tout', ceo: 'tout' } as Record<string, 'tout' | 'choix' | 'obligatoire'>, soonDays: 90 },
  /** Questions récurrentes : Orla rejoue une question au rythme choisi. */
  recurring: { on: true, channels: { orla: true, mail: true, slack: false, teams: false } as Record<string, boolean>, max: 5 },
  /** Répétition d'un entretien difficile, Orla joue le collaborateur. */
  rehearsal: { on: true, scenarios: { promo: true, perf: true, feedback: true, reorg: true } as Record<string, boolean> },
  /** Preuves de travail venant des outils (consentement de chaque collaborateur). */
  workEvidence: { on: true, tools: { jira: true, notion: true, slack: true, github: false } as Record<string, boolean> },
  /** Titres de séjour et droit au travail : alertes avant expiration, par pays. */
  rightToWork: { on: true, days: { FR: [90, 60, 30], UK: [90, 60, 30] } as Record<string, number[]>, manager: true },
  /** Veille légale reliée au paramétrage. */
  legalWatch: { on: true, countries: { FR: true, UK: true } as Record<string, boolean>, themes: { absences: true, paie: true, contrats: true, temps: true } as Record<string, boolean> },
  /** Candidature en conversation sur le site carrière. */
  chatApply: { on: true, cvRequired: false },
  /** Espace carrière : un site par marque, contenus, filtres, carte optionnelle, pages réservées aux collaborateurs (6 déc. 2026). */
  careers: DEFAULT_CAREERS as CareersCfg,
  /** Relance des validations en attente depuis plus de N jours (option de l'administration). */
  staleApprovals: { on: true, days: 5 },
  /** Objectifs individuels reliés aux priorités de l'entreprise (option de l'administration). */
  objLink: { on: true, goals: [
    { id: 'g-croissance', title: 'Gagner 30 % de nouveaux clients en Europe', scope: 'global' },
    { id: 'g-produit', title: 'Faire de la planification le module le plus utilisé', scope: 'global' },
    { id: 'g-fiabilite', title: 'Zéro incident majeur en production', scope: 'global' },
    { id: 'g-equipe', title: 'Faire grandir les équipes et les talents internes', scope: 'global' },
    { id: 'g-fr-1', title: 'Devenir le logiciel de référence des transporteurs régionaux français', scope: 'FR' },
    { id: 'g-fr-2', title: 'Obtenir la certification ISO 27001 en France', scope: 'FR' },
    { id: 'g-uk-1', title: 'Atteindre 2 M£ de revenus récurrents au Royaume-Uni', scope: 'UK' },
    { id: 'g-uk-2', title: 'Ouvrir le support client local à Londres', scope: 'UK' },
  ] as { id: string; title: string; scope?: 'global' | 'FR' | 'UK' }[] },
  /** Objectifs d'équipe en cascade, visibilité publique ou privée, profil public, organigramme des objectifs. */
  objCascade: { on: true, publicAllowed: true, defaultVis: 'prive' as 'prive' | 'public', onProfile: true, orgView: true, hrSeesPrivate: true },
  /** Identité visuelle par entité (palette, fond d'accueil). Vide : valeurs par défaut de brand.ts. */
  brand: {} as Record<string, { palette: string; bg: string; img?: string }>,
  absTypes: ABS_TYPES.map(t => ({ ...t })) as AbsType[],
  surveyHot: [...SURVEY_HOT], surveyCold: [...SURVEY_COLD], surveyColdMgr: [...SURVEY_COLD_MGR],
  surveyColdMonths: 3, surveyHotDays: 1,
  welcomeDelayDays: 1,
  infoRequestDaysBefore: 30,
  managerBriefDaysBefore: 30,
  itListDaysBefore: 30,
  surveyDaysAfter: 90,
  birthdayNotif: true,
  interviewFields: [
    { id: 'forces', label: 'Points forts', type: 'texte' },
    { id: 'attention', label: "Points d'attention", type: 'texte' },
    { id: 'note', label: 'Note globale', type: 'note' },
    { id: 'remu_actuelle', label: 'Rémunération fixe actuelle (k€ brut annuel)', type: 'nombre' },
    { id: 'variable_actuel', label: 'Variable actuel (% du fixe)', type: 'nombre' },
    { id: 'employeur', label: "Type d'employeur actuel", type: 'texte' },
    { id: 'pretentions', label: 'Prétentions salariales (k€ brut annuel)', type: 'nombre' },
    { id: 'objectif', label: 'Objectif à long terme', type: 'texte' },
  ] as InterviewField[],
  managerChecklist: [
    'Préparer le planning de la première semaine',
    'Désigner un buddy dans l’équipe',
    'Valider la commande de matériel avec l’IT',
    "Organiser un moment d'accueil avec l'équipe",
    'Planifier le point de fin de période d’essai',
    'Fixer 3 objectifs pour les 90 premiers jours',
  ],
  surveyQuestions: [
    { q: 'Comment évalues-tu ton accueil le premier jour ?', type: 'note' },
    { q: 'As-tu eu le matériel et les accès nécessaires dès le premier jour ?', type: 'choix', options: ['Oui', 'En partie', 'Non'] },
    { q: 'Ton rôle correspond-il à ce qui t’a été présenté en entretien ?', type: 'note' },
    { q: 'Te sens-tu intégrée dans ton équipe ?', type: 'note' },
    { q: 'Qu’est-ce qui aurait pu rendre tes trois premiers mois plus simples ?', type: 'texte' },
  ] as { q: string; type: 'note' | 'choix' | 'texte'; options?: string[] }[],
  /** Checklists d'onboarding par acteur, en plus de celle du manager. */
  onbChecklists: {
    rh: ['Créer le dossier et le contrat', 'Déclaration préalable à l’embauche', 'Affiliation mutuelle et prévoyance', 'Planifier l’entretien de fin de période d’essai'],
    it: ['Commander l’ordinateur', 'Créer le compte Microsoft 365', 'Ouvrir les accès métier demandés par le manager', 'Préparer le badge'],
    collab: ['Compléter mes informations personnelles', 'Signer ma promesse d’embauche', 'Suivre les e-learnings du premier jour', 'Envoyer mon rapport d’étonnement à 1 mois', 'Répondre au questionnaire à 3 mois'],
  } as Record<'rh' | 'it' | 'collab', string[]>,
  /** Plans d'onboarding et d'offboarding : actions typées, placées par rapport à la date pivot (arrivée ou dernier jour). */
  journeyPlans: {
    onboarding: [
      { id: 'on1', title: 'Compléter mes informations personnelles', type: 'formulaire', offset: -30, owner: 'collab', informed: ['rh'], fields: ['Adresse postale', 'IBAN', 'Contact d’urgence', 'Numéro de sécurité sociale', 'Pièce d’identité'] },
      { id: 'on2', title: 'Signer ma promesse d’embauche', type: 'document', offset: -30, owner: 'collab', informed: ['rh', 'manager'] },
      { id: 'on3', title: 'Créer le dossier et le contrat', type: 'tache', offset: -25, owner: 'rh', informed: [] },
      { id: 'on4', title: 'Déclaration préalable à l’embauche', type: 'tache', offset: -21, owner: 'rh', informed: [] },
      { id: 'on5', title: 'Valider la commande de matériel avec l’IT', type: 'tache', offset: -15, owner: 'manager', informed: ['it'] },
      { id: 'on6', title: 'Commander l’ordinateur', type: 'tache', offset: -15, owner: 'it', informed: ['manager'] },
      { id: 'on7', title: 'Préparer le planning de la première semaine', type: 'tache', offset: -10, owner: 'manager', informed: ['hrbp'] },
      { id: 'on8', title: 'Désigner un buddy dans l’équipe', type: 'tache', offset: -10, owner: 'manager', informed: ['hrbp'] },
      { id: 'on9', title: 'Créer le compte Microsoft 365', type: 'tache', offset: -5, owner: 'it', informed: [] },
      { id: 'on10', title: 'Ouvrir les accès métier demandés par le manager', type: 'tache', offset: -5, owner: 'it', informed: ['manager'] },
      { id: 'on11', title: 'Préparer le badge', type: 'tache', offset: -3, owner: 'it', informed: [] },
      { id: 'on12', title: "Organiser un moment d'accueil avec l'équipe", type: 'evenement', offset: 0, owner: 'manager', informed: ['collab'], duration: 60 },
      { id: 'on13', title: 'Suivre les e-learnings du premier jour', type: 'formation', offset: 0, owner: 'collab', informed: ['rh'], course: 'Sécurité, RGPD et outils Orféo · 45 min' },
      { id: 'on14', title: 'Affiliation mutuelle et prévoyance', type: 'tache', offset: 7, owner: 'rh', informed: [] },
      { id: 'on15', title: 'Fixer 3 objectifs pour les 90 premiers jours', type: 'tache', offset: 15, owner: 'manager', informed: ['collab', 'hrbp'] },
      { id: 'on16', title: 'Envoyer mon rapport d’étonnement à 1 mois', type: 'formulaire', offset: 30, owner: 'collab', informed: ['manager', 'hrbp'], fields: [] },
      { id: 'on17', title: 'Planifier l’entretien de fin de période d’essai', type: 'tache', offset: 50, owner: 'rh', informed: ['hrbp'] },
      { id: 'on18', title: 'Planifier le point de fin de période d’essai', type: 'evenement', offset: 60, owner: 'manager', informed: ['hrbp', 'collab'], duration: 30 },
      { id: 'on19', title: 'Répondre au questionnaire à 3 mois', type: 'formulaire', offset: 90, owner: 'collab', informed: ['hrbp'], fields: [] },
    ],
    offboarding: [
      { id: 'off1', title: 'Valider la date de départ et préparer le solde de tout compte', type: 'tache', offset: -30, owner: 'rh', informed: ['hrbp'] },
      { id: 'off2', title: 'Organiser la passation des dossiers', type: 'tache', offset: -21, owner: 'manager', informed: ['collab'] },
      { id: 'off3', title: 'Répondre au questionnaire de départ', type: 'formulaire', offset: -14, owner: 'collab', informed: ['hrbp'], fields: [] },
      { id: 'off4', title: 'Entretien de sortie', type: 'evenement', offset: -7, owner: 'hrbp', informed: ['manager'], duration: 45 },
      { id: 'off5', title: 'Annoncer le départ à l’équipe', type: 'tache', offset: -5, owner: 'manager', informed: ['hrbp'] },
      { id: 'off6', title: 'Mettre à jour mes coordonnées personnelles', type: 'formulaire', offset: -3, owner: 'collab', informed: ['rh'], fields: ['Adresse postale', 'E-mail personnel'] },
      { id: 'off7', title: 'Pot de départ', type: 'evenement', offset: -1, owner: 'manager', informed: ['collab'], duration: 60 },
      { id: 'off8', title: 'Restituer l’ordinateur et le badge', type: 'tache', offset: 0, owner: 'collab', informed: ['it'] },
      { id: 'off9', title: 'Fermer les comptes et les accès', type: 'tache', offset: 0, owner: 'it', informed: ['manager'] },
      { id: 'off10', title: 'Envoyer les documents de fin de contrat', type: 'document', offset: 1, owner: 'rh', informed: ['collab'] },
      { id: 'off11', title: 'Proposer de rejoindre le réseau des anciens', type: 'mail', offset: 30, owner: 'rh', informed: [] },
    ],
  } as Record<'onboarding' | 'offboarding', JAction[]>,
  /** Circuits de validation, façon « flows » : étapes ordonnées et conditions. */
  flows: [
    { id: 'position', name: 'Création de position', on: true, steps: [{ who: 'DRH', cond: '' }, { who: 'CEO', cond: 'Grade G10 et plus' }], byEntity: { 'Orféo UK Ltd': [{ who: 'Groupe : Validation Royaume-Uni', cond: '' }, { who: 'CEO', cond: 'Grade G10 et plus' }] } },
    { id: 'offre', name: 'Offre d’embauche', on: true, steps: [{ who: 'Groupe : Comité recrutement', cond: 'Fixe au-dessus de la bande' }, { who: 'Hiring manager', cond: '' }], byEntity: { 'Orféo UK Ltd': [{ who: 'Groupe : Validation Royaume-Uni', cond: '' }, { who: 'Hiring manager', cond: '' }] } },
    { id: 'absence', name: 'Demande d’absence', on: true, steps: [{ who: 'Manager', cond: '' }, { who: 'HRBP', cond: 'Plus de 10 jours ouvrés' }] },
    { id: 'augmentation', name: 'Augmentation hors campagne', on: true, steps: [{ who: 'Manager N+2', cond: '' }, { who: 'HRBP', cond: '' }, { who: 'Responsable C&B', cond: '' }, { who: 'DRH', cond: 'Plus de 8 %' }] },
    { id: 'mobilite', name: 'Mobilité interne', on: false, steps: [{ who: 'Manager actuel', cond: '' }, { who: 'Nouveau manager', cond: '' }, { who: 'HRBP', cond: '' }] },
  ] as { id: string; name: string; on: boolean; steps: { who: string; cond: string }[]; byEntity?: Record<string, { who: string; cond: string }[]> }[],
  /** Groupes de validateurs, réutilisables dans tous les circuits (« Groupe : nom » dans une étape). Règle : un membre suffit, ou tous. */
  approverGroups: [
    { id: 'g-reco', name: 'Comité recrutement', members: ['Hélène Marchal', 'Camille Laurent', 'Nadia Ferrand'], rule: 'un' },
    { id: 'g-codir', name: 'Comité de direction', members: ['Thomas Bernard', 'Hélène Marchal', 'Claire Moreau', 'Julien Roux'], rule: 'tous' },
    { id: 'g-uk', name: 'Validation Royaume-Uni', members: ['Julien Roux', 'Nadia Ferrand'], rule: 'un' },
  ] as { id: string; name: string; members: string[]; rule: 'un' | 'tous' }[],
  /** Agenda connecté utilisé pour les invitations proposées par Orla. */
  calendar: 'outlook' as 'outlook' | 'google',
  /** Actions proposées aux RH sur les événements de leur périmètre : remontée dans « À traiter », type d'action et modèles. */
  hrActions: [
    { kind: 'contrat', on: true, label: 'Préparer la décision avec {manager}', type: 'meeting', with: 'manager', before: 5, duration: 30, title: 'Décision CDI : {personne}',
      body: "Bonjour {prenom_manager},\n\nLe CDD de {personne} se termine le {date}. Je te propose 30 minutes pour préparer la décision : bilan de la période, souhait de {prenom}, budget de la position.\n\n{signataire}" },
    { kind: 'depart', on: true, label: 'Planifier l’entretien de sortie', type: 'meeting', with: 'person', before: 7, duration: 45, title: 'Entretien de sortie : {personne}',
      body: "Bonjour {prenom},\n\nAvant ton départ le {date}, je te propose un entretien de sortie de 45 minutes. C'est l'occasion de nous dire ce qui a bien fonctionné et ce que nous pouvons améliorer. Tes réponses restent confidentielles.\n\n{signataire}" },
    { kind: 'essai', on: true, label: 'Confirmer avec {manager}', type: 'choice', with: 'manager', before: 10, duration: 20, title: 'Fin de période d’essai : {personne}',
      body: "Bonjour {prenom_manager},\n\nLa période d'essai de {personne} se termine le {date}. Peux-tu me confirmer ta décision (confirmation ou renouvellement) d'ici la fin de semaine ? Je prépare ensuite le courrier.\n\n{signataire}" },
    { kind: 'arrivee', on: true, label: 'Suivre la checklist de {manager}', type: 'checklist', with: 'manager', before: 10, duration: 15, title: 'Arrivée de {personne}',
      body: "Bonjour {prenom_manager},\n\n{personne} arrive le {date}. Il reste des actions dans ta checklist d'accueil : {reste}. Peux-tu t'en occuper cette semaine ?\n\n{signataire}" },
    { kind: 'retour', on: true, label: 'Préparer l’entretien de reprise', type: 'meeting', with: 'person', before: 0, duration: 30, title: 'Entretien de reprise : {personne}',
      body: "Bonjour {prenom},\n\nBon retour parmi nous ! Je te propose un entretien de reprise de 30 minutes pour faire le point sur ton retour et tes besoins.\n\n{signataire}" },
    { kind: 'demission', on: false, label: 'Proposer un échange à {personne}', type: 'meeting', with: 'person', before: 0, duration: 30, title: 'Échange : {personne}', body: "Bonjour {prenom},\n\nJ'ai appris ta décision. Je te propose un échange pour préparer la suite ensemble.\n\n{signataire}" },
    { kind: 'anciennete', on: false, label: 'Féliciter {personne}', type: 'mail', with: 'person', before: 0, duration: 0, title: 'Joyeux anniversaire chez Orféo !', body: "Bonjour {prenom},\n\nMerci pour ces années chez Orféo !\n\n{signataire}" },
  ] as { kind: string; on: boolean; label: string; type: 'meeting' | 'mail' | 'choice' | 'checklist'; with: 'manager' | 'person'; before: number; duration: number; title: string; body: string }[],
  /** Étapes du pipeline de recrutement. kind fixe le comportement (actions proposées), label reste modifiable. */
  recruitStages: [
    { id: 'nouveau', label: 'Candidats', kind: 'nouveau' },
    { id: 'preselection', label: 'Présélection', kind: 'tri' },
    { id: 'entretien', label: 'Entretien 1 (RH)', kind: 'entretien' },
    { id: 'entretien2', label: 'Entretien 2 (manager)', kind: 'entretien' },
    { id: 'offre', label: 'Offre', kind: 'offre' },
    { id: 'embauche', label: 'Embauche', kind: 'embauche' },
  ] as { id: string; label: string; kind: 'nouveau' | 'tri' | 'entretien' | 'offre' | 'embauche' }[],
  offerLetter: `Paris, le {date}

Objet : proposition d'embauche

Bonjour {prenom},

Nous avons le plaisir de vous proposer de rejoindre Orféo au poste de {poste}, rattaché(e) à {manager}.

Contrat : {contrat}
Rémunération fixe : {salaire} brut annuel
Variable cible : {bonus} % du fixe, selon l'atteinte de vos objectifs
Date d'arrivée : {debut}
Lieu de travail : {lieu}, avec 2 jours de télétravail par semaine

Cette proposition est valable 7 jours. Vous pouvez l'accepter en la signant électroniquement depuis le lien joint.

Nous serions ravis de vous compter parmi nous.

{signataire}
Orféo SAS`,
  offerMail: `Bonjour {prenom},\n\nSuite à nos échanges, j'ai le plaisir de vous adresser notre proposition pour le poste de {poste}. Vous trouverez la lettre d'offre en pièce jointe, à signer en ligne si elle vous convient.\n\nJe reste disponible pour en parler.\n\n{signataire}`,
  jobBoards: [
    { id: 'linkedin', name: 'LinkedIn Jobs', on: true, cost: 'Sponsorisé' },
    { id: 'wttj', name: 'Welcome to the Jungle', on: true, cost: 'Abonnement' },
    { id: 'indeed', name: 'Indeed', on: true, cost: 'Gratuit ou sponsorisé' },
    { id: 'apec', name: 'Apec', on: false, cost: 'Gratuit (cadres France)' },
    { id: 'hellowork', name: 'HelloWork', on: false, cost: 'Payant' },
    { id: 'jobteaser', name: 'JobTeaser', on: false, cost: 'Écoles et stages' },
    { id: 'totaljobs', name: 'Totaljobs', on: false, cost: 'Royaume-Uni' },
  ],
  multiposting: { on: false, partner: 'Talentplug' },
  /** Champs propres à un pays, affichés sur le profil des salariés de ce pays. */
  countryFields: [
    { id: 'nir', country: 'France', label: 'Numéro de sécurité sociale', type: 'texte', required: true, sensitive: true },
    { id: 'mutuelle', country: 'France', label: 'Adhésion mutuelle', type: 'liste', options: 'Adhérent, Dispense', required: true, sensitive: false },
    { id: 'nino', country: 'Royaume-Uni', label: 'National Insurance number', type: 'texte', required: true, sensitive: true },
    { id: 'rtw', country: 'Royaume-Uni', label: 'Right to work vérifié le', type: 'date', required: true, sensitive: false },
    { id: 'pension', country: 'Royaume-Uni', label: 'Workplace pension', type: 'liste', options: 'Enrolled, Opted out', required: true, sensitive: false },
  ] as { id: string; country: string; label: string; type: 'texte' | 'liste' | 'date' | 'nombre'; options?: string; required: boolean; sensitive: boolean }[],
  /** Export paie déposé sur SFTP : colonnes construites à partir des champs du core HR. */
  payrollExport: {
    name: 'Export mensuel paie France',
    host: 'sftp.paie-partenaire.fr', path: '/in/orfeo/', file: 'ORFEO_{AAAAMM}.csv', sep: ';', day: 20, on: true,
    columns: [
      { header: 'MATRICULE', fields: ['matricule'], sep: '', transform: 'aucune' },
      { header: 'NOM_PRENOM', fields: ['nom', 'prenom'], sep: ' ', transform: 'majuscules' },
      { header: 'DATE_ENTREE', fields: ['entree'], sep: '', transform: 'date_jjmmaaaa' },
      { header: 'CONTRAT', fields: ['contrat'], sep: '', transform: 'code_contrat' },
      { header: 'ETABLISSEMENT', fields: ['site'], sep: '', transform: 'code_site' },
      { header: 'SALAIRE_MENSUEL', fields: ['salaire'], sep: '', transform: 'mensuel_2dec' },
    ],
    source: 'actifs', format: 'csv', encoding: 'UTF-8', header: true,
    filters: { country: 'France', exits: true, delta: false, sort: 'matricule' },
    dest: { kind: 'sftp', port: 22, user: 'orfeo_paie', auth: 'cle', pgp: true, pgpKey: 'partenaire-paie-2026.asc', url: 'https://api.paie-partenaire.fr/v2/salaries', authApi: 'oauth', clientId: 'orfeo-vela-prod', tokenUrl: 'https://auth.paie-partenaire.fr/oauth/token' },
    schedule: { freq: 'mensuelle', hour: '06:00', notify: 'equipe-sirh@orfeo.io' },
    precheck: { on: true, block: false },
  } as { name: string; host: string; path: string; file: string; sep: string; day: number; on: boolean; columns: { header: string; fields: string[]; sep: string; transform: string }[];
    source: string; format: string; encoding: string; header: boolean;
    filters: { country: string; exits: boolean; delta: boolean; sort: string };
    dest: { kind: 'sftp' | 'api' | 'mail'; port: number; user: string; auth: 'cle' | 'mdp'; pgp: boolean; pgpKey: string; url: string; authApi: 'oauth' | 'apikey'; clientId: string; tokenUrl: string };
    schedule: { freq: 'unique' | 'quotidienne' | 'hebdomadaire' | 'mensuelle'; hour: string; notify: string };
    /** Contrôle Orla avant chaque envoi (option choisie à la création de l'interface). */
    precheck: { on: boolean; block: boolean } },
  adTemplate: {
    intro: "Orféo édite la plateforme SaaS qui permet à 600 logisticiens européens de planifier, suivre et optimiser leurs livraisons. 340 personnes entre Lyon, Paris, Nantes et Londres.",
    perks: ['Télétravail 2 jours par semaine', 'Mutuelle prise en charge à 100 %', 'Budget formation de 1 500 € par an', 'Tickets restaurant et forfait mobilité durable'],
    process: ['Échange avec Camille, recrutement (30 min)', 'Entretien avec Marc, Head of Product (1 h)', 'Cas pratique et rencontre de l’équipe (2 h)'],
  },
};

export type Config = typeof DEFAULT_CONFIG;
export type JActionType = 'tache' | 'evenement' | 'formation' | 'formulaire' | 'document' | 'mail';
export type JActor = 'collab' | 'manager' | 'hrbp' | 'rh' | 'it' | 'buddy';
/** Action d'un plan d'onboarding ou d'offboarding. offset : jours par rapport à la date pivot (négatif avant). */
export type JAction = { id: string; title: string; type: JActionType; offset: number; owner: JActor; informed: JActor[]; fields?: string[]; course?: string; duration?: number };

export const TODAY = '2026-12-03';
