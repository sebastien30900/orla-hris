import { TodoMustSettings } from '../todoMust';
import { ScalesSettings } from '../scales';
import { CareersSettings } from '../careers';
import { SimpleSettings, RecurringSettings, LegalWatchSettings, RightToWorkSettings, RehearsalSettings, WorkEvidenceSettings, ChatApplySettings } from '../veille6';
// Centre d'administration : une entrée par module, une recherche transverse, des rubriques par module.
import { AccessModes, SsoSettings, PreboardingSettings, IdSettings } from './SettingsAccess';
import { TRGridSettings, TRVisibility } from './SettingsTalentReview';
import { RepPeers } from './SettingsPeers';
import { CompWorkflow, CompColumns, CompBudgets, CompBonus } from '../comp/CompAdmin';
import { HomeSettings } from './SettingsHome';
import { NudgeSettings, ToneSettings } from './OrlaMails';
import { Flows, ApproverGroups } from './SettingsFlows';
import { ApiOpen } from './SettingsApi';
import { GroupSection, InheritNote } from './SettingsGroup';
import { McpSettings, OneOnOneSettings, ImpactSettings } from '../veille5';
import { EnvList, EnvCopy, AuditLog } from './SettingsEnv';
import { IdeasSettings } from './SettingsIdeas';
import { GamifKudos, GamifBadges, GamifRhythm, GamifNotifs } from './Recognition';
import { SkillsSettings } from './Skills';
import { CandSettings } from './CandAdd';
import { CandAnon, AlumniPurge, MovesSettings, RetroSettings } from './SettingsPrivacy';
import { JourneyPlans, ActorChecklists } from './SettingsJourney';
import { PolicyDocs, PolicyGaps, PolicyQuestions, PolicyNote, PolicyAssistant } from './SettingsPolicies';
import { RepIndicators, RepRoles } from './SettingsReporting';
import React, { useState } from 'react';
import { useStore, ROLE_PERSON } from '../store';
import { Icon, IconName } from '../icons';
import { askVela } from '../askVela';
import { byId } from '../team';
import { SUBREASONS, GRADES, DEPARTMENTS, ABSENCE_POLICIES, COMPANY, Role, InterviewField, FOURCHETTE_FIELD } from '../data';
import { Field } from '../ui';
import { RecruitStages, OfferTemplates, JobBoards, CountryFields, Integrations } from './SettingsMore';
import { TPL_L } from '../forms';
import { Appearance, AbsenceTypes, TrainingSurveys, TrainingSources } from './SettingsV15';
import { PERIODS } from '../objectives';
import { ObjLinkSettings, StaleSettings, ObjCascadeSettings } from './SettingsOptions';
import { euros, norm, fmtDate } from '../util';

type Sec = { id: string; label: string; keys: string };
type Mod = { id: string; label: string; ico: string; desc: string; secs: Sec[] };

