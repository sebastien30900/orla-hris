import { LANG } from './i18n';
// Flux de validation à la voix (Admin HRIS) : créer un groupe de validateurs, faire valider une demande par un groupe dans une entité.
import { norm } from './util';
import { PEOPLE } from './data';
import { ENTITIES } from './brand';
import type { VCtx, VReply } from './v15Voice';

const FLOW_KW: [RegExp, string][] = [[/position/, 'position'], [/offre|offer/, 'offre'], [/absence|conge|leave/, 'absence'], [/augmentation|pay rise|raise/, 'augmentation'], [/mobilite|mobility/, 'mobilite']];

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
export function flowVoice(text: string, c: VCtx): VReply | null {
  const { s, act, confirm } = c;
  if (s.role !== 'rh' && s.role !== 'drh') return null;
  const t = norm(text).replace(/[’']/g, ' ');
  const groups = s.config.approverGroups ?? [];
  // « Crée un groupe Comité talents avec Hélène, Inès et Claire »
  const m = text.match(/cr[ée]e?\s+(?:un\s+)?groupe\s+(?:de validateurs\s+)?(.+?)\s+avec\s+(.+)$/i) ?? text.match(/create\s+(?:an?\s+)?(?:approver\s+)?group\s+(?:called\s+)?(.+?)\s+with\s+(.+)$/i);
  if (m) {
    const name = m[1].replace(/^[«"“]\s*|\s*[»"”]$/g, '').trim();
    const who = PEOPLE.filter(p => norm(m[2]).includes(norm(p.name.split(' ')[0])));
    if (!who.length) return { text: L('Qui fait partie du groupe ? Donne-moi les prénoms.', 'Who is in the group? Give me their first names.') };
    act.go('parametrage', 'flux/groupes');
    confirm(L(`Créer le groupe « ${name} »`, `Create the “${name}” group`), [[L('Membres', 'Members'), who.map(p => `${p.name}, ${p.title}`).join(' ; ')], [L('Règle', 'Rule'), L('Un membre suffit (modifiable)', 'One member is enough (can be changed)')], [L('Réutilisable', 'Reusable'), L('Dans tous les circuits : positions, offres, augmentations, et par entité', 'In every flow: positions, offers, pay rises, and by entity')]],
      () => { act.setConfig({ approverGroups: [...groups, { id: 'g' + Date.now(), name, members: who.map(p => p.name), rule: 'un' as const }] }); return L(`Groupe « ${name} » créé. Tu peux maintenant l’ajouter à une étape de n’importe quel circuit.`, `Group “${name}” created. You can now add it to a step of any flow.`); }, L('Créer le groupe', 'Create the group'));
    return { text: L('Voici le groupe, tu confirmes ?', 'Here is the group, confirm?') };
  }
  // « Pour le Royaume-Uni, fais valider les positions par le groupe Validation Royaume-Uni »
  if (/(valider|validation|valide|approv)/.test(t) && /(groupe|group)/.test(t)) {
    const g = groups.find(x => t.includes(norm(x.name)));
    const fl = FLOW_KW.find(([re]) => re.test(t.replace(/validation royaume.uni/, '')))?.[1];
    const ent = /(royaume.uni|\buk\b|angleterre|londres|united kingdom|britain)/.test(t.replace(new RegExp(g ? norm(g.name) : '^$'), '')) ? 'Orféo UK Ltd' : /(france|orfeo sas)/.test(t) ? 'Orféo SAS' : undefined;
    if (!g) return { text: `Quel groupe ? Groupes existants : ${groups.map(x => `« ${x.name} »`).join(', ')}.` };
    if (!fl) return { text: 'Pour quel circuit : positions, offres d’embauche, absences ou augmentations ?' };
    const f = s.config.flows.find(x => x.id === fl)!;
    const base = (ent && f.byEntity?.[ent]) || f.steps;
    const steps = [{ who: 'Groupe : ' + g.name, cond: '' }, ...base.filter(x => !x.who.startsWith('Groupe : ') && x.who !== 'DRH')];
    act.go('parametrage', 'flux/flows');
    confirm(L(`Circuit « ${f.name} »${ent ? ` pour ${ent}` : ''}`, `“${f.name}” flow${ent ? ` for ${ent}` : ''}`), [['Entité', ent ?? 'Toutes les entités (circuit commun)'], ['Avant', base.map(x => x.who + (x.cond ? ` (${x.cond})` : '')).join(' → ')], ['Après', steps.map(x => x.who + (x.cond ? ` (${x.cond})` : '')).join(' → ')], ['Groupe', `${g.members.join(', ')} · ${g.rule === 'un' ? 'un membre suffit' : 'tous valident'}`]],
      () => { act.setConfig({ flows: s.config.flows.map(x => x.id !== fl ? x : ent ? { ...x, byEntity: { ...x.byEntity, [ent]: steps } } : { ...x, steps }) }); return `Circuit mis à jour${ent ? ` pour ${ent}` : ''}. Les demandes en cours gardent leur circuit d’origine.`; }, 'Appliquer');
    return { text: L('Voici le circuit avant et après. Tu confirmes ?', 'Here is the flow before and after. Confirm?') };
  }
  void ENTITIES;
  return null;
}
