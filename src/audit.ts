// Journal d'audit : toute écriture, suppression, changement de paramétrage et export est tracé,
// y compris ce que fait Orla (à la demande de quelqu'un ou toute seule). Historique daté des champs du dossier salarié.
import type { State } from './store';
import { setActionWrapper } from './store';
import { LANG, t as tr1 } from './i18n';
import { fullProfile } from './profile';
import { orgPeople } from './OrgChart';
import { leilaOf } from './journey';
import { GRADES, Role } from './data';
import { addDays, euros } from './util';

export type T2 = [string, string];
export const tx = (t: T2 | string) => (typeof t === 'string' ? tr1(t) : LANG === 'en' ? t[1] : t[0]);
export type EnvId = 'prod' | 'preprod' | 'test';
export type AKind = 'create' | 'update' | 'delete' | 'config' | 'export';
/** ui : fait à la main ; orla : fait par Orla à la demande et validé ; auto : Orla ou une règle, sans demande ; api : clé d'API ; system : traitement planifié. */
export type AVia = 'ui' | 'orla' | 'auto' | 'api' | 'system';
export interface Change { field: T2; before: string | T2; after: string | T2 }
export interface AuditEntry {
  id: string; date: string; time: string; who: string; role?: Role; via: AVia; kind: AKind;
  module: T2; object: T2; env: EnvId; src?: T2; changes?: Change[]; subs?: T2[]; pid?: string; field?: FieldKey;
}

export const KIND_L: Record<AKind, T2> = { create: ['Création', 'Created'], update: ['Modification', 'Updated'], delete: ['Suppression', 'Deleted'], config: ['Paramétrage', 'Settings'], export: ['Export', 'Export'] };
export const VIA_L: Record<AVia, T2> = { ui: ['À la main', 'By hand'], orla: ['Avec Orla', 'With Orla'], auto: ['Orla, automatique', 'Orla, automatic'], api: ['API', 'API'], system: ['Traitement planifié', 'Scheduled job'] };
export const ENV_L: Record<EnvId, T2> = { prod: ['Production', 'Production'], preprod: ['Préproduction', 'Pre-production'], test: ['Test', 'Test'] };

// ---------- Champs du dossier salarié ----------

export type FieldKey = 'city' | 'phone' | 'costCenter' | 'work' | 'grade' | 'dept' | 'manager' | 'familyStatus' | 'emergency' | 'salary' | 'title';
export const FIELD_L: Record<FieldKey, T2> = {
  city: ['Ville de résidence', 'City of residence'], phone: ['Téléphone', 'Phone'], costCenter: ['Cost center', 'Cost center'], work: ['Temps de travail', 'Working time'],
  grade: ['Grade', 'Grade'], dept: ['Département', 'Department'], manager: ['Manager', 'Manager'], familyStatus: ['Situation familiale', 'Family status'],
  emergency: ['Contact d’urgence', 'Emergency contact'], salary: ['Salaire de base', 'Base salary'], title: ['Intitulé de poste', 'Job title'],
};
const FIELD_MOD: Record<FieldKey, T2> = { city: ['Dossier salarié', 'Employee file'], phone: ['Dossier salarié', 'Employee file'], familyStatus: ['Dossier salarié', 'Employee file'], emergency: ['Dossier salarié', 'Employee file'], costCenter: ['Job', 'Job'], work: ['Job', 'Job'], grade: ['Job', 'Job'], dept: ['Organisation', 'Organization'], manager: ['Organisation', 'Organization'], title: ['Job', 'Job'], salary: ['Rémunération', 'Compensation'] };

/** Valeur affichée aujourd'hui dans le dossier (même mise en forme que la page Profil). */
export function curVal(s: State, pid: string, f: FieldKey): string {
  const p = orgPeople(s).find(x => x.id === pid); if (!p) return '';
  const F = fullProfile(p, s);
  switch (f) {
    case 'city': return F.city; case 'phone': return F.phone; case 'costCenter': return F.costCenter; case 'familyStatus': return F.familyStatus; case 'emergency': return F.emergency;
    case 'work': return F.work;
    case 'grade': return GRADES.find(g => g.code === F.grade)?.label ?? F.grade;
    case 'dept': return p.dept; case 'title': return p.title;
    case 'manager': return orgPeople(s).find(x => x.id === p.managerId)?.name ?? '';
    case 'salary': return euros(F.salary);
  }
}