export const MODULES: Mod[] = [
  { id: 'groupe', label: 'Groupe et harmonisation', ico: '⧉', desc: 'Pays, entités et marques : réglages hérités du groupe, écarts, verrous, modèles, notifications, identité et vocabulaire par marque, documentation', secs: [
    { id: 'structure', label: 'Structure et marques', keys: 'groupe entité entités pays filiale marque marques structure arbre multi-entités multi-pays tramo axe' },
    { id: 'reglages', label: 'Réglages hérités', keys: 'hérité héritage écart surcharge verrou verrouillé marge modifié ici niveau pays marque relance budget guideline justificatif plage récapitulatif' },
    { id: 'harmonisation', label: 'Harmonisation et écarts', keys: 'harmonisation score écart écarts radar comparer comparaison aligner converger différence pourquoi règle personne chaîne' },
    { id: 'modeles', label: 'Modèles groupe', keys: 'modèle modèles groupe déclinaison version publier formulaire mail workflow campagne propagation' },
    { id: 'notifs', label: 'Catalogue des notifications', keys: 'notification notifications événement canal mail push teams slack texte traduction langue récapitulatif' },
    { id: 'marques', label: 'Identité et vocabulaire par marque', keys: 'marque identité logo couleur palette signature vocabulaire terme renommer coéquipier contraste' },
    { id: 'doc', label: 'Documentation du paramétrage', keys: 'documentation doc paramétrage auditeur intégrateur export générer' }] },
  { id: 'general', label: 'Général', ico: '◎', desc: 'Entreprise, langues, apparence par entité, page d’accueil, agenda connecté, notifications, ton des mails, boîte à idées', secs: [
    { id: 'entreprise', label: 'Entreprise et langues', keys: 'société pays devise langue fuseau' }, { id: 'apparence', label: 'Apparence par entité', keys: 'couleur palette thème image fond accueil logo marque entité' }, { id: 'accueil', label: 'Page d’accueil', keys: 'accueil lien liens utiles application slack intranet anniversaire naissance entreprise afficher masquer rôle manager collaborateur' }, { id: 'agenda', label: 'Agenda et messagerie', keys: 'outlook gmail google calendrier invitation' }, { id: 'notif', label: 'Notifications', keys: 'anniversaire rappel' }, { id: 'ton', label: 'Ton des mails', keys: 'mail ton tutoiement vouvoiement tu vous politesse formule signature prénom nom modèle message notification rappel' }, { id: 'idees', label: 'Idées et support', keys: 'idée idées boîte à idées suggestion vote roadmap nouveautés release notes bug support ticket question amélioration' }, { id: 'simple', label: 'Affichage simplifié', keys: 'simplifier simplification profil onglets essentiel chronologie périmètre absences types rapide mobile' }, { id: 'recurrentes', label: 'Questions récurrentes', keys: 'question récurrente chaque lundi semaine mois programmer rendez-vous rapport automatique slack teams mail' }] },
  { id: 'politiques', label: 'Politiques RH', ico: '§', desc: 'Documents lus par Orla pour répondre aux collaborateurs et vérifier le paramétrage', secs: [
    { id: 'docs', label: 'Documents', keys: 'politique charte accord handbook règlement document pdf télétravail congés frais mutuelle ia vela source' }, { id: 'assistant', label: 'Comment Orla répond', keys: 'assistant chatbot ia garde-fou guardrail architecture contexte annuaire couverture thème mobilité offres' }, { id: 'ecarts', label: 'Écarts de paramétrage', keys: 'écart conformité aligner règle politique paramétrage' }, { id: 'questions', label: 'Questions sans réponse', keys: 'question faq réponse collaborateur sans réponse' }, { id: 'veille', label: 'Veille légale', keys: 'loi législation légal veille changement conformité arrêt maladie congés payés ssp statutory sick pay employment rights act' }] },
  { id: 'flux', label: 'Flux de validation', ico: '⇢', desc: 'Circuits d’approbation par entité, groupes de validateurs réutilisables', secs: [
    { id: 'flows', label: 'Circuits', keys: 'validation approbation workflow position offre absence augmentation ceo drh seuil grade pays entité royaume-uni france' }, { id: 'groupes', label: 'Groupes de validateurs', keys: 'groupe comité validateur membre réutiliser recrutement direction' }, { id: 'relances', label: 'Relance des validations bloquées', keys: 'relance bloquée attente délai jours n+2 délégation' }] },
  { id: 'actions', label: 'Actions RH', ico: '✓', desc: 'Ce qui remonte dans « À traiter », alertes poussées par Orla, mails et invitations proposés', secs: [
    { id: 'hra', label: 'Actions et modèles', keys: 'à traiter tâche hrbp mail réunion invitation modèle entretien de sortie période d’essai cdd' }, { id: 'pourtoi', label: 'Rubrique « Pour toi »', keys: 'pour toi à faire obligatoire facultatif masquer suggestion manager formation échéance deadline' }, { id: 'orla', label: 'Suggestions d’Orla', keys: 'suggestion alerte proactive orla pousse proposer masquer manager signal point d’attention' }] },
  { id: 'core', label: 'Core HR et organisation', ico: '▦', desc: 'Champs par pays, départements, motifs d’événements, promotion et évolution, dates rétroactives, purge des anciens salariés', secs: [
    { id: 'pays', label: 'Champs par pays', keys: 'champ personnalisé pays france royaume-uni sécurité sociale national insurance' }, { id: 'orga', label: 'Structure', keys: 'département organisation' }, { id: 'motifs', label: 'Motifs d’événements', keys: 'sous-motif hire mobilité départ' }, { id: 'retro', label: 'Dates d’effet rétroactives', keys: 'rétroactif rétroactivité date d’effet rappel de salaire paie bulletin trop-perçu validation' }, { id: 'mouvements', label: 'Promotion et évolution', keys: 'promotion évolution mobilité qualification événement grade augmentation seuil définition' }, { id: 'purge', label: 'Purge des anciens salariés', keys: 'purge conservation rgpd ancien salarié départ anonymiser anonymisation durée pays blocage contentieux données personnelles' }, { id: 'impact', label: 'Impacts et plan d’effectifs', keys: 'impact contrôle réorganisation taille équipe span plan effectifs workforce planning scénario budget masse salariale 2027' }, { id: 'sejour', label: 'Titres de séjour et droit au travail', keys: 'titre de séjour visa right to work droit au travail expiration renouvellement share code permis' }] },
  { id: 'absences', label: 'Absences', ico: '◷', desc: 'Types d’absence par pays, compteurs, circuits de validation', secs: [
    { id: 'types', label: 'Types d’absence', keys: 'congés rtt télétravail mariage déménagement maladie validation information justificatif demi-journée pays' }, { id: 'politiques', label: 'Politiques et compteurs', keys: 'congés rtt annual leave compteur politique' }] },
  { id: 'formation', label: 'Formation', ico: '✎', desc: 'Enquêtes de satisfaction, sources de contenus, rôle Admin learning', secs: [
    { id: 'enquetes', label: 'Enquêtes de satisfaction', keys: 'enquête satisfaction à chaud à froid questionnaire formation efficacité' }, { id: 'sources', label: 'Catalogue et contenus', keys: 'linkedin learning scorm vidéo thème catalogue admin learning' }] },
  { id: 'reconnaissance', label: 'Reconnaissance', ico: '✦', desc: 'Kudos et valeurs, badges de compétence, rythme d’apprentissage, plage des notifications', secs: [
    { id: 'kudos', label: 'Kudos', keys: 'kudos merci remerciement valeur valeurs reconnaissance shoutout' }, { id: 'badges', label: 'Badges de compétence', keys: 'badge certification compétence buddy gamification' }, { id: 'rythme', label: 'Rythme d’apprentissage', keys: 'rythme série streak hebdomadaire semaine apprentissage gamification' }, { id: 'notif', label: 'Notifications', keys: 'notification plage horaire déconnexion week-end rappel mail mobile' }] },
  { id: 'competences', label: 'Compétences et mobilité', ico: '✦', desc: 'Compétences sur les profils, recommandations, points forts en revue, offres de mobilité interne', secs: [
    { id: 'profil', label: 'Compétences et recommandations', keys: 'compétence skill niveau débutant avancé expert recommandation endorsement test formation' }, { id: 'revue', label: 'Points forts en revue', keys: 'points forts revue annuelle évaluation compétence manager' }, { id: 'mobilite', label: 'Mobilité interne', keys: 'mobilité interne offre poste candidature ancienneté mois manager politique marketplace' }] },
  { id: 'recrutement', label: 'Recrutement', ico: '◇', desc: 'Candidats et RGPD, anonymisation, cooptation, étapes, fiche d’entretien, modèles d’annonce et de lettre d’offre, job boards', secs: [
    { id: 'rgpd', label: 'Candidats et RGPD', keys: 'rgpd accord consentement candidat base vivier conservation suppression relance ajout linkedin cv' }, { id: 'cooptation', label: 'Cooptation', keys: 'cooptation recommandation prime parrainage referral collaborateur' }, { id: 'anonymiser', label: 'Anonymiser un dossier', keys: 'anonymiser anonymisation effacer supprimer droit à l’oubli rgpd candidat dossier données personnelles cv mail' },
    { id: 'etapes', label: 'Étapes du pipeline', keys: 'étape présélection entretien offre embauche pipeline' }, { id: 'fiche', label: 'Fiche d’entretien', keys: 'compte rendu champ entretien' }, { id: 'annonce', label: 'Modèle d’annonce', keys: 'annonce template job ad avantages processus' }, { id: 'offre', label: 'Lettre d’offre', keys: 'lettre offre template mail' }, { id: 'boards', label: 'Job boards et multiposting', keys: 'linkedin indeed apec multiposting talentplug' }, { id: 'orla', label: 'Candidature avec Orla', keys: 'candidature site carrière postuler conversation cv candidat orla' }, { id: 'carriere', label: 'Espace carrière', keys: 'site carrière espace carrière marque intégrer embed iframe widget culture valeurs vidéo image contenu carte filtres famille pays région télétravail remote pages internes mobilité' }] },
  { id: 'onboarding', label: 'Onboarding et offboarding', ico: '➜', desc: 'Plans d’actions par rapport à la date d’arrivée ou de départ, checklists par acteur, questionnaire', secs: [
    { id: 'plan', label: 'Plans d’actions', keys: 'onboarding offboarding action tâche événement formation formulaire document date pivot arrivée départ responsable informé' },
    { id: 'delais', label: 'Étapes automatiques', keys: 'délai bienvenue promesse informations it questionnaire' }, { id: 'checklists', label: 'Checklists par acteur', keys: 'checklist manager rh it hrbp buddy collaborateur matériel accès rapport d’étonnement' }, { id: 'survey', label: 'Questionnaire à 3 mois', keys: 'enquête nouveaux embauchés' }] },
  { id: 'formulaires', label: 'Formulaires et performance', ico: '▭', desc: 'Modèles de formulaires, périodes d’objectifs', secs: [
    { id: 'modeles', label: 'Modèles de formulaires', keys: 'revue annuelle entretien de parcours professionnel essai feedback' }, { id: 'echelles', label: 'Échelles de notation', keys: 'échelle note notation étoiles valeurs niveau débutant intermédiaire expert atteint dépassé non applicable barre avancement progression' }, { id: 'periodes', label: 'Périodes d’objectifs', keys: 'objectif période semestre smart' }, { id: 'liens', label: 'Objectifs d’entreprise', keys: 'objectif priorité entreprise relier okr alignement pays groupe' }, { id: 'cascade', label: 'Objectifs d’équipe et visibilité', keys: 'objectif équipe cascade public privé profil organigramme' }, { id: 'unaun', label: '1:1 et brouillon de revue', keys: '1:1 one to one point individuel réunion manager résumé notes actions brouillon revue preuves faits sources commentaire' }, { id: 'repetition', label: 'Répétition d’entretien', keys: 'répéter répétition entraîner entraînement entretien difficile coaching jeu de rôle refus promotion feedback' }] },
  { id: 'talentreview', label: 'Talent review', ico: '▣', desc: 'Grille 9 ou 12 cases, axes, visibilité des successeurs par rôle, risque de départ', secs: [
    { id: 'grille', label: 'Grille et axes', keys: 'talent review 9 box nine box 12 cases grille performance potentiel axe matrice succession horizon' }, { id: 'visibilite', label: 'Visibilité et risque de départ', keys: 'successeur succession visibilité rôle profil privé risque de départ rétention manager' }] },
  { id: 'compensation', label: 'Compensation', ico: '€', desc: 'Revue de salaire et bonus (workflow, colonnes, budgets, guidelines par pays, bonus), grades et bandes, benchmark', secs: [
    { id: 'revue', label: 'Revue de salaire : workflow', keys: 'revue salaire augmentation campagne compensation manager n+1 n+2 grade validation executive review circuit éligibilité' },
    { id: 'colonnes', label: 'Colonnes de la revue', keys: 'colonne feuille précédente augmentation date ancienneté poste note performance high potential compa' },
    { id: 'budgets', label: 'Budgets et guidelines par pays', keys: 'budget enveloppe guideline matrice mérite promotion pays france royaume-uni' },
    { id: 'bonus', label: 'Plans de bonus', keys: 'bonus prime variable collectif individuel prorata objectifs résultats département cible' },
    { id: 'bandes', label: 'Grades et bandes', keys: 'grade bande salaire minimum maximum' }, { id: 'bench', label: 'Benchmark', keys: 'marché compa-ratio veille' }] },
  { id: 'reporting', label: 'Reporting', ico: '▤', desc: 'Indicateurs et formules, affichage par rôle, benchmark entre entreprises, confidentialité, exports planifiés', secs: [
    { id: 'indicateurs', label: 'Indicateurs et formules', keys: 'kpi indicateur formule calcul graphique ajouter attrition rémunération masse salariale compa-ratio absentéisme' },
    { id: 'roles', label: 'Affichage par rôle', keys: 'rôle afficher masquer kpi graphique manager hrbp drh ceo visibilité' },
    { id: 'peers', label: 'Benchmark entreprises', keys: 'benchmark entreprises secteur taille effectif comparaison tenant partage' },
    { id: 'confid', label: 'Confidentialité', keys: 'seuil anonymat confidentialité' }, { id: 'exports', label: 'Exports planifiés', keys: 'export excel planifié' }] },
  { id: 'integrations', label: 'Intégrations', ico: '⇄', desc: 'API ouverte, export complet, paie, SSO, agendas, signature, job boards, export SFTP', secs: [
    { id: 'liste', label: 'API et intégrations', keys: 'paie sftp export csv sso entra yousign slack api clé key webhook ouverte données export complet power bi snowflake' }, { id: 'mcp', label: 'Orla dans les assistants IA', keys: 'mcp model context protocol claude chatgpt copilot assistant ia connecteur' }, { id: 'preuves', label: 'Preuves de travail', keys: 'jira notion slack github preuve travail outil ticket revue brouillon consentement' }] },
  { id: 'environnements', label: 'Environnements', ico: '◫', desc: 'Production, préproduction et test, rafraîchissement, copie du paramétrage en production avec Orla', secs: [
    { id: 'liste', label: 'Environnements', keys: 'environnement production préproduction preprod test sandbox bac à sable rafraîchir rafraîchissement copie données fictives' },
    { id: 'copie', label: 'Copier en production', keys: 'copier copie paramétrage préprod prod production migration conflit interface restauration' }] },
  { id: 'audit', label: 'Journal d’audit', ico: '☰', desc: 'Qui a fait quoi, quand, avant et après : écritures, suppressions, paramétrage, exports, actions d’Orla', secs: [
    { id: 'journal', label: 'Journal d’audit', keys: 'journal audit log logs trace historique qui a modifié supprimé suppression écriture modification orla api traçabilité' }] },
  { id: 'connexion', label: 'Connexion et identifiants', ico: '⚿', desc: 'SSO, mot de passe, modes de connexion par population, espace d’arrivée, identifiant unique et doublons', secs: [
    { id: 'modes', label: 'Modes de connexion', keys: 'connexion login population mot de passe identifiant mail première connexion oublié double authentification mfa sms non connectés terrain techniciens' }, { id: 'sso', label: 'SSO', keys: 'sso saml oidc openid entra azure google okta annuaire scim authentification unique' }, { id: 'arrivee', label: 'Espace d’arrivée', keys: 'préboarding preboarding arrivée nouvel arrivant mail perso code lien public vidéo bienvenue promesse' }, { id: 'ids', label: 'Identifiant unique et doublons', keys: 'identifiant unique id payroll matricule paie doublon réembauche mobilité internationale date de naissance' }] },
  { id: 'acces', label: 'Rôles et accès', ico: '⛨', desc: 'Rôles, périmètres et exceptions par personne', secs: [] },
];

