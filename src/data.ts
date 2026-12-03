// Données fictives de l'entreprise Orféo (340 salariés) et du scénario Journeh.

export type Role = 'rh' | 'recruteur' | 'drh' | 'ceo' | 'manager' | 'journeh';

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
  compManagerId: string;
  jobDesc: string;
  status: 'brouillon' | 'validation_drh' | 'validation_ceo' | 'approuvee' | 'pourvue' | 'refusee';
  holderId?: string;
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
  { id: 'pos-005', code: 'POS-0263', title: 'Account executive', jobFamily: 'Ventes', grade: 'G8', dept: 'Sales', costCenter: 'CC-610', location: 'Paris', contract: 'CDI', managerId: 'julien', hrbpId: 'romain', compManagerId: 'julien', jobDesc: '', status: 'approuvee', createdAt: '2026-11-18', approvals: [] },
];

export interface Candidate {
  id: string;
  name: string;
  current: string;
  company: string;
  location: string;
  years: number;
  source: 'LinkedIn' | 'Welcome to the Jungle' | 'Indeed' | 'Approche directe' | 'Cooptation';
  stars: number;
  match: number;
  reasons: string[];
  gaps: string[];
  stage: 'nouveau' | 'entretien' | 'embauche' | 'refuse';
  hue: number;
  interview?: { slot?: string; form?: Record<string, string>; transcript?: string };
  rejectedKind?: 'vu' | 'non_vu';
  appliedAt: string;
}

const c = (id: string, name: string, current: string, company: string, location: string, years: number, source: Candidate['source'], stars: number, match: number, reasons: string[], gaps: string[], hue: number, appliedAt: string): Candidate => ({ id, name, current, company, location, years, source, stars, match, reasons, gaps, stage: 'nouveau', hue, appliedAt });

export const SEED_CANDIDATES: Candidate[] = [
  c('cand-journeh', 'Journeh Karimi', 'Product owner', 'Kardinal (logistique)', 'Lyon', 6, 'LinkedIn', 5, 94, ['6 ans de produit B2B SaaS', 'Optimisation de tournées chez Kardinal', 'SQL et discovery continue'], [], 12, '2026-12-08'),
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

export const LINKEDIN_SUGGESTIONS = [
  { id: 'li-1', name: 'Mathilde Vasseur', title: 'Senior product manager', company: 'Upply', why: 'Fret et transport, 6 ans de produit, basée à Lyon', hue: 15 },
  { id: 'li-2', name: 'Olivier Ngata', title: 'Product owner', company: 'Stuart', why: 'Livraison urbaine, pilotage d’API partenaires', hue: 200 },
  { id: 'li-3', name: 'Claire Dumas', title: 'Product manager', company: 'Hardis Group', why: 'WMS, connaît les entrepôts de nos clients', hue: 320 },
  { id: 'li-4', name: 'Rayan Toumi', title: 'Lead PM', company: 'Everoad', why: 'Marketplace transport, expérience de scale', hue: 95 },
];

export const DEFAULT_CONFIG = {
  ceoGradeThreshold: 'G10',
  welcomeDelayDays: 1,
  infoRequestDaysBefore: 30,
  managerBriefDaysBefore: 30,
  itListDaysBefore: 30,
  surveyDaysAfter: 30,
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
  ] as { id: string; label: string; type: 'texte' | 'note' | 'nombre' | 'liste' }[],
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
    { q: 'Qu’est-ce qui aurait pu rendre ton premier mois plus simple ?', type: 'texte' },
  ] as { q: string; type: 'note' | 'choix' | 'texte'; options?: string[] }[],
  adTemplate: {
    intro: "Orféo édite la plateforme SaaS qui permet à 600 logisticiens européens de planifier, suivre et optimiser leurs livraisons. 340 personnes entre Lyon, Paris, Nantes et Londres.",
    perks: ['Télétravail 2 jours par semaine', 'Mutuelle prise en charge à 100 %', 'Budget formation de 1 500 € par an', 'Tickets restaurant et forfait mobilité durable'],
    process: ['Échange avec Camille, recrutement (30 min)', 'Entretien avec Marc, Head of Product (1 h)', 'Cas pratique et rencontre de l’équipe (2 h)'],
  },
};

export type Config = typeof DEFAULT_CONFIG;

export const TODAY = '2026-12-03';
