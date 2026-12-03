import React, { useEffect, useRef, useState } from 'react';
import { useStore, State, ROLE_LABEL, schedule, needsCeo } from './store';
import { PEOPLE, personById, JOB_DESC_CDP, Role, ABSENCE_POLICIES } from './data';
import { cap, speak, stopSpeaking, warmup } from './claude';
import { MicButton } from './voice';
import { fmtDate, norm, addDays, firstName } from './util';
import { structureInterview } from './ai';
import { askData } from './pages/Reporting';
import { benchSummary } from './reporting/benchText';
import { slotsFrom, inviteBody, managerUpdate, REJECT_VU, REJECT_NON_VU } from './pages/Recruiting';

type Msg =
  | { id: string; kind: 'user' | 'bot' | 'sys'; text: string; links?: { label: string; run: () => void }[] }
  | { id: string; kind: 'confirm'; title: string; rows: [string, string][]; run: () => string; state: 'pending' | 'done' | 'cancelled'; confirmLabel?: string };

const mid = () => Math.random().toString(36).slice(2, 9);

const WORDS: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5 };

const SUGGESTIONS: Record<Role, string[]> = {
  rh: ['Où sommes-nous sous le marché en rémunération ?', 'Quelle est l’attrition du département Tech ?', 'Crée deux positions de chef de produit sous Marc', 'Génère l’annonce et diffuse-la', 'Passe Journeh en entretien', 'Refuse poliment tous les autres candidats', 'Où en est l’arrivée de Journeh ?'],
  recruteur: ['Quelle fourchette de marché pour un product manager G9 ?', 'Quels sont les meilleurs candidats ?', 'Passe Paul Mercier en entretien'],
  drh: ['Quel est l’absentéisme à Nantes ?', 'Où sommes-nous sous le marché en rémunération ?', 'Valide les positions en attente', 'Qu’est-ce qui attend ma validation ?'],
  ceo: ['Quelle est l’attrition du département Tech ?', 'Combien de salariés à Londres ?', 'Valide les positions de chef de produit', 'Combien coûtent ces deux postes ?'],
  manager: ['Comment se situe le turnover de mon équipe ?', 'Comment progresser sur le feedback ?', 'Je dois recruter un product designer', 'Quelque chose à surveiller dans mon équipe ?', 'Crée un petit-déjeuner d’accueil pour Journeh'],
  journeh: ['Combien de jours de congés j’aurai en 2027 ?', 'Qu’est-ce que je dois faire avant mon arrivée ?'],
};

export const MANAGER_FACTS = `Données de l'équipe Produit de Marc Dubois (14 personnes en N-n) : turnover sur 12 mois 14 % (2 départs, dont 1 avant 1 an d'ancienneté), contre 9 % pour les équipes produit comparables et 11 % pour Orféo. Motifs de départ : évolution de carrière, manque de feedback (questionnaire de sortie). Contenus utiles : guide « Réussir ses 1:1 » (8 min), podcast « Retenir ses talents produit » (15 min), modèle de plan de développement. Formation « Donner un feedback qui fait progresser » : prochaine session à distance le 14 janvier 2027, 9 h 30 à 12 h 30 sur Teams, 3 places restantes. Vivier : Paul Mercier (5 étoiles, vu en entretien pour chef de produit), Amélie Dufour (4 étoiles), Élise Morel (UX researcher, 2 étoiles, intéressée par le design), mobilité interne : Camille Roy, designer au marketing. Congés : Léa Fontaine doit solder 9 jours et Hugo Martin 7 jours avant le 31 mai 2027 (politique congés Orféo : report impossible au-delà). Rémunération : Hugo Martin est à 52 500 €, compa-ratio 0,91, sous la médiane du grade G9 alors que sa performance est « au-dessus des attentes ». Égalité : écart de salaire femmes hommes de 6 % à poste et grade comparables dans l'équipe, contre 2 % au niveau d'Orféo.`;

