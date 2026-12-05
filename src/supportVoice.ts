// Support produit dans la conversation avec Orla, sans bouton dédié :
// « j'ai un bug : l'export Excel perd les accents » crée un ticket (ou rattache à un bug connu),
// « j'ai une idée : poser le télétravail par demi-journée » cherche d'abord une idée proche et propose d'y voter,
// « comment j'exporte le reporting ? » reçoit une réponse de l'aide, « montre la boîte à idées » ouvre la page.
// Admin HRIS ou DRH : « ouvre la boîte à idées aux managers », « désactive la boîte à idées ».
import type { VCtx, VReply } from './v15Voice';
import { LANG } from './i18n';
import { ROLE_PERSON } from './store';
import type { Role } from './data';
import { norm, fmtDate } from './util';
import { t as tx } from './i18n';
import { similar, knownBug, guessModule, ideaTitle, guessSeverity, usedVotes, hasVoted, votesOf, canIdeas, STATUS_L, TSTATUS_L, SEV_L, IDEA_ROLES, MODULE_L, nextMonthFirst, Idea, L2 } from './ideas';

const EN = () => LANG === 'en';
const L = (fr: string, en: string) => (EN() ? en : fr);
const Q = (x: string) => (EN() ? `“${x}”` : `« ${x} »`);
const mod = (m: string) => (EN() ? MODULE_L[m] ?? m : m);
export const whoOf = (r: Role) => (r === 'journeh' ? 'journeh' : ROLE_PERSON[r]);
const D = (iso: string) => (LANG === 'en' ? tx(fmtDate(iso, { day: true })) : fmtDate(iso, { day: true }).replace(/(^|\s)1 (?=\S+ \d{4})/, '$11er '));

const BUG_RE = /\b(bugs?|bogue|beug|plante|crash\w*|broken|glitch)\b|ne (marche|fonctionne|s.affiche|charge|repond) (pas|plus)|marche (pas|plus)|message d.erreur|ecran blanc|page blanche|(doesn.t|does not|won.t|isn.t|is not|not) (work|load|working|loading|showing)/;
const IDEA_RE = /\b(j.ai une idee|j.aurais une idee|une idee d.amelioration|idee pour orla|une suggestion|j.ai une suggestion|suggestion d.amelioration|ce serait (bien|top|pratique|genial|super) (de|d|que|qu|si)|ca serait (bien|top|pratique) (de|d|que|qu|si)|i have an idea|feature request|it would be (nice|great|good|useful) (to|if)|i wish (orla|we|i) could|idea for orla|suggestion for orla)/;
const BOX_RE = /(boite a idees?|idea ?box|idees? des clients|roadmap|feuille de route|release notes?|notes? de version|nouveautes|what.s new|quoi de neuf dans orla)/;
const HR_ERR = /(bulletin|fiche de paie|paie|salaire|virement|payslip|payroll|solde de conges|mutuelle)/;

/** Demande traitée d'abord par le moteur local, même quand l'IA est disponible, pour une réponse sûre. */
export const isSupportIntent = (text: string) => {
  const t = norm(text);
  return (BUG_RE.test(t) && !HR_ERR.test(t)) || IDEA_RE.test(t) || BOX_RE.test(t) || /\b(vote|voter|votes)\b/.test(t) || /(mon bug|mes tickets|ticket|my bug)/.test(t) && /(ou en est|statut|status|corrige|fixed|where)/.test(t);
};

