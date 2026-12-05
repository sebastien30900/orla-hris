// Actions du parcours de Leïla faisables à la voix avec Orla, pour chaque persona.
// Si une information manque, Orla pose la question ; chaque action engageante passe par une carte à valider.
import { MOVE_L, qualifyMove } from './moves';
import type { AbsFile } from './catalog';
import type { ConfirmAttach } from './selfservice';
import type { State } from './store';
import type { Done } from './journey';
import { leilaOf, SAL2, ix, bonus2027 } from './journey';
import { personById } from './data';
import { euros, fmtDate, norm } from './util';
import { LANG } from './i18n';
const LL = (fr: string, en: string) => (LANG === 'en' ? en : fr);

export type JCtx = {
  s: State;
  confirm: (title: string, rows: [string, string][], run: (file?: AbsFile) => string, label?: string, attach?: ConfirmAttach) => void;
  act: { jdone: (p: Partial<Done>) => void; setLeave: (id: string, st: 'validee' | 'refusee') => void; toggleHipo: (id: string) => void; go: (p: string, a?: string) => void; toast: (t: string) => void };
};
export type JReply = { text: string; pending?: string };

const isLeila = (t: string) => /leila|karimi/.test(t);
const num = (t: string) => { const m = t.match(/(\d+(?:[.,]\d+)?)/); return m ? Number(m[1].replace(',', '.')) : undefined; };
const WORDN: Record<string, number> = { deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8 };
const anyNum = (t: string) => num(t) ?? Object.entries(WORDN).find(([w]) => new RegExp(`\\b${w}\\b`).test(t))?.[1];

