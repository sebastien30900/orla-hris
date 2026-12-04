// Données fictives de l'équipe de Marc Dubois (Produit) et quelques collègues d'autres équipes.
import { PEOPLE, TODAY } from './data';

export type Mini = { id: string; name: string; title: string; dept: string; location: string; hue: number; managerId?: string; birth?: string; hireDate?: string; exitDate?: string; away?: { label: string; from: string; to: string } };

export const COLLEAGUES: Mini[] = [
  { id: 'paul', name: 'Paul Mercier', title: 'Product Owner', dept: 'Produit', location: 'Lyon', hue: 40, managerId: 'lea', birth: '12-15', hireDate: '2025-12-08' },
  { id: 'elise', name: 'Élise Morel', title: 'UX researcher', dept: 'Produit', location: 'Nantes', hue: 320, managerId: 'marc', birth: '06-02', hireDate: '2024-01-15' },
  { id: 'yanis', name: 'Yanis Haddou', title: 'Data analyst produit', dept: 'Produit', location: 'Lyon', hue: 200, managerId: 'lea', birth: '12-11', hireDate: '2022-12-05' },
  { id: 'chloe', name: 'Chloé Garnier', title: 'Développeuse front', dept: 'Tech', location: 'Lyon', hue: 90, managerId: 'malik', birth: '12-07', hireDate: '2023-03-01' },
  { id: 'ethan', name: 'Ethan Clarke', title: 'Account Executive UK', dept: 'Sales', location: 'Londres', hue: 15, managerId: 'julien', birth: '12-10', hireDate: '2024-12-09' },
  { id: 'agnes', name: 'Agnès Robin', title: 'VP Marketing et Branding', dept: 'Marketing', location: 'Paris', hue: 5, managerId: 'thomas', birth: '09-12', hireDate: '2019-11-04' },
  { id: 'bastien', name: 'Bastien Leroy', title: 'Head of Growth', dept: 'Marketing', location: 'Paris', hue: 190, managerId: 'agnes', birth: '03-02', hireDate: '2021-01-11' },
  { id: 'zoe', name: 'Zoé Martin', title: 'Brand manager', dept: 'Marketing', location: 'Lyon', hue: 280, managerId: 'agnes', birth: '11-21', hireDate: '2022-06-07' },
  { id: 'louis', name: 'Louis Perrin', title: 'Chargé d’acquisition', dept: 'Marketing', location: 'Paris', hue: 50, managerId: 'bastien', hireDate: '2024-02-05' },
  { id: 'emma', name: 'Emma Roy', title: 'Designer graphique', dept: 'Marketing', location: 'Lyon', hue: 330, managerId: 'zoe', hireDate: '2023-10-02' },
  { id: 'manon', name: 'Manon Faure', title: 'Chargée de communication', dept: 'Marketing', location: 'Paris', hue: 340, managerId: 'zoe', birth: '03-18', hireDate: '2023-06-12' },
  { id: 'oscar', name: 'Oscar Lambert', title: 'Ingénieur DevOps', dept: 'Tech', location: 'Nantes', hue: 260, managerId: 'claire', birth: '12-04', hireDate: '2021-09-01' },
  { id: 'malik', name: 'Malik Diallo', title: 'Tech lead', dept: 'Tech', location: 'Lyon', hue: 25, managerId: 'claire', birth: '08-30', hireDate: '2020-05-04' },
  { id: 'ana', name: 'Ana Costa', title: 'Développeuse mobile', dept: 'Tech', location: 'Lyon', hue: 300, managerId: 'malik', birth: '02-14', hireDate: '2026-10-05' },
  { id: 'sarah', name: 'Sarah Lemaire', title: 'Développeuse front', dept: 'Tech', location: 'Paris', hue: 210, managerId: 'malik', birth: '07-09', hireDate: '2026-09-14' },
  { id: 'nora', name: 'Nora Benhamou', title: 'Développeuse back-end', dept: 'Tech', location: 'Lyon', hue: 160, managerId: 'claire', birth: '05-27', hireDate: '2021-02-01', away: { label: 'Congé maternité', from: '2026-11-16', to: '2027-03-01' } },
  { id: 'theo', name: 'Théo Rousseau', title: 'Ingénieur QA', dept: 'Tech', location: 'Nantes', hue: 120, managerId: 'claire', birth: '10-03', hireDate: '2023-09-04', exitDate: '2026-12-18' },
  { id: 'lucas', name: 'Lucas Petitjean', title: 'Ingénieur data', dept: 'Tech', location: 'Nantes', hue: 230, managerId: 'claire', hireDate: '2027-01-11' },
  { id: 'gabriel', name: 'Gabriel Fontan', title: 'Développeur back-end', dept: 'Tech', location: 'Lyon', hue: 75, managerId: 'claire', hireDate: '2022-04-11', exitDate: '2026-10-31' },
  { id: 'tom', name: 'Tom Becker', title: 'Product designer', dept: 'Produit', location: 'Lyon', hue: 35, managerId: 'marc', hireDate: '2027-02-15' },
  { id: 'clara', name: 'Clara Vidal', title: 'Account Executive', dept: 'Sales', location: 'Paris', hue: 355, managerId: 'julien', hireDate: '2027-01-04' },
  { id: 'mehdi', name: 'Mehdi Saïd', title: 'Customer Success Manager', dept: 'Customer Success', location: 'Nantes', hue: 145, managerId: 'jade', hireDate: '2027-02-01' },
  { id: 'jade', name: 'Jade Mercier', title: 'Customer Success Manager', dept: 'Customer Success', location: 'Nantes', hue: 170, managerId: 'thomas', birth: '01-22', hireDate: '2025-12-04' },
];
export const ALL: Mini[] = [...PEOPLE, ...COLLEAGUES];
export const ACTIVE: Mini[] = ALL.filter(p => !(p.exitDate && p.exitDate < TODAY));
export const byId = (id?: string) => ALL.find(p => p.id === id);
/** Présent dans l'organisation à la date donnée (les arrivées futures restent visibles, les sortis non). */
export const inOrg = (p: Mini, today: string) => !p.exitDate || p.exitDate >= today;
export const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };

