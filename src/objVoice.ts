// Objectifs à la voix : objectifs d'entreprise (pays ou groupe), organigramme des objectifs, objectif d'équipe, public ou privé, réglages.
import type { VCtx, VReply } from './v15Voice';
import { ROLE_PERSON } from './store';
import { orgPeople } from './OrgChart';
import { myCountry, parentOptions } from './teamGoals';
import { SCOPE_L, Vis } from './objectives';
import { norm } from './util';
import { LANG, t as tl } from './i18n';

const EN = () => LANG === 'en';
const L = (fr: string, en: string) => (EN() ? en : fr);
const T = (x: string) => (EN() ? tl(x) : x);
const STOP = new Set(['les', 'des', 'une', 'pour', 'avec', 'dans', 'sur', 'aux', 'the', 'and', 'for', 'with', 'objectif', 'objectifs', 'goal', 'goals', 'equipe', 'team']);
const words = (x: string) => norm(x).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length >= 4 && !STOP.has(w));
const score = (q: string, title: string) => { const a = new Set(words(q)); const b = words(title); return b.length ? b.filter(w => a.has(w) || [...a].some(y => y.length > 5 && (y.startsWith(w.slice(0, 6)) || w.startsWith(y.slice(0, 6))))).length / b.length : 0; };
const orgPage = (role: string) => (['rh', 'drh', 'hrbp', 'ceo'].includes(role) ? 'positions' : 'orga');

function companyGoals(t: string, c: VCtx): VReply | null {
  if (!/(objectifs?|priorites?) (d.entreprise|de l.entreprise|d.orfeo|du groupe|globaux|de la boite)|(company|corporate|group|global) (goals|objectives|priorities)/.test(t)) return null;
  if (/(organigramme|org chart|cascade)/.test(t)) return null;
  const { s, act } = c;
  const country = myCountry(s);
  const global = /(globa|groupe|group|monde|world|tous les pays|all countries)/.test(t) && !/(mon pays|my country)/.test(t);
  const goals = s.config.objLink.goals.filter(g => (global ? (g.scope ?? 'global') === 'global' : g.scope === country));
  const me = ROLE_PERSON[s.role];
  if (s.role === 'manager') act.go('equipe', 'objectifs');
  else if (['drh', 'hrbp'].includes(s.role)) act.go('scope', 'obj');
  else act.go('profil', me);
  window.setTimeout(() => window.dispatchEvent(new CustomEvent('vela-goals', { detail: global ? 'global' : 'pays' })), 250);
  const list = goals.map(g => T(g.title)).join(L(' ; ', '; '));
  return { text: global
    ? L(`Objectifs globaux d’Orféo : ${list}. Je te les affiche ; tu peux aussi voir ceux de ton pays.`, `Orféo’s global goals: ${list}. I’m showing them; you can also see those of your country.`)
    : L(`Objectifs d’Orféo pour ${SCOPE_L[country] === 'France' ? 'la France' : 'le Royaume-Uni'} : ${list}. Je te les affiche ; tu peux aussi voir les objectifs globaux.`, `Orféo’s goals for ${country === 'FR' ? 'France' : 'the United Kingdom'}: ${list}. I’m showing them; you can also see the global goals.`) };
}

function objOrg(t: string, c: VCtx): VReply | null {
  if (!/(organigramme|org chart|arbre|tree).{0,25}(objectifs|goals|objectives)|(objectifs|goals|objectives).{0,25}(organigramme|org chart|en cascade)|cascade des objectifs/.test(t)) return null;
  if (/\b(active|desactive|enable|disable|turn on|turn off)\b/.test(t)) return null;
  const { s, act } = c;
  const cfg = s.config.objCascade;
  if (!cfg.on || !cfg.orgView) return { text: L('L’organigramme des objectifs n’est pas activé. L’Admin HRIS peut l’activer dans Administration, Formulaires et performance, Objectifs d’équipe et visibilité.', 'The goals org chart is not turned on. The HRIS Admin can turn it on in Admin, Forms and performance, Team goals and visibility.') };
  act.go(orgPage(s.role), 'objectifs');
  return { text: L('Voici l’organigramme des objectifs : chaque équipe avec ses objectifs et ce qu’ils servent. Touche un objectif pour voir sa cascade.', 'Here is the goals org chart: each team with its goals and what they serve. Tap a goal to see its cascade.') };
}

