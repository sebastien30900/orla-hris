// Événements RH fictifs du périmètre HRBP (Produit et Tech) et de l'entreprise.
import type { State } from './store';

export type EvKind = 'arrivee' | 'depart' | 'demission' | 'promo' | 'maternite' | 'paternite' | 'retour' | 'essai' | 'contrat' | 'anciennete' | 'mobilite';
export type Ev = { date: string; kind: EvKind; who: string; title: string; detail?: string; action?: string };

export const EV_L: Record<EvKind, string> = {
  arrivee: 'Arrivée', depart: 'Départ', demission: 'Démission', promo: 'Promotion', maternite: 'Congé maternité', paternite: 'Congé paternité',
  retour: 'Retour d’absence', essai: 'Période d’essai', contrat: 'Fin de contrat', anciennete: 'Ancienneté', mobilite: 'Mobilité',
};
export const EV_ICO: Record<EvKind, string> = { arrivee: '➜', depart: '⇥', demission: '✕', promo: '▲', maternite: '♡', paternite: '♡', retour: '↺', essai: '◷', contrat: '▭', anciennete: '★', mobilite: '⇄' };
export const EV_TONE: Record<EvKind, string> = { arrivee: 'good', depart: 'bad', demission: 'bad', promo: 'accent', maternite: 'info', paternite: 'info', retour: 'info', essai: 'warn', contrat: 'warn', anciennete: '', mobilite: 'accent' };

const BASE: Ev[] = [
  { date: '2026-09-14', kind: 'arrivee', who: 'sarah', title: 'Arrivée de Sarah Lemaire', detail: 'Développeuse front, CDI, Paris' },
  { date: '2026-09-21', kind: 'mobilite', who: 'zoe', title: 'Zoé Martin rejoint le Branding', detail: 'Mobilité interne depuis le Marketing produit' },
  { date: '2026-10-01', kind: 'promo', who: 'oscar', title: 'Oscar Lambert promu ingénieur DevOps senior', detail: 'G8 vers G9, augmentation de 6 %' },
  { date: '2026-10-05', kind: 'arrivee', who: 'ana', title: 'Arrivée d’Ana Costa', detail: 'Développeuse mobile, CDI, Lyon' },
  { date: '2026-10-31', kind: 'depart', who: 'gabriel', title: 'Départ de Gabriel Fontan', detail: 'Rupture conventionnelle, entretien de sortie réalisé' },
  { date: '2026-11-01', kind: 'promo', who: 'malik', title: 'Malik Diallo devient Tech lead', detail: 'G10 vers G11, encadre désormais 3 personnes' },
  { date: '2026-11-16', kind: 'maternite', who: 'nora', title: 'Début du congé maternité de Nora Benhamou', detail: 'Retour prévu le 1er mars 2027' },
  { date: '2026-11-20', kind: 'demission', who: 'theo', title: 'Démission de Théo Rousseau', detail: 'Dernier jour le 18 décembre, préavis d’un mois' },
  { date: '2026-11-23', kind: 'essai', who: 'sarah', title: 'Période d’essai de Sarah Lemaire validée', detail: 'Confirmée par Malik Diallo' },
  { date: '2026-12-05', kind: 'anciennete', who: 'yanis', title: 'Yanis Haddou fête ses 4 ans chez Orféo' },
  { date: '2026-12-08', kind: 'anciennete', who: 'paul', title: 'Paul Mercier fête sa première année chez Orféo' },
  { date: '2026-12-15', kind: 'contrat', who: 'elise', title: 'Décision de CDI pour Élise Morel', detail: 'Son CDD se termine le 31 décembre', action: 'Préparer la décision avec Marc' },
  { date: '2026-12-18', kind: 'depart', who: 'theo', title: 'Dernier jour de Théo Rousseau', detail: 'Restitution du matériel prévue avec l’IT', action: 'Planifier l’entretien de sortie' },
  { date: '2026-12-31', kind: 'contrat', who: 'elise', title: 'Fin du CDD d’Élise Morel' },
  { date: '2027-01-04', kind: 'essai', who: 'ana', title: 'Fin de période d’essai d’Ana Costa', detail: '3 mois, renouvelable une fois', action: 'Confirmer avec Malik Diallo' },
  { date: '2027-01-11', kind: 'arrivee', who: 'lucas', title: 'Arrivée de Lucas Petitjean', detail: 'Ingénieur data, CDI, Nantes', action: 'Vérifier le matériel et les accès' },
  { date: '2027-01-18', kind: 'paternite', who: 'sami', title: 'Congé paternité de Sami Benali', detail: '4 semaines, jusqu’au 12 février' },
  { date: '2027-03-01', kind: 'retour', who: 'nora', title: 'Retour de congé maternité de Nora Benhamou', detail: 'Entretien de reprise à prévoir', action: 'Préparer l’entretien de reprise' },
];

export function eventsOf(s: State): Ev[] {
  const o = s.onboarding;
  const extra: Ev[] = o?.employeeId ? [{ date: o.startDate, kind: 'arrivee', who: 'journeh', title: 'Arrivée de Leïla Karimi', detail: 'Product project manager, CDI, Lyon', action: s.today < o.startDate ? 'Suivre le préboarding' : undefined }] : [];
  const reorg: Ev[] = s.reorgs.map(r => ({ date: r.date, kind: 'mobilite' as const, who: '', title: 'Réorganisation : ' + r.label }));
  return [...BASE, ...extra, ...reorg].sort((a, b) => a.date.localeCompare(b.date));
}