function summary(s: State) {
  const pos = s.positions.filter(p => !['pos-001', 'pos-002', 'pos-004'].includes(p.id)).map(p => `${p.code} ${p.title} [${p.status}] manager=${personById(p.managerId)?.name} grade=${p.grade}${p.jobId ? ' annonce=' + p.jobId : ''}`).join('\n');
  const jobs = s.jobs.map(j => `${j.id} ${j.title} statut=${j.status} postes=${j.positionIds.length} pourvus=${j.filled}`).join('\n') || 'aucune';
  const cands = s.jobs.some(j => j.status !== 'brouillon') ? s.candidates.filter(c => s.today >= c.appliedAt).map(c => `${c.name} ${c.stars}★ ${c.match}% étape=${c.stage}${c.interview?.form ? ' fiche=oui' : ''}`).join('\n') : 'pas encore de candidatures visibles';
  const o = s.onboarding;
  const onb = o ? `Embauche de ${s.candidates.find(c => c.id === o.candidateId)?.name} le ${o.hireDate}, arrivée ${o.startDate}. Étapes : ${schedule(s).map(e => `${e.label} (${e.date}) ${o.sent[e.key] ? 'envoyé' : 'planifié'}`).join(' ; ')}. Promesse signée: ${o.esigned ? 'oui' : 'non'}. Infos perso: ${o.info ? 'oui' : 'non'}. Checklist manager: ${o.checklist.filter(c => c.done).length}/${o.checklist.length}.` : 'aucun onboarding en cours';
  return `Date simulée : ${s.today}. Utilisateur actuel : ${ROLE_LABEL[s.role]}.\n${s.role === 'manager' ? MANAGER_FACTS + '\n' : ''}Positions :\n${pos}\nAnnonces :\n${jobs}\nCandidatures :\n${cands}\nOnboarding : ${onb}\nParamètres : bienvenue J+${s.config.welcomeDelayDays}, infos J-${s.config.infoRequestDaysBefore}, manager J-${s.config.managerBriefDaysBefore}, IT J-${s.config.itListDaysBefore}, questionnaire J+${s.config.surveyDaysAfter}.`;
}