/** Collaborateurs sous un manager : directs ou toute la ligne. */
export function reportsOf(id: string, all: boolean): Mini[] {
  const direct = ALL.filter(p => p.managerId === id && !(p.exitDate && p.exitDate < TODAY));
  return all ? direct.flatMap(p => [p, ...reportsOf(p.id, true)]) : direct;
}

export type Step = { date: string; kind: 'entree' | 'poste' | 'contrat' | 'promo' | 'mobilite' | 'formation' | 'revue' | 'objectif' | 'rem'; title: string; detail?: string };
export type Profile = {
  grade: string; family: string; contract: string; contractSince: string; salary: number; bonus: number; degree: string; coc: string;
  work: string; roleSince: string; position: string; perf: string; cp: [number, number]; rtt: [number, number]; rollover: number;
  trainedLastYear: boolean; reviewed: boolean; timeline: Step[];
};

export const PROFILES: Record<string, Profile> = {
  lea: {
    grade: 'G10', family: 'Product Management', contract: 'CDI', contractSince: '2022-03-14', salary: 68500, bonus: 10, degree: 'Master, école de commerce', coc: 'Signé le 12 févr. 2026',
    work: '3 jours au bureau, 2 en télétravail', roleSince: '2024-04-01', position: 'POS-0187', perf: 'Au-dessus des attentes (2025)', cp: [27, 14], rtt: [10, 6], rollover: 3, trainedLastYear: true, reviewed: true,
    timeline: [
      { date: '2022-03-14', kind: 'entree', title: 'Arrivée chez Orféo', detail: 'Cheffe de produit, équipe Planification, Lyon' },
      { date: '2022-09-20', kind: 'formation', title: 'Formation « Discovery produit »', detail: '2 jours, Lyon' },
      { date: '2023-01-30', kind: 'revue', title: 'Revue annuelle 2022', detail: 'Conforme aux attentes' },
      { date: '2023-04-01', kind: 'rem', title: 'Augmentation de 4 %', detail: 'Revue de rémunération 2023' },
      { date: '2024-01-29', kind: 'revue', title: 'Revue annuelle 2023', detail: 'Au-dessus des attentes' },
      { date: '2024-04-01', kind: 'promo', title: 'Promotion cheffe de produit senior', detail: 'G9 vers G10, position POS-0187' },
      { date: '2025-02-03', kind: 'formation', title: 'Parcours « Manager de proximité »', detail: '4 modules, terminé' },
      { date: '2025-06-01', kind: 'poste', title: 'Encadre Paul et Yanis', detail: 'Création de la sous-équipe Planification' },
      { date: '2026-01-26', kind: 'revue', title: 'Revue annuelle 2025', detail: 'Au-dessus des attentes' },
      { date: '2026-11-15', kind: 'objectif', title: 'Refonte du module de planification livrée', detail: '30 % de temps de saisie en moins chez les clients pilotes' },
    ],
  },
  hugo: {
    grade: 'G9', family: 'Product Management', contract: 'CDI', contractSince: '2023-12-04', salary: 52500, bonus: 8, degree: 'Diplôme d’ingénieur', coc: 'Signé le 3 mars 2026',
    work: 'Bureau de Paris, 1 jour de télétravail', roleSince: '2023-12-04', position: 'POS-0214', perf: 'Au-dessus des attentes (2025)', cp: [27, 10], rtt: [10, 3], rollover: 4, trainedLastYear: true, reviewed: true,
    timeline: [
      { date: '2023-12-04', kind: 'entree', title: 'Arrivée chez Orféo', detail: 'Chef de produit, Paris' },
      { date: '2024-03-04', kind: 'contrat', title: 'Fin de période d’essai validée' },
      { date: '2025-01-27', kind: 'revue', title: 'Revue annuelle 2024', detail: 'Conforme aux attentes' },
      { date: '2025-05-12', kind: 'formation', title: 'Formation « Pricing SaaS »', detail: '1 jour, Paris' },
      { date: '2026-01-26', kind: 'revue', title: 'Revue annuelle 2025', detail: 'Au-dessus des attentes' },
      { date: '2026-04-01', kind: 'rem', title: 'Pas d’augmentation en 2026', detail: 'Compa-ratio 0,91, sous la médiane du grade' },
    ],
  },
  sami: {
    grade: 'G8', family: 'Design', contract: 'CDI', contractSince: '2024-09-02', salary: 47000, bonus: 5, degree: 'Master design d’interaction', coc: 'Signé le 18 mars 2026',
    work: '4 jours au bureau', roleSince: '2024-09-02', position: 'POS-0251', perf: 'Conforme aux attentes (2025)', cp: [25, 16], rtt: [10, 7], rollover: 0, trainedLastYear: false, reviewed: true,
    timeline: [
      { date: '2024-09-02', kind: 'entree', title: 'Arrivée chez Orféo', detail: 'Product designer, Lyon' },
      { date: '2025-01-27', kind: 'revue', title: 'Revue annuelle 2024', detail: 'Première revue, conforme aux attentes' },
      { date: '2025-10-06', kind: 'objectif', title: 'Design system Orféo v2 publié' },
      { date: '2026-01-26', kind: 'revue', title: 'Revue annuelle 2025', detail: 'Conforme aux attentes' },
    ],
  },
  elise: {
    grade: 'G8', family: 'Design', contract: 'CDD', contractSince: '2025-07-01', salary: 44000, bonus: 0, degree: 'Master de psychologie cognitive', coc: 'Signé le 20 févr. 2026',
    work: 'Nantes, 2 jours de télétravail', roleSince: '2024-01-15', position: 'POS-0233', perf: 'Conforme aux attentes (2025)', cp: [25, 19], rtt: [10, 8], rollover: 0, trainedLastYear: true, reviewed: true,
    timeline: [
      { date: '2024-01-15', kind: 'entree', title: 'Arrivée chez Orféo en alternance', detail: 'UX researcher, Nantes' },
      { date: '2025-07-01', kind: 'contrat', title: 'Passage en CDD de 18 mois', detail: 'Fin prévue le 31 déc. 2026' },
      { date: '2026-01-26', kind: 'revue', title: 'Revue annuelle 2025', detail: 'Conforme aux attentes' },
      { date: '2026-12-31', kind: 'contrat', title: 'Fin de CDD', detail: 'Décision de CDI à prendre avant le 15 décembre' },
    ],
  },
  paul: {
    grade: 'G8', family: 'Product Management', contract: 'CDI', contractSince: '2025-12-08', salary: 49500, bonus: 5, degree: 'Master MIAGE', coc: 'Signé le 11 mars 2026',
    work: 'Lyon, 2 jours de télétravail', roleSince: '2025-12-08', position: 'POS-0248', perf: 'Pas encore évalué', cp: [25, 9], rtt: [10, 2], rollover: 0, trainedLastYear: true, reviewed: false,
    timeline: [
      { date: '2025-12-08', kind: 'entree', title: 'Arrivée chez Orféo', detail: 'Product Owner, sous-équipe Planification' },
      { date: '2026-04-08', kind: 'contrat', title: 'Fin de période d’essai validée' },
      { date: '2026-06-15', kind: 'formation', title: 'Parcours « Data literacy »', detail: 'Terminé' },
    ],
  },
  yanis: {
    grade: 'G8', family: 'Data', contract: 'CDI', contractSince: '2022-12-05', salary: 46000, bonus: 5, degree: 'Master statistiques', coc: 'Signé le 19 mars 2026',
    work: 'Lyon, 1 jour de télétravail', roleSince: '2025-06-01', position: 'POS-0239', perf: 'Conforme aux attentes (2025)', cp: [27, 11], rtt: [10, 5], rollover: 2, trainedLastYear: false, reviewed: true,
    timeline: [
      { date: '2022-12-05', kind: 'entree', title: 'Arrivée chez Orféo', detail: 'Data analyst, équipe Data' },
      { date: '2025-06-01', kind: 'mobilite', title: 'Mobilité interne vers le Produit', detail: 'Data analyst produit, rattaché à Léa Fontaine' },
      { date: '2026-01-26', kind: 'revue', title: 'Revue annuelle 2025', detail: 'Conforme aux attentes' },
    ],
  },
};

