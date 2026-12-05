// Suggestions proactives à la voix : ne plus voir un type d'alerte, le réactiver, comprendre pourquoi on le voit ;
// côté Admin HRIS, revoir les types proposés par Orla, les afficher, les refuser, les rendre obligatoires.
import { norm } from './util';
import { LANG } from './i18n';
import { meOf } from './gamification';
import type { VCtx, VReply } from './v15Voice';
import { NUDGES, NudgeDef, nudgesFor, nudgeLabel, nudgeOn, nudgeHideable, pendingNudges, rolesLabel } from './nudges';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
const ALERT = /(alertes?|suggestions?|signal|rappels?|points? d.attention|alerts?|nudges?)/;

export function nudgeVoice(text: string, c: VCtx): VReply | null {
  const { s, act, confirm } = c;
  const t = norm(text).replace(/[’']/g, ' ');
  const me = meOf(s);
  const admin = s.role === 'rh' || s.role === 'drh';
  const match = (list: NudgeDef[]) => list.filter(n => n.kw.test(t));

  // Pourquoi je vois cette alerte ?
  if (/pourquoi/.test(t) && /(alerte|vois|montres?|affiches?|suggestion)/.test(t) && /(cette|ces|ca|ça|me)/.test(t)) {
    return { text: L('Ces alertes sont des types de suggestions choisis par l’Admin HRIS d’Orféo. Je les calcule chaque matin sur les données de ton équipe que tu as le droit de voir, rien de plus. Avec le bouton ⋯ d’une alerte, tu peux ne plus voir ce type, sauf ceux que les RH ont rendus obligatoires, comme l’égalité femmes hommes ou la fin de période d’essai.', 'These alerts are suggestion types chosen by Orféo’s HRIS admin. I compute them every morning on the team data you are allowed to see, nothing more. With an alert’s ⋯ button you can stop seeing that type, except those HR made mandatory, such as the gender pay gap or the end of probation.') };
  }

  // Manager : caler un point individuel (bouton de l'alerte « pas de tête-à-tête »).
  if (s.role === 'manager' && /(point individuel|tete.?a.?tete|one.?to.?one|\b1.?1\b)/.test(t) && /(cale|planifie|propose|organise|schedule|book)/.test(t)) {
    const who = /sami/.test(t) ? 'Sami Benali' : /hugo/.test(t) ? 'Hugo Martin' : /lea/.test(t) ? 'Léa Fontaine' : 'Sami Benali';
    confirm(L(`Point individuel avec ${who.split(' ')[0]}`, `One-to-one with ${who.split(' ')[0]}`), [[L('Avec', 'With'), who], [L('Créneau', 'Slot'), L('mardi 8 décembre 2026, 14 h, 30 min', 'Tuesday 8 December 2026, 2 pm, 30 min')], [L('Objet', 'Subject'), L('Point individuel', 'One-to-one')], [L('Agenda', 'Calendar'), L('Créneau libre trouvé dans vos deux agendas', 'Free slot found in both calendars')]],
      () => L(`Invitation envoyée à ${who}.`, `Invitation sent to ${who}.`), L('Envoyer l’invitation', 'Send the invitation'));
    return { text: L(`J’ai trouvé un créneau libre pour vous deux. Je t’affiche l’invitation.`, 'I found a free slot for both of you. Here is the invitation.') };
  }

  // Admin HRIS : revoir les types proposés par Orla.
  if (admin && ALERT.test(t) && /(nouvelles?|proposees?|en attente|propose|quelles?|liste|new|pending)/.test(t) && !/(affiche|active|refuse|desactive|accepte|valide|obligatoire|masquable)/.test(t)) {
    const p = pendingNudges(s);
    act.go('parametrage', 'actions/orla');
    if (!p.length) return { text: L('Aucune nouvelle suggestion en attente. Tous les types sont réglés dans Administration, Actions RH, Suggestions d’Orla.', 'No new suggestion pending. All types are set in Administration, HR actions, Orla suggestions.') };
    return { text: L(`J’ai repéré ${p.length} nouveaux types d’alertes qui seraient utiles : ${p.map(n => `« ${n.fr} » pour les ${rolesLabel(n).toLowerCase()}`).join(', ')}. Rien n’est affiché tant que tu ne l’as pas validé. Je t’ouvre la page pour décider.`, `I spotted ${p.length} new alert types that would help: ${p.map(n => `“${n.en}” for ${rolesLabel(n).toLowerCase()}`).join(', ')}. Nothing is shown until you approve it. Opening the page so you can decide.`) };
  }

  // Admin HRIS : afficher, refuser, rendre obligatoire ou masquable un type.
  if (admin && ALERT.test(t)) {
    const hit = match(NUDGES);
    const verb = /(rends?|mets?) .*obligatoire|non masquable|ne (peut|puisse) pas (etre )?masque|mandatory/.test(t) ? 'must'
      : /(autorise|permet|laisse).*masquer|masquable|can hide/.test(t) ? 'may'
      : /(refuse|desactive|n.affiche (pas|plus)|masque|retire|coupe|reject|turn off|disable|hide)/.test(t) ? 'off'
      : /(affiche|active|accepte|valide|publie|show|enable|approve|turn on)/.test(t) ? 'on' : '';
    if (verb && hit.length === 1) {
      const n = hit[0];
      act.go('parametrage', 'actions/orla');
      const rows: [string, string][] = [[L('Type d’alerte', 'Alert type'), nudgeLabel(n)], [L('Pour', 'For'), rolesLabel(n)]];
      if (verb === 'on') {
        rows.push([L('Exemple', 'Example'), L(n.exFr, n.exEn)], [L('Effet', 'Effect'), L('Visible dès demain matin sur l’accueil et dans le panneau Orla', 'Visible from tomorrow morning on the home page and in the Orla panel')], [L('Masquable', 'Can be hidden'), nudgeHideable(s, n.id) ? L('Oui, par chaque personne', 'Yes, by each person') : L('Non, obligatoire', 'No, mandatory')]);
        confirm(L('Afficher une suggestion d’Orla', 'Show an Orla suggestion'), rows, () => { act.setNudge(n.id, { on: true, status: 'ok' }); return L(`« ${n.fr} » est affiché aux ${rolesLabel(n).toLowerCase()}.`, `“${n.en}” is shown to ${rolesLabel(n).toLowerCase()}.`); }, L('Afficher', 'Show'));
        return { text: L('Voici ce que verront les utilisateurs. Tu confirmes ?', 'Here is what users will see. Confirm?') };
      }
      if (verb === 'off') {
        rows.push([L('Effet', 'Effect'), L('Plus personne ne la voit. Tu peux la réactiver à tout moment.', 'Nobody sees it any more. You can turn it back on at any time.')]);
        confirm(L('Ne pas afficher une suggestion', 'Do not show a suggestion'), rows, () => { act.setNudge(n.id, { on: false, status: n.orla && !nudgeOn(s, n.id) ? 'refuse' : 'ok' }); return L(`« ${n.fr} » n’est plus affiché.`, `“${n.en}” is no longer shown.`); }, L('Ne pas afficher', 'Do not show'));
        return { text: L('Je prépare le changement, il te reste à confirmer.', 'Change ready, please confirm.') };
      }
      const must = verb === 'must';
      rows.push([L('Effet', 'Effect'), must ? L('Personne ne peut la masquer, ceux qui l’avaient masquée la reverront', 'Nobody can hide it; people who had hidden it will see it again') : L('Chaque personne peut choisir de ne plus la voir', 'Each person can choose to stop seeing it')]);
      confirm(must ? L('Rendre une alerte obligatoire', 'Make an alert mandatory') : L('Autoriser à masquer une alerte', 'Allow hiding an alert'), rows, () => { act.setNudge(n.id, { hide: !must }); return must ? L(`« ${n.fr} » est obligatoire.`, `“${n.en}” is mandatory.`) : L(`Chacun peut maintenant masquer « ${n.fr} ».`, `Everyone can now hide “${n.en}”.`); }, L('Appliquer', 'Apply'));
      return { text: L('Je prépare le réglage, tu confirmes ?', 'Setting ready, confirm?') };
    }
    if (verb && hit.length !== 1 && /suggestion/.test(t)) return { text: L(`De quel type d’alerte parles-tu ? Par exemple : ${NUDGES.slice(0, 4).map(n => `« ${n.fr} »`).join(', ')}.`, `Which alert type do you mean? For example: ${NUDGES.slice(0, 4).map(n => `“${n.en}”`).join(', ')}.`) };
  }

  // Chacun : ne plus voir un type d'alerte, ou le réactiver.
  const mine = nudgesFor(s.role).filter(n => nudgeOn(s, n.id));
  const offWords = /(ne (me )?(propose|montre|affiche|signale|envoie) plus|plus (de|d ) ?(alertes?|suggestions?|rappels?)|arrete (de me|les)|masque (les|l |cette|ces)|stop (showing|suggesting)|don t (show|suggest))/.test(t);
  const onWords = /(reactive|remets|de nouveau|a nouveau|turn back on|turn .* back on|switch .* back on|show again)/.test(t);
  if ((offWords || onWords) && (ALERT.test(t) || offWords)) {
    const hit = match(mine);
    if (hit.length !== 1) {
      if (!ALERT.test(t) && !hit.length) return null;
      return { text: L(`Quelle alerte ? Celles que tu peux masquer : ${mine.filter(n => nudgeHideable(s, n.id)).map(n => `« ${n.fr} »`).join(', ')}.`, `Which alert? Those you can hide: ${mine.filter(n => nudgeHideable(s, n.id)).map(n => `“${n.en}”`).join(', ')}.`) };
    }
    const n = hit[0];
    const off = s.prefs[me]?.nudgeOff ?? [];
    if (onWords) {
      if (!off.includes(n.id)) return { text: L(`« ${n.fr} » est déjà affiché pour toi.`, `“${n.en}” is already shown to you.`) };
      act.setPrefs(me, { nudgeOff: off.filter(x => x !== n.id) });
      return { text: L(`C’est fait, tu reverras « ${n.fr} » à partir de demain matin.`, `Done, you will see “${n.en}” again from tomorrow morning.`) };
    }
    if (!nudgeHideable(s, n.id)) return { text: L(`Les RH d’Orféo ont rendu l’alerte « ${n.fr} » obligatoire, je ne peux pas la masquer. Si elle te semble inutile, dis-le à Camille, l’Admin HRIS.`, `Orféo’s HR made the “${n.en}” alert mandatory, so I can’t hide it. If it seems useless, tell Camille, the HRIS admin.`) };
    confirm(L('Ne plus me proposer cette alerte', 'Stop suggesting this alert'), [[L('Alerte', 'Alert'), nudgeLabel(n)], [L('Effet', 'Effect'), L('Elle disparaît de ton accueil et de mes messages. Les RH n’en sont pas informés.', 'It disappears from your home page and my messages. HR is not told.')], [L('Pour la revoir', 'To see it again'), L('Mes notifications, ou dis « réactive l’alerte »', 'My notifications, or say “turn the alert back on”')]],
      () => { act.setPrefs(me, { nudgeOff: [...off, n.id] }); return L(`Tu ne verras plus « ${n.fr} ».`, `You will no longer see “${n.en}”.`); }, L('Ne plus proposer', 'Stop suggesting'));
    return { text: L('D’accord. Je te montre ce que ça change avant de l’appliquer.', 'Sure. Here is what changes before I apply it.') };
  }
  return null;
}
