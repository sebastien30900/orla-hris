// Réglages par défaut de la reconnaissance : kudos, badges de compétence, rythme d'apprentissage, notifications.
// Fichier sans import pour être lu par data.ts sans dépendance circulaire.

export type BadgeRule = { kind: 'course'; course: string } | { kind: 'onboarding' } | { kind: 'manual' };
export type BadgeDef = { id: string; label: string; ico: string; desc: string; rule: BadgeRule; on: boolean; expires?: number };

export const DEFAULT_GAMIF = {
  kudos: {
    on: true,
    /** Valeurs de l'entreprise auxquelles un kudo peut être rattaché. */
    values: ['Le client d’abord', 'Oser simple', 'Jouer collectif', 'Tenir parole'],
    /** Aide d’Orla pour rendre le message précis. */
    ai: true,
    /** Kudos reçus proposés au manager pendant l'évaluation annuelle. */
    inReview: true,
    /** public : l'auteur choisit (fil ou message privé) ; prive : toujours privé (destinataire et son manager). */
    visibility: 'public' as 'public' | 'prive',
    /** Signale au manager un membre de l'équipe sans retour positif depuis N jours. */
    nudge: true, nudgeDays: 90,
  },
  badges: {
    on: true,
    defs: [
      { id: 'b-secu', label: 'Sécurité au quotidien', ico: '⛨', desc: 'Module sécurité de l’arrivée validé avec son quiz.', rule: { kind: 'onboarding' }, on: true, expires: 24 },
      { id: 'b-phishing', label: 'Cybervigilance 2026', ico: '⚑', desc: 'Formation obligatoire « Phishing et fraude au président » terminée.', rule: { kind: 'course', course: 'phishing' }, on: true, expires: 12 },
      { id: 'b-rgpd', label: 'RGPD', ico: '§', desc: 'Module RGPD terminé avec 80 % de bonnes réponses au moins.', rule: { kind: 'course', course: 'rgpd' }, on: true, expires: 24 },
      { id: 'b-sql', label: 'SQL pratique', ico: '⌗', desc: 'Parcours SQL LinkedIn Learning terminé.', rule: { kind: 'course', course: 'sql' }, on: true },
      { id: 'b-feedback', label: 'Feedback qui fait progresser', ico: '❝', desc: 'Classe virtuelle feedback suivie en entier.', rule: { kind: 'course', course: 'feedback' }, on: true },
      { id: 'b-manager', label: 'Parcours manager Orféo', ico: '◆', desc: 'Parcours des futurs managers validé par le manager et les RH.', rule: { kind: 'course', course: 'manager' }, on: true },
      { id: 'b-buddy', label: 'Buddy d’arrivée', ico: '☺', desc: 'A accompagné un nouvel arrivant pendant ses trois premiers mois. Attribué par le manager.', rule: { kind: 'manual' }, on: true },
      { id: 'b-cert', label: 'Certification externe', ico: '✓', desc: 'Certification reconnue (AWS, PSPO, Scrum…), justificatif vérifié par les RH.', rule: { kind: 'manual' }, on: true },
    ] as BadgeDef[],
  },
  rhythm: {
    on: true,
    /** Activé par défaut pour chaque collaborateur, qui peut toujours le couper pour lui. */
    defaultOn: true,
    /** Une activité suffit pour que la semaine compte. */
    perWeek: 1,
  },
  notif: {
    /** Plage d'envoi par pays : rien en dehors, rien le week-end. */
    hours: { FR: { from: 9, to: 18 }, UK: { from: 9, to: 17 } } as Record<'FR' | 'UK', { from: number; to: number }>,
    weekend: false,
    kudos: true, badges: true, rhythm: true,
  },
};
export type GamifCfg = typeof DEFAULT_GAMIF;

export type Kudo = { id: string; from: string; to: string; value?: string; text: string; date: string; pub: boolean };
export type BadgeGrant = { who: string; badge: string; date: string; by: string; note?: string };
export type Prefs = { rhythm?: boolean; nKudos?: boolean; nBadges?: boolean; nRhythm?: boolean; mail?: boolean; push?: boolean; nudgeOff?: string[] };

export const SEED_KUDOS: Kudo[] = [
  { id: 'k1', from: 'hugo', to: 'lea', value: 'Le client d’abord', date: '2026-11-24', pub: true, text: 'Merci Léa d’avoir repris la démo Transalp au pied levé, avec un parcours construit sur leurs vrais entrepôts. Ils ont signé la semaine suivante.' },
  { id: 'k2', from: 'sami', to: 'hugo', value: 'Jouer collectif', date: '2026-11-05', pub: true, text: 'Merci Hugo d’avoir ouvert tes entretiens discovery au design : on a enfin une liste commune des irritants des planificateurs, et trois maquettes en moins à jeter.' },
  { id: 'k3', from: 'marc', to: 'sami', value: 'Oser simple', date: '2026-10-14', pub: true, text: 'Merci Sami pour le nouvel écran de planification : quatre clics au lieu de onze, et les clients pilotes l’ont adopté sans formation.' },
  { id: 'k4', from: 'lea', to: 'hugo', value: 'Tenir parole', date: '2026-06-12', pub: false, text: 'Merci d’avoir tenu la date de la version 4.2 malgré l’absence de deux développeurs. Ton point quotidien a rassuré tout le monde.' },
  { id: 'k5', from: 'lea', to: 'elise', value: 'Le client d’abord', date: '2026-08-28', pub: true, text: 'Merci Élise pour les douze entretiens utilisateurs en une semaine à Nantes : la synthèse a changé l’ordre de notre roadmap.' },
  { id: 'k6', from: 'zoe', to: 'louis', value: 'Oser simple', date: '2026-11-27', pub: true, text: 'Merci Louis pour la campagne d’acquisition refaite en deux jours : coût par lead divisé par deux, avec un seul visuel.' },
  { id: 'k7', from: 'bastien', to: 'louis', value: 'Tenir parole', date: '2026-09-18', pub: false, text: 'Tu avais promis le tableau de suivi des leads pour la rentrée, il était là le 1er septembre et toute l’équipe s’en sert.' },
  { id: 'k8', from: 'julien', to: 'marc', value: 'Le client d’abord', date: '2026-11-30', pub: true, text: 'Merci Marc d’être venu en rendez-vous chez Transalp avec l’équipe Sales : ta présentation de la roadmap a levé leurs dernières objections.' },
  { id: 'k9', from: 'claire', to: 'malik', value: 'Jouer collectif', date: '2026-11-19', pub: true, text: 'Merci Malik pour la migration de l’API sans aucune coupure, et pour la doc que tout le monde peut enfin lire.' },
];

export const SEED_GRANTS: BadgeGrant[] = [
  { who: 'hugo', badge: 'b-buddy', date: '2025-03-28', by: 'marc', note: 'Buddy de Sami à son arrivée' },
  { who: 'lea', badge: 'b-cert', date: '2025-05-15', by: 'nadia', note: 'Professional Scrum Product Owner I' },
  { who: 'lea', badge: 'b-buddy', date: '2026-01-09', by: 'marc', note: 'Buddy d’Élise' },
  { who: 'malik', badge: 'b-cert', date: '2026-02-20', by: 'nadia', note: 'AWS Solutions Architect Associate' },
];

