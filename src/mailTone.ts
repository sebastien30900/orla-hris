// Mails proposés par Orla : modèles par défaut modifiables par l'Admin HRIS, et ton commun à tous les mails
// (tutoiement ou vouvoiement, prénom ou prénom et nom, nom donné aux collaborateurs, formules d'ouverture et de fin, signature).
// Dans un modèle, [forme tu|forme vous] est choisi selon le ton ; {salut} et {fin} viennent du ton ; {prenom}, {nom}, {jours}... sont remplis à l'envoi.
import { norm } from './util';
import { LANG } from './i18n';
import type { VCtx, VReply } from './v15Voice';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);

export type ToneCfg = { tu: boolean; address: 'prenom' | 'prenom_nom'; staff: string; hello: string; bye: string; sign: 'prenom' | 'prenom_nom' | 'equipe' };
export const DEFAULT_TONE: ToneCfg = { tu: true, address: 'prenom', staff: 'collaborateurs', hello: 'Bonjour', bye: 'Belle journée', sign: 'prenom' };

export type MailTpl = { id: string; label: string; from: string; to: string; subject: string; body: string; subjectEn?: string; bodyEn?: string };
export const MAIL_TPLS: MailTpl[] = [
  { id: 'conges', label: 'Rappel de congés à solder', from: 'Manager', to: 'Collaborateur',
    subject: '[Tes|Vos] congés à poser avant le 31 mai',
    body: '{salut}\n\nIl [te|vous] reste {jours} jours de congés à poser avant le 31 mai. Passé cette date, ils seront perdus, c’est la règle pour tous les {staff} d’Orféo.\n\n[Pose-les|Posez-les] quand [tu veux|vous le souhaitez] d’ici là : il suffit de le demander à Orla ou de passer par [ta|votre] page Absences. Le calendrier de l’équipe [t’aide|vous aide] à choisir des dates qui arrangent tout le monde.\n\nPolitique congés d’Orféo : orfeo.io/rh/conges\n\n{fin}', subjectEn: 'Your leave to take before 31 May', bodyEn: '{salut}\n\nYou still have {jours} days of leave to take before 31 May. After that date they will be lost: this is the rule for all {staff} at Orféo.\n\nBook them whenever you like before then: just ask Orla or use your Absences page. The team calendar helps you pick dates that suit everyone.\n\nOrféo leave policy: orfeo.io/rh/conges\n\n{fin}' },
  { id: 'formation', label: 'Relance d’une formation obligatoire', from: 'Manager', to: 'Collaborateur',
    subject: 'Module obligatoire : {formation}',
    body: '{salut}\n\nLe module « {formation} » est obligatoire pour tous les {staff} d’Orféo et il [t’attend|vous attend] encore. Il dure 12 minutes : [peux-tu|pouvez-vous] le faire d’ici vendredi ?\n\n{fin}', subjectEn: 'Mandatory module: {formation}', bodyEn: '{salut}\n\nThe “{formation}” module is mandatory for all {staff} at Orféo and it is still waiting for you. It takes 12 minutes: could you complete it by Friday?\n\n{fin}' },
  { id: 'oneone', label: 'Invitation à un point individuel', from: 'Manager', to: 'Collaborateur',
    subject: 'Point individuel',
    body: '{salut}\n\n[Je te propose|Je vous propose] un point de 30 minutes pour faire le tour de [tes|vos] sujets du moment, sans ordre du jour imposé.\n\n{fin}', subjectEn: 'One-to-one', bodyEn: '{salut}\n\nI suggest a 30-minute catch-up to go over your current topics, with no set agenda.\n\n{fin}' },
  { id: 'bienvenue', label: 'Bienvenue au nouvel arrivant', from: 'RH', to: 'Nouvel arrivant',
    subject: 'Bienvenue chez Orféo',
    body: '{salut}\n\nToute l’équipe est ravie de [t’accueillir|vous accueillir] le {date}. [Ton|Votre] espace d’arrivée est ouvert : [connecte-toi|connectez-vous] avec cette adresse mail, sans mot de passe, pour signer [ta|votre] promesse d’embauche et donner les informations de [ton|votre] contrat. Le message de l’équipe et la vidéo de bienvenue se regardent aussi sans connexion.\n\n{fin}', subjectEn: 'Welcome to Orféo', bodyEn: '{salut}\n\nThe whole team is delighted to welcome you on {date}. Your arrival space is open: sign in with this email address, no password needed, to sign your offer letter and give your contract information. The team’s message and the welcome video can also be watched without signing in.\n\n{fin}' },
  { id: 'kudos', label: 'Notification de kudo reçu', from: 'Orla', to: 'Collaborateur',
    subject: '[Tu as|Vous avez] reçu un kudo',
    body: '{salut}\n\n{auteur} [te|vous] remercie sur le fil d’actualité : « {message} »\n\n{fin}', subjectEn: 'You received a kudo', bodyEn: '{salut}\n\n{auteur} thanks you on the news feed: “{message}”\n\n{fin}' },
];