export function journeyVoice(text: string, c: JCtx, pending?: string): JReply | null {
  const t = norm(text);
  const { s, act, confirm } = c;
  const d = s.journey.done;
  const role = s.role;

  // Réponses à une question posée juste avant
  if (pending === 'self-note') { const n = anyNum(t); if (!n || n > 5) return { text: 'Donne-moi une note entre 1 et 5.', pending }; return selfReview(c, n, text.replace(/^\D*\d\s*(sur 5)?[,.]?\s*/i, '') || 'J’ai livré la refonte du suivi des livraisons et mené 14 entretiens clients.'); }
  if (pending === 'mgr-note') { const n = anyNum(t); if (!n || n > 5) return { text: 'Quelle note sur 5 pour Leïla ?', pending }; return mgrNote(c, n); }
  if (pending === 'raise') { const n = anyNum(t); if (n === undefined) return { text: 'Quel pourcentage veux-tu proposer ? Je recommande 5 à 6 %.', pending }; return raise(c, n); }
  if (pending === 'upward') return upward(c, text.trim());

  // Tout le monde : où en est Leïla, ouvrir le parcours
  if (/(parcours|journey)/.test(t) && /(montre|ouvre|voir|affiche)/.test(t)) { act.go('parcours'); return { text: 'Voici le parcours de Leïla, étape par étape. Choisis un point de vue en haut de l’étape.' }; }
  if (isLeila(t) && /(ou en est|situation|resume|qui est)/.test(t) && !/arrivee/.test(t)) {
    const L = leilaOf(s); const mgr = personById(L.managerId)?.name;
    const pay = role === 'rh' || role === 'drh' || role === 'hrbp' || role === 'ceo' ? `, salaire ${L.currency === '£' ? '£' + L.salary.toLocaleString('en-GB') : euros(L.salary)}` : '';
    return { text: `Leïla Karimi est ${L.title} (${L.grade}) dans ${L.dept} à ${L.location}, rattachée à ${mgr}${pay}. Statut : ${({ candidat: 'candidate', preboarding: 'en préboarding', actif: 'en poste', parti: 'partie', alumni: 'alumni' } as const)[L.status]}.` };
  }

  if (role === 'journeh') {
    if (/(avant|d.ici).{0,20}(mon |l.)?(arrivee|premier jour|commence)|(preparer|prepare).{0,20}(arrivee|premier jour)|(premier jour).{0,30}(faire|prevoir|attend)|before (i start|my (start|first day|arrival))|prepare for my (start|first day)/.test(t)) return beforeStart(c);
    if (/(formation|module|e-?learning).*(securite|phishing)|(securite|phishing).*(formation|module)/.test(t)) { if (d.secu) return { text: 'Ta formation sécurité est déjà validée, bravo.' }; act.go('parcours', ix('secu') + ':collab'); return { text: 'Je t’ouvre le module « Reconnaître un phishing ». Il dure 12 minutes et se termine par 3 questions.' }; }
    if (/(formation|module|e-?learning|cours|test).*(entretien de decouverte|decouverte client|discovery)|(entretien de decouverte|discovery interview).*(formation|module|e-?learning|test)/.test(t)) { if (d.testDone) return { text: LL('Tu as déjà réussi le test de « Mener un entretien de découverte client ».', 'You have already passed the test for "Running a customer discovery interview".') }; act.go('parcours', ix('skills') + ':collab'); return { text: LL('Je t’ouvre l’e-learning « Mener un entretien de découverte client » : 15 minutes et un test de 3 questions. S’il est réussi, il valide tes compétences sur ton profil.', 'Opening the e-learning "Running a customer discovery interview": 15 minutes and a 3-question test. If you pass, it validates the skills on your profile.') }; }
    if (/auto.?eval/.test(t)) { const n = anyNum(t); if (!n || n > 5) return { text: 'Quelle note te donnes-tu sur 5 ? Tu peux ajouter une phrase sur ce que tu as livré.', pending: 'self-note' }; return selfReview(c, n, text); }
    if (/feedback/.test(t) && /(marc|manager|claire)/.test(t) && !/comment|formation|module/.test(t)) { const m = text.match(/[:«"](.+)$/); if (!m) return { text: 'Que veux-tu dire à ton manager ? Je peux t’aider à le formuler : situation, comportement, impact, demande.', pending: 'upward' }; return upward(c, m[1].trim()); }
    if (/(formation|module).*feedback/.test(t)) { if (d.fbTraining) return { text: 'Tu as déjà suivi « Donner du feedback à son manager ».' }; act.go('parcours', ix('revue') + ':collab'); return { text: 'Je t’ouvre « Donner du feedback à son manager », 20 minutes avec deux mises en situation.' }; }
    if (/(inscri).*(parcours|manager)/.test(t)) { if (d.pathOn) return { text: 'Tu es déjà inscrite au parcours futurs managers.' }; confirm('Inscription au parcours futurs managers', [['Durée', '6 modules, de mai à octobre 2028'], ['Format', 'Une demi-journée par mois, Lyon ou à distance'], ['Validation', `${personById(leilaOf(s).managerId)?.name}, budget formation`]], () => { act.jdone({ pathOn: true }); return 'Inscription envoyée, ton manager doit la valider.'; }, 'M’inscrire'); return { text: 'Je prépare ton inscription au parcours futurs managers. Tu confirmes ?' }; }
    if (/(fini|termine).*(module)/.test(t)) { if (!d.pathApproved) return { text: 'Ton inscription n’est pas encore validée par ton manager.' }; const n = Math.min(6, (d.pathDone ?? 0) + 1); act.jdone({ pathDone: n }); return { text: `C’est noté, ${n} modules sur 6 terminés.${n === 6 ? ' Bravo, le parcours est complet.' : ''}` }; }
    if (/(depose|deposer|donne|envoie|poser).*(demission)|je demissionne(?! demain)|je veux demissionner/.test(t) && !/si je|combien|simul/.test(t)) { if (d.resigned) return { text: 'Ta démission est déjà enregistrée.' }; confirm('Déposer ma démission', [['Préavis', '3 mois, cadre Syntec'], ['Dernier jour estimé', '12 avril 2030'], ['Destinataires', `${personById(leilaOf(s).managerId)?.name} et Inès Haddad`], ['Ensuite', 'Checklist de départ et questionnaire']], () => { act.jdone({ resigned: true }); return 'Démission envoyée. Ta checklist de départ est disponible dans ton parcours.'; }, 'Envoyer ma démission'); return { text: 'C’est une décision importante. Je prépare la lettre, elle ne part qu’après ta confirmation.' }; }
    if (/barometre|pulse|enquete d.engagement/.test(t)) { act.go('parcours', ix('engag') + ':collab'); return { text: 'Je t’ouvre le baromètre, 5 questions. Toi seule vois tes réponses.' }; }
  }

  if (role === 'manager') {
    // Les autres demandes de l'équipe (Léa, Hugo, Sami...) sont traitées par la voix des absences.
    if (/(valide|approuve|accepte|refuse).*(conge|absence|vacances)|(conge|absence).*(valide|approuve)/.test(t) && !/\b(lea|hugo|sami|elise|toutes?|tous)\b/.test(t)) {
      const pend = s.mine.leaves.filter(l => (!l.status || l.status === 'en_attente') && l.who === 'journeh');
      if (!pend.length) return null;
      const ko = /refuse/.test(t); const l = pend[0];
      confirm(`${ko ? 'Refuser' : 'Valider'} les congés de Leïla`, [['Période', `Du ${fmtDate(l.from, { day: true })} au ${fmtDate(l.to, { day: true })}`], ['Jours', `${l.days} jours de ${l.type.toLowerCase()}`], ['Équipe', 'Une seule autre absence sur la période']], () => { act.setLeave(l.id, ko ? 'refusee' : 'validee'); act.jdone({ leaveOk: !ko }); return ko ? 'Refus envoyé à Leïla.' : 'Congés validés, Leïla est prévenue et le planning est à jour.'; }, ko ? 'Refuser' : 'Valider');
      return { text: `Leïla demande ${l.days} jours du ${fmtDate(l.from)} au ${fmtDate(l.to)}. Seul Hugo est absent en partie sur la période. Je prépare la ${ko ? 'réponse' : 'validation'}.` };
    }
    if (/kudos|felicite|bravo/.test(t) && isLeila(t)) { confirm('Kudos pour Leïla', [['Message', 'Un an déjà, merci pour la refonte du suivi des livraisons !'], ['Visible', 'Fil d’actualité de l’équipe']], () => { act.jdone({ annivKudos: true }); return 'Kudos publié.'; }, 'Publier'); return { text: 'Je te propose ce message, tu peux le modifier en me le dictant.' }; }
    if (isLeila(t) && /(note|evalu)/.test(t)) { const n = anyNum(t); if (!n || n > 5) return { text: `Quelle note sur 5 pour Leïla ?${d.selfReview ? ` Elle s’est mis ${d.selfReview.perf}.` : ''}`, pending: 'mgr-note' }; return mgrNote(c, n); }
    if (isLeila(t) && /(augment|propos.*%|revue de rem)/.test(t)) { const n = anyNum(t); if (n === undefined) return { text: `Leïla est à ${euros(SAL2)}, compa-ratio 1,03 en G8, au-dessus des attentes. Il te reste 1,6 point d’enveloppe. Combien veux-tu proposer ? Je recommande 5 à 6 %.`, pending: 'raise' }; return raise(c, n); }
    if (isLeila(t) && /(key people|talent|haut potentiel|nomin)/.test(t)) { confirm('Proposer Leïla en key people', [['Motif', 'Capacité à embarquer les équipes, résultats au-dessus des attentes'], ['Destinataire', 'Inès Haddad, revue des talents']], () => { act.jdone({ keyNom: true }); return 'Nomination transmise à Inès.'; }, 'Proposer'); return { text: 'Je transmets ta proposition à Inès pour la revue des talents. Tu confirmes ?' }; }
    if (/(valide|approuve).*(inscription|parcours)/.test(t) && (isLeila(t) || /parcours/.test(t))) { if (!d.pathOn) return { text: 'Leïla ne s’est pas encore inscrite au parcours.' }; confirm('Valider l’inscription de Leïla', [['Parcours', 'Futurs managers, 6 modules'], ['Coût', '2 400 €, budget formation de l’équipe']], () => { act.jdone({ pathApproved: true }); return 'Inscription validée.'; }, 'Valider'); return { text: 'Je prépare la validation de l’inscription.' }; }
    if (isLeila(t) && /promo|promouv/.test(t)) { confirm('Promouvoir Leïla Karimi', [['Poste', 'Product project manager → Product manager'], ['Grade', 'G8 → G9'], ['Salaire', '+8 %, dans la fourchette G9'], ['Effet', '2 novembre 2028'], ['Validation', 'Hélène Marchal, DRH']], () => { act.jdone({ promoProposed: true }); return 'Proposition envoyée à Hélène.'; }, 'Envoyer en validation'); return { text: 'J’ai préparé la promotion avec un grade G9 et +8 %. Vérifie et confirme.' }; }
  }

  if (role === 'rh') {
    if (/(lance|ouvre|demarre).*campagne.*(evaluation|revue|performance)/.test(t)) { if (d.evalCampaign) return { text: 'La campagne d’évaluation 2027 est déjà lancée.' }; confirm('Lancer la revue annuelle 2027', [['Population', 'CDI et CDD présents au 31 décembre 2027, 318 personnes'], ['Prérequis', 'E-learning « Donner du feedback à son manager » assigné à tous'], ['Calendrier', 'Auto-évaluation 1 au 15 février, manager 15 au 28 février, calibration en mars'], ['Formulaire', 'Objectifs, note de performance, bien-être, feedback ascendant']], () => { act.jdone({ evalCampaign: true }); return '318 formulaires créés, collaborateurs et managers notifiés.'; }, 'Lancer'); return { text: 'J’ai préparé la campagne avec le modèle de l’an dernier. Vérifie la population et le calendrier.' }; }
    if (/(lance|ouvre|demarre).*campagne.*(remuneration|augmentation|salaire|bonus)/.test(t)) { if (d.compCampaign) return { text: 'La campagne de rémunération 2028 est déjà lancée.' }; const b = bonus2027(); confirm('Lancer la revue de rémunération 2028', [['Budget augmentations', '3,5 % de la masse salariale'], ['Bonus 2027', 'Cible par grade, 50 % individuel et 50 % Orféo, au prorata du temps de présence et des salaires de l’année'], ['Exemple, Leïla Karimi', `Base de référence ${euros(b.base)} (3 mois à ${euros(50000)}, 8 mois à ${euros(SAL2)}), bonus ${euros(b.paid)}`], ['Effet', 'Augmentations au 1er avril, bonus versé en mars']], () => { act.jdone({ compCampaign: true }); return 'Campagne lancée, les managers voient leurs enveloppes.'; }, 'Lancer'); return { text: 'Voici la campagne. Les bonus sont calculés au prorata des salaires de l’année, comme pour Leïla qui a changé de salaire au 1er mai.' }; }
    if (/sophie/.test(t) && /(droit|acces|hrbp)/.test(t) && /(marketing)/.test(t) && !/position|bastien/.test(t)) { confirm('Accès de Sophie Arnaud', [['Rôle', 'HRBP'], ['Périmètre', 'Organisationnel : département Marketing'], ['Visible', 'Bastien Leroy, Louis Perrin'], ['Exceptions', 'Aucune']], () => { act.jdone({ sophieMkt: true }); return 'Accès créé, Sophie est notifiée.'; }, 'Créer l’accès'); return { text: 'Je crée l’accès de Sophie sur le département Marketing.' }; }
    if (/(fusion|fusionne|regroupe).*(marketing|branding)/.test(t)) { confirm('Fusionner Marketing et Branding', [['Nouveau pôle', 'Marketing & Branding'], ['Responsable', 'Bastien Leroy'], ['Rattachements', 'Zoé Martin et son équipe passent sous Bastien'], ['Effet', '1er juillet 2029']], () => { act.jdone({ mktMerge: true }); return 'Pôle Marketing & Branding créé.'; }, 'Appliquer'); return { text: 'Je prépare la fusion. Pense ensuite au périmètre de Sophie.' }; }
    if (/sophie/.test(t) && /(position|bastien|herit)/.test(t)) { confirm('Nommer Sophie HRBP de la position de Bastien', [['Position', 'POS-0402 Head of Marketing & Branding'], ['Périmètre', 'Hiérarchique : toute la ligne sous la position'], ['Avant', '2 personnes (Marketing)'], ['Après', '5 personnes (Marketing & Branding)']], () => { act.jdone({ sophiePos: true }); return 'Sophie voit maintenant tout le pôle, et suivra automatiquement ses évolutions.'; }, 'Nommer'); return { text: 'En la rattachant à la position et non à la personne, son périmètre suivra les futures arrivées et réorganisations.' }; }
    if (/(rattache|deplace|bascule).*(leila|equipe de marc)/.test(t)) { confirm('Rattacher l’équipe de Marc', [['Vers Claire Moreau', 'Leïla Karimi, Élise Morel, Tom Becker'], ['Vers Léa Fontaine', 'Hugo Martin, Sami Benali, Paul Mercier'], ['Effet', '4 juin 2029, jour du départ de Marc']], () => { act.jdone({ teamMoved: true }); return 'Rattachements appliqués, les managers et les collaborateurs sont notifiés.'; }, 'Appliquer'); return { text: 'Je prépare les rattachements, moitié vers Claire, moitié vers Léa.' }; }
  }

  if (role === 'hrbp' || role === 'drh' || role === 'rh') {
    if (/(valide|approuve).*(augment|revue de rem|remuneration)/.test(t)) { if (!d.raiseProposed) return { text: 'Marc n’a pas encore fait de proposition pour Leïla.' }; confirm('Valider la revue de rémunération', [['Leïla Karimi', `+${d.raiseProposed} %, ${euros(Math.round(SAL2 * (1 + d.raiseProposed / 100) / 100) * 100)}`], ['Enveloppe équipe', 'Dans le budget de 3,5 %'], ['Effet', '1er avril 2028']], () => { act.jdone({ raiseOk: true }); return 'Revue validée, les courriers partent dans les coffres-forts.'; }, 'Valider'); return { text: 'La proposition de Marc est dans l’enveloppe et cohérente avec le marché. Je prépare la validation.' }; }
    if (isLeila(t) && /(high potential|haut potentiel|hipo|key people)/.test(t)) { const on = s.hipo.includes('journeh'); confirm(on ? 'Retirer le flag High potential' : 'Marquer Leïla High potential', [['Visibilité', 'RH uniquement'], ['Utilisé dans', 'Revue de rémunération, talent review, formation']], () => { act.toggleHipo('journeh'); act.jdone({ hipo: !on, keyNom: true }); return on ? 'Flag retiré.' : 'Leïla est marquée High potential.'; }, 'Confirmer'); return { text: 'Je prépare la mise à jour du flag. Il ne sera visible que des RH.' }; }
    if (/(valide|approuve).*promo/.test(t)) { if (!d.promoProposed) return { text: 'Aucune promotion en attente pour Leïla.' }; confirm('Valider la promotion de Leïla', [['Poste', 'Product manager, G9'], ['Salaire', '+8 %'], ['Effet', '2 novembre 2028'], ['Événement core HR', ((q) => `${MOVE_L[d.promoKind ?? q.kind]()}, qualifiée automatiquement (${q.why})`)(qualifyMove('G8', 'G9', 8, s.config.moves))]], () => { act.jdone({ promoOk: true }); return 'Promotion validée : dossier, organigramme et paie sont à jour.'; }, 'Valider'); return { text: 'Je prépare la validation de la promotion.' }; }
    if (/stay interview/.test(t)) { confirm('Planifier des stay interviews', [['Personnes', 'Leïla Karimi, Léa Fontaine, Malik Diallo'], ['Avec', 'Leur manager, sous 3 semaines']], () => { act.jdone({ stay: true }); return 'Invitations envoyées aux managers.'; }, 'Planifier'); return { text: 'Je propose trois stay interviews avec les key people qui ont des signaux de départ.' }; }
    if (/(applique|valide).*(reorg|reorganisation)/.test(t)) { confirm('Appliquer la réorganisation', [['Départ', 'Marc Dubois'], ['Équipe', 'Moitié vers Léa Fontaine, moitié vers Claire Moreau'], ['Département', 'Produit et Tech fusionnent en Product & Engineering']], () => { act.jdone({ reorg: true }); return 'Réorganisation appliquée.'; }, 'Appliquer'); return { text: 'Voici le plan, je l’applique après ta validation.' }; }
  }

  if (role === 'recruteur') {
    if (isLeila(t) && /(recontact|relance|alumni|boomerang)/.test(t)) { confirm('Recontacter Leïla Karimi', [['Poste', 'Senior product manager, Londres'], ['Canal', 'Mail personnel, accord donné au départ'], ['Message', 'Proposition d’échange avec Claire Moreau']], () => { act.jdone({ rehireOffer: true, alumni: true }); return 'Message envoyé à Leïla.'; }, 'Envoyer'); return { text: 'Leïla a accepté d’être recontactée en partant. Je prépare le message.' }; }
    // La réembauche ne concerne que Leïla partie : pendant le recrutement initial, l'embauche suit le circuit normal.
    if (isLeila(t) && /(embauche|reembauche|recrute)/.test(t) && (d.resigned || d.rehireOffer || d.rehired)) { if (!d.rehireOffer) return { text: 'Il faut d’abord recontacter Leïla. Je le fais ?' }; confirm('Embaucher Leïla chez Orféo UK Ltd', [['Poste', 'Senior product manager, G10, Londres'], ['Contrat', 'Permanent UK, £64,000'], ['Arrivée', '1er avril 2031'], ['Historique', 'Rattaché à son dossier existant']], () => { act.jdone({ rehired: true }); return 'Embauche confirmée, onboarding UK lancé.'; }, 'Confirmer'); return { text: 'Je prépare l’embauche dans l’entité britannique. Tu confirmes ?' }; }
  }
  return null;
}

/** Ce que Leïla doit faire avant son arrivée, d'après son espace d'arrivée. */
function beforeStart(c: JCtx): JReply {
  const o = c.s.onboarding; const en = LANG === 'en';
  const L = (fr: string, e: string) => (en ? e : fr);
  if (!o) return { text: 'Ta candidature est encore en cours. Dès que tu auras signé ta promesse d’embauche, je te dirai tout ce qu’il y a à préparer avant ton arrivée.' };
  if (c.s.today >= o.startDate) return { text: L(`Tu es arrivée le ${fmtDate(o.startDate, { day: true })}. Ce qui reste à faire est dans ton espace, rubrique Mon arrivée.`, `You started on ${fmtDate(o.startDate, { day: true })}. Anything left to do is in your space, under My arrival.`) };
  const items: [boolean, string, string][] = [
    [!!o.esigned, 'signer ta promesse d’embauche (1 minute)', 'sign your offer letter (1 minute)'],
    [!!o.videoSeen, 'regarder la vidéo de Thomas, notre CEO (2 minutes)', 'watch the video from Thomas, our CEO (2 minutes)'],
    [!!o.info, 'compléter tes informations personnelles : identité, sécurité sociale, adresse, IBAN et contact d’urgence', 'complete your personal details: ID, social security, address, IBAN and emergency contact'],
  ];
  const todo = items.filter(x => !x[0]).map(x => L(x[1], x[2]));
  const done = items.filter(x => x[0]).map(x => L(x[1], x[2]).replace(/ \(.*\)$/, '').replace(/ :.*$/, ''));
  c.act.go('portail');
  const days = Math.round((Date.parse(o.startDate) - Date.parse(c.s.today)) / 86400000);
  const mgr = (personById(leilaOf(c.s).managerId)?.name ?? 'Marc').split(' ')[0];
  const when = fmtDate(o.startDate, { day: true });
  return { text: en
    ? `You start on ${when}, in ${days} days. ${todo.length ? `Before you start, you still need to ${todo.join(', then ')}.` : 'Everything is ready on your side.'}${done.length && todo.length ? ` Already done: ${done.join(', ')}.` : ''} On your first day, ${mgr} welcomes you with the team and you take the welcome and security e-learnings, about 25 minutes. I’m opening your arrival space.`
    : `Tu arrives le ${when}, dans ${days} jours. ${todo.length ? `Avant ton arrivée, il te reste à ${todo.join(', puis ')}.` : 'De ton côté, tout est prêt.'}${done.length && todo.length ? ` Déjà fait : ${done.join(', ')}.` : ''} Le premier jour, ${mgr} t’accueille avec l’équipe et tu suis les e-learnings de bienvenue et de sécurité, environ 25 minutes. Je t’ouvre ton espace d’arrivée.` };
}

function selfReview(c: JCtx, n: number, text: string): JReply {
  c.confirm('Envoyer mon auto-évaluation', [['Note', `${n}/5`], ['Commentaire', text]], () => { c.act.jdone({ selfReview: { perf: n, text } }); return 'Auto-évaluation envoyée à ton manager.'; }, 'Envoyer');
  return { text: 'Voici ton auto-évaluation. Relis-la et confirme.' };
}
function mgrNote(c: JCtx, n: number): JReply {
  const self = c.s.journey.done.selfReview?.perf;
  c.confirm(`Évaluation de Leïla : ${n}/5`, [['Auto-évaluation', self ? `${self}/5` : 'Pas encore reçue'], ['Ta note', `${n}/5`]], () => { c.act.jdone({ mgrReview: n }); return 'Évaluation enregistrée.'; }, 'Enregistrer');
  return { text: self && Math.abs(self - n) >= 2 ? `Attention, écart de ${Math.abs(self - n)} points avec son auto-évaluation. Prévois des exemples concrets.` : 'Je prépare ton évaluation.' };
}
function raise(c: JCtx, n: number): JReply {
  c.confirm(`Proposer +${n} % pour Leïla`, [['Salaire', `${euros(SAL2)} → ${euros(Math.round(SAL2 * (1 + n / 100) / 100) * 100)}`], ['Compa-ratio après', (SAL2 * (1 + n / 100) / 50000).toFixed(2).replace('.', ',')], ['Validation', n >= 8 ? 'Hélène Marchal obligatoire' : 'Inès puis Hélène']], () => { c.act.jdone({ raiseProposed: n, raiseOk: false }); return 'Proposition enregistrée dans la revue de rémunération.'; }, 'Proposer');
  return { text: n > 7 ? `${n} %, c’est au-dessus de l’enveloppe : Hélène devra valider. Je prépare quand même la proposition.` : `Je prépare +${n} % pour Leïla.` };
}
function upward(c: JCtx, text: string): JReply {
  c.confirm('Feedback à mon manager', [['Message', text]], () => { c.act.jdone({ upward: text }); return 'Feedback envoyé.'; }, 'Envoyer');
  return { text: 'Voici ton feedback. Je peux aussi le reformuler si tu veux.' };
}
