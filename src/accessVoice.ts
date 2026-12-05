// À la voix : modes de connexion par population, lien public de bienvenue, identifiant unique d'une personne,
// et la question de Leïla avant son arrivée sur sa connexion du premier jour.
import { norm, fmtDate } from './util';
import { LANG } from './i18n';
import type { VCtx, VReply } from './v15Voice';
import { AuthMode, MODE_L, POP_L, PopId, LEILA_UID, payrollIdsOf, PROVIDER_L } from './access';
import { leilaOf } from './journey';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
const low = (x: string) => (/^[A-Z]{2}/.test(x) ? x : x.charAt(0).toLowerCase() + x.slice(1));

export function accessVoice(text: string, c: VCtx): VReply | null {
  const { s, act, confirm } = c;
  const t = norm(text).replace(/[’']/g, ' ');
  const a = s.config.access;

  // Leïla avant son arrivée : comment elle se connectera.
  if (s.role === 'journeh' && /(connect|mot de passe|password|sign in|log in|login)/.test(t) && /(premier jour|arrivee|first day|after|apres|comment|how)/.test(t)) {
    const start = s.onboarding?.startDate ?? '2027-02-01';
    return { text: L(`Jusqu’à ton arrivée, tu te connectes avec ton mail perso et un code reçu par mail, sans mot de passe. Le ${fmtDate(start)}, tu reçois ton compte Orféo : tu cliques sur « Continuer avec ${PROVIDER_L[a.sso.provider]} » et tout Orla s’ouvre, avec ton historique d’arrivée.`, `Until you start, you sign in with your personal email and a code sent by email, no password. On ${fmtDate(start)}, you get your Orféo account: click “Continue with ${PROVIDER_L[a.sso.provider]}” and all of Orla opens, with your arrival history.`) };
  }

  const hr = ['rh', 'drh', 'hrbp'].includes(s.role);
  // Identifiant unique d'une personne.
  if (hr && /(identifiant|\bid\b|payroll|matricule)/.test(t) && /(leila|karimi)/.test(t)) {
    const lei = leilaOf(s);
    const ids = payrollIdsOf('journeh', lei.location, { rehired: s.journey.done.rehired, lastDay: s.journey.done.resigned ? '2030-04-12' : undefined });
    return { text: L(`Leïla Karimi a l’identifiant Orla ${LEILA_UID}, le même depuis sa première embauche. Payroll ID : ${ids.map(x => `${x.id} chez ${x.entity}`).join(', ')}.`, `Leïla Karimi’s Orla ID is ${LEILA_UID}, the same since her first hire. Payroll ID: ${ids.map(x => `${x.id} at ${x.entity}`).join(', ')}.`), links: [{ label: L('Ouvrir son profil', 'Open her profile'), run: () => act.go('profil', 'journeh') }] };
  }

  if (s.role !== 'rh' && s.role !== 'drh') return null;

  // Lien public du message de bienvenue.
  if (/(lien public|sans connexion|public .*link|without sign)/.test(t) && /(bienvenue|welcome|video)/.test(t)) {
    const on = !/(desactiv|coupe|retire|supprime|turn off|disable|remove)/.test(t);
    act.go('parametrage', 'connexion/arrivee');
    confirm(on ? L('Ouvrir le lien public de bienvenue', 'Open the public welcome link') : L('Couper le lien public de bienvenue', 'Turn off the public welcome link'),
      [[L('Après', 'After'), on ? L('Le mail de bienvenue contient un lien vers le message et la vidéo, lisible sans connexion jusqu’au premier jour.', 'The welcome email links to the message and video, readable without sign-in until the first day.') : L('Le message et la vidéo ne se voient qu’après connexion avec le mail perso et un code.', 'The message and video only show after sign-in with the personal email and a code.')]],
      () => { act.setAccess({ pre: { ...a.pre, publicWelcome: on } }); return on ? L('C’est fait : le lien public de bienvenue est ouvert.', 'Done: the public welcome link is on.') : L('C’est fait : le message de bienvenue demande maintenant une connexion.', 'Done: the welcome message now requires sign-in.'); }, L('Appliquer', 'Apply'));
    return { text: L('Voici le changement, tu confirmes ?', 'Here is the change, confirm?') };
  }

  const popW: [RegExp, PopId][] = [[/(technicien|terrain|installat|field|non connect|sans compte|without an? .*account)/, 'terrain'], [/(ancien|alumni|former)/, 'anciens'], [/(arrivant|nouveaux|new joiner|preboarding|preboard)/, 'arrivants'], [/(admin)/, 'admins'], [/(bureau|compte orfeo|office)/, 'bureau']];
  const modeW: [RegExp, AuthMode][] = [[/(mot de passe|password)/, 'password'], [/\bsso\b|authentification unique|single sign/, 'sso'], [/(code|lien magique|magic link)/, 'code']];
  const pop = popW.find(([r]) => r.test(t))?.[1];
  const mode = modeW.find(([r]) => r.test(t))?.[1];
  const verb = /(ouvr|activ|autoris|ajout|permet|donne|allow|let|enable|add|open|turn on)/.test(t) ? 'add' : /(retir|desactiv|coup|enleve|supprim|ferme|remove|disable|turn off|block)/.test(t) ? 'del' : '';

  // Changer le mode de connexion d'une population.
  if (/(connexion|connecter|connect|sign in|login|acces|access)/.test(t) && pop && verb) {
    const p = a.populations.find(x => x.id === pop)!;
    const name = POP_L[pop]().name;
    let modes = p.modes; let on = p.on;
    if (mode) modes = verb === 'add' ? Array.from(new Set([...modes, mode])) : modes.filter(x => x !== mode);
    else on = verb === 'add';
    if (verb === 'add') on = true;
    if (!modes.length) return { text: L(`${name} n’aurait plus aucun mode de connexion. Coupe plutôt leur accès.`, `${name} would have no sign-in mode left. Turn off their access instead.`) };
    act.go('parametrage', 'connexion/modes');
    confirm(L('Changer la connexion', 'Change sign-in'),
      [[L('Population', 'Population'), `${name}${p.count ? ` (${p.count})` : ''}`], [L('Avant', 'Before'), p.on ? p.modes.map(m => MODE_L[m]()).join(', ') : L('Pas d’accès', 'No access')], [L('Après', 'After'), on ? modes.map(m => MODE_L[m]()).join(', ') : L('Pas d’accès', 'No access')],
        ...(on && modes.includes('password') && !p.modes.includes('password') ? [[L('Première connexion', 'First sign-in'), L('Un lien sur le mail ou le téléphone déclaré, comme un mot de passe oublié, puis la personne choisit son mot de passe.', 'A link to the registered email or phone, like a forgotten password, then the person sets a password.')] as [string, string]] : [])],
      () => { act.setAccess({ populations: a.populations.map(x => (x.id === pop ? { ...x, modes, on } : x)) }); return L(`C’est fait : ${name.charAt(0).toLowerCase() + name.slice(1)}, ${on ? modes.map(m => low(MODE_L[m]())).join(' ou ') : 'plus d’accès'}.`, `Done: ${name}, ${on ? modes.map(m => low(MODE_L[m]())).join(' or ') : 'no access'}.`); },
      L('Appliquer', 'Apply'));
    return { text: L('Voici le changement de connexion, tu confirmes ?', 'Here is the sign-in change, confirm?') };
  }

  // Qui se connecte comment.
  if (/(qui se connecte|modes? de connexion|comment .*(se )?connect|who signs in|sign.?in modes?|how .*sign in)/.test(t)) {
    act.go('parametrage', 'connexion/modes');
    const lines = a.populations.map(p => `${POP_L[p.id]().name}${p.count ? ` (${p.count})` : ''}${L(' :', ':')} ${p.on ? p.modes.map((m, i) => (i ? low(MODE_L[m]()) : MODE_L[m]())).join(L(' ou ', ' or ')) : L('pas d’accès', 'no access')}`);
    return { text: L(`Voici qui se connecte comment. ${lines.join('. ')}. Le SSO passe par ${PROVIDER_L[a.sso.provider]}${a.sso.scim ? ', avec création et désactivation automatiques des comptes' : ''}.`, `Here is who signs in how. ${lines.join('. ')}. SSO goes through ${PROVIDER_L[a.sso.provider]}${a.sso.scim ? ', with automatic account creation and deactivation' : ''}.`) };
  }
  return null;
}