interface FieldSeed { pid: string; f: FieldKey; before: string; date: string; who: string; via: AVia; src?: T2 }
/** Changements récents, fictifs, cohérents avec le journal. La valeur « après » est toujours celle du dossier. */
const FIELD_SEED: FieldSeed[] = [
  { pid: 'louis', f: 'city', before: 'Paris (15e)', date: '2026-11-18', who: 'louis', via: 'orla', src: ['Mobile, à la voix', 'Mobile, by voice'] },
  { pid: 'louis', f: 'phone', before: '+33 6 71 20 48 13', date: '2026-11-18', who: 'louis', via: 'orla', src: ['Mobile, à la voix', 'Mobile, by voice'] },
  { pid: 'sami', f: 'costCenter', before: 'CC-420 Produit Paris', date: '2026-10-01', who: 'ines', via: 'ui', src: ['Ordinateur', 'Desktop'] },
  { pid: 'sami', f: 'work', before: '3 jours au bureau, 2 en télétravail', date: '2026-11-04', who: 'marc', via: 'orla', src: ['Ordinateur', 'Desktop'] },
  { pid: 'lea', f: 'familyStatus', before: 'Célibataire', date: '2026-11-26', who: 'lea', via: 'ui', src: ['Mobile', 'Mobile'] },
  { pid: 'hugo', f: 'emergency', before: 'Parent, joignable au +33 6 •• •• •• 40', date: '2026-09-30', who: 'hugo', via: 'ui', src: ['Ordinateur', 'Desktop'] },
  { pid: 'hugo', f: 'city', before: 'Lyon (Villeurbanne)', date: '2026-09-30', who: 'hugo', via: 'orla', src: ['Mobile, à la voix', 'Mobile, by voice'] },
  { pid: 'zoe', f: 'grade', before: 'G7 Confirmé', date: '2026-10-01', who: 'helene', via: 'orla', src: ['Revue de rémunération 2026', '2026 pay review'] },
  { pid: 'malik', f: 'phone', before: '+33 6 42 17 90 05', date: '2026-11-29', who: 'malik', via: 'ui', src: ['Mobile', 'Mobile'] },
];

export interface FieldChange { pid: string; f: FieldKey; before: string; after: string; date: string; who: string; via: AVia; src?: T2 }

