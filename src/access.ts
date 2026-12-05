// Connexion à Orla et identifiants des personnes.
// Modes de connexion par population (SSO, identifiant ou mail avec mot de passe, lien à usage unique sur le mail perso),
// espace d'arrivée avant le premier jour, identifiant unique conservé à vie et payroll ID par entité,
// contrôle des doublons sur prénom, nom et date de naissance (comme le contrôle de réembauche des grandes suites).
import { LANG } from './i18n';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);

export type AuthMode = 'sso' | 'password' | 'code';
export type PopId = 'bureau' | 'terrain' | 'arrivants' | 'anciens' | 'admins';
export type Population = { id: PopId; modes: AuthMode[]; count: number; on: boolean };
export type AccessCfg = {
  sso: { on: boolean; provider: 'entra' | 'google' | 'okta'; protocol: 'saml' | 'oidc'; domains: string[]; scim: boolean; tested?: string };
  password: { login: 'both' | 'id' | 'email'; minLen: number; mfa: 'sms' | 'app' | 'off'; firstAccess: 'reset' };
  populations: Population[];
  pre: { on: boolean; publicWelcome: boolean; openAt: 'welcome' | 'signature'; orla: boolean };
  ids: { prefix: string; digits: number; birthName: boolean; accents: boolean };
};

export const DEFAULT_ACCESS: AccessCfg = {
  sso: { on: true, provider: 'entra', protocol: 'saml', domains: ['orfeo.fr', 'orfeo.co.uk'], scim: true },
  password: { login: 'both', minLen: 12, mfa: 'sms', firstAccess: 'reset' },
  populations: [
    { id: 'bureau', modes: ['sso'], count: 288, on: true },
    { id: 'terrain', modes: ['password'], count: 41, on: true },
    { id: 'arrivants', modes: ['code'], count: 6, on: true },
    { id: 'anciens', modes: ['code'], count: 0, on: false },
    { id: 'admins', modes: ['sso', 'password'], count: 5, on: true },
  ],
  pre: { on: true, publicWelcome: true, openAt: 'welcome', orla: true },
  ids: { prefix: 'ORF-', digits: 6, birthName: true, accents: true },
};

export const POP_L: Record<PopId, () => { name: string; who: string }> = {
  bureau: () => ({ name: L('Collaborateurs avec un compte Orféo', 'Employees with an Orféo account'), who: L('Adresse @orfeo.fr ou @orfeo.co.uk, poste informatique', '@orfeo.fr or @orfeo.co.uk address, company laptop') }),
  terrain: () => ({ name: L('Techniciens d’installation sans compte Orféo', 'Field installers without an Orféo account'), who: L('Pas de mail Orféo, accès depuis leur téléphone', 'No Orféo email, access from their phone') }),
  arrivants: () => ({ name: L('Nouveaux arrivants avant leur premier jour', 'New joiners before their first day'), who: L('Mail perso donné pendant le recrutement, accès limité à l’espace d’arrivée', 'Personal email given during hiring, access limited to the arrival space') }),
  anciens: () => ({ name: L('Anciens salariés', 'Former employees'), who: L('Mail perso, bulletins de paie et attestations seulement, pendant 12 mois', 'Personal email, payslips and certificates only, for 12 months') }),
  admins: () => ({ name: L('Admins Orla', 'Orla admins'), who: L('SSO, avec un mot de passe de secours si le SSO tombe', 'SSO, with a backup password if SSO is down') }),
};

export const MODE_L: Record<AuthMode, () => string> = {
  sso: () => L('SSO (compte Orféo)', 'SSO (Orféo account)'),
  password: () => L('Identifiant ou mail, et mot de passe', 'ID or email, and password'),
  code: () => L('Code à usage unique sur le mail perso', 'One-time code to personal email'),
};

export const PROVIDER_L: Record<AccessCfg['sso']['provider'], string> = { entra: 'Microsoft Entra ID', google: 'Google Workspace', okta: 'Okta' };

/** Population d'une personne de la démo, pour l'aperçu de l'écran de connexion. */
export const popOf = (role: string, preboarding: boolean): PopId => (preboarding ? 'arrivants' : role === 'rh' ? 'admins' : 'bureau');

// Identifiant unique : attribué à la première embauche, jamais réutilisé, conservé au départ et à la réembauche.
const hash = (id: string) => { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
export const LEILA_UID = 'ORF-000318';
export const LEILA_BIRTH = '1993-04-17';
export const uidOf = (id: string) => (id === 'journeh' ? LEILA_UID : 'ORF-' + String(100 + (hash(id) % 260)).padStart(6, '0'));

export type PayrollId = { id: string; entity: string; from: string; to?: string };
/** Payroll ID par entité : un nouveau à chaque contrat dans une autre entité (mobilité internationale, réembauche). */
export function payrollIdsOf(id: string, location: string, leila?: { rehired?: boolean; lastDay?: string }): PayrollId[] {
  if (id === 'journeh') {
    const fr: PayrollId = { id: '00655', entity: 'Orféo SAS', from: '2027-02-01', to: leila?.lastDay };
    return leila?.rehired ? [fr, { id: 'UK-3104', entity: 'Orféo UK Ltd', from: '2031-04-01' }] : [fr];
  }
  const h = hash(id);
  return location === 'Londres' ? [{ id: 'UK-' + (2000 + (h % 900)), entity: 'Orféo UK Ltd', from: '' }] : [{ id: String(100 + (h % 600)).padStart(5, '0'), entity: 'Orféo SAS', from: '' }];
}

/** Clé de comparaison des doublons : sans accents ni casse si l'option est active, nom de naissance accepté. */
export const norm = (x: string, accents = true) => { const t = x.trim().toLowerCase(); return accents ? t.normalize('NFD').replace(/[̀-ͯ]/g, '') : t; };
export type DupCheck = { who: string; birth: string; when: string; match?: { uid: string; name: string; past: string }; result: string };

/** Contrôles de doublons visibles dans l'admin : à la saisie des infos de Leïla, puis à sa réembauche. */
export function dupChecks(s: { onboarding?: { info?: Record<string, string> }; journey: { done: { rehireOffer?: boolean; rehired?: boolean } } }): DupCheck[] {
  const out: DupCheck[] = [];
  const info = s.onboarding?.info;
  if (info?.birth) out.push({ who: 'Leïla Karimi', birth: info.birth, when: info.date ?? '2027-01-04', result: L(`Aucune correspondance : identifiant ${LEILA_UID} créé`, `No match: ID ${LEILA_UID} created`) });
  if (s.journey.done.rehireOffer) out.push({ who: 'Leïla Karimi', birth: LEILA_BIRTH, when: '2031-03-03', match: { uid: LEILA_UID, name: 'Leïla Karimi', past: L('Orféo SAS, 2027 à 2030', 'Orféo SAS, 2027 to 2030') }, result: s.journey.done.rehired ? L(`Même personne : ${LEILA_UID} conservé, payroll ID UK-3104 ajouté chez Orféo UK Ltd`, `Same person: ${LEILA_UID} kept, payroll ID UK-3104 added at Orféo UK Ltd`) : L('Même personne probable : à confirmer par le recruteur', 'Probably the same person: to be confirmed by the recruiter') });
  return out;
}
