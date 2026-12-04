// Commandes vocales de la reconnaissance : kudos, badges, rythme d'apprentissage, notifications, réglages admin.
import type { VCtx, VReply } from './v15Voice';
import { ACTIVE } from './team';
import { norm, firstName } from './util';
import { LANG } from './i18n';
import { badgesOf, kudosNudge, rhythmOf, rhythmOn, meOf, nameOf, improveKudo, kudosTo } from './gamification';
import { openKudo } from './pages/Recognition';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
const pl = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`;

/** Personne citée par son prénom (ou prénom et nom). */
function personIn(t: string, me: string) {
  const l = ACTIVE.filter(p => p.id !== me);
  return l.find(p => new RegExp(`\\b${norm(p.name)}\\b`).test(t)) ?? l.find(p => new RegExp(`\\b${norm(firstName(p.name))}\\b`).test(t));
}

function kudo(text: string, t: string, c: VCtx): VReply | null {
  if (!/\b(kudos?|dis merci|dire merci|remercie|remercier|say thanks|thank|shout ?out)\b/.test(t)) return null;
  const { s, act, confirm } = c;
  const k = s.config.gamif.kudos;
  if (!k.on) return { text: L('Les kudos sont désactivés chez Orféo.', 'Kudos are turned off at Orféo.') };
  const me = meOf(s);
  // « À qui je n'ai pas dit merci ? » côté manager
  if (/qui|who/.test(t) && !/\b(pour|for)\b/.test(t)) {
    const n = kudosNudge(s);
    if (s.role !== 'manager') return null;
    if (!n.length) return { text: L('Toute ton équipe a reçu au moins un retour positif ces trois derniers mois.', 'Everyone in your team got positive feedback in the last three months.') };
    return { text: L(`${n.map(x => x.name).join(' et ')} n’${n.length > 1 ? 'ont' : 'a'} pas reçu de kudo depuis plus de ${k.nudgeDays} jours. Ce signal n’est visible que par toi.`, `${n.map(x => x.name).join(' and ')} ha${n.length > 1 ? 've' : 's'}n’t received a kudo in over ${k.nudgeDays} days. Only you can see this.`), links: n.map(x => ({ label: L(`Dire merci à ${firstName(x.name)}`, `Thank ${firstName(x.name)}`), run: () => openKudo(x.id) })) };
  }
  const to = personIn(t, me);
  if (!to) { openKudo(); return { text: L('À qui veux-tu dire merci ? Je t’ouvre la fenêtre d’envoi.', 'Who would you like to thank? I’m opening the kudo window.') }; }
  // Message : ce qui suit « pour » ou « for », sinon on ouvre la fenêtre.
  const m = text.match(/\b(?:pour|for)\b\s+(.+)$/i);
  if (!m) { openKudo(to.id); return { text: L(`Dis-moi ce que ${firstName(to.name)} a fait et ce que ça a changé, ou écris-le dans la fenêtre.`, `Tell me what ${firstName(to.name)} did and what it changed, or type it in the window.`) }; }
  const fn = firstName(to.name);
  const body = m[1].trim().replace(/[.!]+$/, '');
  const msg = L(`Merci ${fn} pour ${body}.`, `Thank you ${fn} for ${body}.`);
  const value = k.values.find(v => norm(t).includes(norm(v))) ?? k.values.find(v => /client/i.test(v) && /client|customer/.test(t)) ?? k.values.find(v => /collectif/i.test(v) && /equipe|team|ensemble|together/.test(t));
  const help = k.ai ? improveKudo(s, to.id, msg, value) : null;
  const pub = k.visibility === 'public';
  confirm(L('Envoyer un kudo', 'Send a kudo'), [[L('Pour', 'To'), to.name], [L('Message', 'Message'), msg], ...(value ? [[L('Valeur', 'Value'), value]] as [string, string][] : []), [L('Visibilité', 'Visibility'), pub ? L('Fil d’actualité', 'News feed') : L('Privé (destinataire et manager)', 'Private (recipient and manager)')]], () => {
    act.giveKudo({ from: me, to: to.id, value, text: msg, pub });
    return L(`Kudo envoyé à ${fn}.`, `Kudo sent to ${fn}.`);
  }, L('Envoyer', 'Send'));
  return { text: L(`Voici ton kudo pour ${fn}.${help && !help.specific ? ' Conseil : ajoute ce que ça a changé (un résultat, un client, un délai), c’est ce qui rend un merci utile.' : ''} Tu confirmes ?`, `Here is your kudo for ${fn}.${help && !help.specific ? ' Tip: add what it changed (a result, a customer, a deadline); that is what makes thanks useful.' : ''} Shall I send it?`) };
}

function badges(t: string, c: VCtx): VReply | null {
  if (!/\bbadges?\b/.test(t)) return null;
  const { s, act } = c;
  if (!s.config.gamif.badges.on) return { text: L('Les badges sont désactivés chez Orféo.', 'Badges are turned off at Orféo.') };
  if (s.role === 'rh' && /(cree|ajoute|nouveau|desactive|active|create|add|turn)/.test(t)) { act.go('parametrage', 'reconnaissance/badges'); return { text: L('Je t’ouvre les badges de compétence : tu peux en créer un, le relier à une formation et fixer sa validité.', 'Opening skill badges: you can create one, link it to a course and set how long it stays valid.') }; }
  const who = personIn(t, meOf(s))?.id ?? meOf(s);
  const l = badgesOf(s, who);
  act.go('profil', who === meOf(s) && ['collab', 'journeh'].includes(s.role) ? undefined : who);
  if (!l.length) return { text: L(`${who === meOf(s) ? 'Tu n’as' : nameOf(who) + ' n’a'} pas encore de badge. Les badges viennent des formations validées et des certifications.`, `${who === meOf(s) ? 'You have' : nameOf(who) + ' has'} no badge yet. Badges come from completed courses and certifications.`) };
  return { text: L(`${pl(l.length, 'badge')} : ${l.map(b => b.def.label).join(', ')}.`, `${l.length} badge${l.length > 1 ? 's' : ''}: ${l.map(b => b.def.label).join(', ')}.`) };
}

function rhythm(t: string, c: VCtx): VReply | null {
  if (!/(rythme|serie|streak|learning (rhythm|habit)).{0,30}(apprentissage|formation|learning)?|(apprentissage|learning).{0,15}(rythme|hebdo|weekly)/.test(t)) return null;
  const { s, act } = c;
  if (!s.config.gamif.rhythm.on) return { text: L('Le rythme d’apprentissage n’est pas proposé chez Orféo.', 'The learning rhythm is not offered at Orféo.') };
  const me = meOf(s);
  if (s.role === 'rh' && /(desactive|retire|coupe|turn off|disable)/.test(t) && /(tout le monde|entreprise|orfeo|everyone|company)/.test(t)) { act.setGamif({ rhythm: { ...s.config.gamif.rhythm, on: false } }); return { text: L('Rythme d’apprentissage retiré pour toute l’entreprise.', 'Learning rhythm turned off for the whole company.') }; }
  if (/(desactive|coupe|arrete|stop|turn off|disable|pause)/.test(t)) { act.setPrefs(me, { rhythm: false }); return { text: L('C’est fait, ton rythme d’apprentissage est désactivé. Personne d’autre ne le voyait.', 'Done, your learning rhythm is off. Nobody else could see it.') }; }
  if (/(^|\s)(active|reactive|turn on|enable)/.test(t)) { act.setPrefs(me, { rhythm: true }); act.go('formation'); return { text: L('Rythme d’apprentissage activé. Une activité par semaine suffit.', 'Learning rhythm on. One activity a week is enough.') }; }
  if (!rhythmOn(s, me)) return { text: L('Ton rythme d’apprentissage est désactivé. Dis « active mon rythme » pour le reprendre.', 'Your learning rhythm is off. Say "turn on my rhythm" to resume it.') };
  const r = rhythmOf(s, me);
  act.go('formation');
  return { text: L(`${pl(r.streak, 'semaine')} d’affilée.${r.thisWeek ? ' Cette semaine est déjà comptée.' : ' Un module de 10 minutes suffit pour compter cette semaine.'}${r.paused ? ` ${pl(r.paused, 'semaine')} en pause pendant tes absences.` : ''}`, `${r.streak} week${r.streak > 1 ? 's' : ''} in a row.${r.thisWeek ? ' This week already counts.' : ' A 10-minute module is enough to count this week.'}${r.paused ? ` ${r.paused} week${r.paused > 1 ? 's' : ''} paused during your time off.` : ''}`) };
}

function adminKudos(t: string, c: VCtx): VReply | null {
  const { s, act } = c;
  if (s.role !== 'rh') return null;
  const k = s.config.gamif.kudos;
  const v = t.match(/ajoute (?:la )?valeur (.+)$|add (?:the )?value (.+)$/);
  if (v) { const raw = (v[1] ?? v[2]).replace(/["«»“”]/g, '').trim(); const val = raw.charAt(0).toUpperCase() + raw.slice(1); act.setGamif({ kudos: { ...k, values: [...k.values, val] } }); act.go('parametrage', 'reconnaissance/kudos'); return { text: L(`Valeur « ${val} » ajoutée : elle est proposée dans chaque kudo.`, `Value "${val}" added: it is offered on every kudo.`) }; }
  if (/kudos?/.test(t) && /(prive|private)/.test(t)) { act.setGamif({ kudos: { ...k, visibility: 'prive' } }); act.go('parametrage', 'reconnaissance/kudos'); return { text: L('Les kudos sont désormais privés : seuls le destinataire et son manager les voient.', 'Kudos are now private: only the recipient and their manager see them.') }; }
  const h = t.match(/(?:notifications?|plage).{0,30}?(\d{1,2}) ?h.{0,6}?(\d{1,2}) ?h|notifications?.{0,30}?(\d{1,2}) ?(?:am)?.{0,6}?(?:to|-) ?(\d{1,2}) ?(?:pm)?/);
  if (h) {
    const from = Number(h[1] ?? h[3]); let to = Number(h[2] ?? h[4]); if (h[4] && to < 12) to += 12;
    const n = s.config.gamif.notif;
    act.setGamif({ notif: { ...n, hours: { FR: { from, to }, UK: { from, to: Math.min(to, n.hours.UK.to) } } } });
    act.go('parametrage', 'reconnaissance/notif');
    return { text: L(`Notifications envoyées de ${from} h à ${to} h, jamais le week-end. Ce qui arrive en dehors attend le créneau suivant.`, `Notifications sent from ${from}:00 to ${to}:00, never at weekends. Anything outside waits for the next slot.`) };
  }
  return null;
}

function myNotifs(t: string, c: VCtx): VReply | null {
  if (!/(coupe|desactive|arrete|plus de|stop|turn off|mute).{0,30}notif|notif.{0,30}(kudos?|badges?)/.test(t)) return null;
  const { s, act } = c;
  const me = meOf(s);
  const p: Record<string, boolean> = {};
  if (/kudo/.test(t)) p.nKudos = false; if (/badge/.test(t)) p.nBadges = false; if (/rythme|rappel|rhythm|reminder/.test(t)) p.nRhythm = false;
  if (!Object.keys(p).length) return null;
  act.setPrefs(me, p);
  return { text: L('C’est noté, je ne te préviens plus pour ça. Les actions à faire restent notifiées.', 'Noted, I won’t notify you about that anymore. Actions to do are still notified.') };
}

function myKudos(t: string, c: VCtx): VReply | null {
  if (!/(mes kudos|kudos recus|kudos que j.?ai recus|my kudos|kudos i (got|received))/.test(t)) return null;
  const { s, act } = c;
  const l = kudosTo(s, meOf(s));
  act.go('profil');
  return { text: l.length ? L(`${pl(l.length, 'kudo')} reçu${l.length > 1 ? 's' : ''}, le dernier de ${nameOf(l[0].from)} : « ${l[0].text} »`, `${l.length} kudo${l.length > 1 ? 's' : ''} received, the latest from ${nameOf(l[0].from)}.`) : L('Pas encore de kudo reçu.', 'No kudos received yet.') };
}

/** Demandes traitées par le moteur local en priorité (pour que l'action soit vraiment faite). */
export const isGamifIntent = (text: string) => /\b(kudos?|dis merci|dire merci|remercie|badges?|rythme d.?apprentissage|learning rhythm|thank)\b/.test(norm(text));

export function gamifVoice(text: string, c: VCtx): VReply | null {
  const t = norm(text);
  return adminKudos(t, c) ?? myNotifs(t, c) ?? myKudos(t, c) ?? kudo(text, t, c) ?? badges(t, c) ?? rhythm(t, c);
}