function createTeam(t0: string, t: string, c: VCtx): VReply | null {
  if (!/\b(cree|creer|ajoute|ajouter|fixe|nouvel|create|add|set)\b.{0,25}(objectifs? d.equipe|team (goal|objective))/.test(t)) return null;
  const { s, act, confirm } = c;
  const cfg = s.config.objCascade;
  const me = ROLE_PERSON[s.role];
  if (!orgPeople(s).some(p => p.managerId === me)) return { text: L('Les objectifs d’équipe sont créés par les managers pour leur équipe.', 'Team goals are created by managers for their team.') };
  if (!cfg.on) return { text: L('Les objectifs d’équipe ne sont pas activés chez Orféo. L’Admin HRIS peut les activer dans Administration.', 'Team goals are not turned on at Orféo. The HRIS Admin can turn them on in Admin.') };
  const raw = t0.replace(/[’]/g, '\'');
  const m = /(?:objectifs? d'(?:é|e)quipe|team (?:goal|objective))\s*[:,]?\s*(.+)$/i.exec(raw);
  let rest = m ? m[1].trim() : '';
  const cut = /,?\s*(?:rattach\S*|reli\S*|qui contribue\S*|pour contribuer|li(?:é|e) (?:à|a)|linked to|contributing to|towards?)\s+(?:à|a|au|aux|to)?\s*(.*)$/i.exec(rest);
  const parentQ = cut ? cut[1] : '';
  let title = (cut ? rest.slice(0, cut.index) : rest).replace(/,?\s*(en )?(public|priv(é|e)|private)\s*$/i, '').replace(/[.\s]+$/, '').trim();
  if (!title) return { text: L('Quel objectif veux-tu donner à ton équipe ? Par exemple « crée un objectif d’équipe : réduire de 30 % le délai de livraison, rattaché à la planification ».', 'What goal do you want to give your team? For example “create a team goal: cut delivery lead time by 30%, linked to planning”.') };
  title = title.charAt(0).toUpperCase() + title.slice(1);
  const opts = parentOptions(s, me);
  const best = parentQ ? opts.map(o => ({ o, sc: Math.max(score(parentQ, o.title), score(parentQ, T(o.title))) })).sort((a, b) => b.sc - a.sc)[0] : undefined;
  const parent = best && best.sc >= 0.25 ? best.o : !parentQ ? opts[0] : undefined;
  const vis: Vis = /(prive|private)/.test(t) ? 'prive' : /\bpublic\b/.test(t) ? 'public' : cfg.publicAllowed ? cfg.defaultVis : 'prive';
  act.go('equipe', 'objectifs');
  confirm(L('Nouvel objectif d’équipe', 'New team goal'), [
    [L('Objectif', 'Goal'), title],
    [L('Contribue à', 'Contributes to'), parent ? T(parent.title) : L('Aucun objectif parent', 'No parent goal')],
    [L('Visibilité', 'Visibility'), vis === 'public' ? L('Public : toute l’entreprise', 'Public: the whole company') : L('Privé : toi, ton manager et ton équipe', 'Private: you, your manager and your team')],
  ], () => { act.addTeamObj(me, { title, parent: parent?.id, due: '2027-12-31', vis, progress: 0 }); return L(`Objectif d’équipe ajouté. Ton équipe peut maintenant y rattacher ses objectifs.`, `Team goal added. Your team can now link its goals to it.`); }, L('Ajouter', 'Add'));
  return { text: parent ? L(`Je crée « ${title} », rattaché à « ${T(parent.title)} ». Tu confirmes ?`, `I’ll create “${title}”, linked to “${T(parent.title)}”. Confirm?`) : L(`Je crée « ${title} », sans objectif parent. Tu confirmes ?`, `I’ll create “${title}”, with no parent goal. Confirm?`) };
}

function visibility(t: string, c: VCtx): VReply | null {
  const pub = /\b(rends?|rendre|mets?|passe|make|set|turn)\b.{0,80}\b(public|publique)\b/.test(t), priv = /\b(rends?|rendre|mets?|passe|make|set|turn)\b.{0,80}\b(prive|privee|private)\b/.test(t);
  if (!(pub || priv) || !/(objectif|goal|objective)/.test(t)) return null;
  const { s, act, confirm } = c;
  if (!s.config.objCascade.publicAllowed) return { text: L('Les objectifs publics ne sont pas autorisés chez Orféo : tous les objectifs restent privés.', 'Public goals are not allowed at Orféo: all goals stay private.') };
  const me = ROLE_PERSON[s.role];
  const team = orgPeople(s).filter(p => p.managerId === me).map(p => p.id);
  const cands = [
    ...s.teamObjs.filter(x => x.owner === me).map(x => ({ kind: 'team' as const, id: x.id, pid: me, title: x.title, vis: x.vis })),
    ...[me, ...team].flatMap(pid => (s.objectives[pid] ?? []).filter(o => o.active).map(o => ({ kind: 'ind' as const, id: o.id, pid, title: o.title, vis: o.vis }))),
  ];
  const best = cands.map(x => ({ x, sc: Math.max(score(t, x.title), score(t, T(x.title))) })).sort((a, b) => b.sc - a.sc)[0];
  if (!best || best.sc < 0.4) return { text: L('Quel objectif ? Donne-moi quelques mots de son intitulé.', 'Which goal? Give me a few words of its title.') };
  const x = best.x; const vis: Vis = pub ? 'public' : 'prive';
  const who = orgPeople(s).find(p => p.id === x.pid)?.name ?? '';
  confirm(vis === 'public' ? L('Rendre l’objectif public', 'Make the goal public') : L('Rendre l’objectif privé', 'Make the goal private'), [
    [L('Objectif', 'Goal'), T(x.title)], [L('Porté par', 'Owner'), x.kind === 'team' ? L(`Équipe de ${who}`, `${who}’s team`) : who],
    [L('Visible par', 'Visible to'), vis === 'public' ? L('Toute l’entreprise', 'The whole company') : x.kind === 'team' ? L('Le manager, son manager et l’équipe', 'The manager, their manager and the team') : L(`${who.split(' ')[0]} et son manager`, `${who.split(' ')[0]} and their manager`)],
  ], () => { if (x.kind === 'team') act.updateTeamObj(x.id, { vis }); else act.updateObj(x.pid, x.id, { vis }); return vis === 'public' ? L('Objectif rendu public.', 'Goal made public.') : L('Objectif rendu privé.', 'Goal made private.'); }, vis === 'public' ? L('Rendre public', 'Make public') : L('Rendre privé', 'Make private'));
  return { text: vis === 'public' ? L(`Je rends « ${T(x.title)} » public : toute l’entreprise le verra${s.config.objCascade.onProfile && x.kind === 'ind' ? ', y compris sur le profil public' : ''}. Tu confirmes ?`, `I’ll make “${T(x.title)}” public: the whole company will see it${s.config.objCascade.onProfile && x.kind === 'ind' ? ', including on the public profile' : ''}. Confirm?`) : L(`Je rends « ${T(x.title)} » privé. Tu confirmes ?`, `I’ll make “${T(x.title)}” private. Confirm?`) };
}

function settings(t: string, c: VCtx): VReply | null {
  const { s, act } = c;
  if (s.role !== 'rh' && s.role !== 'drh') return null;
  const on = /\b(active|activer|autorise|autoriser|enable|turn on|allow|affiche|afficher|show)\b/.test(t), off = /\b(desactive|desactiver|interdis|interdire|coupe|retire|masque|disable|turn off|remove|hide|block)\b/.test(t);
  if (!(on || off) || !/(objectif|goal|objective)/.test(t)) return null;
  const k = /(organigramme|org chart)/.test(t) ? 'orgView' : /(profil public|public profile)/.test(t) ? 'onProfile' : /(cascade|objectifs? d.equipe|team goals?)/.test(t) ? 'on' : /(public|publics)/.test(t) ? 'publicAllowed' : /(rh|hr).{0,20}(prive|private)/.test(t) ? 'hrSeesPrivate' : null;
  if (!k) return null;
  const val = off ? false : true;
  act.setConfig({ objCascade: { ...s.config.objCascade, [k]: val } });
  act.go('parametrage', 'formulaires/cascade');
  const what: Record<string, [string, string, string, string]> = {
    orgView: ['L’organigramme des objectifs est activé.', 'L’organigramme des objectifs est désactivé.', 'The goals org chart is now on.', 'The goals org chart is now off.'],
    onProfile: ['Les objectifs publics s’affichent sur le profil public.', 'Les objectifs ne s’affichent plus sur le profil public.', 'Public goals now show on the public profile.', 'Goals no longer show on the public profile.'],
    on: ['La cascade des objectifs d’équipe est activée.', 'La cascade des objectifs d’équipe est désactivée.', 'Team goal cascading is now on.', 'Team goal cascading is now off.'],
    publicAllowed: ['Les objectifs publics sont activés.', 'Les objectifs publics sont désactivés : tous les objectifs sont privés.', 'Public goals are now on.', 'Public goals are now off: all goals are private.'],
    hrSeesPrivate: ['Les RH voient aussi les objectifs privés.', 'Les objectifs privés sont réservés au collaborateur et à son manager.', 'HR now also sees private goals.', 'Private goals are now limited to the employee and their manager.'],
  };
  const w = what[k];
  return { text: val ? L(w[0], w[2]) : L(w[1], w[3]) };
}

export function objVoice(t: string, text: string, c: VCtx): VReply | null {
  return settings(t, c) ?? createTeam(text, t, c) ?? visibility(t, c) ?? objOrg(t, c) ?? companyGoals(t, c);
}