export function Assistant({ onClose }: { onClose: () => void }) {
  const { s, get, act } = useStore();
  const [msgs, setMsgs] = useState<Msg[]>([{ id: 'hello', kind: 'bot', text: 'Bonjour, je suis Vela. Dis-moi ce que tu veux faire dans l’outil : je pose les questions utiles, je prépare l’action et tu valides.' }]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [voiceOut, setVoiceOut] = useState(true);
  const [mode, setMode] = useState<'ia' | 'local' | '?'>('?');
  const logRef = useRef<HTMLDivElement>(null);
  const pending = useRef<{ intent: string; slots: Record<string, any> } | null>(null);
  const histRef = useRef<{ role: 'user' | 'assistant'; content: string }[]>([]);

  useEffect(() => { warmup(); cap('sample').then(x => setMode(x ? 'ia' : 'local')); }, []);
  useEffect(() => {
    if (s.role === 'manager') bot('Bonjour Marc. Trois points d’attention dans ton équipe : des congés à solder avant le 31 mai, le positionnement salarial de Hugo, et un écart femmes hommes de 6 %. Demande-moi le détail quand tu veux.', false);
  }, [s.role]);
  useEffect(() => { logRef.current?.scrollTo({ top: 1e6, behavior: 'smooth' }); }, [msgs]);

  const push = (m: Msg) => setMsgs(x => [...x, m]);
  const bot = (text: string, say = true, links?: { label: string; run: () => void }[]) => { push({ id: mid(), kind: 'bot', text, links }); histRef.current.push({ role: 'assistant', content: text }); if (say && voiceOut) speak(text); };
  const confirm = (title: string, rows: [string, string][], run: () => string, confirmLabel?: string) => push({ id: mid(), kind: 'confirm', title, rows, run, state: 'pending', confirmLabel });

  // ---------- Outils partagés (IA et mode local) ----------
  const findCand = (name: string) => { const n = norm(name); return get().candidates.find(c => norm(c.name) === n || norm(c.name).includes(n) || n.includes(norm(firstName(c.name)))); };
  const findPerson = (name?: string) => { if (!name) return undefined; const n = norm(name); return PEOPLE.find(p => norm(p.name).includes(n) || n.includes(norm(firstName(p.name)))); };
  const curJob = () => get().jobs.find(j => j.status === 'publiee') ?? get().jobs[0];

  const tools = {
    naviguer: ({ page }: any) => { act.go(page); return `Page ${page} ouverte.`; },
    creer_positions: (a: any) => {
      const mgr = findPerson(a.manager) ?? personById('marc')!;
      const similar = get().positions.find(p => norm(p.title).includes(norm(a.titre).slice(0, 8)));
      const d = {
        title: a.titre[0].toUpperCase() + a.titre.slice(1), jobFamily: a.job_family || similar?.jobFamily || 'Product Management', grade: a.grade || similar?.grade || 'G9',
        dept: a.departement || mgr.dept, costCenter: a.cost_center || (a.site === 'Paris' ? 'CC-420' : 'CC-410'), location: a.site || mgr.location, contract: a.contrat || 'CDI',
        managerId: mgr.id, hrbpId: findPerson(a.hrbp)?.id || 'ines', compManagerId: mgr.id, jobDesc: /produit/i.test(a.titre) ? JOB_DESC_CDP : '',
      };
      const n = Number(a.nombre) || 1;
      confirm(`Créer ${n} position${n > 1 ? 's' : ''} « ${d.title} »`, [
        ['Rattachement', `${mgr.name}, ${mgr.title}`], ['Job family', d.jobFamily], ['Grade', d.grade + (similar ? ` (comme ${similar.code})` : '')], ['Département', d.dept], ['Cost center', d.costCenter], ['Site', d.location], ['HRBP', personById(d.hrbpId)!.name], ['Comp. manager', mgr.name], ['Fiche de poste', d.jobDesc ? 'Rédigée par Vela' : 'À compléter'], ['Circuit', needsCeo(d.grade, get().config) ? 'DRH puis CEO' : `DRH seule (CEO à partir de ${get().config.ceoGradeThreshold})`],
      ], () => { act.createPositions(d, n, true); act.go('positions'); return `${n} position${n > 1 ? 's créées' : ' créée'} et envoyée${n > 1 ? 's' : ''} en validation à Hélène Marchal (DRH).`; }, 'Créer et envoyer en validation');
      return 'Carte de confirmation affichée à l’utilisateur. Attends sa validation, ne recrée pas les positions.';
    },
    decider_positions: ({ decision }: any) => {
      const st = get().role === 'drh' ? 'validation_drh' : get().role === 'ceo' ? 'validation_ceo' : null;
      if (!st) return 'Seuls la DRH et le CEO peuvent valider. Suggère de changer de rôle.';
      const list = get().positions.filter(p => p.status === st);
      if (!list.length) return 'Aucune position en attente pour ce rôle.';
      const ok = decision !== 'refuser';
      confirm(`${ok ? 'Valider' : 'Refuser'} ${list.length} position${list.length > 1 ? 's' : ''}`, list.map(p => [p.code, `${p.title}, ${p.grade}, ${personById(p.managerId)?.name}`] as [string, string]),
        () => { act.decide(list.map(p => p.id), ok ? 'ok' : 'ko'); return ok ? (st === 'validation_drh' ? 'Validé. Thomas Bernard (CEO) est notifié.' : 'Validé. Camille peut générer l’annonce.') : 'Refus enregistré, Camille est prévenue.'; }, ok ? 'Valider' : 'Refuser');
      return 'Carte de confirmation affichée.';
    },
    generer_annonce: () => {
      const g = get().positions.filter(p => p.status === 'approuvee' && !p.jobId && p.managerId === 'marc');
      if (!g.length) return 'Aucune position approuvée sans annonce. Il faut d’abord la validation DRH puis CEO.';
      act.createJob(g.map(p => p.id)); return `Annonce générée pour ${g.length} postes avec le modèle Orféo, page recrutement ouverte.`;
    },
    diffuser_annonce: () => { const j = curJob(); if (!j) return 'Aucune annonce à diffuser.'; act.publishJob(j.id); act.go('recrutement', j.id); return 'Annonce diffusée sur LinkedIn, Welcome to the Jungle et Indeed.'; },
    passer_en_entretien: ({ candidat }: any) => {
      const c = findCand(candidat); if (!c) return `Candidat introuvable : ${candidat}.`;
      const slots = slotsFrom(get().today);
      confirm(`Inviter ${c.name} en entretien`, [['Créneaux', slots.join('\n')], ['Agenda', 'Outlook de Camille'], ['Mail', 'Invitation avec choix du créneau']], () => { act.moveToInterview(c.id, slots, inviteBody(c, slots)); return `${c.name} passe en entretien, invitation envoyée.`; }, 'Envoyer l’invitation');
      return 'Carte de confirmation affichée.';
    },
    remplir_fiche_entretien: async ({ candidat, notes }: any) => {
      const c = findCand(candidat); if (!c) return `Candidat introuvable : ${candidat}.`;
      const r = await structureInterview(notes, get().config.interviewFields);
      act.saveInterview(c.id, { ...(c.interview?.form ?? {}), ...Object.fromEntries(Object.entries(r.values).filter(([, v]) => v)) }, notes);
      return `Fiche de ${c.name} remplie : ${JSON.stringify(r.values)}`;
    },
    point_hiring_manager: () => {
      const j = curJob(); if (!j) return 'Pas d’annonce en cours.';
      const m = managerUpdate(get(), j);
      confirm('Envoyer le point à Marc Dubois', [['Objet', m.subject], ['Message', m.body.slice(0, 420) + '…']], () => { act.sendManagerUpdate(m.body, m.subject); return 'Point envoyé à Marc.'; }, 'Envoyer');
      return 'Carte affichée.';
    },
    embaucher: ({ candidat, date_arrivee }: any) => {
      const c = findCand(candidat); if (!c) return `Candidat introuvable : ${candidat}.`;
      const start = date_arrivee || '2027-02-01';
      confirm(`Embaucher ${c.name}`, [['Arrivée', fmtDate(start, { day: true })], ['Déclenche', 'Bienvenue J+1, infos M-1, consignes manager, IT, jour 1, questionnaire M+1']], () => { act.hire(c.id, start); act.go('recrutement'); return `${c.name} est embauchée. Le parcours d’onboarding est lancé. Veux-tu que je réponde aux autres candidats ?`; }, 'Confirmer l’embauche');
      return 'Carte affichée.';
    },
    refuser_autres: ({ sauf }: any) => {
      const j = curJob(); if (!j) return 'Pas d’annonce.';
      const keep = (sauf || []).map((n: string) => findCand(n)?.id).filter(Boolean);
      const list = get().candidates.filter(c => get().today >= c.appliedAt && (c.stage === 'nouveau' || c.stage === 'entretien') && !keep.includes(c.id));
      const vu = list.filter(c => c.stage === 'entretien').length;
      confirm(`Répondre à ${list.length} candidats`, [['Vus en entretien', `${vu}, mail personnalisé`], ['Non rencontrés', `${list.length - vu}, mail standard`], ['Gardés', keep.length ? keep.map((id: string) => get().candidates.find(c => c.id === id)!.name).join(', ') : 'Aucun'], ['Annonce', 'Reste ouverte pour le second poste']],
        () => { act.rejectOthers(j.id, list.map(c => c.id), REJECT_VU, REJECT_NON_VU); return `${list.length} mails envoyés. L’annonce reste en ligne pour le second poste.`; }, 'Envoyer les réponses');
      return 'Carte affichée.';
    },
    inscrire_formation: () => {
      confirm('Inscription à « Donner un feedback qui fait progresser »', [['Session', 'Jeudi 14 janvier 2027, 9 h 30 à 12 h 30'], ['Format', 'À distance sur Teams, lien envoyé à l’inscription'], ['Places', '3 restantes'], ['Validation', 'Aucune, prise en charge par le budget formation managers']],
        () => { act.toast('Inscription confirmée, invitation Teams envoyée'); return 'Tu es inscrit. L’invitation Teams est dans ton agenda.'; }, 'M’inscrire');
      return 'Carte affichée.';
    },
    relancer_conges: () => {
      confirm('Rappel de congés à solder avant le 31 mai', [['Léa Fontaine', '9 jours à poser'], ['Hugo Martin', '7 jours à poser'], ['Message', 'Rappel bienveillant avec le lien vers la politique et le calendrier d’équipe']],
        () => { act.toast('2 rappels envoyés'); return 'Rappels envoyés à Léa et Hugo, avec le lien vers la politique de congés.'; }, 'Envoyer les rappels');
      return 'Carte affichée.';
    },
    changer_date: ({ date }: any) => { act.setDate(date); return `Date simulée : ${date}.`; },
    changer_parametre: ({ cle, valeur }: any) => { act.setConfig({ [cle]: Number(valeur) } as any); return `Paramètre ${cle} = ${valeur}.`; },
    interroger_donnees: ({ question }: any) => askData(String(question || ''), get().role) ?? 'Indicateurs disponibles : effectif, attrition, turnover des moins d’un an, absentéisme, formation, part de femmes, écart de salaire, engagement. Filtres : département, site, manager.',
    benchmark_remuneration: ({ question }: any) => benchSummary(String(question || ''), get().role),
    creer_evenement: ({ titre, date, heure, lieu }: any) => {
      const o = get().onboarding; if (!o) return 'Pas d’arrivée prévue.';
      const d = date || o.startDate;
      confirm(`Créer « ${titre || 'Petit-déjeuner d’accueil'} »`, [['Quand', `${fmtDate(d, { day: true })} à ${heure || '09:00'}`], ['Où', lieu || 'Lyon, cafétéria du 3e étage'], ['Invités', 'Léa, Hugo, Sami, Inès, Journeh']],
        () => { act.addEvent({ title: titre || 'Petit-déjeuner d’accueil de Journeh', date: d, time: heure || '09:00', place: lieu || 'Lyon, cafétéria du 3e étage', invitees: ['lea', 'hugo', 'sami', 'ines', 'journeh'] }); return 'Événement créé et invitations envoyées.'; }, 'Créer et inviter');
      return 'Carte affichée.';
    },
  } as Record<string, (a: any) => any>;

  const TOOL_DEFS = [
    { name: 'naviguer', description: 'Ouvre une page de l’outil.', inputSchema: { type: 'object', properties: { page: { type: 'string', enum: ['accueil', 'positions', 'recrutement', 'onboarding', 'salarie', 'equipe', 'portail', 'mails', 'parametrage', 'acces', 'reporting', 'benchmark'] } }, required: ['page'] } },
    { name: 'creer_positions', description: 'Prépare la création de positions identiques (une position = un siège). Affiche une carte que l’utilisateur valide. Appelle-la seulement quand titre, nombre et manager sont connus ; déduis le reste des positions similaires.', inputSchema: { type: 'object', properties: { titre: { type: 'string' }, nombre: { type: 'number' }, manager: { type: 'string', description: 'Nom du manager de rattachement' }, departement: { type: 'string' }, grade: { type: 'string', description: 'G7 à G11' }, job_family: { type: 'string' }, site: { type: 'string', enum: ['Lyon', 'Paris', 'Nantes', 'Londres'] }, hrbp: { type: 'string' }, cost_center: { type: 'string' }, contrat: { type: 'string' } }, required: ['titre', 'nombre', 'manager'] } },
    { name: 'decider_positions', description: 'DRH ou CEO : valide ou refuse les positions en attente pour son rôle.', inputSchema: { type: 'object', properties: { decision: { type: 'string', enum: ['valider', 'refuser'] } }, required: ['decision'] } },
    { name: 'generer_annonce', description: 'Transforme les positions approuvées en une annonce unique avec le modèle Orféo.', inputSchema: { type: 'object', properties: {} } },
    { name: 'diffuser_annonce', description: 'Diffuse l’annonce sur LinkedIn, Welcome to the Jungle et Indeed.', inputSchema: { type: 'object', properties: {} } },
    { name: 'passer_en_entretien', description: 'Passe un candidat en entretien et lui propose 3 créneaux de l’agenda.', inputSchema: { type: 'object', properties: { candidat: { type: 'string' } }, required: ['candidat'] } },
    { name: 'remplir_fiche_entretien', description: 'Remplit la fiche d’entretien d’un candidat à partir de notes dictées.', inputSchema: { type: 'object', properties: { candidat: { type: 'string' }, notes: { type: 'string' } }, required: ['candidat', 'notes'] } },
    { name: 'point_hiring_manager', description: 'Prépare le mail de point d’étape au hiring manager.', inputSchema: { type: 'object', properties: {} } },
    { name: 'embaucher', description: 'Passe un candidat en embauche, ce qui lance l’onboarding.', inputSchema: { type: 'object', properties: { candidat: { type: 'string' }, date_arrivee: { type: 'string', description: 'AAAA-MM-JJ' } }, required: ['candidat'] } },
    { name: 'refuser_autres', description: 'Envoie un refus poli aux autres candidats (mail différent selon vu en entretien ou non).', inputSchema: { type: 'object', properties: { sauf: { type: 'array', items: { type: 'string' } } } } },
    { name: 'inscrire_formation', description: 'Manager : inscrit l’utilisateur à la prochaine session de la formation feedback.', inputSchema: { type: 'object', properties: {} } },
    { name: 'relancer_conges', description: 'Manager : envoie un rappel aux collaborateurs qui doivent solder des congés, avec le lien vers la politique.', inputSchema: { type: 'object', properties: {} } },
    { name: 'changer_date', description: 'Change la date simulée de la démo.', inputSchema: { type: 'object', properties: { date: { type: 'string', description: 'AAAA-MM-JJ' } }, required: ['date'] } },
    { name: 'changer_parametre', description: 'Modifie un délai d’onboarding.', inputSchema: { type: 'object', properties: { cle: { type: 'string', enum: ['welcomeDelayDays', 'infoRequestDaysBefore', 'managerBriefDaysBefore', 'itListDaysBefore', 'surveyDaysAfter'] }, valeur: { type: 'number' } }, required: ['cle', 'valeur'] } },
    { name: 'interroger_donnees', description: 'Répond à une question chiffrée sur les indicateurs RH (effectif, attrition, absentéisme, formation, égalité, engagement), avec les règles de confidentialité et le périmètre de sécurité du rôle. Utilise le texte renvoyé tel quel.', inputSchema: { type: 'object', properties: { question: { type: 'string' } }, required: ['question'] } },
    { name: 'benchmark_remuneration', description: 'Donne le positionnement de rémunération d’Orféo face au marché (benchmark alimenté par les entretiens et les offres publiées), par job family et grade.', inputSchema: { type: 'object', properties: { question: { type: 'string' } }, required: ['question'] } },
    { name: 'creer_evenement', description: 'Manager : crée un événement d’accueil pour la nouvelle arrivante et invite l’équipe.', inputSchema: { type: 'object', properties: { titre: { type: 'string' }, date: { type: 'string' }, heure: { type: 'string' }, lieu: { type: 'string' } } } },
  ];

  // ---------- Moteur IA ----------
  const runClaude = async (text: string) => {
    const sample = await cap('sample');
    if (!sample) return false;
    const system = `Tu es Vela, l'assistant vocal d'un SIRH pour l'entreprise Orféo (340 salariés). Tu agis dans l'outil avec les outils fournis. Règles : réponds en français, en une à trois phrases courtes et naturelles, sans markdown, sans tiret long, sans astérisques. Si une information obligatoire manque pour une action, pose UNE question précise à la fois, en proposant une valeur par défaut. Les actions engageantes passent par une carte de confirmation : après l'avoir affichée, dis simplement que tu as préparé l'action et qu'elle attend sa validation. Respecte le rôle de l'utilisateur. Avec un manager, sois proactif comme un HRBP : compare ses indicateurs à des équipes similaires et dis si c'est bien ou pas, propose des contenus ou une formation, des candidats du vivier, et signale les alertes (congés à solder, positionnement salarial, écart femmes hommes) en proposant une action concrète. Pour toute question chiffrée sur les indicateurs RH, appelle interroger_donnees ; pour le marché des salaires, benchmark_remuneration. Ne donne jamais de chiffre sur une personne nommée hors de ces outils.\n\nÉtat actuel de l'outil :\n${summary(get())}`;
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
  const runLocal = async (text: string) => {
    const t = norm(text);
    const s0 = get();
    // Suite d'un dialogue de création de position
    if (pending.current?.intent === 'pos') {
      const sl = pending.current.slots;
      if (!sl.nombre) { const n = Number((t.match(/\d+/) || [])[0]) || WORDS[t.split(' ').find(w => WORDS[w]) || ''] || 0; if (n) sl.nombre = n; }
      else if (!sl.manager) { const p = findPerson(text); if (p) sl.manager = p.name; }
      return askPos();
    }
    const low = text.toLowerCase();
    if (/(benchmark|march[ée]|compa|fourchette)/.test(low) && s0.role !== 'journeh') { act.go('benchmark'); return bot(benchSummary(low, s0.role)); }
    if (s0.role !== 'journeh' && s0.role !== 'recruteur' && /(attrition|absent|effectif|combien de salari|formés|formation|engagement|femmes|parité)/.test(low) && !(s0.role === 'manager' && /mon équipe|turnover/.test(low))) { const r = askData(low, s0.role); if (r) { act.go('reporting'); return bot(r); } }
    if (s0.role === 'manager') {
      const policy = { label: 'Politique congés Orféo', run: () => act.toast('Politique congés : report impossible au-delà du 31 mai') };
      if (/turnover|depart|rotation|partent/.test(t)) return bot('Le turnover de ton équipe est de 14 % sur 12 mois, avec 2 départs dont un avant un an d’ancienneté. Les équipes produit comparables sont à 9 % et Orféo à 11 %, donc c’est au-dessus. Les questionnaires de sortie citent l’évolution de carrière et le manque de feedback. Voici trois contenus pour agir.', true, [{ label: 'Guide : réussir ses 1:1 (8 min)', run: () => act.toast('Guide ouvert') }, { label: 'Podcast : retenir ses talents produit', run: () => act.toast('Podcast ouvert') }, { label: 'Modèle de plan de développement', run: () => act.toast('Modèle ouvert') }]);
      if (/feedback/.test(t)) { tools.inscrire_formation({}); return bot('La formation « Donner un feedback qui fait progresser » est faite pour ça : 3 heures, très pratique, avec des mises en situation. La prochaine session à distance a lieu le 14 janvier sur Teams et il reste 3 places. Je t’inscris ?'); }
      if (/(recrut|embaucher|besoin d)/.test(t) && !/journeh|ou en est/.test(t)) return bot('Avant d’ouvrir une annonce, voici des profils déjà dans la base. Paul Mercier, 5 étoiles, vu en entretien pour le poste de chef de produit. Élise Morel, UX researcher, intéressée par le design. En mobilité interne, Camille Roy, designer au marketing depuis 3 ans. Je peux créer la demande de position et prévenir Camille Laurent au recrutement.', true, [{ label: 'Voir le vivier', run: () => act.go('recrutement') }, { label: 'Créer la demande de position', run: () => act.toast('Demande transmise au recrutement') }]);
      if (/conges|solder|vacances/.test(t)) { tools.relancer_conges({}); return bot('Léa doit encore poser 9 jours et Hugo 7 jours avant le 31 mai, sinon ils seront perdus. Je peux leur envoyer un rappel avec le lien vers la politique.', true, [policy]); }
      if (/(salaire|remuneration|positionnement|ecart|egalite|paye)/.test(t)) return bot('Hugo Martin est à 52 500 €, sous la médiane de son grade G9 (compa-ratio 0,91), alors que sa performance est au-dessus des attentes. Il y a un risque de départ. Par ailleurs, l’écart de salaire femmes hommes à poste comparable est de 6 % dans ton équipe, contre 2 % chez Orféo. Je te conseille d’en parler avec Inès, ta HRBP, avant la revue de rémunération.');
      if (/(surveiller|alerte|attention|quoi de neuf|point)/.test(t)) return bot('Trois points cette semaine. Un : Léa et Hugo ont 16 jours de congés à solder avant le 31 mai. Deux : Hugo est sous la médiane de son grade alors qu’il performe bien. Trois : l’écart femmes hommes de ton équipe est de 6 %. Veux-tu que j’envoie le rappel de congés ?', true, [{ label: 'Envoyer le rappel de congés', run: () => tools.relancer_conges({}) }, policy]);
    }
    if (/(cree|creer|ouvre|ouvrir|ajoute).*(position|poste)/.test(t)) {
      const m = t.match(/(?:positions?|postes?) (?:de |d')?([a-z ]+?)(?= dans| sous| pour| rattach| a lyon| a paris| chez|$)/);
      let n = Number((t.match(/\b(\d+)\b/) || [])[1]) || 0; for (const w of Object.keys(WORDS)) if (new RegExp(`\\b${w}\\b`).test(t) && !n) n = WORDS[w];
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
    if (/(embauche|recrute|retient|choisi)/.test(t)) { const c = s0.candidates.find(c => t.includes(norm(firstName(c.name)))); if (!c) return bot('Quel candidat veux-tu embaucher ?'); tools.embaucher({ candidat: c.name }); return bot(`Je prépare l’embauche de ${firstName(c.name)} avec une arrivée le 1er février. Tu confirmes ?`); }
    if (/(point|mail|resume).*(manager|marc)/.test(t)) { tools.point_hiring_manager({}); return bot('Voici le point d’étape pour Marc, prêt à partir.'); }
    if (/(petit|dejeuner|evenement|accueil)/.test(t) && s0.role === 'manager') { tools.creer_evenement({}); return bot('Je propose le premier jour à 9 h, avec l’équipe, Inès et Journeh.'); }
    if (/conges|vacances|jours/.test(t) && s0.role === 'journeh') { void ABSENCE_POLICIES; return bot(`Avec la politique cadre forfait jours, tu acquiers 25 jours de congés payés et 10 RTT par an. Comme tu arrives le 1er février, tu auras environ ${Math.round(25 * 11 / 12)} jours de congés et ${Math.round(10 * 11 / 12)} RTT au prorata en 2027.`); }
    if (/(ou en est|avancement|statut|etat)/.test(t)) {
      const o = s0.onboarding;
      if (o) { const ev = schedule(s0); const next = ev.find(e => !o.sent[e.key]); return bot(`Journeh arrive le ${fmtDate(o.startDate)}. ${Object.keys(o.sent).length} étapes sur 6 sont passées. ${o.esigned ? 'La promesse est signée.' : 'La promesse n’est pas encore signée.'} ${next ? `Prochaine étape le ${fmtDate(next.date)} : ${next.label.toLowerCase()}.` : 'Tout le parcours est terminé.'}`); }
      const j = curJob(); if (j) return bot(`L’annonce ${j.title} est ${j.status === 'publiee' ? 'en ligne' : 'en brouillon'}. ${s0.candidates.filter(c => s0.today >= c.appliedAt).length} candidatures, ${s0.candidates.filter(c => c.stage === 'entretien').length} en entretien.`);
      const pend = s0.positions.filter(p => p.status.startsWith('validation'));
      return bot(pend.length ? `${pend.length} positions sont en circuit de validation.` : 'Aucun recrutement en cours pour le moment.');
    }
    if (/(attend|a valider|en attente)/.test(t)) { const st = s0.role === 'drh' ? 'validation_drh' : 'validation_ceo'; const l = s0.positions.filter(p => p.status === st); return bot(l.length ? `${l.length} positions « ${l[0].title} » attendent ta décision.` : 'Rien n’attend ta validation.'); }
    if (/(meilleur|top)/.test(t)) { const l = s0.candidates.filter(c => s0.today >= c.appliedAt && c.stage === 'nouveau').sort((a, b) => b.match - a.match).slice(0, 3); return bot(l.length ? `Les trois profils les plus proches de l’annonce : ${l.map(c => `${c.name} (${c.stars} étoiles)`).join(', ')}.` : 'Pas encore de candidatures.'); }
    if (/(avance|va|aller).*(jour|date|semaine|mois)/.test(t)) { const d = /semaine/.test(t) ? addDays(s0.today, 7) : /mois/.test(t) ? addDays(s0.today, 30) : addDays(s0.today, 1); act.setDate(d); return bot(`Nous sommes maintenant le ${fmtDate(d, { day: true })}.`); }
    if (/bienvenue.*(\d+) jours?/.test(t)) { const n = Number(t.match(/(\d+) jours?/)![1]); act.setConfig({ welcomeDelayDays: n }); return bot(`C’est réglé : le mail de bienvenue partira ${n} jour${n > 1 ? 's' : ''} après l’embauche.`); }
    return bot('Je n’ai pas compris cette demande en mode hors ligne. Essaie par exemple : « crée deux positions de chef de produit sous Marc », « passe Journeh en entretien » ou « où en est l’arrivée de Journeh ? ».');
  };

  const askPos = () => {
    const sl = pending.current!.slots;
    if (!sl.titre) return bot('Quel est l’intitulé de la position ?');
    if (!sl.nombre) return bot(`Combien de positions « ${sl.titre} » veux-tu créer ? Une position correspond à un siège.`);
    if (!sl.manager) return bot('À quel manager les rattacher ? Par exemple Marc Dubois, Head of Product.');
    pending.current = null;
    tools.creer_positions(sl);
    return bot(`J’ai repris le grade, la job family et le cost center de la position de chef de produit existante, et rédigé la fiche de poste. Vérifie et valide.`);
  };

  const send = async (raw?: string) => {
    const text = (raw ?? input).trim(); if (!text || busy) return;
    setInput(''); stopSpeaking();
    push({ id: mid(), kind: 'user', text }); histRef.current.push({ role: 'user', content: text });
    setBusy(true);
    let done = false;
    if (mode !== 'local' && !pending.current) done = await runClaude(text);
    if (!done) await runLocal(text);
    setBusy(false);
  };

  const doConfirm = (id: string, ok: boolean) => {
    setMsgs(x => x.map(m => {
      if (m.id !== id || m.kind !== 'confirm' || m.state !== 'pending') return m;
      if (ok) { const r = m.run(); setTimeout(() => { push({ id: mid(), kind: 'sys', text: '✓ ' + r }); if (voiceOut) speak(r); }, 0); act.log(m.title); }
      return { ...m, state: ok ? 'done' : 'cancelled' };
    }));
  };

  return (
    <aside className="ai" aria-label="Assistant Vela">
      <div className="ai-h">
        <span className={'ai-orb' + (busy ? ' live' : '')} />
        <div style={{ flex: 1, minWidth: 0 }}><b>Vela</b><div className="faint">{mode === 'ia' ? 'IA connectée · agit dans l’outil' : mode === 'local' ? 'Mode démo hors ligne' : 'Connexion…'}</div></div>
        <button className="btn ghost sm" title={voiceOut ? 'Couper la voix' : 'Activer la voix'} onClick={() => { setVoiceOut(!voiceOut); stopSpeaking(); }}>{voiceOut ? '🔊' : '🔈'}</button>
        <button className="btn ghost sm" onClick={onClose} aria-label="Fermer l’assistant">✕</button>
      </div>
      <div className="ai-log" ref={logRef}>
        {msgs.map(m => m.kind === 'confirm' ? (
          <div key={m.id} className="confirm">
            <div className="row" style={{ justifyContent: 'space-between' }}><h4>{m.title}</h4><span className={'pill ' + (m.state === 'done' ? 'good' : m.state === 'cancelled' ? '' : 'warn')}>{m.state === 'done' ? 'Fait' : m.state === 'cancelled' ? 'Annulé' : 'À valider'}</span></div>
            <dl className="kv">{m.rows.map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd style={{ whiteSpace: 'pre-wrap', fontWeight: 500 }}>{v}</dd></React.Fragment>)}</dl>
            {m.state === 'pending' && <div className="row"><button className="btn primary sm" onClick={() => doConfirm(m.id, true)}>{m.confirmLabel || 'Confirmer'}</button><button className="btn ghost sm" onClick={() => doConfirm(m.id, false)}>Annuler</button></div>}
          </div>
        ) : (
          <React.Fragment key={m.id}>
            <div className={'msg ' + m.kind}>{m.text}</div>
            {m.kind === 'bot' && m.links && <div className="chips" style={{ paddingLeft: 4 }}>{m.links.map(l => <button key={l.label} className="chip" onClick={l.run}>↗ {l.label}</button>)}</div>}
          </React.Fragment>
        ))}
      </div>
      <div className="ai-in">
        <div className="chips">{SUGGESTIONS[s.role].slice(0, 3).map(x => <button key={x} className="chip" onClick={() => send(x)}>{x}</button>)}</div>
        <div className="ai-box">
          <textarea id="vela-input" rows={1} value={input} placeholder="Parle ou écris à Vela…" onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
          <MicButton className="mic" label="" onText={setInput} onDone={t => t && send(t)} />
          <button className="send" onClick={() => send()} aria-label="Envoyer">➤</button>
        </div>
        <span className="faint">Chaque action engageante passe par une carte à valider et reste tracée.</span>
      </div>
    </aside>
  );
}