export function Settings() {
  const { s, act } = useStore();
  const [mod, sec] = (s.pageArg ?? '').split('/');
  const m = MODULES.find(x => x.id === mod);
  if (!m) return <AdminHome />;
  const cur = m.secs.find(x => x.id === sec) ?? m.secs[0];
  const go = (sid: string) => act.go('parametrage', `${m.id}/${sid}`);
  return (
    <>
      <div className="page-h"><div>
        <button className="btn ghost sm" onClick={() => act.go('parametrage')} style={{ marginBottom: 6 }}>← Administration</button>
        <div className="eyebrow">Administration</div><h1>{m.label}</h1><p className="muted">{m.desc}</p>
      </div></div>
      <div className={"adm" + (m.secs.length > 1 ? "" : " solo")}>
        {m.secs.length > 1 && <nav className="adm-nav" aria-label="Rubriques">{m.secs.map(x => <button key={x.id} className={'adm-l' + (x.id === cur.id ? ' on' : '')} onClick={() => go(x.id)}>{x.label}</button>)}</nav>}
        <div className="adm-body"><Section mod={m.id} sec={cur.id} /></div>
      </div>
    </>
  );
}

const FAMILIES: { t: string; ids: string[] }[] = [
  { t: 'Organisation et accès', ids: ['groupe', 'core', 'acces', 'connexion', 'flux', 'general'] },
  { t: 'Temps et politiques', ids: ['absences', 'politiques', 'actions'] },
  { t: 'Talent', ids: ['recrutement', 'onboarding', 'formation', 'formulaires', 'competences', 'talentreview', 'compensation', 'reconnaissance'] },
  { t: 'Données et système', ids: ['reporting', 'integrations', 'environnements', 'audit'] },
];
const MOD_ICO: Record<string, IconName> = { groupe: 'layers', talentreview: 'target', general: 'gear', politiques: 'book', flux: 'flow', actions: 'check', core: 'org', absences: 'cal', formation: 'grad', reconnaissance: 'star', competences: 'grad', recrutement: 'brief', onboarding: 'arrive', formulaires: 'file', compensation: 'euro', reporting: 'chart', integrations: 'plug', acces: 'shield', connexion: 'shield', environnements: 'layers', audit: 'list' };
const ADMIN_CHIPS = ['Au Royaume-Uni, la relance des validations passe à 5 jours', 'Le télétravail doit être validé par le manager', 'Vérifie que le paramétrage respecte les politiques RH', 'Envoie l’enquête à froid à 2 mois', 'Passe Orféo UK en palette Forêt'];

