// Espace carrière (6 déc. 2026) : un site carrière par marque, administré dans Recrutement > Espace carrière.
// Contenus (texte, image, vidéo), filtres, carte optionnelle, pages réservées aux collaborateurs.
// Ce fichier ne contient que les types, les valeurs par défaut et les offres d'exemple (aucune dépendance au store).

export type T2 = [string, string];
export type Remote = 'site' | 'hybride' | 'full';
export type Country = 'FR' | 'UK';

export interface CBlock { id: string; kind: 'texte' | 'image' | 'video'; title: string; text: string; titleEn?: string; textEn?: string; img?: string; url?: string; tone?: number }
export interface CSite {
  brand: string; on: boolean; domain: string; color: string; tagline: string; taglineEn?: string;
  blocks: CBlock[]; filters: { family: boolean; country: boolean; region: boolean; remote: boolean }; map: boolean;
}
export interface CPage { id: string; title: string; text: string; titleEn?: string; textEn?: string; scope: 'groupe' | string }
export interface CareersCfg { on: boolean; samples: boolean; sites: CSite[]; pages: CPage[] }

/** Villes connues : pays, région et coordonnées pour la carte. */
export const CITIES: Record<string, { country: Country; region: T2; lon: number; lat: number; en?: string }> = {
  Lyon: { country: 'FR', region: ['Auvergne-Rhône-Alpes', 'Auvergne-Rhône-Alpes'], lon: 4.84, lat: 45.76 },
  Paris: { country: 'FR', region: ['Île-de-France', 'Île-de-France'], lon: 2.35, lat: 48.86 },
  Nantes: { country: 'FR', region: ['Pays de la Loire', 'Pays de la Loire'], lon: -1.55, lat: 47.22 },
  Lille: { country: 'FR', region: ['Hauts-de-France', 'Hauts-de-France'], lon: 3.06, lat: 50.63 },
  Bordeaux: { country: 'FR', region: ['Nouvelle-Aquitaine', 'Nouvelle-Aquitaine'], lon: -0.58, lat: 44.84 },
  Marseille: { country: 'FR', region: ['Provence-Alpes-Côte d’Azur', 'Provence-Alpes-Côte d’Azur'], lon: 5.37, lat: 43.3 },
  Londres: { country: 'UK', region: ['Londres', 'London'], lon: -0.13, lat: 51.51, en: 'London' },
  Manchester: { country: 'UK', region: ['Nord-Ouest de l’Angleterre', 'North West England'], lon: -2.24, lat: 53.48 },
  'Édimbourg': { country: 'UK', region: ['Écosse', 'Scotland'], lon: -3.19, lat: 55.95, en: 'Edinburgh' },
};

/** Offre telle que la voient le site carrière et l'espace Offres ouvertes. */
export interface COffer {
  id: string; title: T2; brand: string; family: T2; cities: string[]; remote: Remote; remoteIn?: Country[];
  contract: string; publishedAt: string; internal?: boolean; mission: T2; profil: T2; sample?: boolean;
}

const o = (id: string, title: T2, brand: string, family: T2, cities: string[], remote: Remote, contract: string, publishedAt: string, mission: T2, profil: T2, extra: Partial<COffer> = {}): COffer =>
  ({ id, title, brand, family, cities, remote, contract, publishedAt, mission, profil, sample: true, ...extra });

const F = {
  tech: ['Tech', 'Engineering'] as T2, data: ['Data', 'Data'] as T2, ops: ['Opérations', 'Operations'] as T2, cs: ['Service client', 'Customer success'] as T2,
  mkt: ['Marketing', 'Marketing'] as T2, prod: ['Produit', 'Product'] as T2, sales: ['Ventes', 'Sales'] as T2, fin: ['Finance', 'Finance'] as T2, rh: ['RH', 'HR'] as T2,
};