/** Position vacante de démonstration dans la sous-équipe de Léa. */
export const STATIC_VACANCY = { id: 'vac-po', code: 'POS-0271', title: 'Product Owner data', grade: 'G8', managerId: 'lea', location: 'Lyon', since: '2026-11-02' };

export type Request = { id: string; who: string; kind: string; cat: 'Absence' | 'Télétravail' | 'Formation' | 'Note de frais'; from: string; to?: string; days?: string; detail?: string };
export const REQUESTS: Request[] = [
  { id: 'r1', who: 'lea', kind: 'Congés payés', cat: 'Absence', from: '2026-12-21', to: '2026-12-31', days: '7 jours' },
  { id: 'r2', who: 'sami', kind: 'RTT', cat: 'Absence', from: '2026-12-08', to: '2026-12-08', days: '1 jour' },
  { id: 'r3', who: 'hugo', kind: 'Télétravail exceptionnel', cat: 'Télétravail', from: '2026-12-10', to: '2026-12-12', days: '3 jours', detail: 'Déplacement client à Marseille' },
  { id: 'r4', who: 'elise', kind: 'Formation « Atelier d’idéation »', cat: 'Formation', from: '2027-01-20', days: '1 jour', detail: '450 € HT' },
  { id: 'r5', who: 'hugo', kind: 'Note de frais', cat: 'Note de frais', from: '2026-11-27', detail: 'Train Paris Lyon, 112 €' },
];
