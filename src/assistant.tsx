import { groupVoice } from './groupVoice';
import { runAsOrla } from './audit';
import { SEEDED_JOBS } from './data';
import { LANG, trText, t as tx } from './i18n';
import React, { useEffect, useRef, useState } from 'react';
import { useStore, State, ROLE_LABEL, ROLE_PERSON, schedule, needsCeo, candsOf } from './store';
import { PEOPLE, personById, JOB_DESC_CDP, Role, ABSENCE_POLICIES, GRADES } from './data';
import { cap, speak, stopSpeaking, warmup } from './claude';
import { MicButton } from './voice';
import { fmtDate, norm, addDays, firstName, euros } from './util';
import { structureInterview } from './ai';
import { askData } from './pages/Reporting';
import { benchSummary } from './reporting/benchText';
import { journeyVoice, JCtx } from './journeyVoice';
import { journeyTodos } from './journey';
import { eventsOf } from './scope';
import { formVoice, isFormIntent, FReply } from './formVoice';
import { pubVoice, isPubIntent } from './pubVoice';
import { v15Voice, openUpdate, frOf } from './v15Voice';
import { isGamifIntent } from './gamifVoice';
import { managerHello, managerWatch, nudgeVisible } from './nudges';
import { nudgeVoice } from './nudgeVoice';
import { mailFor, fill, openMail, toneVoice } from './mailTone';
import { flowVoice } from './flowVoice';
import { privacyVoice } from './privacyVoice';
import { accessVoice } from './accessVoice';
import { movesVoice } from './moves';
import { mktVoice } from './comp/mktVoice';
import { mgrOnbTasks } from './onboard';
import { meOf } from './gamification';
import { skillsVoice } from './skillsVoice';
import { candVoice, isCandIntent, candActive, candReset } from './candVoice';
import { compVoice, isCompIntent } from './comp/compVoice';
import { supportVoice, isSupportIntent } from './supportVoice';
import { orgPeople } from './OrgChart';
import { deN } from './pages/FormDoc';
import { selfServe, selfFacts, POLICY_TEXT, prepareLeave, prepareAddress, departSim, balanceText, SelfCtx, ConfirmAttach } from './selfservice';
import { policyText, docForLink, polTitle } from './policies';
import type { AbsFile } from './catalog';
import { AttachIcon, AttachChip } from './pages/Absences';
import { slotsFrom, inviteBody, managerUpdate, REJECT_VU, REJECT_NON_VU, offerDefaults, offerTexts, parseOffer } from './pages/Recruiting';

type Msg =
  | { id: string; kind: 'user' | 'bot' | 'sys'; text: string; links?: { label: string; run: () => void }[] }
  | { id: string; kind: 'confirm'; title: string; rows: [string, string][]; run: (file?: AbsFile) => string; state: 'pending' | 'done' | 'cancelled'; confirmLabel?: string; attach?: ConfirmAttach; file?: AbsFile };

const mid = () => Math.random().toString(36).slice(2, 9);
const lcFirst = (x: string) => x.charAt(0).toLowerCase() + x.slice(1);

const WORDS: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, one: 1, two: 2, three: 3, four: 4, five: 5 };

const SUGGESTIONS: Record<Role, string[]> = {
  rh: ['Où sommes-nous sous le marché en rémunération ?', 'Quelle est l’attrition du département Tech ?', 'Crée deux positions de product project manager sous Marc', 'Génère l’annonce et diffuse-la', 'Passe Leïla en entretien', 'Refuse poliment tous les autres candidats', 'Où en est l’arrivée de Leïla ?'],
  hrbp: ['Lance une talent review sur le département Produit', 'Quels événements RH sur mon périmètre ce mois-ci ?', 'Quelle est l’attrition du département Tech ?', 'Quelle fourchette de marché pour un product manager G9 ?'],
  recruteur: ['Ajoute un candidat', 'Quelle fourchette de marché pour un product manager G9 ?', 'Quels sont les meilleurs candidats ?', 'Passe Paul Mercier en entretien'],
  drh: ['Quel est l’absentéisme à Nantes ?', 'Où sommes-nous sous le marché en rémunération ?', 'Valide les positions en attente', 'Qu’est-ce qui attend ma validation ?'],
  ceo: ['Quelle est l’attrition du département Tech ?', 'Combien de salariés à Londres ?', 'Valide les positions de product project manager', 'Combien coûtent ces deux postes ?'],
  manager: ['Comment se situe le turnover de mon équipe ?', 'Comment progresser sur le feedback ?', 'Je dois recruter un product designer', 'Quelque chose à surveiller dans mon équipe ?', 'Crée un petit-déjeuner d’accueil pour Leïla'],
  collab: ['Je recommande quelqu’un pour l’offre Business developer', 'Il me reste combien de jours de RTT ?', 'Quelle est la politique de télétravail ?', 'Comment marche l’intéressement ?'],
  journeh: ['Il me reste combien de jours de RTT ?', 'J’ai déménagé, j’ai droit à combien de jours ?', 'Pose-moi 4 jours de RTT entre le 25/11 et le 29/11', 'Si je démissionne demain, combien me sera payé ?', 'Comment marche l’intéressement ?', 'Je peux télétravailler depuis le Portugal ?', 'Ajoute ma fille à la mutuelle', 'Qu’est-ce que je dois faire avant mon arrivée ?'],
};

/** Suggestions de la page ouverte : absences, formation, administration. */
const PAGE_CHIPS: Record<string, Partial<Record<Role, string[]>>> = {
  absences: {
    manager: ['Qui est absent aujourd’hui ?', 'Valide les congés de Léa'], hrbp: ['Qui est absent aujourd’hui ?'], drh: ['Qui est absent aujourd’hui ?'],
    collab: ['Je suis en télétravail vendredi', 'Pose-moi le 8 janvier en RTT'], rh: ['Le télétravail doit être validé par le manager'],
  },
  formation: {
    manager: ['Valide la formation d’Élise', 'Inscris-moi à la formation feedback'], hrbp: ['Où en est le module phishing ?', 'Assigne la formation négociation à Hugo et Sami', 'Crée une formation Pitcher son produit en présentiel le 15 février à Lyon, 12 places, validation manager'],
    drh: ['Où en est le module phishing ?'], collab: ['Quelles formations sont obligatoires ?', 'Lance l’e-learning phishing', 'Inscris-moi à la formation prise de parole'], recruteur: ['Quelles formations sont obligatoires ?'], ceo: ['Quelles formations sont obligatoires ?'],
  },
  talentreview: { hrbp: ['Lance une talent review sur le département Produit', 'Démarre la séance', 'Qui sont les successeurs de Marc ?'], drh: ['Lance une talent review sur l’équipe de Thomas', 'Démarre la séance', 'Qui sont les successeurs de Claire ?'] },
  parametrage: { rh: ['Passe Orféo UK en palette Forêt', 'Le télétravail doit être validé par le manager', 'Envoie l’enquête à froid à 2 mois'], drh: ['Passe Orféo UK en palette Forêt'] },
};
const pageChips = (st: State) => PAGE_CHIPS[st.page]?.[st.role] ?? [];

/** Suggestions liées aux formulaires réellement à remplir : elles ouvrent le formulaire et Orla guide la saisie. */
function formChips(st: State): string[] {
  if (st.role === 'journeh') return [];
  const me = ROLE_PERSON[st.role];
  const live = st.forms.filter(f => !f.past);
  const out: string[] = [];
  if (st.role === 'manager') {
    const team = orgPeople(st).filter(p => p.managerId === me);
    const todo = live.filter(f => f.tpl === 'revue' && f.mgrStatus !== 'termine' && f.selfStatus === 'termine' && team.some(p => p.id === f.person)).sort((a, b) => Number(b.person === 'hugo') - Number(a.person === 'hugo'));
    const p = todo[0] && team.find(x => x.id === todo[0].person);
    if (p) out.push(`Aide-moi à remplir la revue annuelle ${deN(p.name)}`);
  }
  if (live.some(f => f.person === me && f.tpl === 'revue' && f.selfStatus !== 'termine')) out.push('Je veux faire mon auto-évaluation');
  if (live.some(f => f.person === me && f.tpl === 'bienetre' && f.selfStatus !== 'termine')) out.push('Je veux répondre au questionnaire Bien-être 2026');
  return out;
}

const J_PHRASE: Record<string, string> = {
  'journeh:j-secu': 'Lance ma formation sécurité', 'journeh:j-revue': 'Je veux faire mon auto-évaluation', 'journeh:j-path': 'Inscris-moi au parcours manager', 'journeh:j-engag': 'Ouvre le baromètre d’engagement',
  'manager:j-conges': 'Valide les congés de Leïla', 'manager:j-anniv': 'Envoie un kudos à Leïla', 'manager:j-revue': 'Évalue Leïla', 'manager:j-augm': 'Propose une augmentation pour Leïla', 'manager:j-key': 'Propose Leïla en key people', 'manager:j-path': 'Valide l’inscription de Leïla au parcours', 'manager:j-promo': 'Propose la promotion de Leïla',
  'hrbp:j-augm': 'Valide la revue de rémunération', 'hrbp:j-key': 'Marque Leïla high potential', 'hrbp:j-promo': 'Valide la promotion de Leïla', 'hrbp:j-reorg': 'Applique la réorganisation', 'hrbp:j-engag': 'Planifie des stay interviews',
  'recruteur:j-rehire': 'Recontacte Leïla',
  'rh:j-revue': 'Lance la campagne d’évaluation de la performance', 'rh:j-augm': 'Lance la campagne de rémunération', 'rh:j-newhr': 'Donne à Sophie Arnaud les droits HRBP sur le Marketing', 'rh:j-reorg': 'Fusionne le Marketing et le Branding',
};