/** Offres d'exemple (fictives) pour montrer le site à l'échelle : plusieurs lieux, full remote, deux marques. */
export const SAMPLE_OFFERS: COffer[] = [
  o('smp-ops-lille', ['Responsable d’exploitation', 'Operations manager'], 'tramo', F.ops, ['Lille'], 'site', 'CDI', '2026-11-26',
    ['Tu pilotes l’activité du site de Lille : planning des équipes, qualité de service, sécurité et relation avec les chargeurs.', 'You run the Lille site: team planning, service quality, safety and shipper relations.'],
    ['5 ans en exploitation transport ou entrepôt, management d’équipe terrain.', '5 years in transport or warehouse operations, field team management.']),
  o('smp-back', ['Développeur back-end senior', 'Senior back-end developer'], 'orfeo', F.tech, ['Lyon', 'Paris', 'Nantes'], 'hybride', 'CDI', '2026-11-20',
    ['Tu conçois les services de calcul de tournées et l’API ouverte d’Orféo, avec une équipe de six développeurs.', 'You build Orféo’s route planning services and open API, in a team of six developers.'],
    ['5 ans de développement back-end, TypeScript ou Go, goût pour la performance.', '5 years of back-end development, TypeScript or Go, a taste for performance.']),
  o('smp-csm-uk', ['Customer success manager', 'Customer success manager'], 'orfeo', F.cs, ['Londres', 'Manchester'], 'hybride', 'Permanent', '2026-11-05',
    ['Tu accompagnes nos clients britanniques après la signature : déploiement, adoption, renouvellement.', 'You support our UK customers after signature: rollout, adoption, renewal.'],
    ['3 ans en customer success SaaS B2B, idéalement dans la logistique.', '3 years in B2B SaaS customer success, ideally in logistics.']),
  o('smp-data-eng', ['Ingénieur data', 'Data engineer'], 'orfeo', F.data, [], 'full', 'CDI', '2026-11-03',
    ['Tu fiabilises nos flux de données de transport et prépares les jeux de données de l’équipe Produit.', 'You make our transport data pipelines reliable and prepare datasets for the Product team.'],
    ['SQL, Python, un orchestrateur (Airflow ou Dagster). Poste en full remote depuis la France.', 'SQL, Python, an orchestrator (Airflow or Dagster). Fully remote from France.'], { remoteIn: ['FR'] }),
  o('smp-chef-quai', ['Chef d’équipe quai', 'Dock team leader'], 'tramo', F.ops, ['Lyon', 'Bordeaux'], 'site', 'CDI', '2026-10-30',
    ['Tu animes une équipe de 12 personnes sur le quai : réception, préparation, expédition, sécurité.', 'You lead a team of 12 on the dock: receiving, picking, shipping, safety.'],
    ['Expérience de chef d’équipe en logistique, CACES apprécié.', 'Team leader experience in logistics, forklift licence appreciated.']),
  o('smp-pmm', ['Chargé de marketing produit', 'Product marketing manager'], 'orfeo', F.mkt, ['Paris'], 'hybride', 'CDI', '2026-10-28',
    ['Tu fais connaître nos nouveaux modules : positionnement, lancements, contenus pour les ventes.', 'You make our new modules known: positioning, launches, sales content.'],
    ['3 ans en marketing produit B2B.', '3 years in B2B product marketing.']),
  o('smp-design', ['Product designer', 'Product designer'], 'orfeo', F.prod, [], 'full', 'CDI', '2026-10-22',
    ['Tu dessines les parcours de nos utilisateurs terrain, du chauffeur au planificateur.', 'You design the journeys of our field users, from drivers to planners.'],
    ['Portfolio d’applications métier, recherche utilisateur. Full remote en France ou au Royaume-Uni.', 'Portfolio of business apps, user research. Fully remote in France or the UK.'], { remoteIn: ['FR', 'UK'] }),
  o('smp-plan-uk', ['Planificateur transport', 'Transport planner'], 'tramo', F.ops, ['Manchester'], 'site', 'Permanent', '2026-10-20',
    ['Tu construis les plans de transport quotidiens du site de Manchester.', 'You build the daily transport plans for the Manchester site.'],
    ['2 ans en planification transport, à l’aise avec les outils de TMS.', '2 years in transport planning, comfortable with TMS tools.']),
  o('smp-ae-uk', ['Account executive', 'Account executive'], 'orfeo', F.sales, ['Londres'], 'hybride', 'Permanent', '2026-10-15',
    ['Tu signes de nouveaux clients chargeurs au Royaume-Uni.', 'You sign new shipper customers in the UK.'],
    ['3 ans de vente SaaS B2B, cycle long.', '3 years of B2B SaaS sales, long cycles.']),
  o('smp-cdg', ['Contrôleur de gestion', 'Financial controller'], 'orfeo', F.fin, ['Lyon'], 'hybride', 'CDI', '2026-10-10',
    ['Tu suis la performance des business units et prépares le budget avec les managers.', 'You track business unit performance and build the budget with managers.'],
    ['3 ans en contrôle de gestion, Excel avancé.', '3 years in financial control, advanced Excel.']),
  o('smp-mobile', ['Développeur mobile', 'Mobile developer'], 'orfeo', F.tech, [], 'full', 'CDI', '2026-10-08',
    ['Tu fais évoluer l’application des chauffeurs (React Native), utilisée chaque jour par 4 000 personnes.', 'You evolve the driver app (React Native), used daily by 4,000 people.'],
    ['3 ans en développement mobile. Full remote en France ou au Royaume-Uni.', '3 years of mobile development. Fully remote in France or the UK.'], { remoteIn: ['FR', 'UK'] }),
  o('smp-rec', ['Chargé de recrutement', 'Recruiter'], 'orfeo', F.rh, ['Lyon'], 'hybride', 'CDI', '2026-09-30',
    ['Tu recrutes les profils Tech et Produit, en binôme avec Lucie.', 'You hire Tech and Product profiles, alongside Lucie.'],
    ['2 ans en recrutement tech.', '2 years in tech recruiting.'], { internal: true }),
  o('smp-support', ['Ingénieur support', 'Support engineer'], 'orfeo', F.cs, ['Nantes'], 'hybride', 'CDI', '2026-09-25',
    ['Tu résous les incidents complexes de nos clients et remontes les sujets à la tech.', 'You solve complex customer incidents and escalate topics to engineering.'],
    ['2 ans en support applicatif, SQL.', '2 years in application support, SQL.']),
  o('smp-alt-bd', ['Business developer en alternance', 'Business developer apprentice'], 'tramo', F.sales, ['Bordeaux', 'Marseille'], 'site', 'Alternance', '2026-09-18',
    ['Tu prospectes les chargeurs régionaux avec l’équipe commerciale de Tramo.', 'You prospect regional shippers with Tramo’s sales team.'],
    ['École de commerce, rythme 3 jours en entreprise.', 'Business school, 3 days a week at work.']),
];

