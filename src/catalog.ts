// Référentiels des modules Absences et Formation (données fictives d'Orféo). Fichier sans dépendance.

// ---------- Absences ----------
export type AbsCat = 'compteur' | 'evenement' | 'teletravail' | 'maladie';
export type AbsValid = 'manager' | 'info' | 'manager_rh';
/** Pièce jointe à la demande : aucune, facultative ou obligatoire (réglage de l'Admin SIRH par type). */
export type AbsAttach = 'non' | 'option' | 'oblig';
export type AbsFile = { name: string; size: number };
export type AbsType = { id: string; country: 'FR' | 'UK'; label: string; cat: AbsCat; perYear?: number; perEvent?: number; validation: AbsValid; half: boolean; attach: AbsAttach; maxPerWeek?: number; note?: string };

export const ABS_TYPES: AbsType[] = [
  { id: 'cp', country: 'FR', label: 'Congés payés', cat: 'compteur', perYear: 25, validation: 'manager', half: true, attach: 'non', note: 'Acquis de juin à mai, à poser avant le 31 mai' },
  { id: 'rtt', country: 'FR', label: 'RTT', cat: 'compteur', perYear: 10, validation: 'manager', half: true, attach: 'non', note: 'Cadres au forfait jours, à poser avant le 31 décembre' },
  { id: 'tt', country: 'FR', label: 'Télétravail', cat: 'teletravail', validation: 'info', half: true, attach: 'non', maxPerWeek: 3, note: 'Jours habituels et ponctuels, déclarés dans Orla' },
  { id: 'dem', country: 'FR', label: 'Congé déménagement', cat: 'evenement', perEvent: 1, validation: 'manager', half: false, attach: 'option', note: 'Une fois par an' },
  { id: 'mar', country: 'FR', label: 'Mariage ou PACS', cat: 'evenement', perEvent: 4, validation: 'manager', half: false, attach: 'option' },
  { id: 'nais', country: 'FR', label: 'Naissance ou adoption', cat: 'evenement', perEvent: 3, validation: 'manager', half: false, attach: 'option', note: 'Plus 25 jours de congé paternité' },
  { id: 'deces', country: 'FR', label: 'Décès d’un proche', cat: 'evenement', perEvent: 3, validation: 'info', half: false, attach: 'option' },
  { id: 'enf', country: 'FR', label: 'Enfant malade', cat: 'evenement', perEvent: 3, validation: 'info', half: true, attach: 'option', note: '3 jours rémunérés par an' },
  { id: 'ss', country: 'FR', label: 'Congé sans solde', cat: 'evenement', validation: 'manager_rh', half: false, attach: 'non' },
  { id: 'mal', country: 'FR', label: 'Arrêt maladie', cat: 'maladie', validation: 'info', half: false, attach: 'oblig', note: 'Arrêt de travail à transmettre sous 48 h' },
  { id: 'al', country: 'UK', label: 'Annual leave', cat: 'compteur', perYear: 25, validation: 'manager', half: true, attach: 'non', note: 'Plus 8 bank holidays' },
  { id: 'wfh', country: 'UK', label: 'Working from home', cat: 'teletravail', validation: 'info', half: true, attach: 'non', maxPerWeek: 3 },
  { id: 'move', country: 'UK', label: 'Moving day', cat: 'evenement', perEvent: 1, validation: 'manager', half: false, attach: 'non' },
  { id: 'comp', country: 'UK', label: 'Compassionate leave', cat: 'evenement', perEvent: 3, validation: 'info', half: false, attach: 'non' },
  { id: 'sick', country: 'UK', label: 'Sickness absence', cat: 'maladie', validation: 'info', half: false, attach: 'option', note: 'Fit note after 7 days' },
];

export const CAT_L: Record<AbsCat, string> = { compteur: 'Avec compteur', evenement: 'Événement, sans compteur', teletravail: 'Télétravail', maladie: 'Maladie' };
export const ATTACH_L: Record<AbsAttach, string> = { non: 'Aucune', option: 'Facultative', oblig: 'Obligatoire' };
export const VALID_L: Record<AbsValid, string> = { manager: 'Validation du manager', info: 'Information du manager, sans validation', manager_rh: 'Manager puis RH' };