const pick = (t: string, tu: boolean) => t.replace(/\[([^|\]]*)\|([^\]]*)\]/g, (_, a, b) => (tu ? a : b));
const EN_TONE: Record<string, string> = { Bonjour: 'Hello', 'Belle journée': 'Have a good day', 'Bien à vous': 'Kind regards', Cordialement: 'Best regards', 'Bonne journée': 'Have a good day', collaborateurs: 'employees', Salut: 'Hi', 'À bientôt': 'Speak soon' };
const tr = (x: string) => (LANG === 'en' ? EN_TONE[x] ?? x : x);
export const greet = (c: ToneCfg) => `${tr(c.hello)} ${c.address === 'prenom' ? '{prenom}' : '{prenom} {nom}'},`;
export const closing = (c: ToneCfg) => `${tr(c.bye)},\n${c.sign === 'equipe' ? L('L’équipe RH d’Orféo', 'The Orféo HR team') : c.sign === 'prenom' ? '{signataire_prenom}' : '{signataire}'}`;
/** Texte du modèle selon le ton, variables de personne encore à remplir. Un texte modifié par l'admin garde sa formulation. */
export const renderTpl = (tpl: MailTpl, c: ToneCfg, over?: { subject?: string; body?: string }) => ({
  subject: pick(over?.subject ?? (LANG === 'en' && tpl.subjectEn ? tpl.subjectEn : tpl.subject), c.tu).replace(/\{staff\}/g, tr(c.staff)),
  body: pick(over?.body ?? (LANG === 'en' && tpl.bodyEn ? tpl.bodyEn : tpl.body), c.tu).replace(/\{salut\}/g, greet(c)).replace(/\{fin\}/g, closing(c)).replace(/\{staff\}/g, tr(c.staff)),
});
/** Remplit les variables pour une personne. */
export const fill = (txt: string, v: Record<string, string>) => txt.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);

export type ToneState = { config: { tone?: ToneCfg; mailTpls?: Record<string, { subject?: string; body?: string }> } };
export const toneOf = (s: ToneState) => s.config.tone ?? DEFAULT_TONE;
export const mailFor = (s: ToneState, id: string) => renderTpl(MAIL_TPLS.find(x => x.id === id)!, toneOf(s), s.config.mailTpls?.[id]);

/** Ouvre la fenêtre d'édition d'un mail proposé par Orla (montée dans l'application). */
export type MailEdit = { tpl: string; to: { name: string; vars: Record<string, string> }[]; sender: { name: string }; title?: string };
export const openMail = (m: MailEdit) => window.dispatchEvent(new CustomEvent('orla-mail', { detail: m }));

