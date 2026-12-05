// Page d'accueil réglée par l'Admin HRIS : liens utiles (applications de l'entreprise) et affichage des anniversaires par rôle.
import type { Role } from './data';

export type HomeLink = { id: string; label: string; url: string; color: string };
export type BdayGroup = 'collab' | 'manager' | 'rh' | 'ceo';
export type HomeCfg = { links: HomeLink[]; perso: Record<BdayGroup, boolean>; pro: Record<BdayGroup, boolean> };

export const BDAY_GROUPS: [BdayGroup, string, string][] = [
  ['collab', 'Collaborateurs', 'Employees'], ['manager', 'Managers', 'Managers'], ['rh', 'RH (HRBP, DRH, Admin)', 'HR (HRBP, HR Director, admin)'], ['ceo', 'Direction', 'Leadership'],
];
export const groupOfRole = (r: Role): BdayGroup => (r === 'manager' ? 'manager' : r === 'ceo' ? 'ceo' : r === 'rh' || r === 'hrbp' || r === 'drh' ? 'rh' : 'collab');

const COLORS = ['#4a154b', '#4b53bc', '#222', '#1a73e8', '#0052cc', '#0d6e6e', '#b4531f', '#6b4fbb', '#2f7d32'];
export const colorFor = (i: number) => COLORS[i % COLORS.length];

export const DEFAULT_HOME: HomeCfg = {
  links: [
    { id: 'slack', label: 'Slack', url: 'https://orfeo.slack.com', color: '#4a154b' },
    { id: 'teams', label: 'Teams', url: 'https://teams.microsoft.com', color: '#4b53bc' },
    { id: 'notion', label: 'Notion', url: 'https://notion.so/orfeo', color: '#222' },
    { id: 'drive', label: 'Drive', url: 'https://drive.google.com', color: '#1a73e8' },
    { id: 'jira', label: 'Jira', url: 'https://orfeo.atlassian.net', color: '#0052cc' },
    { id: 'intranet', label: 'Intranet', url: 'https://intranet.orfeo.fr', color: '#0d6e6e' },
  ],
  perso: { collab: true, manager: true, rh: true, ceo: true },
  pro: { collab: true, manager: true, rh: true, ceo: true },
};