function AdminHome() {
  const { s, act } = useStore();
  const [q, setQ] = useState('');
  const [ask, setAsk] = useState('');
  const n = norm(q.trim());
  const hits = n.length < 2 ? [] : MODULES.flatMap(m => m.secs.filter(x => norm(`${m.label} ${x.label} ${x.keys}`).includes(n)).map(x => ({ m, x })));
  const open = (m: Mod, sid?: string) => (m.id === 'acces' ? act.go('acces') : act.go('parametrage', sid ? `${m.id}/${sid}` : m.id));
  const send = (t: string) => { if (!t.trim()) return; askVela(t.trim()); setAsk(''); };
  const known = new Set(FAMILIES.flatMap(f => f.ids));
  const fams = FAMILIES.map(f => ({ ...f, mods: f.ids.map(id => MODULES.find(m => m.id === id)).filter(Boolean) as Mod[] }));
  const extra = MODULES.filter(m => !known.has(m.id));
  if (extra.length) fams[fams.length - 1].mods.push(...extra);
  const who = byId(ROLE_PERSON.rh);
  const recent = s.aiLog.slice(0, 3).map(l => ({ t: l.text, by: byId(ROLE_PERSON[l.role as Role])?.name ?? '', when: fmtDate(l.date, { short: true }), go: null as null | string }));
  const shown = recent.length ? recent : [
    { t: 'Arrêt maladie en France : justificatif obligatoire, visible par les RH uniquement', by: who?.name ?? '', when: '2 déc.', go: 'absences/types' },
    { t: `Positions : validation du CEO à partir du grade ${s.config.ceoGradeThreshold}`, by: who?.name ?? '', when: '1 déc.', go: 'flux/flows' },
  ];
  return (
    <>
      <div className="page-h"><div><h1>Administration</h1></div></div>
      <section className="adm-hero">
        <h2>Que veux-tu changer ?</h2>
        <p>Décris le besoin : Orla propose la configuration, montre l’impact et attend ta validation.</p>
        <form className="adm-hin" onSubmit={e => { e.preventDefault(); send(ask); }}>
          <input value={ask} onChange={e => setAsk(e.target.value)} placeholder="Ex. : le télétravail doit être validé par le manager" aria-label="Décris ce que tu veux changer" />
          <button type="button" className="adm-mic" aria-label="Parler à Orla" onClick={() => send(ask || 'Que puis-je paramétrer ?')}><Icon n="mic" s={16} /></button>
          <button type="submit" className="adm-send" aria-label="Envoyer"><Icon n="send" s={15} /></button>
        </form>
        <div className="adm-hchips">{ADMIN_CHIPS.map(c => <button key={c} type="button" onClick={() => send(c)}>{c}</button>)}</div>
      </section>
      <section className="card adm-recent">
        <div className="card-h"><h3>Modifié récemment</h3><button className="btn sm ghost" onClick={() => act.go('parametrage', 'audit/journal')} data-testid="adm-audit">Tout est tracé : journal d’audit</button></div>
        {shown.map((r, i) => (
          <div key={i} className="adm-rr"><span className="adm-rico"><Icon n="spark" s={15} /></span><div><b>{r.t}</b><small className="faint">{r.by ? `${r.by} avec Orla · ${r.when}` : r.when}</small></div>{r.go && <button className="btn sm ghost" onClick={() => act.go('parametrage', r.go!)}>Voir</button>}</div>
        ))}
      </section>
      <div className="adm-allh"><h3>Tous les réglages</h3>
        <div className="adm-search"><Icon n="search" s={15} /><input className="input" value={q} onChange={e => setQ(e.target.value)} placeholder="Chercher un réglage" aria-label="Rechercher un réglage" /></div>
      </div>
      {n.length >= 2 && (
        <section className="card" style={{ marginBottom: 16 }}>
          <div className="card-h"><h3>Résultats</h3><span className="faint">{hits.length} rubrique{hits.length > 1 ? 's' : ''}</span></div>
          {!hits.length && <p className="faint">Aucun réglage ne correspond.</p>}
          <div className="col" style={{ gap: 2 }}>{hits.map(({ m, x }) => <button key={m.id + x.id} className="adm-hit" onClick={() => open(m, x.id)}><span className="adm-ico" aria-hidden="true"><Icon n={MOD_ICO[m.id] ?? 'gear'} s={16} /></span><span><b>{x.label}</b><small className="faint">{m.label}</small></span><span className="faint" aria-hidden="true">›</span></button>)}</div>
        </section>
      )}
      <div className="adm-fams">
        {fams.map(f => (
          <div key={f.t} className="card adm-fam">
            <h4>{f.t}</h4>
            {f.mods.map(m => (
              <button key={m.id} className="adm-tile" onClick={() => open(m)}>
                <span className="adm-ico" aria-hidden="true"><Icon n={MOD_ICO[m.id] ?? 'gear'} s={16} /></span>
                <span><b>{m.label}</b><small className="faint">{m.desc}</small></span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}

function Section({ mod, sec }: { mod: string; sec: string }) {
  const k = `${mod}/${sec}`;
  if (mod === 'groupe') return <GroupSection sec={sec} />;
  switch (k) {
    case 'general/entreprise': return <General />;
    case 'politiques/docs': return <PolicyDocs />;
    case 'politiques/assistant': return <PolicyAssistant />;
    case 'politiques/ecarts': return <PolicyGaps />;
    case 'politiques/questions': return <PolicyQuestions />;
    case 'general/apparence': return <Appearance />;
    case 'general/accueil': return <HomeSettings />;
    case 'absences/types': return <><PolicyNote where="absences/types" /><AbsenceTypes /></>;
    case 'formation/enquetes': return <TrainingSurveys />;
    case 'formation/sources': return <TrainingSources />;
    case 'general/agenda': return <Agenda />;
    case 'general/idees': return <IdeasSettings />;
    case 'general/notif': return <><Notifs /><GamifNotifs /></>;
    case 'competences/profil': return <SkillsSettings sec="profil" />;
    case 'competences/revue': return <SkillsSettings sec="revue" />;
    case 'competences/mobilite': return <SkillsSettings sec="mobilite" />;
    case 'reconnaissance/kudos': return <GamifKudos />;
    case 'reconnaissance/badges': return <GamifBadges />;
    case 'reconnaissance/rythme': return <GamifRhythm />;
    case 'reconnaissance/notif': return <GamifNotifs />;
    case 'flux/flows': return <><PolicyNote where="flux/flows" /><Flows /></>;
    case 'actions/hra': return <HrActions />;
    case 'actions/orla': return <NudgeSettings />;
    case 'flux/groupes': return <ApproverGroups />;
    case 'general/ton': return <ToneSettings />;
    case 'core/pays': return <CountryFields />;
    case 'core/orga': return <ListCard title="Départements" items={DEPARTMENTS} note="Structure modifiable : les réorganisations faites dans l’organigramme mettent cette liste à jour." />;
    case 'core/motifs': return <ListCard title="Sous-motifs d’événement" items={SUBREASONS} note="Référentiel propre à Orféo, utilisé sur les événements Hire, mobilité et départ." />;
    case 'absences/politiques': return <Absences />;
    case 'recrutement/rgpd': return <CandSettings sec="rgpd" />;
    case 'recrutement/anonymiser': return <CandAnon />;
    case 'core/purge': return <AlumniPurge />;
    case 'connexion/modes': return <AccessModes />;
    case 'connexion/sso': return <SsoSettings />;
    case 'connexion/arrivee': return <PreboardingSettings />;
    case 'connexion/ids': return <IdSettings />;
    case 'core/mouvements': return <MovesSettings />;
    case 'core/retro': return <RetroSettings />;
    case 'recrutement/cooptation': return <CandSettings sec="cooptation" />;
    case 'recrutement/etapes': return <RecruitStages />;
    case 'recrutement/fiche': return <InterviewForm />;
    case 'recrutement/annonce': return <AdTemplate />;
    case 'recrutement/offre': return <OfferTemplates />;
    case 'recrutement/boards': return <JobBoards />;
    case 'onboarding/delais': return <OnbDelays />;
    case 'onboarding/plan': return <JourneyPlans />;
    case 'onboarding/checklists': return <ActorChecklists />;
    case 'onboarding/survey': return <Survey />;
    case 'formulaires/modeles': return <FormTemplates />;
    case 'formulaires/echelles': return <ScalesSettings />;
    case 'formulaires/periodes': return <Periods />;
    case 'formulaires/liens': return <ObjLinkSettings />;
    case 'formulaires/cascade': return <ObjCascadeSettings />;
    case 'flux/relances': return <><InheritNote id="relance" /><StaleSettings /></>;
    case 'compensation/revue': return <CompWorkflow />;
    case 'compensation/colonnes': return <CompColumns />;
    case 'compensation/budgets': return <><InheritNote id="budget" /><CompBudgets /></>;
    case 'compensation/bonus': return <CompBonus />;
    case 'talentreview/grille': return <TRGridSettings />;
    case 'talentreview/visibilite': return <TRVisibility />;
    case 'compensation/bandes': return <Bands />;
    case 'compensation/bench': return <BenchRules />;
    case 'reporting/indicateurs': return <RepIndicators />;
    case 'reporting/roles': return <RepRoles />;
    case 'reporting/peers': return <RepPeers />;
    case 'reporting/confid': return <Confid />;
    case 'reporting/exports': return <Exports />;
    case 'environnements/liste': return <EnvList />;
    case 'environnements/copie': return <EnvCopy />;
    case 'audit/journal': return <AuditLog />;
    case 'integrations/liste': return <><ApiOpen /><Integrations /></>;
    case 'integrations/mcp': return <McpSettings />;
    case 'formulaires/unaun': return <OneOnOneSettings />;
    case 'core/impact': return <ImpactSettings />;
    case 'general/simple': return <SimpleSettings />;
    case 'actions/pourtoi': return <TodoMustSettings />;
    case 'general/recurrentes': return <RecurringSettings />;
    case 'politiques/veille': return <LegalWatchSettings />;
    case 'core/sejour': return <RightToWorkSettings />;
    case 'formulaires/repetition': return <RehearsalSettings />;
    case 'integrations/preuves': return <WorkEvidenceSettings />;
    case 'recrutement/orla': return <ChatApplySettings />;
    case 'recrutement/carriere': return <CareersSettings />;
    default: return null;
  }
}

const ListCard = ({ title, items, note }: { title: string; items: string[]; note: string }) => (
  <div className="card col"><h3>{title}</h3>{items.map(x => <div key={x} className="adm-row"><span>{x}</span></div>)}<p className="faint">{note}</p></div>
);

function General() {
  return (
    <div className="card col">
      <h3>Entreprise</h3>
      <div className="adm-row"><span>Raison sociale</span><b>{COMPANY.name} SAS, {COMPANY.name} UK Ltd</b></div>
      <div className="adm-row"><span>Effectif</span><b className="num">{COMPANY.headcount}</b></div>
      <div className="adm-row"><span>Pays</span><b>France, Royaume-Uni</b></div>
      <div className="adm-row"><span>Langues proposées</span><b>Anglais (par défaut), français</b></div>
      <div className="adm-row"><span>Devises d’affichage</span><b>€ EUR, £ GBP</b></div>
      <p className="faint">Chaque utilisateur choisit sa langue et sa devise dans la roue crantée, en haut à droite.</p>
    </div>
  );
}

function Agenda() {
  const { s, act } = useStore();
  return (
    <div className="card col">
      <h3>Agenda connecté</h3>
      <p className="muted">Utilisé pour proposer des créneaux d’entretien et préparer les réunions suggérées par Orla (entretien de sortie, fin de période d’essai…).</p>
      <div className="seg" role="group" aria-label="Agenda">{(['outlook', 'google'] as const).map(c => <button key={c} className={s.config.calendar === c ? 'on' : ''} onClick={() => act.setConfig({ calendar: c })}>{c === 'outlook' ? 'Outlook et Microsoft 365' : 'Google Agenda et Gmail'}</button>)}</div>
    </div>
  );
}

function Notifs() {
  const { s, act } = useStore();
  return (
    <div className="card col">
      <h3>Notifications</h3>
      <label className="check"><input type="checkbox" checked={s.config.birthdayNotif} onChange={e => act.setConfig({ birthdayNotif: e.target.checked })} /><span>Notifier les managers 1 jour ouvré avant l’anniversaire (naissance et ancienneté) d’un membre de leur équipe</span></label>
    </div>
  );
}



const KIND_L: Record<string, string> = { contrat: 'Fin de CDD', depart: 'Départ', essai: 'Fin de période d’essai', arrivee: 'Arrivée', retour: 'Retour d’absence', demission: 'Démission', anciennete: 'Ancienneté' };
const TYPE_L: Record<string, string> = { meeting: 'Réunion', mail: 'Mail', choice: 'Mail ou réunion au choix', checklist: 'Suivi de checklist' };

function HrActions() {
  const { s, act } = useStore();
  const l = s.config.hrActions;
  const [open, setOpen] = useState<string | null>(null);
  const set = (kind: string, patch: Partial<typeof l[number]>) => act.setConfig({ hrActions: l.map(x => x.kind === kind ? { ...x, ...patch } : x) });
  return (
    <div className="card col">
      <h3>Actions proposées aux RH</h3>
      <p className="muted">Choisis les événements qui remontent dans « À traiter » des HRBP et ce qu’Orla prépare quand on clique : invitation dans l’agenda, mail, ou suivi de la checklist du manager. Variables : {'{personne}'}, {'{prenom}'}, {'{manager}'}, {'{prenom_manager}'}, {'{date}'}, {'{signataire}'}.</p>
      {l.map(x => (
        <div key={x.kind} className="hra">
          <div className="hra-h">
            <label className="check"><input type="checkbox" checked={x.on} onChange={e => set(x.kind, { on: e.target.checked })} /><span><b>{KIND_L[x.kind] ?? x.kind}</b><small className="faint"> · {TYPE_L[x.type]}{x.before ? `, ${x.before} j avant` : ''}</small></span></label>
            <button className="btn ghost sm" onClick={() => setOpen(open === x.kind ? null : x.kind)}>{open === x.kind ? 'Fermer' : 'Modifier'}</button>
          </div>
          {open === x.kind && (
            <div className="col" style={{ gap: 8 }}>
              <div className="grid2">
                <Field label="Libellé dans « À traiter »"><input className="input" value={x.label} onChange={e => set(x.kind, { label: e.target.value })} /></Field>
                <Field label="Ce qu’Orla prépare"><select className="input" value={x.type} onChange={e => set(x.kind, { type: e.target.value as any })}>{Object.entries(TYPE_L).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field>
                <Field label="Destinataire"><select className="input" value={x.with} onChange={e => set(x.kind, { with: e.target.value as any })}><option value="manager">Le manager</option><option value="person">Le collaborateur</option></select></Field>
                <Field label="Proposé combien de jours avant"><input className="input num" type="number" min={0} value={x.before} onChange={e => set(x.kind, { before: Number(e.target.value) })} /></Field>
              </div>
              <Field label="Titre de la réunion ou objet du mail"><input className="input" value={x.title} onChange={e => set(x.kind, { title: e.target.value })} /></Field>
              <Field label="Message proposé par défaut" hint="Rédigé par Orla, modifiable ici pour tous et au moment de l’envoi."><textarea className="input" rows={6} value={x.body} onChange={e => set(x.kind, { body: e.target.value })} /></Field>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function Absences() {
  return (
    <div className="card col">
      <h3>Politiques d’absence</h3>
      {ABSENCE_POLICIES.map(p => <div key={p.id} className="adm-row"><span>{p.label}</span><b>{p.counters.map(c => `${c.name} ${c.perYear} j`).join(' · ')}</b></div>)}
      <p className="faint">Le circuit de validation des absences se règle dans Flux de validation.</p>
    </div>
  );
}

function InterviewForm() {
  const { s, act } = useStore();
  const c = s.config;
  const [nf, setNf] = useState({ label: '', type: 'texte' as InterviewField['type'], options: '' });
  const set = (list: InterviewField[]) => act.setConfig({ interviewFields: list });
  const upd = (id: string, p: Partial<InterviewField>) => set(c.interviewFields.map(f => f.id === id ? { ...f, ...p } : f));
  const move = (i: number, d: number) => { const l = [...c.interviewFields]; const [x] = l.splice(i, 1); l.splice(i + d, 0, x); set(l); };
  const hasPret = c.interviewFields.some(f => f.id === 'pretentions' && f.on !== false);
  const hasFour = c.interviewFields.some(f => f.id === 'fourchette');
  const TYPE_L: Record<string, string> = { texte: 'Texte', note: 'Note sur 5', nombre: 'Nombre', liste: 'Liste de choix' };
  return (
    <div className="card col" data-testid="adm-interview">
      <h3>Fiche d’entretien</h3>
      <p className="muted">Les champs que le recruteur et le manager remplissent après un entretien, à la voix ou au clavier. Un champ masqué n’apparaît plus dans la fiche, mais les réponses déjà saisies sont gardées.</p>
      {hasPret && !hasFour && <div className="callout" data-testid="pret-suggest"><span className="ico">✦</span><div><b>Suggestion d’Orla</b><div className="faint">Beaucoup d’entreprises ne demandent plus les prétentions et annoncent la fourchette dans l’offre. Tu peux remplacer le champ par « À l’aise avec la fourchette proposée » : oui, plutôt oui, non. Le benchmark garde alors la rémunération actuelle.</div>
        <div className="row" style={{ gap: 6, marginTop: 6 }}><button className="btn sm primary" onClick={() => { set(c.interviewFields.flatMap(f => f.id === 'pretentions' ? [{ ...f, on: false }, FOURCHETTE_FIELD] : [f])); act.toast('Prétentions remplacées par la fourchette proposée'); }}>Remplacer les prétentions</button><button className="btn sm ghost" onClick={() => askVela('Masque les prétentions salariales dans la fiche d’entretien')}>Les masquer seulement</button></div></div></div>}
      {c.interviewFields.map((f, i) => (
        <div key={f.id} className={'adm-row' + (f.on === false ? ' off' : '')} data-field={f.id}>
          <span className="col" style={{ gap: 2 }}><span>{f.label}</span>{f.type === 'liste' && <small className="faint">{(f.options ?? []).join(' · ')}</small>}</span>
          <span className="row" style={{ gap: 4 }}>
            <span className="pill">{TYPE_L[f.type]}</span>
            <label className="switch" title="Affiché dans la fiche"><input type="checkbox" aria-label={`Afficher ${f.label}`} checked={f.on !== false} onChange={e => upd(f.id, { on: e.target.checked })} /><span>{f.on !== false ? 'Affiché' : 'Masqué'}</span></label>
            <button className="btn ghost sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Monter">↑</button>
            <button className="btn ghost sm" disabled={i === c.interviewFields.length - 1} onClick={() => move(i, 1)} aria-label="Descendre">↓</button>
            <button className="btn ghost sm" onClick={() => set(c.interviewFields.filter((_, j) => j !== i))} aria-label="Retirer">✕</button>
          </span>
        </div>))}
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <input className="input" style={{ flex: 1, minWidth: 140 }} value={nf.label} onChange={e => setNf({ ...nf, label: e.target.value })} placeholder="Ex. Disponibilité" />
        <select className="input" style={{ width: 130 }} value={nf.type} onChange={e => setNf({ ...nf, type: e.target.value as InterviewField['type'] })}><option value="texte">Texte</option><option value="note">Note sur 5</option><option value="nombre">Nombre</option><option value="liste">Liste de choix</option></select>
        {nf.type === 'liste' && <input className="input" style={{ flex: 1, minWidth: 160 }} value={nf.options} onChange={e => setNf({ ...nf, options: e.target.value })} placeholder="Choix séparés par des virgules" />}
        <button className="btn sm" disabled={!nf.label} onClick={() => { set([...c.interviewFields, { id: 'f' + Date.now(), label: nf.label, type: nf.type, ...(nf.type === 'liste' ? { options: nf.options.split(',').map(x => x.trim()).filter(Boolean) } : {}) }]); setNf({ label: '', type: 'texte', options: '' }); }}>Ajouter</button>
      </div>
      <p className="faint" style={{ margin: 0 }}>À la voix : « Remplace les prétentions par l’aise avec la fourchette proposée », « Masque le variable actuel dans la fiche d’entretien ».</p>
    </div>
  );
}

function AdTemplate() {
  const { s, act } = useStore();
  const c = s.config;
  return (
    <div className="card col">
      <h3>Modèle d’annonce Orféo</h3>
      <Field label="Présentation de l’entreprise"><textarea className="input" rows={4} value={c.adTemplate.intro} onChange={e => act.setConfig({ adTemplate: { ...c.adTemplate, intro: e.target.value } })} /></Field>
      <Field label="Avantages"><textarea className="input" rows={4} value={c.adTemplate.perks.join('\n')} onChange={e => act.setConfig({ adTemplate: { ...c.adTemplate, perks: e.target.value.split('\n') } })} /></Field>
      <Field label="Processus de recrutement affiché"><textarea className="input" rows={3} value={c.adTemplate.process.join('\n')} onChange={e => act.setConfig({ adTemplate: { ...c.adTemplate, process: e.target.value.split('\n') } })} /></Field>
      <p className="faint">Commun à toutes les offres. Chaque annonce y ajoute la fiche de poste de la position.</p>
    </div>
  );
}

function OnbDelays() {
  const { s, act } = useStore();
  const c = s.config;
  const num = (k: 'welcomeDelayDays' | 'infoRequestDaysBefore' | 'managerBriefDaysBefore' | 'itListDaysBefore' | 'surveyDaysAfter', label: string, hint: string) => (
    <Field label={label} hint={hint}><input className="input num" type="number" min={0} value={c[k]} onChange={e => act.setConfig({ [k]: Number(e.target.value) } as any)} /></Field>
  );
  return (
    <div className="card col">
      <h3>Délais des étapes automatiques</h3>
      {num('welcomeDelayDays', 'Mail de bienvenue (jours après l’embauche)', 'Invite à signer la promesse d’embauche.')}
      {num('infoRequestDaysBefore', 'Demande d’informations (jours avant l’arrivée)', 'Immédiate si l’arrivée est plus proche.')}
      {num('managerBriefDaysBefore', 'Consignes au manager (jours avant l’arrivée)', '')}
      {num('itListDaysBefore', 'Liste IT et workplace (jours avant l’arrivée)', '')}
      {num('surveyDaysAfter', 'Questionnaire (jours après l’arrivée)', '')}
    </div>
  );
}

function Survey() {
  const { s } = useStore();
  return (
    <div className="card col">
      <h3>Questionnaire à 3 mois</h3>
      {s.config.surveyQuestions.map((q, i) => <div key={i} className="adm-row"><span>{i + 1}. {q.q}</span><span className="pill">{q.type === 'note' ? 'Note 1 à 5' : q.type === 'choix' ? 'Choix' : 'Texte'}</span></div>)}
    </div>
  );
}

function FormTemplates() {
  return (
    <div className="card col">
      <h3>Modèles de formulaires</h3>
      {Object.entries(TPL_L).map(([k, l]) => <div key={k} className="adm-row"><span>{l}</span><span className="pill">{k === 'revue' ? 'Collaborateur, manager, calibration, entretien, signatures' : k === 'upward' ? 'Collaborateur vers manager' : k === 'bienetre' ? 'Collaborateur seul, sans validation' : k === 'pro' ? 'Préparation, entretien, compte rendu, signatures' : 'Collaborateur et manager'}</span></div>)}
      <p className="faint">Les formulaires lancés apparaissent comme des actions à faire chez chaque personne concernée.</p>
    </div>
  );
}

function Periods() {
  return (
    <div className="card col">
      <h3>Périodes d’objectifs</h3>
      {PERIODS.map(p => <div key={p.id} className="adm-row"><span>{p.label}</span><span className="faint">{p.review}</span></div>)}
      <p className="faint">Chaque objectif est rattaché à une période, évaluée dans le formulaire de revue correspondant.</p>
    </div>
  );
}

function Bands() {
  return (
    <div className="card col">
      <h3>Grades et bandes de salaire (France)</h3>
      {GRADES.map(g => <div key={g.code} className="adm-row"><span>{g.label}</span><b className="num">{euros(g.min)} · {euros(g.mid)} · {euros(g.max)}</b></div>)}
      <p className="faint">Minimum, milieu et maximum de bande, en fixe annuel brut. Une offre au-dessus de la bande déclenche la validation C&amp;B.</p>
    </div>
  );
}

const BenchRules = () => (
  <div className="card col"><h3>Benchmark</h3>
    <div className="adm-row"><span>Points minimum pour une statistique</span><b className="num">5</b></div>
    <div className="adm-row"><span>Période</span><b>12 mois glissants</b></div>
    <div className="adm-row"><span>Signalement sous le marché</span><b>Compa-ratio inférieur à 0,95</b></div>
  </div>
);

const Confid = () => (
  <div className="card col"><h3>Seuils de confidentialité</h3>
    <div className="adm-row"><span>Taux et indicateurs</span><b>Pas d’affichage sous 5 personnes</b></div>
    <div className="adm-row"><span>Données de rémunération</span><b>Pas d’affichage sous 10 personnes</b></div>
    <div className="adm-row"><span>Réponses aux enquêtes</span><b>Jamais affichées individuellement</b></div>
  </div>
);

const Exports = () => (
  <div className="card col"><h3>Exports planifiés</h3>
    <div className="adm-row"><span>Effectifs mensuels, Excel, à la DRH et au DAF</span><b>Le 1er du mois</b></div>
    <div className="adm-row"><span>Export paie France, CSV sur SFTP</span><b>Le 20 du mois</b></div>
    <p className="faint">Le format de l’export paie se règle dans Intégrations.</p>
  </div>
);