const blk = (id: string, kind: CBlock['kind'], title: string, titleEn: string, text: string, textEn: string, extra: Partial<CBlock> = {}): CBlock => ({ id, kind, title, titleEn, text, textEn, ...extra });

export const DEFAULT_CAREERS: CareersCfg = {
  on: true, samples: true,
  sites: [
    { brand: 'orfeo', on: true, domain: 'carrieres.orfeo.fr', color: '#0d6e6e', tagline: 'On simplifie le transport de demain. Viens le construire avec nous.', taglineEn: 'We make tomorrow’s transport simpler. Come and build it with us.',
      filters: { family: true, country: true, region: true, remote: true }, map: true,
      blocks: [
        blk('b-culture', 'texte', 'Notre culture', 'Our culture', 'Des équipes courtes, des décisions proches du terrain et du temps pour apprendre. On se dit les choses simplement, on fête les réussites ensemble.', 'Small teams, decisions close to the field and time to learn. We speak plainly and celebrate wins together.'),
        blk('b-photo', 'image', 'La vie chez Orféo', 'Life at Orféo', 'Le séminaire d’équipe à Annecy, septembre 2026.', 'Team offsite in Annecy, September 2026.', { tone: 1 }),
        blk('b-video', 'video', 'Trois minutes avec l’équipe Produit', 'Three minutes with the Product team', 'Marc et son équipe racontent leur quotidien.', 'Marc and his team talk about their day to day.', { url: 'https://video.orfeo.fr/equipe-produit', tone: 2 }),
        blk('b-values', 'texte', 'Nos valeurs', 'Our values', 'Simplicité : on enlève avant d’ajouter.\nExigence bienveillante : on vise haut, on s’aide.\nImpact client : chaque décision part du terrain.', 'Simplicity: we remove before we add.\nKind standards: we aim high and help each other.\nCustomer impact: every decision starts in the field.'),
        blk('b-process', 'texte', 'Notre process de recrutement', 'Our hiring process', '1. Un échange de 30 minutes avec le recrutement.\n2. Un entretien avec ton futur manager.\n3. Une mise en situation courte, jamais un travail gratuit.\n4. Une réponse sous 10 jours ouvrés, à chaque étape.', '1. A 30 minute call with recruiting.\n2. An interview with your future manager.\n3. A short exercise, never free work.\n4. An answer within 10 working days, at every step.'),
      ] },
    { brand: 'tramo', on: true, domain: 'carrieres.tramo.fr', color: '#b4532a', tagline: 'Les métiers du transport, au plus près du terrain.', taglineEn: 'Transport careers, close to the field.',
      filters: { family: true, country: true, region: false, remote: false }, map: false,
      blocks: [
        blk('t-culture', 'texte', 'Chez Tramo', 'At Tramo', 'Des sites à taille humaine, des chefs d’équipe issus du terrain, et des passerelles vers tout le groupe Orféo.', 'Human sized sites, team leaders who come from the field, and pathways across the Orféo group.'),
        blk('t-photo', 'image', 'Nos sites', 'Our sites', 'Le site de Lille au petit matin.', 'The Lille site at dawn.', { tone: 3 }),
        blk('t-process', 'texte', 'Comment on recrute', 'How we hire', '1. Un appel de 20 minutes.\n2. Une visite du site avec ton futur chef d’équipe.\n3. Une réponse sous une semaine.', '1. A 20 minute call.\n2. A site visit with your future team leader.\n3. An answer within a week.'),
      ] },
  ],
  pages: [
    { id: 'p-mob', scope: 'groupe', title: 'La mobilité interne dans le groupe', titleEn: 'Internal mobility across the group',
      text: 'Toutes les offres sont d’abord visibles ici. Après 18 mois dans ton poste, tu peux postuler librement.\nParles-en d’abord avec ton manager : Orla peut caler le point pour toi.\nTa candidature reste confidentielle jusqu’au premier entretien.\nTu gardes ton ancienneté et tes congés.',
      textEn: 'Every job is visible here first. After 18 months in your role, you can apply freely.\nTalk to your manager first: Orla can book the meeting for you.\nYour application stays confidential until the first interview.\nYou keep your seniority and your leave.' },
    { id: 'p-cross', scope: 'groupe', title: 'Passer d’Orféo à Tramo, et inversement', titleEn: 'Moving between Orféo and Tramo',
      text: 'Un changement de marque est une mobilité interne comme une autre : même process, pas de nouvelle période d’essai, accompagnement par ton HRBP.',
      textEn: 'A change of brand is an internal move like any other: same process, no new probation period, support from your HRBP.' },
    { id: 'p-tramo', scope: 'tramo', title: 'Évoluer chez Tramo : les passerelles terrain', titleEn: 'Growing at Tramo: field pathways',
      text: 'Préparateur, chef d’équipe, responsable de site : chaque étape a sa formation de 3 jours, financée par Tramo.',
      textEn: 'Picker, team leader, site manager: each step comes with a 3 day course paid by Tramo.' },
  ],
};
