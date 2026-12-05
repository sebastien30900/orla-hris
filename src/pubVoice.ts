// Profil public dicté à Orla : compétences, expériences, langues, centres d'intérêt, présentation.
import type { State } from './store';
import { ROLE_PERSON } from './store';
import { norm } from './util';
import { orgPeople } from './OrgChart';
import { publicOf, Pub } from './profile';

type Act = { go: (page: string, arg?: string) => void; toast: (t: string) => void; setPub: (id: string, patch: Record<string, unknown>) => void };
export type PCtx = { s: State; act: Act };

const after = (text: string) => { const i = text.search(/[:«"]/); return i >= 0 ? text.slice(i + 1).replace(/[»"]\s*$/, '').trim() : ''; };
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
const andJ = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l[l.length - 1]}` : l[0] ?? '');

export const isPubIntent = (text: string) => { const t = norm(text); if (/competence|skill/.test(t)) return false; return /(profil public|experience|avant orfeo|mes langues|centre.? d.interet|loisir|a propos|ma presentation|ma bio|je peux aider|public profile|my skills|my languages|my interests|about me|i can help)/.test(t) && /(ajoute|rajoute|mets|met a jour|mettre a jour|modifie|change|ecris|enleve|retire|supprime|complete|enrichi|update|add|remove|set|edit)/.test(t) && !/(formation|offre|annonce|position|candidat)/.test(t); };

/** Mise à jour du profil public de la personne connectée. Rend null si la demande ne la concerne pas. */
export function pubVoice(text: string, c: PCtx): { text: string } | null {
  const { s, act } = c;
  const t = norm(text);
  if (!isPubIntent(text)) return null;
  const me = orgPeople(s).find(p => p.id === ROLE_PERSON[s.role]);
  if (!me) return null;
  const cur: Pub = publicOf(me, s);
  const save = (patch: Partial<Pub>, msg: string) => { act.setPub(me.id, patch); act.go('profil', me.id); act.toast('Profil public mis à jour'); return { text: `${msg} C’est visible par toute l’entreprise sur ton profil public.` }; };

  if (/competence|skill/.test(t)) {
    const remove = /(enleve|retire|supprime|remove)/.test(t);
    let raw = after(text);
    if (!raw) { const m = text.match(/(?:ajoute|rajoute|enl[èe]ve|retire|supprime|add|remove)\s+(.+?)\s+(?:à|a|dans|de|to|from)\s+(?:mes\s+comp[ée]tences|my\s+skills)/i); raw = m?.[1] ?? ''; }
    const items = raw.split(/,| et | and /).map(x => x.trim()).filter(Boolean).map(cap);
    if (!items.length) return { text: `Quelles compétences veux-tu ${remove ? 'retirer' : 'ajouter'} ? Par exemple : « Ajoute SQL et Figma à mes compétences ». Aujourd’hui ton profil affiche : ${cur.skills.join(', ')}.` };
    if (remove) { const left = cur.skills.filter(x => !items.some(i => norm(i) === norm(x))); return save({ skills: left }, `J’ai retiré ${andJ(items)}.`); }
    const add = items.filter(i => !cur.skills.some(x => norm(x) === norm(i)));
    return save({ skills: [...cur.skills, ...add] }, add.length ? `J’ai ajouté ${andJ(add)} à tes compétences.` : 'Ces compétences sont déjà sur ton profil.');
  }
  if (/(experience|avant orfeo|before orfeo)/.test(t)) {
    const raw = after(text) || text.replace(/^.*?(exp[ée]rience|avant orf[ée]o)\s*/i, '');
    const m = raw.match(/^(.+?)\s+(?:chez|at|à)\s+(.+?)(?:,?\s*(?:de|from|en)\s+(\d{4})(?:\s*(?:à|a|-|to)\s*(\d{4}))?)?\s*\.?$/i);
    if (!m) return { text: 'Dis-moi le poste, l’entreprise et les années. Par exemple : « Ajoute une expérience : chef de projet chez Logivia de 2016 à 2019 ».' };
    const years = m[3] ? (m[4] ? `${m[3]} à ${m[4]}` : m[3]) : '';
    return save({ before: [{ role: cap(m[1].trim()), company: m[2].trim(), years }, ...cur.before] }, `J’ai ajouté « ${cap(m[1].trim())} chez ${m[2].trim()} » à ton parcours avant Orféo.`);
  }
  const val = after(text);
  if (/mes langues|my languages/.test(t)) return val ? save({ languages: cap(val) }, `Langues mises à jour : ${cap(val)}.`) : { text: `Quelles langues parles-tu ? Aujourd’hui : ${cur.languages}. Dis par exemple « Mets mes langues : français, anglais, italien ».` };
  if (/(centre.? d.interet|loisir|my interests)/.test(t)) return val ? save({ interests: cap(val) }, 'Centres d’intérêt mis à jour.') : { text: `Quels sont tes centres d’intérêt ? Aujourd’hui : ${cur.interests}. Dis par exemple « Mets mes centres d’intérêt : voile, lecture ».` };
  if (/je peux aider|i can help/.test(t)) return val ? save({ help: cap(val) }, 'C’est noté.') : { text: 'Sur quoi peux-tu aider tes collègues ? Dis par exemple « Je peux aider sur : SQL, ateliers utilisateurs ».' };
  if (/(a propos|ma presentation|ma bio|about me)/.test(t)) return val ? save({ about: cap(val) }, 'Ta présentation est à jour.') : { text: 'Dicte-moi ta présentation après deux-points. Par exemple « Mets à jour ma présentation : chef de produit depuis 2023, passionné de logistique ».' };
  act.go('profil', me.id);
  return { text: 'Je t’ouvre ton profil. Tu peux me dicter : « Ajoute SQL à mes compétences », « Ajoute une expérience : chef de projet chez Logivia de 2016 à 2019 », « Mets mes langues : français, anglais », ou ta présentation.' };
}