export const MANAGER_FACTS = `Données de l'équipe Produit de Marc Dubois (14 personnes en N-n) : turnover sur 12 mois 14 % (2 départs, dont 1 avant 1 an d'ancienneté), contre 9 % pour les équipes produit comparables et 11 % pour Orféo. Motifs de départ : évolution de carrière, manque de feedback (questionnaire de sortie). Contenus utiles : guide « Réussir ses 1:1 » (8 min), podcast « Retenir ses talents produit » (15 min), modèle de plan de développement. Formation « Donner un feedback qui fait progresser » : prochaine session à distance le 14 janvier 2027, 9 h 30 à 12 h 30 sur Teams, 3 places restantes. Vivier : Paul Mercier (noté 4 sur 5 en entretien pour chef de produit), Amélie Dufour (86 % de correspondance), Élise Morel (UX researcher, 58 % de correspondance, intéressée par le design). Pas d'étoiles sur les candidats : un pourcentage de correspondance, puis une note après l'entretien, mobilité interne : Camille Roy, designer au marketing. Congés : Léa Fontaine doit solder 9 jours et Hugo Martin 7 jours avant le 31 mai 2027 (politique congés Orféo : report impossible au-delà). Rémunération : Hugo Martin est à 52 500 €, compa-ratio 0,91, sous la médiane du grade G9 alors que sa performance est « au-dessus des attentes ». Égalité : écart de salaire femmes hommes de 6 % à poste et grade comparables dans l'équipe, contre 2 % au niveau d'Orféo.`;

function summary(s: State) {
  const pos = s.positions.filter(p => !['pos-001', 'pos-002', 'pos-004'].includes(p.id)).map(p => `${p.code} ${p.title} [${p.status}] manager=${personById(p.managerId)?.name} grade=${p.grade}${p.jobId ? ' annonce=' + p.jobId : ''}`).join('\n');
  const jobs = s.jobs.map(j => `${j.id} ${j.title} statut=${j.status} postes=${j.positionIds.length} pourvus=${j.filled}`).join('\n') || 'aucune';
  const cands = s.jobs.some(j => j.status !== 'brouillon') ? s.candidates.filter(c => s.today >= c.appliedAt).map(c => `${c.name} ${c.match}% offre=${c.jobId ?? 'demo'} étape=${c.stage}${c.interview?.form ? ' fiche=oui' : ''}${c.offer ? ` proposition=${c.offer.salary}€+${c.offer.bonus}%` : ''}`).join('\n') : 'pas encore de candidatures visibles';
  const o = s.onboarding;
  const onb = o ? `Embauche de ${s.candidates.find(c => c.id === o.candidateId)?.name} le ${o.hireDate}, arrivée ${o.startDate}. Étapes : ${schedule(s).map(e => `${e.label} (${e.date}) ${o.sent[e.key] ? 'envoyé' : 'planifié'}`).join(' ; ')}. Promesse signée: ${o.esigned ? 'oui' : 'non'}. Infos perso: ${o.info ? 'oui' : 'non'}. Checklist manager: ${o.checklist.filter(c => c.done).length}/${o.checklist.length}.` : 'aucun onboarding en cours';
  return `Date simulée : ${s.today}. Utilisateur actuel : ${ROLE_LABEL[s.role]}.\n${s.role === 'manager' ? MANAGER_FACTS + '\nAlertes à ne pas évoquer spontanément (masquées par l’utilisateur ou désactivées par l’Admin HRIS) : ' + (['conges', 'salaire', 'egalite', 'turnover'].filter(k => !nudgeVisible(s, k, meOf(s))).join(', ') || 'aucune') + '\n' : ''}Positions :\n${pos}\nAnnonces :\n${jobs}\nCandidatures :\n${cands}\nOnboarding : ${onb}\nParamètres : bienvenue J+${s.config.welcomeDelayDays}, infos J-${s.config.infoRequestDaysBefore}, manager J-${s.config.managerBriefDaysBefore}, IT J-${s.config.itListDaysBefore}, questionnaire J+${s.config.surveyDaysAfter}.`;
}