// ---------- Formation ----------
export type Format = 'elearning' | 'presentiel' | 'distanciel' | 'parcours' | 'linkedin';
export type Session = { id: string; date: string; time: string; place: string; seats: number; taken: number };
export type Quiz = { q: string; options: string[]; answer: number };
export type Course = {
  id: string; title: string; theme: string; format: Format; duration: string; hue: number; desc: string;
  skills: { name: string; level: string }[]; prereq: string[]; validation: 'aucune' | 'manager' | 'manager_rh';
  mandatory?: boolean; due?: string; status: 'publie' | 'brouillon' | 'relecture'; source?: 'vela' | 'scorm' | 'linkedin'; url?: string; scorm?: string;
  provider: string; trainers: string[]; contributor?: string; img?: string; cost?: string;
  video?: { title: string; length: string }; quiz?: Quiz[]; modules?: string[]; sessions?: Session[];
  rating?: number; learners: number; isNew?: boolean; surveyHot: boolean; surveyCold: ('collab' | 'manager')[];
};
export type EnrollStatus = 'a_faire' | 'en_attente' | 'inscrit' | 'liste' | 'en_cours' | 'termine' | 'annule' | 'refuse';
export type Enroll = { id: string; course: string; who: string; status: EnrollStatus; session?: string; date: string; done?: string; progress?: number; by?: string; req?: string; reason?: string; score?: number; rating?: number };

export const THEMES = ['Management', 'Produit et design', 'Tech et data', 'Sécurité et conformité', 'Efficacité professionnelle', 'Langues', 'Commercial'];
export const FORMAT_L: Record<Format, string> = { elearning: 'E-learning', presentiel: 'Présentiel', distanciel: 'Classe virtuelle', parcours: 'Parcours', linkedin: 'LinkedIn Learning' };
export const ENROLL_L: Record<EnrollStatus, [string, string]> = {
  a_faire: ['À faire', 'warn'], en_attente: ['En attente de validation', 'warn'], inscrit: ['Inscrit', 'info'], liste: ['Liste d’attente', 'warn'],
  en_cours: ['En cours', 'info'], termine: ['Terminée', 'good'], annule: ['Annulée', ''], refuse: ['Refusée', 'bad'],
};

const QUIZ_PHISHING: Quiz[] = [
  { q: 'Un mail du « président » te demande un virement urgent et confidentiel. Que fais-tu ?', options: ['Je fais le virement, c’est urgent', 'Je vérifie par un autre canal et je signale le mail', 'Je réponds pour demander plus de détails'], answer: 1 },
  { q: 'Quel indice doit t’alerter dans un lien ?', options: ['Un nom de domaine légèrement modifié', 'Un lien en bleu', 'Un lien vers l’intranet'], answer: 0 },
  { q: 'Tu as cliqué sur un lien suspect. Première réaction ?', options: ['Ne rien dire', 'Éteindre l’ordinateur une semaine', 'Prévenir l’IT tout de suite via le bouton « Signaler »'], answer: 2 },
];
const QUIZ_RGPD: Quiz[] = [
  { q: 'Peut-on exporter un fichier client sur une clé USB personnelle ?', options: ['Oui, si c’est pour travailler chez soi', 'Non, jamais en dehors des outils Orféo', 'Oui, s’il est chiffré par mot de passe'], answer: 1 },
  { q: 'Combien de temps a-t-on pour notifier une violation de données à la CNIL ?', options: ['72 heures', '15 jours', '1 mois'], answer: 0 },
];
const QUIZ_DISCO: Quiz[] = [
  { q: 'Un transporteur te dit « il me faudrait un bouton export ». Quelle est la meilleure relance ?', options: ['Je note le bouton dans le backlog', 'Que faites-vous du fichier exporté, et la dernière fois, comment ça s’est passé ?', 'Vous le voulez en CSV ou en Excel ?'], answer: 1 },
  { q: 'Combien d’entretiens pour voir un besoin revenir de façon fiable ?', options: ['1 ou 2', '5 à 8 sur un même segment', '50 au minimum'], answer: 1 },
  { q: 'En atelier, comment éviter que la personne la plus gradée oriente tout le groupe ?', options: ['On la laisse parler en premier', 'Chacun écrit ses idées seul avant de les partager', 'On vote à main levée'], answer: 1 },
];
const QUIZ_TIME: Quiz[] = [
  { q: 'Dans la matrice d’Eisenhower, que fais-tu d’une tâche importante mais non urgente ?', options: ['Je la planifie', 'Je la délègue', 'Je l’oublie'], answer: 0 },
  { q: 'Quelle est la bonne durée d’un bloc de concentration ?', options: ['10 minutes', '45 à 90 minutes', 'Toute la journée'], answer: 1 },
];