/** Tous les changements de champs connus pour une personne (ou toutes), du plus récent au plus ancien. */
export function fieldChanges(s: State, pid?: string): FieldChange[] {
  const out: FieldChange[] = [];
  for (const x of FIELD_SEED) {
    if (pid && x.pid !== pid) continue;
    if (x.date > s.today) continue;
    const after = curVal(s, x.pid, x.f);
    if (after && after !== x.before) out.push({ ...x, after });
  }
  // Parcours de Leïla : ce qui change au fil de la démo est historisé comme dans le vrai produit.
  if ((!pid || pid === 'journeh') && orgPeople(s).some(p => p.id === 'journeh')) {
    const d = s.journey.done; const L = leilaOf(s);
    if (d.promoOk && s.today >= '2028-11-02') {
      out.push({ pid: 'journeh', f: 'grade', before: 'G8 Expert', after: 'G9 Senior', date: '2028-11-02', who: 'helene', via: 'orla', src: ['Promotion validée', 'Promotion approved'] });
      out.push({ pid: 'journeh', f: 'title', before: 'Product project manager', after: 'Product manager', date: '2028-11-02', who: 'helene', via: 'orla', src: ['Promotion validée', 'Promotion approved'] });
    }
    if (d.reorg && s.today >= '2029-06-04') {
      out.push({ pid: 'journeh', f: 'manager', before: 'Marc Dubois', after: 'Claire Moreau', date: '2029-06-04', who: 'camille', via: 'orla', src: ['Réorganisation de juin', 'June reorganization'] });
      out.push({ pid: 'journeh', f: 'dept', before: 'Produit', after: L.dept, date: '2029-06-04', who: 'camille', via: 'orla', src: ['Réorganisation de juin', 'June reorganization'] });
    }
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

/** Dernier changement d'un champ, s'il est assez récent pour mériter un repère sur le profil. */
export function recentChange(s: State, pid: string, f: FieldKey): FieldChange | undefined {
  const days = s.config.fieldMarkDays ?? 90;
  if (!days) return undefined;
  const lim = addDays(s.today, -days);
  return fieldChanges(s, pid).find(x => x.f === f && x.date >= lim);
}

// ---------- Journal ----------

const E = (id: string, date: string, time: string, who: string, via: AVia, kind: AKind, module: T2, object: T2, extra: Partial<AuditEntry> = {}): AuditEntry =>
  ({ id, date, time, who, via, kind, module, object, env: 'prod', ...extra });

const SEED: AuditEntry[] = [
  E('a01', '2026-12-03', '08:42', 'camille', 'orla', 'config', ['Absences', 'Time off'], ['Arrêt maladie (France) : justificatif obligatoire, visible par les RH uniquement', 'Sick leave (France): supporting document required, visible to HR only'], { changes: [{ field: ['Justificatif', 'Supporting document'], before: ['Facultatif', 'Optional'], after: ['Obligatoire', 'Required'] }, { field: ['Visible par', 'Visible to'], before: ['RH et manager', 'HR and manager'], after: ['RH', 'HR'] }], src: ['Ordinateur, à l’écrit', 'Desktop, typed'] }),
  E('a02', '2026-12-03', '07:00', 'orla', 'auto', 'update', ['Flux de validation', 'Approval flows'], ['3 validations bloquées depuis plus de 5 jours relancées', '3 approvals pending for more than 5 days were chased'], { subs: [['Congés de Paul Mercier, relance à Marc Dubois', 'Paul Mercier’s leave, reminder to Marc Dubois'], ['Formation d’Élise Morel, relance à Marc Dubois', 'Élise Morel’s training, reminder to Marc Dubois'], ['Position POS-0271, relance à Hélène Marchal', 'Position POS-0271, reminder to Hélène Marchal']], src: ['Règle « Relance des validations bloquées »', 'Rule “Chase stuck approvals”'] }),
  E('a03', '2026-12-02', '18:10', 'api-powerbi', 'api', 'export', ['API', 'API'], ['Lecture des effectifs et des absences (342 personnes)', 'Headcount and time off read (342 people)'], { src: ['Clé « Power BI », lecture seule', '“Power BI” key, read only'] }),
  E('a04', '2026-12-02', '16:25', 'camille', 'ui', 'config', ['Compensation', 'Compensation'], ['Bande G9 : maximum modifié', 'G9 band: maximum changed'], { changes: [{ field: ['Maximum', 'Maximum'], before: '62 000 €', after: '63 000 €' }], src: ['Ordinateur', 'Desktop'] }),
  E('a05', '2026-12-02', '11:03', 'helene', 'orla', 'update', ['Positions', 'Positions'], ['Position POS-0271 Product Owner data approuvée', 'Position POS-0271 Product Owner data approved'], { src: ['Mobile, à la voix', 'Mobile, by voice'] }),
  E('a06', '2026-12-01', '17:48', 'lucie', 'ui', 'delete', ['Recrutement', 'Recruiting'], ['Candidature supprimée à la demande de la personne (droit à l’effacement)', 'Application deleted at the person’s request (right to erasure)'], { changes: [{ field: ['Candidat', 'Candidate'], before: ['Candidature Business developer, reçue le 12 oct.', 'Business developer application, received on 12 Oct'], after: ['Supprimée, seule cette trace reste', 'Deleted, only this trace remains'] }], src: ['Ordinateur', 'Desktop'] }),
  E('a07', '2026-12-01', '09:15', 'camille', 'orla', 'config', ['Rôles et accès', 'Roles and access'], ['Inès Haddad : périmètre hérité de la position HRBP Produit et Tech', 'Inès Haddad: scope inherited from the HRBP Product and Tech position'], { changes: [{ field: ['Périmètre', 'Scope'], before: ['Produit', 'Product'], after: ['Produit, Tech (hérité de la position)', 'Product, Tech (inherited from the position)'] }], src: ['Ordinateur, à l’écrit', 'Desktop, typed'] }),
  E('a08', '2026-11-30', '06:00', 'system', 'system', 'export', ['Paie', 'Payroll'], ['Export paie de novembre déposé sur le SFTP du prestataire (341 salariés)', 'November payroll export dropped on the provider SFTP (341 employees)'], { src: ['Interface Export paie, CSV sur SFTP', 'Payroll export interface, CSV over SFTP'] }),
  E('a09', '2026-11-29', '14:31', 'camille', 'ui', 'delete', ['Général', 'General'], ['Lien utile Jira retiré de la page d’accueil', 'Jira useful link removed from the home page'], { changes: [{ field: ['Lien', 'Link'], before: 'Jira, https://orfeo.atlassian.net', after: ['Retiré', 'Removed'] }], src: ['Ordinateur', 'Desktop'] }),
  E('a10', '2026-11-28', '20:00', 'camille', 'ui', 'config', ['Environnements', 'Environments'], ['Préproduction rafraîchie avec les données et le paramétrage de production', 'Pre-production refreshed with production data and settings'], { src: ['Administration, Environnements', 'Administration, Environments'] }),
  E('a11', '2026-11-28', '10:12', 'marc', 'orla', 'update', ['Absences', 'Time off'], ['Congés de Sami Benali du 22 au 24 déc. validés', 'Sami Benali’s leave from 22 to 24 Dec approved'], { src: ['Mobile, à la voix', 'Mobile, by voice'] }),
  E('a12', '2026-11-27', '15:40', 'thomas', 'ui', 'update', ['Positions', 'Positions'], ['Position POS-0266 Head of Customer Success validée par le CEO', 'Position POS-0266 Head of Customer Success approved by the CEO'], { src: ['Mobile', 'Mobile'] }),
  E('a13', '2026-11-26', '09:05', 'nadia', 'ui', 'create', ['Rémunération', 'Compensation'], ['Prime exceptionnelle de 1 500 € saisie pour Chloé Garnier', '€1,500 one-off bonus entered for Chloé Garnier'], { src: ['Import Excel, 1 ligne', 'Excel import, 1 row'] }),
  E('a14', '2026-11-25', '16:00', 'orla', 'auto', 'create', ['Actions RH', 'HR actions'], ['Fin de période d’essai de Yanis Haddou dans 15 jours : action créée pour Marc Dubois', 'Yanis Haddou’s probation ends in 15 days: action created for Marc Dubois'], { src: ['Proactivité Orla', 'Orla proactivity'] }),
  E('a15', '2026-11-24', '11:20', 'camille', 'orla', 'config', ['Absences', 'Time off'], ['Congé proche aidant (Royaume-Uni) créé', 'Carer’s leave (United Kingdom) created'], { env: 'preprod', src: ['Ordinateur, à la voix', 'Desktop, by voice'] }),
  E('a16', '2026-11-24', '11:35', 'camille', 'ui', 'config', ['Intégrations', 'Integrations'], ['Export paie : colonne Prime de vacances ajoutée (rubrique 1450)', 'Payroll export: Holiday bonus column added (code 1450)'], { env: 'preprod', src: ['Ordinateur', 'Desktop'] }),
  E('a17', '2026-11-22', '18:02', 'romain', 'ui', 'delete', ['Objectifs', 'Objectives'], ['Objectif en double supprimé pour Clara Vidal', 'Duplicate objective deleted for Clara Vidal'], { changes: [{ field: ['Objectif', 'Objective'], before: ['Signer 12 nouveaux comptes au S2', 'Sign 12 new accounts in H2'], after: ['Supprimé', 'Deleted'] }], src: ['Ordinateur', 'Desktop'] }),
  E('a18', '2026-11-20', '13:30', 'camille', 'orla', 'config', ['Formulaires et performance', 'Forms and performance'], ['Campagne Revue annuelle 2026 lancée sur toute l’entreprise (212 formulaires)', '2026 annual review campaign launched company-wide (212 forms)'], { src: ['Ordinateur, à l’écrit', 'Desktop, typed'] }),
];

const SKIP = new Set(['go', 'toast', 'log', 'notify', 'setRole', 'proxy', 'endProxy', 'markAllRead', 'setDate', 'reset', 'markSeen', 'trGo', 'trDraft', 'trQuit', 'exportLi', 'jdone', 'mission', 'envOpen', 'auditFilter', 'auditAdd']);
const MOD: [RegExp, T2][] = [
  [/^env/, ['Environnements', 'Environments']],
  [/position|reorg|decide$/i, ['Positions et organisation', 'Positions and organization']], [/obj/i, ['Objectifs', 'Objectives']], [/form|campaign/i, ['Formulaires et performance', 'Forms and performance']],
  [/leave|addr|request|decideReq/i, ['Absences et libre-service', 'Time off and self-service']], [/enroll|course/i, ['Formation', 'Learning']], [/kudo|badge|gamif|prefs/i, ['Reconnaissance', 'Recognition']],
  [/policy|guard/i, ['Politiques RH', 'HR policies']], [/rep|peer/i, ['Reporting', 'Reporting']], [/^tr/i, ['Talent review', 'Talent review']], [/api/i, ['Intégrations', 'Integrations']], [/home|pub/i, ['Général', 'General']],
  [/job|inmail|interview|stage|note|offer|hire|reject|mail|cand|consent|referral/i, ['Recrutement', 'Recruiting']], [/onb|sign|event/i, ['Onboarding', 'Onboarding']], [/hipo|leader/i, ['Dossier salarié', 'Employee file']], [/config/i, ['Paramétrage', 'Settings']],
];
const NAMES: Record<string, T2> = {
  setConfig: ['Paramétrage modifié', 'Settings changed'], createPositions: ['Position créée', 'Position created'], duplicatePosition: ['Position dupliquée', 'Position duplicated'], submitPosition: ['Position envoyée en validation', 'Position sent for approval'],
  applyReorg: ['Réorganisation appliquée', 'Reorganization applied'], updateObj: ['Objectif modifié', 'Objective updated'], addObj: ['Objectif créé', 'Objective created'], addTeamObj: ['Objectif d’équipe créé', 'Team objective created'], updateTeamObj: ['Objectif d’équipe modifié', 'Team objective updated'], removeTeamObj: ['Objectif d’équipe supprimé', 'Team objective deleted'],
  commentObj: ['Commentaire ajouté sur un objectif', 'Comment added on an objective'], askFeedback: ['Feedback demandé', 'Feedback requested'], updateForm: ['Formulaire modifié', 'Form updated'], setAddr: ['Adresse modifiée', 'Address changed'], addLeave: ['Demande d’absence créée', 'Time off request created'], addRequest: ['Demande créée', 'Request created'],
  attachLeave: ['Justificatif ajouté', 'Supporting document added'], setLeave: ['Statut d’une absence modifié', 'Time off status changed'], decideReq: ['Demandes de l’équipe traitées', 'Team requests decided'], enroll: ['Inscription à une formation', 'Training enrollment'], setEnroll: ['Inscription modifiée', 'Enrollment updated'], giveKudo: ['Kudo envoyé', 'Kudo sent'], grantBadge: ['Badge attribué', 'Badge granted'],
  setPrefs: ['Préférences modifiées', 'Preferences changed'], setApi: ['API et clés modifiées', 'API and keys changed'], setHome: ['Page d’accueil modifiée', 'Home page changed'], anonymizeCand: ['Dossier candidat anonymisé', 'Candidate file anonymised'], setAccess: ['Connexion et identifiants paramétrés', 'Sign-in and IDs changed'], setPurge: ['Purge des anciens salariés paramétrée', 'Former employee purge set'], blockPurge: ['Purge bloquée ou débloquée pour un ancien salarié', 'Purge blocked or unblocked for a former employee'], runPurge: ['Purge des anciens salariés exécutée', 'Former employee purge run'], setNudge: ['Suggestions d’Orla paramétrées', 'Orla suggestions changed'], pushMails: ['Mail envoyé', 'Email sent'], setGamif: ['Reconnaissance paramétrée', 'Recognition settings changed'], decideEnroll: ['Demande de formation traitée', 'Training request decided'], cancelEnroll: ['Inscription annulée', 'Enrollment cancelled'],
  saveCourse: ['Formation enregistrée au catalogue', 'Course saved to the catalog'], setPub: ['Profil public modifié', 'Public profile changed'], launchCampaign: ['Campagne lancée', 'Campaign launched'], addPolicy: ['Politique RH ajoutée', 'HR policy added'], updatePolicy: ['Politique RH modifiée', 'HR policy updated'], removePolicy: ['Politique RH supprimée', 'HR policy deleted'], askPolicy: ['Question posée à Orla', 'Question asked to Orla'],
  setRepFormula: ['Formule d’indicateur modifiée', 'KPI formula changed'], saveRepInd: ['Indicateur enregistré', 'KPI saved'], removeRepInd: ['Indicateur supprimé', 'KPI deleted'], setRepVis: ['Affichage des indicateurs par rôle modifié', 'KPI visibility by role changed'], resetRepVis: ['Affichage par rôle réinitialisé', 'Visibility by role reset'], setPeer: ['Benchmark entreprises paramétré', 'Peer benchmark settings changed'],
  trCfg: ['Grille de talent review modifiée', 'Talent review grid changed'], trCreate: ['Talent review créée', 'Talent review created'], trStart: ['Séance de talent review ouverte', 'Talent review session opened'], trSetRisk: ['Risque de départ modifié', 'Flight risk changed'], trClose: ['Talent review clôturée', 'Talent review closed'], setGuard: ['Garde-fou d’Orla modifié', 'Orla guardrail changed'],
  answerPolicyQ: ['Réponse ajoutée à la FAQ', 'Answer added to the FAQ'], toggleHipo: ['Flag High potential modifié', 'High potential flag changed'], toggleLeader: ['Flag Leadership position modifié', 'Leadership position flag changed'], updatePosition: ['Position modifiée', 'Position updated'], decide: ['Position validée ou refusée', 'Position approved or declined'],
  addCandidate: ['Candidat ajouté, accord RGPD demandé', 'Candidate added, GDPR consent requested'], consentAnswer: ['Réponse du candidat à la demande d’accord', 'Candidate answer to the consent request'], consentRemind: ['Relance des accords RGPD', 'GDPR consent reminders'], setCandCfg: ['Règles RGPD des candidats modifiées', 'Candidate GDPR rules changed'], setReferralCfg: ['Cooptation paramétrée', 'Referral settings changed'], setJobVisibility: ['Visibilité d’une offre modifiée', 'Job visibility changed'],
  createJob: ['Annonce créée', 'Job ad created'], updateJob: ['Annonce modifiée', 'Job ad updated'], publishJob: ['Annonce publiée', 'Job ad published'], sendInmail: ['InMail envoyé', 'InMail sent'], moveToInterview: ['Candidat invité en entretien', 'Candidate invited to interview'], sendMailTo: ['Mail envoyé', 'Email sent'], sendMail: ['Mail envoyé', 'Email sent'],
  moveStage: ['Candidat déplacé dans le pipeline', 'Candidate moved in the pipeline'], addNote: ['Note ajoutée sur un candidat', 'Note added on a candidate'], makeOffer: ['Offre préparée', 'Offer prepared'], saveInterview: ['Fiche d’entretien enregistrée', 'Interview form saved'], sendManagerUpdate: ['Point envoyé au manager', 'Update sent to the manager'], hire: ['Embauche enregistrée', 'Hire recorded'],
  rejectOthers: ['Candidatures refusées', 'Applications declined'], updateOnb: ['Onboarding mis à jour', 'Onboarding updated'], sign: ['Promesse d’embauche signée', 'Offer letter signed'], addEvent: ['Événement d’onboarding créé', 'Onboarding event created'],
  envRefresh: ['Environnement rafraîchi', 'Environment refreshed'], envCopy: ['Paramétrage copié de la préproduction vers la production', 'Settings copied from pre-production to production'], envUndo: ['Copie de paramétrage annulée', 'Settings copy reverted'], envSet: ['Environnement paramétré', 'Environment settings changed'],
};
const CONFIG_ACTS = /^(setCandCfg|setReferralCfg|setConfig|setApi|setHome|setGamif|setRep|resetRep|setPeer|trCfg|setGuard|addPolicy|updatePolicy|removePolicy|env)/;

/** Une ligne de journal pour une action du store (null si ce n'est pas une écriture). */
export function describe(name: string, args: unknown[], s: State): Omit<AuditEntry, 'id' | 'time' | 'via' | 'env'> | null {
  if (SKIP.has(name)) return null;
  const kind: AKind = CONFIG_ACTS.test(name) ? 'config' : /^(remove|reject|cancel|del)/.test(name) ? 'delete' : /^(add|create|duplicate|give|grant|enroll|launch|hire|make|save|send|ask|comment|trCreate)/.test(name) ? 'create' : 'update';
  const module = (MOD.find(([re]) => re.test(name))?.[1]) ?? (['Général', 'General'] as T2);
  let object: T2 = NAMES[name] ?? ['Donnée modifiée', 'Data changed'];
  const changes: Change[] = [];
  if (name === 'setConfig' && args[0] && typeof args[0] === 'object') {
    for (const [k, v] of Object.entries(args[0] as Record<string, unknown>)) {
      const b = (s.config as unknown as Record<string, unknown>)[k];
      if (typeof v !== 'object' && b !== v) changes.push({ field: [k, k], before: String(b ?? ''), after: String(v) });
    }
  }
  if (name === 'createPositions' && args[0]) object = [`Position créée : ${(args[0] as { title: string }).title}`, `Position created: ${(args[0] as { title: string }).title}`];
  if (name === 'applyReorg' && typeof args[1] === 'string') object = [`Réorganisation : ${args[1]}`, `Reorganization: ${args[1]}`];
  if ((name === 'toggleHipo' || name === 'toggleLeader') && typeof args[0] === 'string') {
    const nm = orgPeople(s).find(p => p.id === args[0])?.name ?? String(args[0]);
    const on = (name === 'toggleHipo' ? s.hipo : s.leaders).includes(args[0] as string);
    object = [`${NAMES[name][0]} : ${nm}`, `${NAMES[name][1]}: ${nm}`];
    changes.push({ field: [name === 'toggleHipo' ? 'High potential' : 'Leadership position', name === 'toggleHipo' ? 'High potential' : 'Leadership position'], before: on ? ['Oui', 'Yes'] : ['Non', 'No'], after: on ? ['Non', 'No'] : ['Oui', 'Yes'] });
  }
  return { date: s.today, who: personOf(s), role: s.role, kind, module, object, changes: changes.length ? changes : undefined };
}
const ROLE_P: Record<string, string> = { rh: 'camille', hrbp: 'ines', recruteur: 'lucie', drh: 'helene', ceo: 'thomas', manager: 'marc', collab: 'louis', journeh: 'journeh' };
const personOf = (s: State) => ROLE_P[s.role] ?? s.role;

// ---------- Capture des actions ----------

let orla: { title: string; subs: T2[]; first?: ReturnType<typeof describe>; prod?: boolean } | null = null;
const TO_PROD = /^env(Copy|Undo)$/;
let sink: ((e: Omit<AuditEntry, 'id' | 'time' | 'env'> & { env?: EnvId }) => void) | null = null;
export const setAuditSink = (f: typeof sink) => { sink = f; };

/** Exécute une action validée dans Orla : une seule ligne de journal « avec Orla », détaillée action par action. */
export function runAsOrla<R>(title: string, s: State, fn: () => R): R {
  orla = { title, subs: [] };
  try { return fn(); } finally {
    const g = orla; orla = null;
    if (g && sink) {
      const k: AKind = g.first?.kind ?? (/export/i.test(title) ? 'export' : /(supprim|retir|remove|delete)/i.test(title) ? 'delete' : /(paramètr|réglage|setting|grille|grid|circuit|politique|policy|lien|link|anniversaire|birthday|clé|key|palette)/i.test(title) ? 'config' : 'update');
      sink({ env: g.prod ? 'prod' : undefined, date: s.today, who: personOf(s), role: s.role, via: 'orla', kind: k, module: g.first?.module ?? ['Assistant Orla', 'Orla assistant'], object: [title, title], changes: g.first?.changes, subs: g.subs.length > 1 ? g.subs : undefined, src: ['Assistant Orla, validé par une carte', 'Orla assistant, approved on a card'] });
    }
  }
}

/** Enveloppe chaque action du store pour la journaliser. */
export function wrapActions<A extends Record<string, unknown>>(a: A, get: () => State): A {
  const out = { ...a } as Record<string, unknown>;
  for (const [k, f] of Object.entries(a)) {
    if (typeof f !== 'function' || SKIP.has(k)) continue;
    out[k] = (...args: unknown[]) => {
      const before = get();
      const d = describe(k, args, before);
      const r = (f as (...x: unknown[]) => unknown)(...args);
      if (d) {
        if (orla) { if (!orla.first) orla.first = d; if (TO_PROD.test(k)) orla.prod = true; orla.subs.push(d.object); }
        else if (sink) sink({ ...d, env: TO_PROD.test(k) ? 'prod' : undefined, via: 'ui', src: [typeof window !== 'undefined' && window.innerWidth < 760 ? 'Mobile' : 'Ordinateur', typeof window !== 'undefined' && window.innerWidth < 760 ? 'Mobile' : 'Desktop'] });
      }
      return r;
    };
  }
  return out as A;
}

setActionWrapper((a, get, set) => {
  sink = e => set(s => ({ ...s, audit: [{ ...e, id: 'au' + Math.random().toString(36).slice(2, 8), time: nowTime(), env: e.env ?? s.envs.current }, ...s.audit], envs: e.kind === 'config' && s.envs.current === 'preprod' && !/^env/.test(String(e.object[1])) && e.module[0] !== 'Environnements' ? { ...s.envs, pending: [...s.envs.pending, { id: 'pc' + Math.random().toString(36).slice(2, 7), module: e.module, label: e.object, by: e.who, date: e.date }] } : s.envs }));
  return wrapActions(a, get);
});

export const nowTime = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

/** Journal complet : actions de la session, changements de champs, historique d'Orféo. */
export function allEntries(s: State): AuditEntry[] {
  const fc: AuditEntry[] = fieldChanges(s).map((x, i) => ({
    id: `f${i}-${x.pid}-${x.f}`, date: x.date, time: '09:' + String(10 + (i * 7) % 50), who: x.who, via: x.via, kind: 'update', module: FIELD_MOD[x.f],
    object: [`${FIELD_L[x.f][0]} de ${nameOf(s, x.pid)}`, `${nameOf(s, x.pid)}: ${FIELD_L[x.f][1].toLowerCase()}`], env: 'prod', src: x.src,
    changes: [{ field: FIELD_L[x.f], before: x.before, after: x.after }], pid: x.pid, field: x.f,
  }));
  // Les actions de la session sont les plus récentes de la journée simulée.
  const live = new Set(s.audit.map(e => e.id));
  return [...s.audit, ...fc, ...SEED.filter(e => e.date <= s.today)].sort((a, b) => b.date.localeCompare(a.date) || (Number(live.has(b.id)) - Number(live.has(a.id))) || b.time.localeCompare(a.time));
}

export const nameOf = (s: State, id: string): string => {
  if (id === 'orla') return 'Orla';
  if (id === 'system') return LANG === 'en' ? 'Orla platform' : 'Plateforme Orla';
  if (id === 'api-powerbi') return LANG === 'en' ? 'Power BI (API key)' : 'Power BI (clé API)';
  return orgPeople(s).find(p => p.id === id)?.name ?? id;
};