export function supportVoice(text: string, c: VCtx): VReply | null {
  const { s, act } = c;
  const t = norm(text);
  if (/aucune idee|no idea/.test(t)) return null;
  const me = whoOf(s.role);
  const cfg = s.config.ideas;

  // Réglage par l'Admin HRIS ou la DRH
  if ((s.role === 'rh' || s.role === 'drh') && /(boite a idees?|idea ?box)/.test(t) && /(active|desactive|ouvre|ferme|retire|enleve|ajoute|autorise|donne|coupe|enable|disable|open|close|remove|allow|give|turn)/.test(t)) return adminVoice(t, c);

  // Où en est mon bug ?
  if (/(mon bug|mes bugs|mes tickets|mon ticket|my bug|my ticket|bug que j.ai signale|bug i reported)/.test(t)) {
    const mine = s.tickets.filter(x => x.followers.includes(me));
    if (!mine.length) return { text: L('Tu n’as signalé aucun bug pour l’instant. Si quelque chose ne marche pas, décris-le moi simplement.', 'You haven’t reported any bug yet. If something doesn’t work, just describe it to me.') };
    return { text: mine.map(x => `${x.id}, ${L2(x.title, EN())} : ${L2(TSTATUS_L[x.status], EN()).toLowerCase()}${x.status === 'prevu' && x.fixDate ? L(` pour le ${D(x.fixDate)}`, ` for ${D(x.fixDate)}`) : ''}.`).join(' ') + L(' Je te préviens dans la cloche dès que c’est corrigé.', ' I’ll let you know in the bell as soon as it’s fixed.') };
  }

  // Bug
  if (BUG_RE.test(t) && !HR_ERR.test(t)) {
    if (!cfg.bugs) return { text: L('Le signalement de bugs depuis Orla est désactivé chez Orféo. Contacte Camille Laurent, Admin HRIS.', 'Bug reporting from Orla is turned off at Orféo. Contact Camille Laurent, HRIS admin.') };
    const known = knownBug(text, s.tickets);
    if (known) {
      const already = known.followers.includes(me);
      const st = L2(TSTATUS_L[known.status], EN()).toLowerCase();
      const when = known.status === 'prevu' && known.fixDate ? L(`, correctif prévu le ${D(known.fixDate)}`, `, fix scheduled for ${D(known.fixDate)}`) : '';
      if (!already) act.followTicket(known.id, me);
      return { text: L(`C’est un problème connu (${known.id}, ${L2(known.title, false)}) : déjà signalé ${known.reports} fois chez ${known.companies} client${known.companies > 1 ? 's' : ''}, statut ${st}${when}. ${already ? 'Tu fais déjà partie des personnes prévenues.' : 'J’ajoute ton signalement au ticket et je te préviens dès que c’est corrigé.'}`,
        `This is a known issue (${known.id}, ${L2(known.title, true)}): already reported ${known.reports} times by ${known.companies} customer${known.companies > 1 ? 's' : ''}, status ${st}${when}. ${already ? 'You’re already on the list to be notified.' : 'I’ve added your report to the ticket and I’ll let you know as soon as it’s fixed.'}`) };
    }
    const sev = guessSeverity(text);
    const module = guessModule(text, s.from ?? s.page);
    const title = ideaTitle(text.replace(/^(?:j['’]?ai (?:un|une) (?:bug|bogue|problème|souci)|i (?:have|found) a bug|bug)\s*[:,.!-]?\s*/i, '')) || L('Problème signalé', 'Reported issue');
    const n = 1043 + s.tickets.filter(x => /^BUG-1(04[3-9]|0[5-9]\d)/.test(x.id)).length;
    const id = `BUG-${n}`;
    c.confirm(L('Signaler un bug à l’équipe Orla', 'Report a bug to the Orla team'), [
      [L('Ce qui se passe', 'What happens'), title],
      [L('Module', 'Module'), mod(module)],
      [L('Gravité estimée', 'Estimated severity'), L2(SEV_L[sev], EN()) + L(' (tu peux me corriger)', ' (you can correct me)')],
      [L('Joint automatiquement', 'Attached automatically'), L('Page ouverte, rôle, langue, navigateur, heure et dernières actions. Aucune donnée salarié n’est jointe.', 'Open page, role, language, browser, time and last actions. No employee data is attached.')],
    ], () => {
      act.addTicket({ id, title: [title, title], module, severity: sev, companies: 1, reports: 1, status: 'nouveau', created: s.today, keys: norm(title).split(/\W+/).filter(w => w.length > 3), followers: [me], page: s.page, detail: text });
      return L(`Ticket ${id} créé et transmis à l’équipe produit d’Orla. Je te préviens dans la cloche dès qu’il est corrigé.`, `Ticket ${id} created and sent to the Orla product team. I’ll let you know in the bell as soon as it’s fixed.`);
    }, L('Envoyer', 'Send'));
    return { text: L('Désolée pour la gêne. J’ai préparé le signalement avec le contexte technique, sans donnée personnelle. Tu valides et je l’envoie à l’équipe produit.', 'Sorry about that. I’ve prepared the report with the technical context, without any personal data. Approve it and I’ll send it to the product team.') };
  }

  const box = (tab?: string): VReply['links'] => [{ label: L('Voir la boîte à idées', 'Open the idea box'), run: () => act.go('idees', tab) }];

  // Ouvrir la boîte à idées, la roadmap, les notes de version
  if (BOX_RE.test(t) && !IDEA_RE.test(t)) {
    if (!canIdeas(cfg, s.role)) return refused(c, '');
    const tab = /(roadmap|feuille de route)/.test(t) ? 'roadmap' : /(release|notes? de version|nouveautes|what.s new|quoi de neuf)/.test(t) ? 'nouveautes' : undefined;
    act.go('idees', tab);
    if (tab === 'roadmap') { const now = s.roadmap.filter(r => r.published && r.col === 'now'); return { text: L(`Voici la roadmap publiée par l’équipe Orla. En cours : ${now.map(r => r.title[0]).join(' et ')}.`, `Here is the roadmap published by the Orla team. In progress: ${now.map(r => r.title[1]).join(' and ')}.`) }; }
    if (tab === 'nouveautes') return { text: L('Voici les dernières nouveautés, semaine par semaine. Celles qui viennent d’idées de clients sont signalées.', 'Here are the latest updates, week by week. Those that came from customer ideas are flagged.') };
    const left = cfg.votes - usedVotes(s.ideaVotes, me, s.today);
    return { text: L(`Voici la boîte à idées. Il te reste ${left} vote${left > 1 ? 's' : ''} sur ${cfg.votes} ce mois-ci.`, `Here is the idea box. You have ${left} of ${cfg.votes} votes left this month.`) };
  }

  // Combien de votes ?
  if (/\b(vote|votes)\b/.test(t) && /(combien|reste|left|how many|mes votes|my votes)/.test(t)) {
    if (!canIdeas(cfg, s.role)) return refused(c, '');
    const mine = s.ideaVotes.filter(v => v.who === me && v.month === s.today.slice(0, 7)).map(v => s.ideas.find(i => i.id === v.idea)).filter(Boolean) as Idea[];
    const left = cfg.votes - mine.length;
    return { text: L(`Il te reste ${left} vote${left > 1 ? 's' : ''} sur ${cfg.votes} ce mois-ci${mine.length ? `, tu as voté pour ${mine.map(i => Q(i.title[0])).join(' et ')}` : ''}. Ils se renouvellent le ${D(nextMonthFirst(s.today))}.`, `You have ${left} of ${cfg.votes} votes left this month${mine.length ? `, you voted for ${mine.map(i => Q(i.title[1])).join(' and ')}` : ''}. They renew on ${D(nextMonthFirst(s.today))}.`), links: box() };
  }

  // Vote pour une idée nommée
  if (/\b(vote|voter)\b/.test(t) && !IDEA_RE.test(t)) {
    if (!canIdeas(cfg, s.role)) return refused(c, '');
    const hit = similar(text.replace(/\b(vote|voter|votes|pour|for|l.idee|the idea)\b/gi, ' '), s.ideas)[0]?.idea;
    if (!hit) return { text: L('Pour quelle idée ? Dis-moi quelques mots, par exemple « vote pour les notes de frais en photo ».', 'Which idea? Give me a few words, for example “vote for expense claims from a photo”.'), links: box() };
    return castVote(hit, c);
  }

  // Idée
  if (IDEA_RE.test(t)) {
    if (!canIdeas(cfg, s.role)) return refused(c, text);
    const body = text.replace(/^.*?(?:idée|idea|suggestion|request)\s*(?:d['’]amélioration\s*)?(?:pour orla\s*|for orla\s*)?[:,.!-]?\s*/i, '');
    const close = similar(body || text, s.ideas).filter(x => x.idea.status !== 'livree' || x.score >= 3);
    if (close.length) {
      const i = close[0].idea;
      const left = cfg.votes - usedVotes(s.ideaVotes, me, s.today);
      const voted = hasVoted(s.ideaVotes, me, i.id);
      const st = L2(STATUS_L[i.status], EN()).toLowerCase();
      if (i.status === 'livree') return { text: L(`Bonne nouvelle : ${Q(i.title[0])} existe déjà, c’est livré. ${i.reply ? i.reply[0] : ''}`, `Good news: ${Q(i.title[1])} already exists, it has shipped. ${i.reply ? i.reply[1] : ''}`), links: [{ label: L('Voir les nouveautés', 'See what’s new'), run: () => act.go('idees', 'nouveautes') }] };
      const head = L(`Une idée très proche existe déjà : ${Q(i.title[0])}, ${votesOf(i, s.ideaVotes)} votes de ${i.companies} entreprises, statut ${st}.`, `A very similar idea already exists: ${Q(i.title[1])}, ${votesOf(i, s.ideaVotes)} votes from ${i.companies} companies, status ${st}.`);
      if (voted) return { text: head + L(' Tu as déjà voté pour elle. Je peux quand même créer une idée à part si la tienne est différente.', ' You already voted for it. I can still create a separate idea if yours is different.'), links: [...box()!, { label: L('Créer quand même', 'Create anyway'), run: () => proposeIdea(body || text, c) }] };
      act.go('idees', `idea:${i.id}`);
      return { text: head + ' ' + (left > 0 ? L(`Plutôt que d’en créer une nouvelle, je te propose de voter pour elle : il te reste ${left} vote${left > 1 ? 's' : ''} ce mois-ci.`, `Rather than creating a new one, I suggest you vote for it: you have ${left} vote${left > 1 ? 's' : ''} left this month.`) : L('Tu as utilisé tes votes du mois : retire un vote dans la boîte à idées si celle-ci compte plus pour toi.', 'You’ve used this month’s votes: remove one in the idea box if this one matters more to you.')),
        links: [...(left > 0 ? [{ label: L('Voter pour celle-ci', 'Vote for this one'), run: () => { castVote(i, c, true); } }] : []), { label: L('Créer quand même', 'Create anyway'), run: () => proposeIdea(body || text, c) }] };
    }
    return proposeIdea(body || text, c);
  }

  // Questions sur l'utilisation de l'outil (aide intégrée)
  return faq(t, c);
}

function castVote(i: Idea, c: VCtx, viaLink = false): VReply {
  const { s, act } = c;
  const me = whoOf(s.role);
  if (hasVoted(s.ideaVotes, me, i.id)) { const r = L(`Tu as déjà voté pour ${Q(i.title[0])}.`, `You already voted for ${Q(i.title[1])}.`); if (viaLink) act.toast(r); return { text: r }; }
  const ok = act.voteIdea(i.id, me);
  const left = s.config.ideas.votes - usedVotes(s.ideaVotes, me, s.today) - (ok ? 1 : 0);
  const r = ok ? L(`Vote enregistré pour ${Q(i.title[0])}. Il te reste ${left} vote${left > 1 ? 's' : ''} ce mois-ci, et je te préviens quand elle avance.`, `Vote recorded for ${Q(i.title[1])}. You have ${left} vote${left > 1 ? 's' : ''} left this month, and I’ll let you know when it moves forward.`)
    : L(`Tu as déjà utilisé tes ${s.config.ideas.votes} votes du mois. Retire un vote dans la boîte à idées pour le donner à celle-ci.`, `You’ve already used your ${s.config.ideas.votes} votes this month. Remove one in the idea box to give it to this idea.`);
  if (viaLink) { act.toast(r); act.go('idees', `idea:${i.id}`); }
  return { text: r, links: ok ? undefined : [{ label: L('Voir la boîte à idées', 'Open the idea box'), run: () => act.go('idees', 'mine') }] };
}

function proposeIdea(text: string, c: VCtx): VReply {
  const { s, act } = c;
  const me = whoOf(s.role);
  const title = ideaTitle(text) || text;
  const module = guessModule(text, s.page);
  const left = s.config.ideas.votes - usedVotes(s.ideaVotes, me, s.today);
  const id = `i-${Date.now().toString(36)}`;
  c.confirm(L('Proposer une idée', 'Suggest an idea'), [
    [L('Titre', 'Title'), title], [L('Module', 'Module'), mod(module)],
    [L('Visible par', 'Visible to'), L('Les utilisateurs autorisés de tous les clients d’Orla et l’équipe produit, sans ton nom ni celui d’Orféo', 'Authorised users at every Orla customer and the product team, without your name or Orféo’s')],
    [L('Ton vote', 'Your vote'), left > 0 ? L(`Compté automatiquement, il t’en restera ${left - 1}`, `Counted automatically, you will have ${left - 1} left`) : L('Plus de vote ce mois-ci, l’idée part sans ton vote', 'No votes left this month, the idea goes without your vote')],
  ], () => {
    const desc = text.trim().charAt(0).toUpperCase() + text.trim().slice(1);
    act.addIdea({ id, title: [title, title], desc: [desc, desc], module, base: 0, companies: 1, status: 'etude', created: s.today, keys: norm(title).split(/\W+/).filter(w => w.length > 3), mine: true, by: me });
    if (left > 0) act.voteIdea(id, me);
    act.go('idees', `idea:${id}`);
    return L('Idée publiée dans la boîte à idées. Les autres clients peuvent voter pour elle, et je te préviens quand l’équipe produit la passe à l’étude ou la planifie.', 'Idea published in the idea box. Other customers can vote for it, and I’ll let you know when the product team reviews or plans it.');
  }, L('Publier', 'Publish'));
  return { text: L(`Je n’ai pas trouvé d’idée proche parmi les ${s.ideas.length} existantes. J’ai reformulé la tienne : ${Q(title)}. Tu valides et je la publie.`, `I didn’t find a similar idea among the ${s.ideas.length} existing ones. I’ve rephrased yours: ${Q(title)}. Approve and I’ll publish it.`) };
}

/** Rôle non autorisé (ou boîte désactivée) : l'idée n'est pas perdue, elle part à l'Admin HRIS. */
function refused(c: VCtx, text: string): VReply {
  const { s, act } = c;
  const off = !s.config.ideas.on;
  const why = off ? L('La boîte à idées n’est pas activée chez Orféo.', 'The idea box isn’t turned on at Orféo.') : L('Chez Orféo, la boîte à idées est réservée à certains rôles.', 'At Orféo, the idea box is open to certain roles only.');
  if (!text) return { text: why + L(' Dis-moi ton idée et je la transmets à Camille Laurent, Admin HRIS.', ' Tell me your idea and I’ll pass it on to Camille Laurent, HRIS admin.') };
  const title = ideaTitle(text);
  c.confirm(L('Transmettre une suggestion à l’Admin HRIS', 'Pass a suggestion to the HRIS admin'), [[L('Suggestion', 'Suggestion'), title], [L('Destinataire', 'Recipient'), 'Camille Laurent, Admin HRIS'], [L('Suite', 'Next'), L('Camille peut la publier dans la boîte à idées au nom d’Orféo', 'Camille can publish it in the idea box on Orféo’s behalf')]], () => {
    act.notify('rh', `Suggestion à porter dans la boîte à idées : ${title}`, 'idees');
    return L('Suggestion transmise à Camille. Merci, c’est comme ça qu’Orla s’améliore.', 'Suggestion passed on to Camille. Thank you, that’s how Orla gets better.');
  }, L('Transmettre', 'Send'));
  return { text: why + L(' Je peux transmettre ta suggestion à Camille Laurent, Admin HRIS, qui la portera au nom d’Orféo. Tu valides ?', ' I can pass your suggestion to Camille Laurent, HRIS admin, who will carry it on Orféo’s behalf. Shall I?') };
}

function adminVoice(t: string, c: VCtx): VReply {
  const { s, act, confirm } = c;
  const cfg = s.config.ideas;
  const roles = IDEA_ROLES.filter(([r]) => {
    const R: Record<string, RegExp> = { collab: /(collaborateur|salarie|employe|employee|staff)/, manager: /manager/, recruteur: /(recruteu|recruiter)/, hrbp: /hrbp/, drh: /(\bdrh\b|hr director)/, rh: /(admin)/, ceo: /(direction|\bceo\b|leadership|dirigeant)/ };
    return R[r].test(t);
  });
  const off = /(desactive|ferme|coupe|disable|close|turn off)/.test(t) && !roles.length;
  const on = /(active|enable|turn on)/.test(t) && !/desactive/.test(t) && !roles.length;
  const remove = /(retire|enleve|ferme|plus aux|remove|close|no longer|disable)/.test(t);
  act.go('parametrage', 'general/idees');
  if (off || on) {
    confirm(off ? L('Désactiver la boîte à idées', 'Turn off the idea box') : L('Activer la boîte à idées', 'Turn on the idea box'), [[L('Effet', 'Effect'), off ? L('Plus de page ni de vote. Orla continue de répondre aux questions et de transmettre les bugs.', 'No page or votes any more. Orla still answers questions and passes on bugs.') : L(`Ouverte à : ${cfg.roles.map(r => L(IDEA_ROLES.find(x => x[0] === r)![1], IDEA_ROLES.find(x => x[0] === r)![2])).join(', ')}`, `Open to: ${cfg.roles.map(r => IDEA_ROLES.find(x => x[0] === r)![2]).join(', ')}`)]],
      () => { act.setIdeasCfg({ on: !off }); return off ? L('Boîte à idées désactivée.', 'Idea box turned off.') : L('Boîte à idées activée.', 'Idea box turned on.'); }, L('Valider', 'Approve'));
    return { text: L('J’ai préparé le changement, il te reste à valider.', 'I’ve prepared the change, you just need to approve.') };
  }
  if (!roles.length) return { text: L('Pour quels rôles ? Par exemple « ouvre la boîte à idées aux managers ».', 'For which roles? For example “open the idea box to managers”.') };
  const names = roles.map(([, fr, en]) => L(fr.toLowerCase(), en.toLowerCase())).join(L(' et ', ' and '));
  const next = remove ? cfg.roles.filter(r => !roles.some(([x]) => x === r)) : [...new Set([...cfg.roles, ...roles.map(([r]) => r)])];
  confirm(remove ? L('Retirer l’accès à la boîte à idées', 'Remove idea box access') : L('Ouvrir la boîte à idées', 'Open the idea box'), [[L('Rôles', 'Roles'), names], [L('Effet', 'Effect'), remove ? L('Ces rôles ne voient plus la page et ne votent plus. Leurs suggestions passent par l’Admin HRIS.', 'These roles no longer see the page or vote. Their suggestions go through the HRIS admin.') : L('Ces rôles voient la page, votent (3 votes par mois) et proposent des idées.', 'These roles see the page, vote (3 votes a month) and suggest ideas.')]],
    () => { act.setIdeasCfg({ roles: next, on: true }); return L(`C’est fait : boîte à idées ${remove ? 'fermée' : 'ouverte'} aux ${names}.`, `Done: idea box ${remove ? 'closed' : 'open'} to ${names}.`); }, L('Valider', 'Approve'));
  return { text: L(`Je prépare le changement pour les ${names}. Il te reste à valider.`, `I’m preparing the change for ${names}. You just need to approve.`) };
}

/** Aide intégrée : questions sur l'utilisation d'Orla. Si la réponse n'est pas connue, Orla propose de transmettre au support. */
function faq(t: string, c: VCtx): VReply | null {
  const { act, s } = c;
  const how = /^(comment|ou |how|where|est.ce que je peux|est.ce qu.on peut|can i|je n.arrive pas a|je ne trouve pas|i can.t find)/.test(t) || /j.ai une question sur (orla|l.outil)/.test(t);
  if (!how) return null;
  const A: [RegExp, string, string, (() => void)?][] = [
    [/(export|telecharg|download).*(reporting|indicateur|tableau|excel|powerpoint|kpi)/, 'Dans Reporting, le menu Exporter en haut à droite donne Excel, PowerPoint ou PDF, avec les filtres en cours. Tu peux aussi me le dire : « exporte l’attrition en Excel ».', 'In Reporting, the Export menu at the top right gives Excel, PowerPoint or PDF, with the current filters. You can also just tell me: “export attrition to Excel”.'],
    [/(langue|anglais|francais|language|english|french)/, 'Touche ta photo en haut à droite, puis Langue. Orla te répond ensuite dans cette langue, à l’écrit comme à la voix.', 'Tap your photo at the top right, then Language. Orla then answers in that language, in writing and by voice.'],
    [/(notification|alerte|mail|notif)/, 'Touche ta photo en haut à droite, puis Mes notifications : tu choisis ce qui t’arrive et sur quel canal.', 'Tap your photo at the top right, then My notifications: you choose what reaches you and on which channel.'],
    [/\b(mobile|telephone|application|appli|phone|app)\b/, 'Orla s’ouvre dans le navigateur du téléphone, sans application à installer. Ajoute-la à l’écran d’accueil pour l’ouvrir comme une appli.', 'Orla opens in your phone’s browser, with nothing to install. Add it to your home screen to open it like an app.'],
    [/(micro|voix|parler|dicter|voice|speak)/, 'Touche le micro dans la barre du haut ou au centre de la barre mobile, puis parle normalement. Le navigateur demande l’accès au micro la première fois.', 'Tap the microphone in the top bar or in the middle of the mobile bar, then speak normally. Your browser asks for microphone access the first time.'],
    [/(idee|suggestion|vote|roadmap|nouveaute)/, 'Dis-moi simplement ton idée. Je regarde si elle existe déjà chez d’autres clients et je te propose d’y voter, sinon je la publie dans la boîte à idées.', 'Just tell me your idea. I check whether other customers already suggested it and offer you to vote for it, otherwise I publish it in the idea box.', () => canIdeas(s.config.ideas, s.role) && act.go('idees')],
  ];
  const hit = A.find(([re]) => re.test(t));
  if (hit) { hit[3]?.(); return { text: L(hit[1], hit[2]) }; }
  if (!/(orla|outil|appli|tool|ecran|page|bouton|menu)/.test(t)) return null;
  c.confirm(L('Transmettre ta question au support d’Orla', 'Send your question to Orla support'), [[L('Question', 'Question'), t.charAt(0).toUpperCase() + t.slice(1)], [L('Réponse', 'Answer'), L('Sous 24 h ouvrées, dans la cloche et par mail', 'Within 1 business day, in the bell and by email')]],
    () => L('Question transmise au support d’Orla. La réponse arrivera dans la cloche.', 'Question sent to Orla support. The answer will arrive in the bell.'), L('Transmettre', 'Send'));
  return { text: L('Je n’ai pas la réponse dans l’aide d’Orla. Je peux transmettre ta question au support, tu valides ?', 'I don’t have the answer in Orla’s help. I can send your question to support, shall I?') };
}