export function Assistant({ onClose }: { onClose: () => void }) {
  const { s, get, act } = useStore();
  const [msgs, setMsgs] = useState<Msg[]>([{ id: 'hello', kind: 'bot', text: 'Bonjour, je suis Orla. Dis-moi ce que tu veux faire dans l’outil : je pose les questions utiles, je prépare l’action et tu valides.' }]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [voiceOut, setVoiceOut] = useState(true);
  const [mode, setMode] = useState<'ia' | 'local' | '?'>('?');
  const logRef = useRef<HTMLDivElement>(null);
  const pending = useRef<{ intent: string; slots: Record<string, any> } | null>(null);
  const remindLink = useRef<() => void>(() => {});
  const histRef = useRef<{ role: 'user' | 'assistant'; content: string }[]>([]);

  useEffect(() => { warmup(); cap('sample').then(x => setMode(x ? 'ia' : 'local')); }, []);
  useEffect(() => {
    pending.current = null; candReset(s.role);
    // Chaque persona repart d'une conversation propre : on ne garde pas l'accueil d'un autre rôle.
    setMsgs(x => x.filter(m => m.id === 'hello')); histRef.current = [];
    if (s.role === 'manager') bot(managerHello(s, meOf(s)), false);
  }, [s.role]);
  useEffect(() => { logRef.current?.scrollTo({ top: 1e6, behavior: 'smooth' }); }, [msgs]);

  const push = (m: Msg) => setMsgs(x => [...x, m]);
  const bot = (raw: string, say = true, links?: { label: string; run: () => void }[]) => { const text = trText(raw); push({ id: mid(), kind: 'bot', text, links }); histRef.current.push({ role: 'assistant', content: text }); if (say && voiceOut) speak(text); };
  const confirm = (title: string, rows: [string, string][], run: (file?: AbsFile) => string, confirmLabel?: string, attach?: ConfirmAttach) => push({ id: mid(), kind: 'confirm', title, rows, run, state: 'pending', confirmLabel, attach });

  // ---------- Outils partagés (IA et mode local) ----------
  const findCand = (name: string) => { const n = norm(name); return get().candidates.find(c => norm(c.name) === n || norm(c.name).includes(n) || n.includes(norm(firstName(c.name)))); };
  const findPerson = (name?: string) => { if (!name) return undefined; const n = norm(name); return PEOPLE.find(p => norm(p.name).includes(n) || n.includes(norm(firstName(p.name)))); };
  const curJob = () => { const g = get(); const here = g.page === 'recrutement' ? g.jobs.find(j => j.id === g.pageArg) : undefined; return here ?? g.jobs.find(j => !SEEDED_JOBS.includes(j.id) && j.status === 'publiee') ?? g.jobs.find(j => !SEEDED_JOBS.includes(j.id)); };

  const tools = {
    naviguer: ({ page }: any) => { act.go(page); return `Page ${page} ouverte.`; },
    creer_positions: (a: any) => {
      const mgr = findPerson(a.manager) ?? personById('marc')!;
      // Position la plus proche : même intitulé, sinon chef de produit pour un métier produit (jamais un designer pour « product »).
      const nt = norm(a.titre);
      const isProduct = /product|produit/.test(nt) && !/design/.test(nt);
      const similar = get().positions.find(p => norm(p.title) === nt) ?? (isProduct ? get().positions.find(p => p.id === 'pos-003') : get().positions.find(p => norm(p.title).includes(nt)));
      const d = {
        title: a.titre[0].toUpperCase() + a.titre.slice(1), jobFamily: a.job_family || similar?.jobFamily || 'Product Management', grade: a.grade || (/project/i.test(a.titre) ? 'G8' : similar?.grade) || 'G9',
        dept: a.departement || mgr.dept, costCenter: a.cost_center || (a.site === 'Paris' ? 'CC-420' : 'CC-410'), location: a.site || mgr.location, contract: a.contrat || 'CDI',
        managerId: mgr.id, hrbpId: findPerson(a.hrbp)?.id || 'ines', compManagerId: mgr.id, jobDesc: isProduct ? JOB_DESC_CDP : '',
      };
      const n = Number(a.nombre) || 1;
      confirm(`Créer ${n} position${n > 1 ? 's' : ''} « ${d.title} »`, [
        ['Rattachement', `${mgr.name}, ${mgr.title}`], ['Job family', d.jobFamily], ['Grade', d.grade + (similar ? (d.grade !== similar.grade ? (LANG === 'en' ? ` (one level below ${similar.code}, ${tx(similar.title)})` : ` (un cran sous ${similar.code}, ${similar.title})`) : (LANG === 'en' ? ` (same as ${similar.code})` : ` (comme ${similar.code})`)) : '')], ['Département', d.dept], ['Cost center', d.costCenter], ['Site', d.location], ['HRBP', personById(d.hrbpId)!.name], ['Comp. manager', mgr.name], ['Fiche de poste', d.jobDesc ? 'Rédigée par Orla' : 'À compléter'], ['Circuit', needsCeo(d.grade, get().config) ? 'DRH puis CEO' : `DRH seule (CEO à partir de ${get().config.ceoGradeThreshold})`],
      ], () => { act.createPositions(d, n, true); act.go('positions'); return `${n} position${n > 1 ? 's créées' : ' créée'} et envoyée${n > 1 ? 's' : ''} en validation à Hélène Marchal (DRH).`; }, 'Créer et envoyer en validation');
      return 'Carte de confirmation affichée à l’utilisateur. Attends sa validation, ne recrée pas les positions.';
    },
    decider_positions: ({ decision }: any) => {
      const st = get().role === 'drh' ? 'validation_drh' : get().role === 'ceo' ? 'validation_ceo' : null;
      if (!st) return 'Seuls la DRH et le CEO peuvent valider. Suggère de changer de rôle.';
      const g = get(); const list = g.positions.filter(p => p.status === st);
      if (!list.length) {
        // Le CEO ne valide qu'à partir du seuil de grade : on explique pourquoi rien ne l'attend.
        const below = st === 'validation_ceo' ? g.positions.filter(p => !needsCeo(p.grade, g.config) && (p.status === 'validation_drh' || p.approvals.some(x => x.date === g.today))) : [];
        if (below.length) {
          const pl = below.length > 1; const pend = below.some(p => p.status === 'validation_drh');
          return `Rien n’attend ta validation : ${pl ? `ces ${below.length} positions sont` : 'cette position est'} en ${below[0].grade}, sous le seuil de validation du CEO (${g.config.ceoGradeThreshold}). Hélène Marchal, DRH, ${pend ? (pl ? 'les valide seule' : 'la valide seule') : (pl ? 'les a déjà validées seule' : 'l’a déjà validée seule')}. Ce seuil se règle dans l’administration.`;
        }
        return 'Aucune position en attente pour ce rôle.';
      }
      const ok = decision !== 'refuser';
      const toCeo = st === 'validation_drh' ? list.filter(p => needsCeo(p.grade, g.config)).length : 0;
      confirm(`${ok ? 'Valider' : 'Refuser'} ${list.length} position${list.length > 1 ? 's' : ''}`, list.map(p => [p.code, `${p.title}, ${p.grade}, ${personById(p.managerId)?.name}`] as [string, string]),
        () => { act.decide(list.map(p => p.id), ok ? 'ok' : 'ko'); return ok ? (toCeo === list.length ? 'Validé. Thomas Bernard (CEO) est notifié.' : toCeo ? `Validé. ${toCeo} position${toCeo > 1 ? 's partent' : ' part'} chez Thomas Bernard (CEO), les autres sont ouvertes et Camille peut générer l’annonce.` : 'Validé. Camille peut générer l’annonce.') : 'Refus enregistré, Camille est prévenue.'; }, ok ? 'Valider' : 'Refuser');
      return 'Carte de confirmation affichée.';
    },
    generer_annonce: () => {
      const g = get().positions.filter(p => p.status === 'approuvee' && !p.jobId && p.managerId === 'marc');
      if (!g.length) return 'Aucune position approuvée sans annonce. Il faut d’abord la validation de la DRH, et du CEO à partir du seuil de grade.';
      act.createJob(g.map(p => p.id)); return `Annonce générée pour ${g.length} postes avec le modèle Orféo, page recrutement ouverte.`;
    },
    diffuser_annonce: () => { const j = curJob(); if (!j) return 'Aucune annonce à diffuser.'; act.publishJob(j.id); act.go('recrutement', j.id); return 'Annonce diffusée sur LinkedIn, Welcome to the Jungle et Indeed.'; },
    passer_en_entretien: ({ candidat }: any) => {
      const c = findCand(candidat); if (!c) return `Candidat introuvable : ${candidat}.`;
      const slots = slotsFrom(get().today);
      confirm(`Inviter ${c.name} en entretien`, [['Créneaux', slots.join('\n')], ['Agenda', `Outlook de ${firstName(personById(ROLE_PERSON[get().role])?.name ?? 'Lucie Moreau')}`], ['Mail', 'Invitation avec choix du créneau']], () => { act.moveToInterview(c.id, slots, inviteBody(c, slots)); return `${c.name} passe en entretien, invitation envoyée.`; }, 'Envoyer l’invitation');
      return 'Carte de confirmation affichée.';
    },
    remplir_fiche_entretien: async ({ candidat, notes }: any) => {
      const c = findCand(candidat); if (!c) return `Candidat introuvable : ${candidat}.`;
      const r = await structureInterview(notes, get().config.interviewFields);
      act.saveInterview(c.id, { ...(c.interview?.form ?? {}), ...Object.fromEntries(Object.entries(r.values).filter(([, v]) => v)) }, notes);
      return `Fiche de ${c.name} remplie : ${JSON.stringify(r.values)}`;
    },
    point_hiring_manager: () => {
      const who = openUpdate(get(), act); if (!who) return 'Pas d’annonce en cours.';
      return `Fenêtre du point à ${who} ouverte, pré-remplie : l’utilisateur peut modifier puis envoyer.`;
    },
    faire_offre: ({ candidat, salaire, bonus, date_arrivee, contrat, phrase }: any) => {
      const c = findCand(candidat); if (!c) return `Candidat introuvable : ${candidat}.`;
      let o = offerDefaults(get(), c);
      if (phrase) o = parseOffer(norm(phrase), o);
      if (salaire) o.salary = Number(salaire) < 1000 ? Number(salaire) * 1000 : Number(salaire);
      if (bonus !== undefined && bonus !== null && bonus !== '') o.bonus = Number(bonus);
      if (date_arrivee) o.start = date_arrivee;
      if (contrat) o.contract = contrat;
      const tx = offerTexts(get(), c, o);
      confirm(`Faire une offre à ${c.name}`, [['Contrat', o.contract], ['Fixe', euros(o.salary) + ' brut annuel'], ['Variable', `${o.bonus} % du fixe`], ['Arrivée', fmtDate(o.start, { day: true })], ['Lettre', 'Générée depuis le modèle Orféo, envoyée au candidat pour signature électronique']],
        () => { act.makeOffer(c.id, { ...o, letter: tx.letter }, tx.mail); return `Offre envoyée à ${c.name}. Dès qu’elle signe, tu pourras passer en embauche.`; }, 'Envoyer l’offre');
      return 'Carte affichée.';
    },
    embaucher: ({ candidat, date_arrivee }: any) => {
      const c = findCand(candidat); if (!c) return `Candidat introuvable : ${candidat}.`;
      const start = date_arrivee || c.offer?.start || '2027-02-01';
      confirm(`Embaucher ${c.name}`, [['Arrivée', fmtDate(start, { day: true })], ['Déclenche', 'Bienvenue J+1, infos M-1, consignes manager, IT, jour 1, questionnaire M+3']], () => { act.hire(c.id, start); act.go('recrutement'); return `${c.name} est embauchée. Le parcours d’onboarding est lancé. Veux-tu que je réponde aux autres candidats ?`; }, 'Confirmer l’embauche');
      return 'Carte affichée.';
    },
    refuser_autres: ({ sauf }: any) => {
      const j = curJob(); if (!j) return 'Pas d’annonce.';
      const keep = (sauf || []).map((n: string) => findCand(n)?.id).filter(Boolean);
      const list = candsOf(get(), j).filter(c => !['offre', 'embauche', 'refuse'].includes(c.stage) && !keep.includes(c.id));
      const vu = list.filter(c => !['nouveau', 'preselection'].includes(c.stage) || c.interview?.form).length;
      confirm(`Répondre à ${list.length} candidats`, [['Vus en entretien', `${vu}, mail personnalisé`], ['Non rencontrés', `${list.length - vu}, mail standard`], ['Gardés', keep.length ? keep.map((id: string) => get().candidates.find(c => c.id === id)!.name).join(', ') : 'Aucun'], ['Annonce', 'Reste ouverte pour le second poste']],
        () => { act.rejectOthers(j.id, list.map(c => c.id), REJECT_VU, REJECT_NON_VU); return `${list.length} mails envoyés. L’annonce reste en ligne pour le second poste.`; }, 'Envoyer les réponses');
      return 'Carte affichée.';
    },
    inscrire_formation: () => v15Voice('inscris-moi à la formation feedback', { s: get(), act, confirm })?.text ?? 'Carte affichée.',
    relancer_conges: () => {
      const g = get(); const m = mailFor(g, 'conges');
      const to = [{ name: 'Léa Fontaine', vars: { prenom: 'Léa', nom: 'Fontaine', jours: '9' } }, { name: 'Hugo Martin', vars: { prenom: 'Hugo', nom: 'Martin', jours: '7' } }];
      const sender = { name: 'Marc Dubois' };
      confirm('Rappel de congés à solder avant le 31 mai', [['Léa Fontaine', '9 jours à poser'], ['Hugo Martin', '7 jours à poser'], ['Objet', fill(m.subject, to[0].vars)], ['Message', fill(m.body, { ...to[0].vars, signataire: sender.name, signataire_prenom: 'Marc' }).split('\n').filter(Boolean).slice(0, 2).join(' ') + ' …']],
        () => { act.pushMails(to.map(x => ({ to: x.vars.prenom.toLowerCase() + '.' + x.vars.nom.toLowerCase() + '@orfeo.io', toLabel: x.name, audience: 'collab' as const, kind: 'Rappel congés', subject: fill(m.subject, x.vars), body: fill(m.body, { ...x.vars, signataire: sender.name, signataire_prenom: 'Marc' }) }))); act.toast('2 rappels envoyés'); return 'Rappels envoyés à Léa et Hugo, avec le lien vers la politique de congés.'; }, 'Envoyer les rappels');
      remindLink.current = () => openMail({ tpl: 'conges', to, sender, title: 'Rappel de congés à solder' });
      return 'Carte affichée.';
    },
    changer_date: ({ date }: any) => { act.setDate(date); return `Date simulée : ${date}.`; },
    changer_parametre: ({ cle, valeur }: any) => { act.setConfig({ [cle]: Number(valeur) } as any); return `Paramètre ${cle} = ${valeur}.`; },
    interroger_donnees: ({ question }: any) => askData(String(question || ''), get().role) ?? 'Indicateurs disponibles : effectif, attrition, turnover des moins d’un an, absentéisme, formation, part de femmes, écart de salaire, engagement. Filtres : département, site, manager.',
    benchmark_remuneration: ({ question }: any) => benchSummary(String(question || ''), get().role),
    creer_evenement: ({ titre, date, heure, lieu }: any) => {
      const o = get().onboarding; if (!o) return 'Pas d’arrivée prévue.';
      const d = date || o.startDate;
      confirm(`Créer « ${titre || 'Petit-déjeuner d’accueil'} »`, [['Quand', `${fmtDate(d, { day: true })} à ${heure || '09:00'}`], ['Où', lieu || 'Lyon, cafétéria du 3e étage'], ['Invités', 'Léa, Hugo, Sami, Inès, Leïla']],
        () => { act.addEvent({ title: titre || 'Petit-déjeuner d’accueil de Leïla', date: d, time: heure || '09:00', place: lieu || 'Lyon, cafétéria du 3e étage', invitees: ['lea', 'hugo', 'sami', 'ines', 'journeh'] }); return 'Événement créé et invitations envoyées.'; }, 'Créer et inviter');
      return 'Carte affichée.';
    },
    poser_absence: ({ type, debut, fin, nombre_annonce }: any) => prepareLeave(selfCtx(), type || 'Congés payés', debut, fin || debut, Number(nombre_annonce) || undefined).text,
    mettre_a_jour_adresse: ({ adresse }: any) => prepareAddress(selfCtx(), adresse).text,
    simuler_depart: () => departSim(get()),
    mes_soldes: () => balanceText(get()),
    action_parcours: ({ demande }: any) => journeyVoice(String(demande || ''), jCtx())?.text ?? 'Action non reconnue. Demande la précision qui manque à l’utilisateur.',
    candidats_cooptation: ({ demande }: any) => candVoice(String(demande || ''), { s: get(), act, confirm })?.text ?? 'Demande non reconnue. Demande le profil (LinkedIn ou CV collé), le nom ou l’offre.',
    alertes_mails_circuits: ({ demande }: any) => { const c = { s: get(), act, confirm }; const d = String(demande || ''); return (nudgeVoice(d, c) ?? toneVoice(d, c) ?? flowVoice(d, c) ?? accessVoice(d, c) ?? privacyVoice(d, c))?.text ?? 'Demande non reconnue. Précise l’alerte, le réglage du ton des mails ou le circuit de validation.'; },
    competences_mobilite: ({ demande }: any) => skillsVoice(String(demande || ''), { s: get(), act, confirm })?.text ?? 'Demande non reconnue. Demande la compétence, la personne ou l’offre qui manque.',
    absences_formation: ({ demande }: any) => v15Voice(String(demande || ''), { s: get(), act, confirm })?.text ?? 'Demande non reconnue. Demande la précision qui manque (personne, formation, dates).',
    revue_remuneration: ({ demande }: any) => compVoice(String(demande || ''), { s: get(), act, confirm })?.text ?? 'Demande non reconnue. Demande la précision qui manque (pays, dates, personne, montant).',
    support_produit: ({ demande }: any) => supportVoice(String(demande || ''), { s: get(), act, confirm })?.text ?? 'Demande non reconnue : demande à l’utilisateur s’il s’agit d’un bug, d’une idée ou d’une question.',
    libre_service: ({ demande }: any) => selfServe(String(demande || ''), selfCtx())?.text ?? 'Demande non reconnue, réponds avec les politiques.',
  } as Record<string, (a: any) => any>;
  function selfCtx(): SelfCtx { return { s: get(), confirm, act }; }
  function jCtx(): JCtx { return { s: get(), confirm, act }; }

  const TOOL_DEFS = [
    { name: 'naviguer', description: 'Ouvre une page de l’outil.', inputSchema: { type: 'object', properties: { page: { type: 'string', enum: ['accueil', 'positions', 'recrutement', 'onboarding', 'salarie', 'equipe', 'portail', 'mails', 'parametrage', 'acces', 'reporting', 'benchmark'] } }, required: ['page'] } },
    { name: 'creer_positions', description: 'Prépare la création de positions identiques (une position = un siège). Affiche une carte que l’utilisateur valide. Appelle-la seulement quand titre, nombre et manager sont connus ; déduis le reste des positions similaires.', inputSchema: { type: 'object', properties: { titre: { type: 'string' }, nombre: { type: 'number' }, manager: { type: 'string', description: 'Nom du manager de rattachement' }, departement: { type: 'string' }, grade: { type: 'string', description: 'G7 à G11' }, job_family: { type: 'string' }, site: { type: 'string', enum: ['Lyon', 'Paris', 'Nantes', 'Londres'] }, hrbp: { type: 'string' }, cost_center: { type: 'string' }, contrat: { type: 'string' } }, required: ['titre', 'nombre', 'manager'] } },
    { name: 'decider_positions', description: 'DRH ou CEO : valide ou refuse les positions en attente pour son rôle.', inputSchema: { type: 'object', properties: { decision: { type: 'string', enum: ['valider', 'refuser'] } }, required: ['decision'] } },
    { name: 'generer_annonce', description: 'Transforme les positions approuvées en une annonce unique avec le modèle Orféo.', inputSchema: { type: 'object', properties: {} } },
    { name: 'diffuser_annonce', description: 'Diffuse l’annonce sur LinkedIn, Welcome to the Jungle et Indeed.', inputSchema: { type: 'object', properties: {} } },
    { name: 'passer_en_entretien', description: 'Passe un candidat en entretien et lui propose 3 créneaux de l’agenda.', inputSchema: { type: 'object', properties: { candidat: { type: 'string' } }, required: ['candidat'] } },
    { name: 'remplir_fiche_entretien', description: 'Remplit la fiche d’entretien d’un candidat à partir de notes dictées.', inputSchema: { type: 'object', properties: { candidat: { type: 'string' }, notes: { type: 'string' } }, required: ['candidat', 'notes'] } },
    { name: 'point_hiring_manager', description: 'Prépare le mail de point d’étape au hiring manager.', inputSchema: { type: 'object', properties: {} } },
    { name: 'faire_offre', description: 'Fait une offre à un candidat : génère la lettre d’offre depuis le modèle et l’envoie. Salaire en euros brut annuel, bonus en % du fixe.', inputSchema: { type: 'object', properties: { candidat: { type: 'string' }, salaire: { type: 'number' }, bonus: { type: 'number' }, date_arrivee: { type: 'string', description: 'AAAA-MM-JJ' }, contrat: { type: 'string', enum: ['CDI', 'CDD', 'Alternance', 'Stage'] } }, required: ['candidat'] } },
    { name: 'embaucher', description: 'Passe un candidat en embauche, ce qui lance l’onboarding.', inputSchema: { type: 'object', properties: { candidat: { type: 'string' }, date_arrivee: { type: 'string', description: 'AAAA-MM-JJ' } }, required: ['candidat'] } },
    { name: 'refuser_autres', description: 'Envoie un refus poli aux autres candidats (mail différent selon vu en entretien ou non).', inputSchema: { type: 'object', properties: { sauf: { type: 'array', items: { type: 'string' } } } } },
    { name: 'inscrire_formation', description: 'Manager : inscrit l’utilisateur à la prochaine session de la formation feedback (pour toute autre formation, utilise absences_formation).', inputSchema: { type: 'object', properties: {} } },
    { name: 'relancer_conges', description: 'Manager : envoie un rappel aux collaborateurs qui doivent solder des congés, avec le lien vers la politique.', inputSchema: { type: 'object', properties: {} } },
    { name: 'changer_date', description: 'Change la date simulée de la démo.', inputSchema: { type: 'object', properties: { date: { type: 'string', description: 'AAAA-MM-JJ' } }, required: ['date'] } },
    { name: 'changer_parametre', description: 'Modifie un délai d’onboarding.', inputSchema: { type: 'object', properties: { cle: { type: 'string', enum: ['welcomeDelayDays', 'infoRequestDaysBefore', 'managerBriefDaysBefore', 'itListDaysBefore', 'surveyDaysAfter'] }, valeur: { type: 'number' } }, required: ['cle', 'valeur'] } },
    { name: 'interroger_donnees', description: 'Répond à une question chiffrée sur les indicateurs RH (effectif, attrition, absentéisme, formation, égalité, engagement), avec les règles de confidentialité et le périmètre de sécurité du rôle. Utilise le texte renvoyé tel quel.', inputSchema: { type: 'object', properties: { question: { type: 'string' } }, required: ['question'] } },
    { name: 'benchmark_remuneration', description: 'Donne le positionnement de rémunération d’Orféo face au marché (benchmark alimenté par les entretiens et les offres publiées), par job family et grade.', inputSchema: { type: 'object', properties: { question: { type: 'string' } }, required: ['question'] } },
    { name: 'creer_evenement', description: 'Manager : crée un événement d’accueil pour la nouvelle arrivante et invite l’équipe.', inputSchema: { type: 'object', properties: { titre: { type: 'string' }, date: { type: 'string' }, heure: { type: 'string' }, lieu: { type: 'string' } } } },
    { name: 'poser_absence', description: 'Collaborateur : prépare une demande d’absence ou une déclaration de télétravail pour lui-même (carte à valider), calcule les jours ouvrés hors week-ends et fériés. Les types informatifs (télétravail, enfant malade, arrêt) sont enregistrés sans validation, le manager est informé.', inputSchema: { type: 'object', properties: { type: { type: 'string', enum: ['Congés payés', 'RTT', 'Télétravail', 'Congé déménagement', 'Mariage ou PACS', 'Naissance ou adoption', 'Décès d’un proche', 'Enfant malade', 'Arrêt maladie', 'Congé sans solde', 'Annual leave', 'Working from home', 'Moving day', 'Compassionate leave', 'Sickness absence'] }, debut: { type: 'string', description: 'AAAA-MM-JJ' }, fin: { type: 'string', description: 'AAAA-MM-JJ' }, nombre_annonce: { type: 'number', description: 'Nombre de jours annoncé par l’utilisateur, s’il en donne un' } }, required: ['type', 'debut'] } },
    { name: 'mettre_a_jour_adresse', description: 'Collaborateur : met à jour son adresse postale (carte à valider).', inputSchema: { type: 'object', properties: { adresse: { type: 'string' } }, required: ['adresse'] } },
    { name: 'simuler_depart', description: 'Collaborateur : simulation privée de ce qui lui serait payé en cas de démission (préavis, congés et RTT non pris, bonus, intéressement).', inputSchema: { type: 'object', properties: {} } },
    { name: 'mes_soldes', description: 'Collaborateur : ses soldes de congés payés et RTT.', inputSchema: { type: 'object', properties: {} } },
    { name: 'action_parcours', description: 'Actions du parcours de Leïla Karimi selon le rôle : valider des congés, kudos, auto-évaluation, note manager, proposition ou validation d’augmentation, key people et High potential, inscription et validation du parcours manager, promotion, réorganisation, stay interviews, démission, recontact et réembauche. Passe la demande avec toutes les valeurs (note, pourcentage). S’il manque une valeur, demande-la d’abord à l’utilisateur.', inputSchema: { type: 'object', properties: { demande: { type: 'string' } }, required: ['demande'] } },
    { name: 'candidats_cooptation', description: 'Recrutement : ajouter un candidat (profil LinkedIn ou CV collé, ou nom et poste), le rattacher à une offre, envoyer la demande d’accord RGPD, voir ou relancer les accords en attente ; offre interne uniquement ou interne d’abord ; collaborateur : recommander quelqu’un pour une offre ouverte (cooptation), suivre ses recommandations, voir les offres ouvertes. Passe la demande telle quelle, avec le texte collé.', inputSchema: { type: 'object', properties: { demande: { type: 'string' } }, required: ['demande'] } },
    { name: 'alertes_mails_circuits', description: 'Connexion et identifiants (qui se connecte comment, SSO, mot de passe ou code par population, lien public de bienvenue, identifiant unique et payroll ID d’une personne), alertes proactives d’Orla (ne plus voir un type d’alerte, le réactiver, pourquoi je la vois ; Admin HRIS : types proposés par Orla, afficher, refuser, rendre obligatoire), ton de tous les mails (tutoiement ou vouvoiement, formules, signature, nom des collaborateurs), circuits de validation (groupes de validateurs, circuit par entité ou pays), point individuel avec un collaborateur, anonymisation d’un dossier candidat, purge des anciens salariés (durée par pays, blocage, qui sera purgé), champs de la fiche d’entretien (masquer ou remplacer les prétentions). Passe la demande telle quelle, en français.', inputSchema: { type: 'object', properties: { demande: { type: 'string' } }, required: ['demande'] } },
    { name: 'competences_mobilite', description: 'Compétences et mobilité interne, selon le rôle : ajouter, noter (débutant, avancé, expert) ou retirer une compétence de son profil ; suggestions de compétences d’après le poste ; recommander la compétence d’un collègue avec un commentaire ; qui est expert ou avancé sur une compétence ; mes envies d’évolution ; offres internes qui me correspondent ; caler un point avec mon manager (politique de mobilité) ; postuler en interne ; manager : points forts d’un collaborateur dans sa revue annuelle ; recruteur : candidats internes ; Admin HRIS : ancienneté avant de pousser les offres, recommandations par le manager seul, nombre de points forts. Passe la demande telle quelle, en français, avec les noms et le commentaire.', inputSchema: { type: 'object', properties: { demande: { type: 'string' } }, required: ['demande'] } },
    { name: 'absences_formation', description: 'Absences, formation et administration, selon le rôle : qui est absent ou en télétravail tel jour ; manager : valider ou refuser les absences et les demandes de formation de son équipe ; collaborateur : formations obligatoires, où en sont mes formations, m’inscrire à une formation, lancer un e-learning ; HRBP ou DRH : assigner une formation à des personnes, annuler une participation avec son motif, taux de réalisation d’un module et relance ; Admin learning (HRBP) : créer une formation (titre, format, date, lieu, places, validation), la publier, inviter un contributeur, ajouter un formateur externe ; Admin SIRH : palette de couleurs ou image d’accueil par entité, circuit de validation d’un type d’absence, nouveau type d’absence, réglage des enquêtes de satisfaction ; benchmark entre entreprises : comparer un indicateur du reporting (attrition, absentéisme, formation, salaire, engagement...) aux entreprises du même secteur ou de la même taille, et pour l’Admin HRIS ou la DRH l’activer ou le désactiver, aussi par rôle ; objectifs : voir les objectifs d’entreprise du pays ou globaux, créer un objectif d’équipe rattaché, rendre un objectif public ou privé, organigramme des objectifs. Passe la demande de l’utilisateur telle quelle, en français, avec toutes les valeurs.', inputSchema: { type: 'object', properties: { demande: { type: 'string' } }, required: ['demande'] } },
    { name: 'revue_remuneration', description: 'Revue de salaire et bonus : Admin HRIS et DRH préparent, paramètrent (compensation managers, budget, guidelines, bonus, colonnes) et lancent les campagnes par pays ; le compensation manager remplit (augmentation en % ou montant, bonus, promotion, répartition proposée, soumission) ; DRH, HRBP et CEO valident et consultent l’executive review. Passe la demande telle quelle.', inputSchema: { type: 'object', properties: { demande: { type: 'string' } }, required: ['demande'] } },
    { name: 'support_produit', description: 'Support du logiciel Orla lui-même (pas les questions RH) : signaler un bug (crée un ticket ou rattache à un bug connu), proposer une idée d’amélioration (cherche d’abord une idée proche et propose d’y voter, 3 votes par mois), voter pour une idée, ouvrir la boîte à idées, la roadmap ou les notes de version, savoir où en est son bug. Passe la phrase de l’utilisateur telle quelle.', inputSchema: { type: 'object', properties: { demande: { type: 'string' } }, required: ['demande'] } },
    { name: 'libre_service', description: 'Collaborateur : autres démarches personnelles (ajout d’un ayant droit à la mutuelle, changement de RIB, attestation employeur, choix pour l’intéressement, acompte). Passe la demande telle quelle.', inputSchema: { type: 'object', properties: { demande: { type: 'string' } }, required: ['demande'] } },
  ];

  // ---------- Moteur IA ----------
  const runClaude = async (text: string) => {
    const sample = await cap('sample');
    if (!sample) return false;
    const system = `Tu es Orla, l'assistant vocal d'un SIRH pour l'entreprise Orféo (340 salariés). Tu agis dans l'outil avec les outils fournis. Règles : réponds en ${LANG === 'en' ? 'anglais (l’interface est en anglais)' : 'français'}, en une à trois phrases courtes et naturelles, sans markdown, sans tiret long, sans astérisques. Si une information obligatoire manque pour une action, pose UNE question précise à la fois, en proposant une valeur par défaut. Les actions engageantes passent par une carte de confirmation : après l'avoir affichée, dis simplement que tu as préparé l'action et qu'elle attend sa validation. Respecte le rôle de l'utilisateur. Avec un manager, sois proactif comme un HRBP : compare ses indicateurs à des équipes similaires et dis si c'est bien ou pas, propose des contenus ou une formation, des candidats du vivier, et signale les alertes (congés à solder, positionnement salarial, écart femmes hommes) en proposant une action concrète. Pour toute question chiffrée sur les indicateurs RH, appelle interroger_donnees ; pour le marché des salaires, benchmark_remuneration. Ne donne jamais de chiffre sur une personne nommée hors de ces outils. Pour toute question du collaborateur sur les politiques RH ou sur sa propre situation (congés, RTT, télétravail, avantages, mutuelle, bonus, intéressement, participation, départ, adresse, RIB, attestation), réponds avec les politiques et ses données ci-dessous, en chiffrant quand c'est possible, puis propose l'action : poser_absence pour poser des jours (vérifie le nombre de jours ouvrés et signale un écart avec ce qu'il annonce), mettre_a_jour_adresse, simuler_depart pour une démission, mes_soldes, et libre_service pour les autres démarches personnelles (mutuelle, RIB, attestation, intéressement, acompte). Ses données personnelles ne concernent que lui.\n\n${policyText(get())}\n\n${selfFacts(get())}\n\nÉtat actuel de l'outil :\n${summary(get())}`;
    const history = histRef.current.slice(-12);
    const messages = [...history.slice(0, -1), { role: 'user' as const, content: `${system}\n\nDemande de l'utilisateur : ${text}` }];
    const live = { id: mid(), kind: 'bot' as const, text: '…' };
    push(live);
    try {
      const res = await sample(messages, {
        modelTier: 'default', cache: false,
        tools: TOOL_DEFS.map(t => ({ ...t, execute: async (input: any) => { const r = await tools[t.name](input); return typeof r === 'string' ? r : JSON.stringify(r); } })),
        onText: ({ text: t }: any) => setMsgs(x => x.map(m => m.id === live.id ? { ...m, text: t || '…' } : m)),
      });
      const out = (res?.text || '').trim() || 'C’est fait.';
      setMsgs(x => x.map(m => m.id === live.id ? { ...m, text: out } : m));
      histRef.current.push({ role: 'assistant', content: out });
      if (voiceOut) speak(out);
      return true;
    } catch (e: any) {
      setMsgs(x => x.filter(m => m.id !== live.id));
      if (e?.code === 'not_granted') setMode('local');
      return false;
    }
  };

  // ---------- Moteur local (secours scénarisé) ----------
  const fCtx = () => ({ s: get(), act });
  const formReply = (r: FReply) => {
    pending.current = r.pending ? { intent: r.pending, slots: {} } : null;
    const end = !r.pending || r.pending.endsWith('|end');
    const fid = r.open ?? (r.pending ? r.pending.split('|')[1] : undefined);
    const small = window.innerWidth <= 900;
    const links = fid && ((small && (r.open || end)) || (end && get().page !== 'formulaire')) ? [{ label: 'Voir le formulaire', run: () => { act.go('formulaire', fid); if (small) onClose(); } }] : undefined;
    bot(r.text, true, links);
  };
  /** Moteur local. Avec quiet, ne répond rien quand la demande n'est pas reconnue (l'IA prend le relais). */
  const runLocal = async (text: string, quiet = false): Promise<boolean | void> => {
    const t = norm(frOf(text));
    const s0 = get();
    const selfReply = (r: ReturnType<typeof selfServe>) => { if (!r) return false; pending.current = r.pending ? { intent: r.pending, slots: {} } : null; bot(r.text, true, r.links?.map(l => ({ label: l, run: () => linkRun(l) }))); return true; };
    // Une nouvelle demande de formulaire (ou de profil public) interrompt le formulaire en cours, qui reste en brouillon.
    if (pending.current?.intent.startsWith('f|') && (isFormIntent(text, s0) || isPubIntent(text)) && text.length > 12) pending.current = null;
    if (pending.current?.intent.startsWith('f|')) { const r = formVoice(text, fCtx(), pending.current.intent); if (r) { formReply(r); return true; } pending.current = null; }
    if (pending.current?.intent.startsWith('j:')) { const k = pending.current.intent.slice(2); pending.current = null; const r = journeyVoice(text, jCtx(), k); if (r) { if (r.pending) pending.current = { intent: 'j:' + r.pending, slots: {} }; bot(r.text); return; } }
    { const r = (get().role === 'rh' || get().role === 'drh') ? groupVoice(text, { s: get(), act, confirm }) : null; if (r) { pending.current = null; bot(r.text, true, r.links); return true; } }
    { const r = nudgeVoice(text, { s: get(), act, confirm }) ?? toneVoice(text, { s: get(), act, confirm }) ?? flowVoice(text, { s: get(), act, confirm }) ?? accessVoice(text, { s: get(), act, confirm }) ?? privacyVoice(text, { s: get(), act, confirm }) ?? movesVoice(text, { s: get(), act, confirm }) ?? mktVoice(text, { s: get(), act, confirm }); if (r) { pending.current = null; bot(r.text, true, r.links); return true; } }
    { const r = candVoice(text, { s: get(), act, confirm }); if (r) { pending.current = null; bot(r.text, true, r.links); return true; } }
    { const r = isSupportIntent(text) || isCompIntent(text) ? null : skillsVoice(text, { s: get(), act, confirm }); if (r) { pending.current = null; bot(r.text, true, r.links); return true; } }
    { const r = compVoice(text, { s: get(), act, confirm }); if (r) { pending.current = null; bot(r.text, true, r.links); return true; } }
    { const r = journeyVoice(text, jCtx()); if (r) { if (r.pending) pending.current = { intent: 'j:' + r.pending, slots: {} }; bot(r.text); return; } }
    { const r = formVoice(text, fCtx()); if (r) { formReply(r); return true; } }
    { const r = pubVoice(text, { s: get(), act }); if (r) { pending.current = null; bot(r.text); return true; } }
    { const r = supportVoice(text, { s: get(), act, confirm }); if (r) { pending.current = null; bot(r.text, true, r.links); return true; } }
    { const r = v15Voice(text, { s: get(), act, confirm }); if (r) { pending.current = null; bot(r.text, true, r.links); return true; } }
    if (pending.current?.intent === 'addr' || pending.current?.intent === 'iban') { const k = pending.current.intent; pending.current = null; selfReply(selfServe(text, selfCtx(), k)); return; }
    // Suite d'un dialogue de création de position
    if (pending.current?.intent === 'pos') {
      const sl = pending.current.slots;
      if (!sl.nombre) { const n = Number((t.match(/\d+/) || [])[0]) || WORDS[t.split(' ').find(w => WORDS[w]) || ''] || 0; if (n) sl.nombre = n; }
      else if (!sl.manager) { const p = findPerson(text); if (p) sl.manager = p.name; }
      return askPos();
    }
    if (selfReply(selfServe(text, selfCtx()))) return;
    const low = text.toLowerCase();
    if (/(benchmark|march[ée]|compa|fourchette)/.test(low) && s0.role !== 'journeh') { act.go('benchmark'); return bot(benchSummary(low, s0.role)); }
    if (s0.role !== 'journeh' && s0.role !== 'recruteur' && /(attrition|absent|effectif|combien de salari|formés|formation|engagement|femmes|parité)/.test(low) && !(s0.role === 'manager' && /mon équipe|turnover/.test(low))) { const r = askData(low, s0.role); if (r) { act.go('reporting'); return bot(r); } }
    if (['hrbp', 'drh', 'rh'].includes(s0.role) && /(evenement|quoi de neuf|actualite|a venir)/.test(t) && /(perimetre|mois|semaine|scope|venir)/.test(t)) {
      const ev = eventsOf(s0).filter(e => e.date >= addDays(s0.today, -10) && e.date <= addDays(s0.today, 31));
      if (s0.role !== 'rh') act.go('scope');
      if (!ev.length) return bot('Aucun événement RH sur ton périmètre dans les 30 prochains jours.');
      const todo = ev.filter(e => e.action && e.date >= s0.today);
      return bot([tx(`${ev.length} événements sur ton périmètre autour de ce mois-ci.`), ...ev.slice(0, 6).map(e => `${tx(fmtDate(e.date, { short: true }))} : ${tx(e.title)}.`), todo.length ? `${tx('À traiter :')} ${todo.map(e => lcFirst(tx(e.action!))).join(', ')}.` : ''].filter(Boolean).join(' '));
    }
    if (s0.role === 'manager') {
      const policy = { label: 'Politique congés Orféo', run: () => act.toast('Politique congés : report impossible au-delà du 31 mai') };
      if (/turnover|depart|rotation|partent/.test(t)) return bot('Le turnover de ton équipe est de 14 % sur 12 mois, avec 2 départs dont un avant un an d’ancienneté. Les équipes produit comparables sont à 9 % et Orféo à 11 %, donc c’est au-dessus. Les questionnaires de sortie citent l’évolution de carrière et le manque de feedback. Voici trois contenus pour agir.', true, [{ label: 'Guide : réussir ses 1:1 (8 min)', run: () => act.toast('Guide ouvert') }, { label: 'Podcast : retenir ses talents produit', run: () => act.toast('Podcast ouvert') }, { label: 'Modèle de plan de développement', run: () => act.toast('Modèle ouvert') }]);
      if (/feedback/.test(t)) { tools.inscrire_formation({}); return bot('La formation « Donner un feedback qui fait progresser » est faite pour ça : 3 heures, très pratique, avec des mises en situation. La prochaine session à distance a lieu le 14 janvier sur Teams et il reste 3 places. Je t’ai préparé l’inscription.'); }
      if (/(recrut|embaucher|besoin d)/.test(t) && !/journeh|ou en est/.test(t)) return bot('Avant d’ouvrir une annonce, voici des profils déjà dans la base. Paul Mercier, noté 4 sur 5 en entretien pour le poste de chef de produit. Élise Morel, UX researcher, intéressée par le design. En mobilité interne, Camille Roy, designer au marketing depuis 3 ans. Je peux créer la demande de position et prévenir Camille Laurent au recrutement.', true, [{ label: 'Voir le vivier', run: () => act.go('recrutement') }, { label: 'Créer la demande de position', run: () => act.toast('Demande transmise au recrutement') }]);
      if (/conges|solder|vacances/.test(t)) { tools.relancer_conges({}); return bot('Léa doit encore poser 9 jours et Hugo 7 jours avant le 31 mai, sinon ils seront perdus. Je t’ai préparé un rappel avec le mail proposé par défaut : tu peux le modifier avant l’envoi.', true, [{ label: 'Modifier le mail avant l’envoi', run: () => remindLink.current() }, policy]); }
      const meetInes = () => { confirm('Point avec Inès Haddad, HRBP', [['Avec', 'Inès Haddad, HRBP de ton équipe'], ['Créneau', 'mercredi 9 décembre 2026, 11 h, 30 min, Teams (libre dans vos deux agendas)'], ['Ordre du jour proposé', '1. Positionnement de Hugo : 52 500 €, compa-ratio 0,91, performance au-dessus des attentes, risque de départ. 2. Écart femmes hommes de 6 % dans l’équipe, contre 2 % chez Orféo. 3. Enveloppe et calendrier de la revue de rémunération.'], ['Préparé par Orla', 'Fiche rémunération de Hugo et analyse de l’écart, jointes à l’invitation et visibles d’Inès seulement']], () => { act.toast('Invitation envoyée à Inès'); return 'Invitation envoyée à Inès avec l’ordre du jour. Elle a accès aux deux analyses.'; }, 'Envoyer l’invitation'); };
      if (/(que dois|qu.est.ce que je dois|mes actions|quoi faire|a faire|reste a faire|what do i|my tasks)/.test(t) && /(arrivee|onboarding|leila|accueil)/.test(t) && s0.onboarding) {
        const ks = mgrOnbTasks(s0); const todo = ks.filter(k => !k.done);
        if (!todo.length) return bot(LANG === 'en' ? 'Everything is done for Leïla’s arrival. All that is left is to welcome her.' : 'Tout est fait pour l’arrivée de Leïla. Il ne te reste qu’à l’accueillir.');
        const en = LANG === 'en'; const lc = (x: string) => x.charAt(0).toLowerCase() + x.slice(1); const nd = ks.length - todo.length;
        return bot(en ? `For Leïla’s arrival on ${fmtDate(s0.onboarding.startDate)}, you have ${todo.length} action${todo.length > 1 ? 's' : ''} left from the onboarding plan: ${todo.map(k => `${lc(tx(k.title))} (${k.late ? `late since ${fmtDate(k.due, { short: true })}` : `by ${fmtDate(k.due, { short: true })}`})`).join(', ')}. ${nd} ${nd > 1 ? 'are' : 'is'} done. They are also in To do and in My team.`
          : `Pour l’arrivée de Leïla le ${fmtDate(s0.onboarding.startDate)}, il te reste ${todo.length} action${todo.length > 1 ? 's' : ''} du plan d’onboarding : ${todo.map(k => `${lc(k.title)} (${k.late ? `en retard depuis le ${fmtDate(k.due, { short: true })}` : `avant le ${fmtDate(k.due, { short: true })}`})`).join(', ')}. ${nd} ${nd > 1 ? 'sont faites' : 'est faite'}. Elles sont aussi dans À traiter et dans Mon équipe.`, true, [{ label: 'Ouvrir ma checklist', run: () => act.go('equipe') }]);
      }
      if (/(point|reunion|meeting|rendez|rdv|cale|organise).*ines|ines.*(point|reunion|meeting|rendez)/.test(t)) { meetInes(); return bot('J’ai trouvé un créneau libre pour vous deux et préparé l’ordre du jour. Tu peux le modifier avant l’envoi en me le disant.'); }
      if (/(salaire|remuneration|positionnement|ecart|egalite|paye)/.test(t)) return bot('Hugo Martin est à 52 500 €, sous la médiane de son grade G9 (compa-ratio 0,91), alors que sa performance est au-dessus des attentes. Il y a un risque de départ. Par ailleurs, l’écart de salaire femmes hommes à poste comparable est de 6 % dans ton équipe, contre 2 % chez Orféo. Je te conseille d’en parler avec Inès, ta HRBP, avant la revue de rémunération. Je peux te proposer un point avec elle, avec l’ordre du jour déjà préparé.', true, [{ label: 'Proposer un point avec Inès', run: meetInes }]);
      if (/(surveiller|alerte|attention|quoi de neuf|point|watch|alert)/.test(t) || /(watch|alert|anything new)/i.test(text)) { const w = managerWatch(s0, meOf(s0)); return bot(w, true, /rappel de conges|rappel de congés/.test(w) ? [{ label: 'Envoyer le rappel de congés', run: () => { tools.relancer_conges({}); bot('Voici le rappel, avec le mail proposé par défaut. Tu peux le modifier avant l’envoi.', false, [{ label: 'Modifier le mail avant l’envoi', run: () => remindLink.current() }]); } }, policy] : undefined); }
    }
    // Coût des positions en cours (CEO, DRH, RH) : salaire au milieu de la bande, bonus cible et charges patronales.
    const en0 = norm(text);
    if (['ceo', 'drh', 'rh'].includes(s0.role) && (/(combien|cout|coute|budget|prix)/.test(t) || /\b(how much|cost)\b/.test(en0)) && /(postes?|positions?|\broles?\b|\bjobs?\b)/.test(t + ' ' + en0) && !/(cree|creer|ouvre|ouvrir|ajoute|create)/.test(t + ' ' + en0)) {
      const live = s0.positions.filter(p => p.status !== 'refusee' && p.status !== 'pourvue' && p.status !== 'brouillon');
      const ppm = live.filter(p => /project manager/i.test(p.title));
      const sel = ppm.length ? ppm : live.filter(p => p.status === 'validation_drh' || p.status === 'validation_ceo');
      const n = sel.length || 2; const grade = sel[0]?.grade ?? 'G8'; const title = sel[0]?.title ?? 'Product project manager';
      const g = GRADES.find(x => x.code === grade) ?? GRADES[1];
      const one = Math.round(g.mid * 1.05 * 1.45 / 1000) * 1000;
      return bot(`${n > 1 ? `Les ${n} postes de ${lcFirst(title)} en ${grade} : ${euros(g.mid)} de salaire de base chacun` : `Le poste de ${lcFirst(title)} en ${grade} : ${euros(g.mid)} de salaire de base`} au milieu de la bande (${euros(g.min)} à ${euros(g.max)}), plus 5 % de bonus cible et environ 45 % de charges patronales. Soit environ ${euros(one)} par poste et par an${n > 1 ? `, ${euros(one * n)} pour les ${n}` : ''}. Le salaire réel se fixera à l’offre, dans la bande.`);
    }
    if (/(cree|creer|ouvre|ouvrir|ajoute).*(position|poste)/.test(t) || /\b(create|open|add)\b.*\b(positions?|roles?)\b/.test(en0)) {
      // Français : « crée deux positions de X sous Marc » ; anglais : « create two X positions under Marc ».
      const me = /\b(create|open|add)\b/.test(en0) ? en0.match(/\b(?:create|open|add)\s+(?:(?:an?|one|two|three|four|five|\d+)\s+)?(?:new\s+)?([a-z ]+?)\s+(?:positions?|roles?)\b/) : null;
      const m = me ?? t.match(/(?:positions?|postes?) (?:de |d')?([a-z ]+?)(?= dans| sous| pour| rattach| a lyon| a paris| chez|$)/);
      let n = Number((t.match(/\b(\d+)\b/) || [])[1]) || 0; for (const w of Object.keys(WORDS)) if (new RegExp(`\\b${w}\\b`).test(t + ' ' + en0) && !n) n = WORDS[w];
      const p = PEOPLE.find(x => t.includes(norm(firstName(x.name))));
      const raw = m?.[1]?.trim();
      const titre = raw ? text.slice(norm(text).indexOf(raw), norm(text).indexOf(raw) + raw.length) : '';
      pending.current = { intent: 'pos', slots: { titre, nombre: n || 0, manager: p?.name } };
      return askPos();
    }
    if (/(valide|approuve)/.test(t)) { const r = tools.decider_positions({ decision: 'valider' }); return bot(r === 'Carte de confirmation affichée.' ? 'J’ai préparé la validation, il te reste à confirmer.' : r); }
    if (/(annonce)/.test(t) && /(genere|cree|redige|transforme)/.test(t)) { const r = tools.generer_annonce({}); if (/diffuse|publie/.test(t)) tools.diffuser_annonce({}); return bot(r); }
    if (/(diffuse|publie)/.test(t)) return bot(tools.diffuser_annonce({}));
    if (/refuse.*(autres|tous|reste)/.test(t)) { const sauf = s0.candidates.filter(c => t.includes('sauf') && t.split('sauf')[1].includes(norm(firstName(c.name)))).map(c => c.name); tools.refuser_autres({ sauf }); return bot('J’ai préparé les réponses : un mail personnalisé pour ceux vus en entretien, un mail standard pour les autres. Tu confirmes ?'); }
    if (/entretien/.test(t) && /(passe|invite|convoque)/.test(t)) { const c = s0.candidates.find(c => t.includes(norm(firstName(c.name)))); if (!c) return bot('Quel candidat veux-tu passer en entretien ?'); tools.passer_en_entretien({ candidat: c.name }); return bot(`J’ai trouvé trois créneaux libres dans ton agenda pour ${firstName(c.name)}. Je t’affiche l’invitation.`); }
    if (/(offre|proposition)/.test(t) && /(fai|envoi|prepare|propose)/.test(t) && !/annonce/.test(t)) { const c = s0.candidates.find(c => t.includes(norm(firstName(c.name)))); if (!c) return bot('À quel candidat veux-tu faire une offre ?'); tools.faire_offre({ candidat: c.name, phrase: text }); return bot(`J’ai préparé l’offre de ${firstName(c.name)} et généré la lettre. Tu confirmes l’envoi ?`); }
    if (/(embauche|recrute|retient|choisi)/.test(t)) { const c = s0.candidates.find(c => t.includes(norm(firstName(c.name)))); if (!c) return bot('Quel candidat veux-tu embaucher ?'); tools.embaucher({ candidat: c.name }); return bot(`Je prépare l’embauche de ${firstName(c.name)} avec une arrivée le 1er février. Tu confirmes ?`); }
    if (/(point|mail|resume).*(manager|marc)/.test(t)) { const who = openUpdate(s0, act, t); return bot(who ? `Voici ce que je te propose pour ${firstName(who)}. Tu peux modifier le texte avant de l’envoyer.` : 'Aucune annonce en ligne pour le moment.'); }
    if (/(petit|dejeuner|evenement|accueil)/.test(t) && s0.role === 'manager') { tools.creer_evenement({}); return bot('Je propose le premier jour à 9 h, avec l’équipe, Inès et Leïla.'); }
    if (/conges|vacances/.test(t) && s0.role === 'journeh') { void ABSENCE_POLICIES; return bot(`Avec la politique cadre forfait jours, tu acquiers 25 jours de congés payés et 10 RTT par an. Comme tu arrives le 1er février, tu auras environ ${Math.round(25 * 11 / 12)} jours de congés et ${Math.round(10 * 11 / 12)} RTT au prorata en 2027.`); }
    if (/(ou en est|avancement|statut|etat)/.test(t)) {
      const o = s0.onboarding;
      if (o) { const ev = schedule(s0); const next = ev.find(e => !o.sent[e.key]); return bot(`Leïla arrive le ${fmtDate(o.startDate)}. ${Object.keys(o.sent).length} étapes sur 6 sont passées. ${o.esigned ? 'La promesse est signée.' : 'La promesse n’est pas encore signée.'} ${next ? `Prochaine étape le ${fmtDate(next.date)} : ${next.label.toLowerCase()}.` : 'Tout le parcours est terminé.'}`); }
      const j = curJob(); if (j) return bot(`L’annonce ${j.title} est ${j.status === 'publiee' ? 'en ligne' : 'en brouillon'}. ${candsOf(s0, j).length} candidatures, ${candsOf(s0, j).filter(c => c.stage.startsWith('entretien')).length} en entretien, ${candsOf(s0, j).filter(c => c.stage === 'offre').length} en offre.`);
      const pend = s0.positions.filter(p => p.status.startsWith('validation'));
      return bot(pend.length ? `${pend.length} positions sont en circuit de validation.` : 'Aucun recrutement en cours pour le moment.');
    }
    if (/(attend|a valider|en attente)/.test(t)) { const st = s0.role === 'drh' ? 'validation_drh' : 'validation_ceo'; const l = s0.positions.filter(p => p.status === st); return bot(l.length ? `${l.length} positions « ${l[0].title} » attendent ta décision.` : 'Rien n’attend ta validation.'); }
    if (/(meilleur|top)/.test(t)) { const j0 = curJob(); const l = (j0 ? candsOf(s0, j0) : []).filter(c => c.stage === 'nouveau').sort((a, b) => b.match - a.match).slice(0, 3); return bot(l.length ? `Les trois profils les plus proches de l’annonce : ${l.map(c => `${c.name} (${c.match} %)`).join(', ')}.` : 'Pas encore de candidatures.'); }
    if (/(avance|va|aller).*(jour|date|semaine|mois)/.test(t)) { const d = /semaine/.test(t) ? addDays(s0.today, 7) : /mois/.test(t) ? addDays(s0.today, 30) : addDays(s0.today, 1); act.setDate(d); return bot(`Nous sommes maintenant le ${fmtDate(d, { day: true })}.`); }
    if (/bienvenue.*(\d+) jours?/.test(t)) { const n = Number(t.match(/(\d+) jours?/)![1]); act.setConfig({ welcomeDelayDays: n }); return bot(`C’est réglé : le mail de bienvenue partira ${n} jour${n > 1 ? 's' : ''} après l’embauche.`); }
    if (quiet) return false;
    return bot('Je n’ai pas compris cette demande en mode hors ligne. Essaie par exemple : « crée deux positions de product project manager sous Marc », « passe Leïla en entretien » ou « où en est l’arrivée de Leïla ? ».');
  };

  const linkRun = (l: string) => {
    if (/^Poser mon jour/.test(l)) return send('Pose-moi mon jour de déménagement', true);
    if (/^Poser des congés/.test(l)) return send('Je voudrais poser des congés', true);
    if (/Inès/.test(l)) { act.addRequest(ROLE_PERSON_ID(), 'RDV confidentiel HRBP'); return act.toast('Demande de rendez-vous confidentiel envoyée à Inès'); }
    const d = docForLink(get(), l);
    act.toast(d ? (LANG === 'en' ? `${polTitle(d)}, version of ${tx(fmtDate(d.updated))}: document opened` : `${d.title}, version du ${fmtDate(d.updated)} : document ouvert`) : `${l} : document ouvert`);
  };
  const ROLE_PERSON_ID = () => ROLE_PERSON[get().role];

  const askPos = () => {
    const sl = pending.current!.slots;
    if (!sl.titre) return bot('Quel est l’intitulé de la position ?');
    if (!sl.nombre) return bot(`Combien de positions « ${sl.titre} » veux-tu créer ? Une position correspond à un siège.`);
    if (!sl.manager) return bot('À quel manager les rattacher ? Par exemple Marc Dubois, Head of Product.');
    pending.current = null;
    tools.creer_positions(sl);
    const nt = norm(sl.titre); const prod = /product|produit/.test(nt) && !/design/.test(nt);
    return bot(prod ? `J’ai repris la job family de la position de chef de produit existante, avec un grade en dessous, le site et le cost center de l’équipe, et rédigé la fiche de poste. Vérifie et valide.` : `J’ai prérempli la position à partir du rattachement. La fiche de poste reste à compléter. Vérifie et valide.`);
  };

  // Questions envoyées depuis la recherche globale.
  const sendRef = useRef<(t: string) => void>(() => {});
  useEffect(() => { const h = (e: Event) => sendRef.current(String((e as CustomEvent).detail ?? '')); window.addEventListener('vela-ask', h); return () => window.removeEventListener('vela-ask', h); }, []);
  // Suggestions, recherche et remplissage de formulaire : le moteur local répond d'abord, pour ne jamais proposer une action qui échoue.
  const send = async (raw?: string, chip = false) => {
    const text = (raw ?? input).trim(); if (!text || busy) return;
    setInput(''); stopSpeaking();
    push({ id: mid(), kind: 'user', text }); histRef.current.push({ role: 'user', content: text });
    setBusy(true);
    let done = false;
    if (chip || pending.current || candActive() || isCandIntent(text) || isFormIntent(text, get()) || isPubIntent(text) || isGamifIntent(text) || isCompIntent(text) || isSupportIntent(text)) done = (await runLocal(text, mode !== 'local')) !== false;
    if (!done && mode !== 'local' && !pending.current) done = await runClaude(text);
    if (!done) await runLocal(text);
    setBusy(false);
  };

  const doConfirm = (id: string, ok: boolean) => {
    setMsgs(x => x.map(m => {
      if (m.id !== id || m.kind !== 'confirm' || m.state !== 'pending') return m;
      if (ok) { const r = trText(runAsOrla(m.title, get(), () => m.run(m.file))); setTimeout(() => { push({ id: mid(), kind: 'sys', text: '✓ ' + r }); if (voiceOut) speak(r); }, 0); act.log(m.title); }
      return { ...m, state: ok ? 'done' : 'cancelled' };
    }));
  };

  sendRef.current = t => { void send(t, true); };
  return (
    <aside className="ai" aria-label="Assistant Orla">
      <div className="ai-h">
        <span className={'ai-orb' + (busy ? ' live' : '')} />
        <div style={{ flex: 1, minWidth: 0 }}><b>Orla</b><div className="faint">{mode === 'ia' ? 'IA connectée · agit dans l’outil' : mode === 'local' ? 'Mode démo hors ligne' : 'Connexion…'}</div></div>
        <button className="btn ghost sm" title={voiceOut ? 'Couper la voix' : 'Activer la voix'} onClick={() => { setVoiceOut(!voiceOut); stopSpeaking(); }}>{voiceOut ? '🔊' : '🔈'}</button>
        <button className="btn ghost sm" onClick={onClose} aria-label="Fermer l’assistant">✕</button>
      </div>
      <div className="ai-log" ref={logRef}>
        {msgs.map(m => m.kind === 'confirm' ? (
          <div key={m.id} className="confirm">
            <div className="row" style={{ justifyContent: 'space-between' }}><h4>{m.title}</h4><span className={'pill ' + (m.state === 'done' ? 'good' : m.state === 'cancelled' ? '' : 'warn')}>{m.state === 'done' ? 'Fait' : m.state === 'cancelled' ? 'Annulé' : 'À valider'}</span></div>
            <dl className="kv">{m.rows.map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd style={{ whiteSpace: 'pre-wrap', fontWeight: 500 }}>{v}</dd></React.Fragment>)}</dl>
            {m.attach && (m.file ? <AttachChip file={m.file} onRemove={m.state === 'pending' ? () => setMsgs(x => x.map(y => y.id === m.id ? { ...y, file: undefined } as Msg : y)) : undefined} />
              : m.state === 'pending' && <div className="row" style={{ gap: 6 }}><AttachIcon label={m.attach.label} text={m.attach.label} onFile={f => setMsgs(x => x.map(y => y.id === m.id ? { ...y, file: f } as Msg : y))} />{m.attach.required && <small className="pill warn">Obligatoire</small>}</div>)}
            {m.state === 'pending' && <div className="row"><button className="btn primary sm" disabled={!!m.attach?.required && !m.file} onClick={() => doConfirm(m.id, true)}>{m.confirmLabel || 'Confirmer'}</button><button className="btn ghost sm" onClick={() => doConfirm(m.id, false)}>Annuler</button></div>}
          </div>
        ) : (
          <React.Fragment key={m.id}>
            <div className={'msg ' + m.kind} {...(m.kind === 'user' ? { 'data-noi18n': '' } : {})}>{m.text}</div>
            {m.kind === 'bot' && m.links && <div className="chips" style={{ paddingLeft: 4 }}>{m.links.map(l => <button key={l.label} className="chip" onClick={l.run}>↗ {l.label}</button>)}</div>}
          </React.Fragment>
        ))}
      </div>
      <div className="ai-in">
        <div className="chips">{[...new Set([...journeyTodos(s).map(j => J_PHRASE[(s.role === 'drh' ? 'hrbp' : s.role) + ':' + j.id]).filter(Boolean), ...pageChips(s), ...formChips(s), ...SUGGESTIONS[s.role].slice(0, s.role === 'journeh' ? 8 : 3)])].map(x => <button key={x} className="chip" onClick={() => send(x, true)}>{x}</button>)}</div>
        <div className="ai-box">
          <textarea id="vela-input" rows={1} value={input} placeholder="Parle ou écris à Orla…" onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
          <MicButton className="mic" label="" onText={setInput} onDone={t => t && send(t)} />
          <button className="send" onClick={() => send()} aria-label="Envoyer">➤</button>
        </div>
        <span className="faint">Chaque action engageante passe par une carte à valider et reste tracée.</span>
      </div>
    </aside>
  );
}