/** Admin HRIS à la voix : changer le ton de tous les mails d'un coup. */
export function toneVoice(text: string, c: VCtx): VReply | null {
  const { s, act, confirm } = c;
  if (s.role !== 'rh' && s.role !== 'drh') return null;
  const t = norm(text).replace(/[’']/g, ' ');
  if (!/(mails?|messages?|notifs?|notifications?|e.?mails?|modeles?)/.test(t)) return null;
  const cur = toneOf(s); const p: Partial<ToneCfg> = {}; const what: string[] = [];
  if (/(vouvoi|vouvoyer|passe .*au vous|\bformal)/.test(t) && !/informal/.test(t)) { p.tu = false; what.push(L('Vouvoiement', 'Formal address (vous)')); }
  else if (/(tutoi|tutoyer|passe .*au tu|informal)/.test(t)) { p.tu = true; what.push(L('Tutoiement', 'Informal address (tu)')); }
  if (/(prenom et (le )?nom|nom complet|prenom nom)/.test(t) && /(salue|appel|ouvr|commence|bonjour|destinataire|adresse)/.test(t)) { p.address = 'prenom_nom'; what.push('Prénom et nom du destinataire'); }
  else if (/(seulement|juste|que) (le )?prenom/.test(t) && /(salue|appel|ouvr|commence|bonjour|destinataire|adresse)/.test(t)) { p.address = 'prenom'; what.push('Prénom du destinataire'); }
  const st = text.match(/(?:appelle|nomme|désigne|designe)\s+les\s+(?:collaborateurs|salariés|salaries|employés|employes)\s+(?:les\s+|des\s+)?«?\s*([A-Za-zÀ-ÿ’' -]{3,30}?)\s*»?\s*$/i);
  if (st) { p.staff = st[1].trim(); what.push(`Les collaborateurs s’appellent « ${p.staff} »`); }
  const hi = text.match(/(?:commence|ouvre|débute|debute)\s+(?:les|tous les)\s+(?:mails|messages)\s+par\s+«?\s*([^»,.]{3,30})/i);
  if (hi) { p.hello = hi[1].trim(); what.push(`Ouverture « ${p.hello} »`); }
  const by = text.match(/(?:termine|finis|finit|conclus)\s+(?:les|tous les)\s+(?:mails|messages)\s+par\s+«?\s*([^»]{3,40}?)\s*»?\s*$/i);
  if (by) { p.bye = by[1].trim().replace(/[,.]$/, ''); what.push(`Formule de fin « ${p.bye} »`); }
  if (/signe/.test(t)) { if (/equipe/.test(t)) { p.sign = 'equipe'; what.push('Signature : l’équipe RH'); } else if (/prenom et (le )?nom|nom complet/.test(t)) { p.sign = 'prenom_nom'; what.push('Signature : prénom et nom'); } else if (/prenom/.test(t)) { p.sign = 'prenom'; what.push('Signature : prénom'); } }
  if (!what.length) return null;
  const next = { ...cur, ...p };
  const ex = fill(renderTpl(MAIL_TPLS[0], next, s.config.mailTpls?.conges).body, { prenom: 'Léa', nom: 'Fontaine', jours: '9', signataire: 'Marc Dubois', signataire_prenom: 'Marc' });
  const edited = Object.keys(s.config.mailTpls ?? {}).length;
  act.go('parametrage', 'general/ton');
  confirm(L('Changer le ton de tous les mails', 'Change the tone of all emails'), [[L('Changement', 'Change'), what.join(' ; ')], [L('Modèles concernés', 'Templates'), L(`${MAIL_TPLS.length} modèles d’Orla et les actions RH`, `${MAIL_TPLS.length} Orla templates and HR actions`)], ...(edited ? [[L('À relire', 'To review'), L(`${edited} modèle(s) modifié(s) à la main gardent leur formulation`, `${edited} hand-edited template(s) keep their wording`)] as [string, string]] : []), [L('Aperçu', 'Preview'), ex.split('\n').filter(Boolean).slice(0, 2).join(' ')]],
    () => { act.setConfig({ tone: next } as never); return L('Ton appliqué à tous les mails proposés par Orla. Les managers peuvent toujours modifier un mail avant l’envoi.', 'Tone applied to all emails proposed by Orla. Managers can still edit an email before sending.'); }, L('Appliquer à tous les mails', 'Apply to all emails'));
  return { text: L('Voici l’effet sur un mail type, avant de l’appliquer partout.', 'Here is the effect on a sample email before applying it everywhere.') };
}