export const COURSES: Course[] = [
  { id: 'phishing', title: 'Phishing et fraude au président, édition 2026', theme: 'Sécurité et conformité', format: 'elearning', duration: '10 min', hue: 205, mandatory: true, due: '2026-12-31',
    desc: 'Le module obligatoire de l’année, généré par Orla à partir de la politique de sécurité 2026 : reconnaître un phishing, réagir face à une fraude au président, signaler en un clic.',
    skills: [{ name: 'Sécurité de l’information', level: 'Pratique' }], prereq: [], validation: 'aucune', status: 'publie', source: 'vela', provider: 'Interne, IT', trainers: ['Kevin Lambert'],
    video: { title: 'Trois arnaques vues chez nos clients', length: '3 min 40' }, quiz: QUIZ_PHISHING, rating: 4.5, learners: 286, surveyHot: true, surveyCold: [] },
  { id: 'rgpd', title: 'RGPD : les bons réflexes au quotidien', theme: 'Sécurité et conformité', format: 'elearning', duration: '20 min', hue: 225, mandatory: true, due: '2027-03-31',
    desc: 'Données personnelles des clients et des collègues : ce qu’on a le droit de faire, ce qu’on évite, et qui prévenir en cas de doute.',
    skills: [{ name: 'Conformité RGPD', level: 'Découverte' }], prereq: [], validation: 'aucune', status: 'publie', source: 'scorm', scorm: 'rgpd-orfeo-v3.zip', provider: 'Externe, Cabinet Lexalys', trainers: [],
    video: { title: 'Les données personnelles en 4 minutes', length: '4 min 10' }, quiz: QUIZ_RGPD, rating: 4.1, learners: 318, surveyHot: true, surveyCold: [] },
  { id: 'feedback', title: 'Donner un feedback qui fait progresser', theme: 'Management', format: 'distanciel', duration: '3 h', hue: 160,
    desc: 'La méthode Orféo pour un feedback clair, factuel et bienveillant : préparer, formuler, écouter, conclure. Mises en situation en petits groupes.',
    skills: [{ name: 'Feedback', level: 'Pratique' }, { name: 'Communication', level: 'Pratique' }], prereq: [], validation: 'aucune', status: 'publie', provider: 'Interne, RH', trainers: ['Hélène Marchal'],
    sessions: [{ id: 'fb1', date: '2027-01-12', time: '09:30 à 12:30', place: 'Teams', seats: 12, taken: 9 }, { id: 'fb2', date: '2027-02-09', time: '14:00 à 17:00', place: 'Teams', seats: 12, taken: 3 }],
    rating: 4.7, learners: 64, isNew: true, surveyHot: true, surveyCold: ['collab', 'manager'] },
  { id: 'parole', title: 'Prise de parole en public', theme: 'Efficacité professionnelle', format: 'presentiel', duration: '2 jours', hue: 18, cost: '1 200 € HT',
    desc: 'Structurer son message, gérer le trac, capter l’attention en réunion comme sur scène. Exercices filmés et retours individuels.',
    skills: [{ name: 'Communication', level: 'Maîtrise' }], prereq: [], validation: 'manager', status: 'publie', provider: 'Externe, Atelier Voix Claire', trainers: ['Sophie Arnaud, formatrice externe'],
    sessions: [{ id: 'pa1', date: '2027-01-14', time: '09:00 à 17:30', place: 'Lyon, La Sucrière, salle Rhône', seats: 8, taken: 8 }, { id: 'pa2', date: '2027-03-18', time: '09:00 à 17:30', place: 'Paris, bureau du 11e', seats: 8, taken: 5 }],
    rating: 4.8, learners: 41, surveyHot: true, surveyCold: ['collab', 'manager'] },
  { id: 'ideation', title: 'Atelier d’idéation', theme: 'Produit et design', format: 'presentiel', duration: '1 jour', hue: 330, cost: '450 € HT',
    desc: 'Animer un atelier d’idéation avec des clients et des équipes métier : cadrer, faire diverger, converger, prioriser.',
    skills: [{ name: 'Facilitation', level: 'Pratique' }], prereq: ['Avoir déjà participé à un atelier de conception'], validation: 'manager', status: 'publie', provider: 'Externe, Studio Ondine', trainers: ['Camille Brun, designer externe'],
    sessions: [{ id: 'id1', date: '2027-01-20', time: '09:00 à 17:30', place: 'Paris, bureau du 11e', seats: 10, taken: 6 }], rating: 4.4, learners: 23, surveyHot: true, surveyCold: ['collab'] },
  { id: 'data', title: 'Data literacy pour les équipes produit', theme: 'Tech et data', format: 'parcours', duration: '1 h', hue: 260,
    desc: 'Lire un dashboard, poser une bonne question, éviter les pièges classiques. Quatre modules de 15 minutes.',
    skills: [{ name: 'Analyse de données', level: 'Découverte' }], prereq: [], validation: 'aucune', status: 'publie', source: 'vela', provider: 'Interne, Data', trainers: ['Yanis Haddou'],
    modules: ['Lire un dashboard', 'Moyenne, médiane et biais', 'Poser une bonne question aux données', 'Cas pratique : l’adoption du module de suivi'], video: { title: 'Pourquoi la médiane ment moins', length: '5 min' },
    rating: 4.3, learners: 57, surveyHot: true, surveyCold: [] },
  { id: 'manager', title: 'Parcours futurs managers', theme: 'Management', format: 'parcours', duration: '6 modules sur 6 mois', hue: 140, cost: '2 400 € HT',
    desc: 'Préparer son premier rôle de manager : posture, feedback, conduite d’entretien, délégation, gestion des conflits, droit social essentiel.',
    skills: [{ name: 'Management d’équipe', level: 'Pratique' }, { name: 'Feedback', level: 'Maîtrise' }], prereq: ['Être identifié dans la revue des talents'], validation: 'manager_rh', status: 'publie', provider: 'Interne et externe', trainers: ['Hélène Marchal', 'Cabinet Altitude Management'],
    modules: ['Posture de manager', 'Feedback et reconnaissance', 'Conduire un entretien', 'Déléguer', 'Gérer un conflit', 'Droit social essentiel'],
    sessions: [{ id: 'mg1', date: '2027-03-02', time: 'Lancement, 09:30', place: 'Lyon, La Sucrière', seats: 12, taken: 7 }], rating: 4.9, learners: 36, surveyHot: true, surveyCold: ['collab', 'manager'] },
  { id: 'nego', title: 'Négocier avec un client grand compte', theme: 'Commercial', format: 'presentiel', duration: '1 jour', hue: 35, cost: '650 € HT',
    desc: 'Préparer une négociation, défendre la valeur plutôt que le prix, conclure. Jeux de rôle sur des cas Orféo.',
    skills: [{ name: 'Négociation', level: 'Pratique' }], prereq: [], validation: 'manager', status: 'publie', provider: 'Externe, Cap Négo', trainers: ['Bruno Lefort, formateur externe'],
    sessions: [{ id: 'ne1', date: '2027-02-04', time: '09:00 à 17:30', place: 'Paris, bureau du 11e', seats: 10, taken: 4 }], rating: 4.2, learners: 29, surveyHot: true, surveyCold: ['manager'] },
  { id: 'sql', title: 'SQL pour l’analyse', theme: 'Tech et data', format: 'linkedin', duration: '2 h 10', hue: 210,
    desc: 'Cours LinkedIn Learning sélectionné par l’équipe Data : requêtes, jointures, agrégations. La progression remonte automatiquement dans Orla.',
    skills: [{ name: 'SQL', level: 'Pratique' }], prereq: [], validation: 'aucune', status: 'publie', source: 'linkedin', url: 'https://www.linkedin.com/learning/', provider: 'LinkedIn Learning', trainers: [],
    rating: 4.6, learners: 74, surveyHot: false, surveyCold: [] },
  { id: 'temps', title: 'Gérer son temps et ses priorités', theme: 'Efficacité professionnelle', format: 'elearning', duration: '25 min', hue: 50,
    desc: 'Trier l’urgent et l’important, protéger ses plages de concentration, dire non sans fermer la porte.',
    skills: [{ name: 'Organisation', level: 'Pratique' }], prereq: [], validation: 'aucune', status: 'publie', source: 'vela', provider: 'Interne, RH', trainers: ['Inès Haddad'],
    video: { title: 'La journée type d’un product manager', length: '4 min 30' }, quiz: QUIZ_TIME, rating: 4.0, learners: 133, surveyHot: true, surveyCold: [] },
  { id: 'anglais', title: 'Anglais professionnel', theme: 'Langues', format: 'distanciel', duration: '10 séances d’1 h', hue: 0, cost: '900 € HT, éligible CPF',
    desc: 'Cours en petit groupe par niveau, centrés sur les réunions avec l’équipe de Londres et les clients britanniques.',
    skills: [{ name: 'Anglais', level: 'Intermédiaire' }], prereq: ['Test de niveau en ligne'], validation: 'manager_rh', status: 'publie', provider: 'Externe, Lingua Pro', trainers: ['Lingua Pro'],
    sessions: [{ id: 'an1', date: '2027-01-18', time: 'Lundis 12:30', place: 'Teams', seats: 6, taken: 4 }], rating: 4.5, learners: 48, surveyHot: true, surveyCold: ['collab'] },
  { id: 'entretien', title: 'Mener un entretien de découverte client', theme: 'Produit et design', format: 'elearning', duration: '15 min', hue: 280,
    desc: 'Poser des questions ouvertes, faire raconter la dernière fois, animer un atelier où chacun s’exprime. Un test de 3 questions valide les compétences.',
    skills: [{ name: 'Discovery produit', level: 'Avancé' }, { name: 'Animation d’atelier', level: 'Avancé' }], prereq: [], validation: 'aucune', status: 'publie', source: 'vela', provider: 'Interne, Produit', trainers: ['Léa Fontaine'],
    video: { title: 'Trois entretiens chez un transporteur', length: '4 min' }, quiz: QUIZ_DISCO, rating: 4.6, learners: 41, surveyHot: true, surveyCold: [] },
  { id: 'discovery', title: 'Discovery produit avancée', theme: 'Produit et design', format: 'presentiel', duration: '2 jours', hue: 300,
    desc: 'Entretiens clients, cartographie des opportunités, tests de solution. Brouillon en cours de rédaction avec Léa Fontaine.',
    skills: [{ name: 'Discovery produit', level: 'Maîtrise' }], prereq: ['Formation « Discovery produit »'], validation: 'manager', status: 'relecture', provider: 'Interne, Produit', trainers: ['Léa Fontaine'], contributor: 'lea',
    sessions: [], learners: 0, surveyHot: true, surveyCold: ['collab', 'manager'] },
];

export const SEED_ENROLL: Enroll[] = [
  { id: 'e1', course: 'phishing', who: 'louis', status: 'a_faire', date: '2026-12-01', by: 'Obligatoire' },
  { id: 'e2', course: 'rgpd', who: 'louis', status: 'termine', date: '2026-03-02', done: '2026-03-10', score: 100 },
  { id: 'e3', course: 'data', who: 'louis', status: 'en_cours', date: '2026-11-20', progress: 50 },
  { id: 'e4', course: 'ideation', who: 'elise', status: 'en_attente', session: 'id1', date: '2026-12-01', req: 'r4' },
  { id: 'e5', course: 'parole', who: 'sami', status: 'en_attente', session: 'pa2', date: '2026-12-02' },
  { id: 'e6', course: 'feedback', who: 'lea', status: 'inscrit', session: 'fb1', date: '2026-11-25' },
  { id: 'e7', course: 'sql', who: 'hugo', status: 'en_cours', date: '2026-10-14', progress: 70 },
  { id: 'e8', course: 'phishing', who: 'hugo', status: 'termine', date: '2026-12-01', done: '2026-12-02', score: 100 },
  { id: 'e9', course: 'parole', who: 'yanis', status: 'liste', session: 'pa1', date: '2026-11-28' },
  { id: 'e10', course: 'manager', who: 'lea', status: 'inscrit', session: 'mg1', date: '2026-11-10', by: 'Inès Haddad' },
  { id: 'e11', course: 'anglais', who: 'chloe', status: 'inscrit', session: 'an1', date: '2026-11-30' },
  { id: 'e12', course: 'temps', who: 'ines', status: 'termine', date: '2026-06-02', done: '2026-06-02', score: 100 },
  { id: 'e13', course: 'phishing', who: 'marc', status: 'a_faire', date: '2026-12-01', by: 'Obligatoire' },
];

export const SURVEY_HOT = ['La formation a-t-elle répondu à tes attentes ?', 'Le formateur ou le contenu était-il clair ?', 'Recommanderais-tu cette formation à un collègue ?'];
export const SURVEY_COLD = ['Utilises-tu ce que tu as appris dans ton travail ?', 'Quel impact sur ta performance, de 1 à 5 ?'];
export const SURVEY_COLD_MGR = ['Observes-tu une évolution des pratiques depuis la formation ?', 'La formation a-t-elle eu un impact sur les résultats de l’équipe ?'];
