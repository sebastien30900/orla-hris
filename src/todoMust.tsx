// Rubrique « Pour toi » de la liste À faire : seulement l'obligatoire, si l'admin ou la personne le choisit (demande du 6 déc. 2026).
// Facultatif : kudos suggérés, 1:1 proposé et ses actions, offres de mobilité, compétences à ajouter.
// Toujours affiché : formations obligatoires (avec échéance), plan d'onboarding, revue de salaire, validations et formulaires.
import React from 'react';
import { useStore, State, ROLE_PERSON } from './store';
import { LANG } from './i18n';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
export const isOptionalTodo = (id: string) => id === 'kudos' || id === 'check' || /^(oo-|mob-|skadd-)/.test(id);
type Mode = 'tout' | 'choix' | 'obligatoire';
export const modeFor = (s: State): Mode => (s.config.todoMust?.roles?.[s.role] ?? 'tout') as Mode;
const prefOf = (s: State) => !!((s.pub ?? {})['todo:' + ROLE_PERSON[s.role]] as { mustOnly?: boolean } | undefined)?.mustOnly;
export const mustOnlyFor = (s: State) => { const m = modeFor(s); return m === 'obligatoire' || (m === 'choix' && prefOf(s)); };

/** Interrupteur discret sous le titre « À faire », seulement quand l'admin laisse le choix. */
export function MustToggle({ hidden }: { hidden: number }) {
  const { s, act } = useStore();
  const m = modeFor(s);
  if (m === 'tout') return null;
  const on = mustOnlyFor(s);
  const set = (v: boolean) => { act.setPub('todo:' + ROLE_PERSON[s.role], { mustOnly: v }); act.toast(v ? L('Seules les actions obligatoires restent affichées', 'Only mandatory actions are shown') : L('Toutes les actions sont de nouveau affichées', 'All actions are shown again')); };
  return (
    <div className="todo-must" data-testid="todo-must">
      {m === 'obligatoire'
        ? <small className="faint">{L('Ton entreprise n’affiche ici que les actions obligatoires.', 'Your company only shows mandatory actions here.')}</small>
        : on
          ? <small className="faint">{hidden > 0 ? L(`${hidden} suggestion${hidden > 1 ? 's' : ''} masquée${hidden > 1 ? 's' : ''} · `, `${hidden} suggestion${hidden > 1 ? 's' : ''} hidden · `) : L('Obligatoire seulement · ', 'Mandatory only · ')}<button className="link sm" onClick={() => set(false)} data-testid="todo-all">{L('Tout afficher', 'Show all')}</button></small>
          : <button className="link sm" onClick={() => set(true)} data-testid="todo-only">{L('N’afficher que l’obligatoire', 'Show mandatory only')}</button>}
    </div>
  );
}

const ROLES: [string, string, string][] = [['manager', 'Managers', 'Managers'], ['collab', 'Collaborateurs', 'Employees'], ['hrbp', 'HRBP', 'HRBPs'], ['drh', 'DRH', 'HR directors'], ['recruteur', 'Recruteurs', 'Recruiters'], ['rh', 'Admin HRIS', 'HRIS admins'], ['ceo', 'Direction', 'Leadership']];
export function TodoMustSettings() {
  const { s, act } = useStore();
  const c = s.config.todoMust;
  const M: [Mode, string][] = [['tout', L('Tout afficher', 'Show all')], ['choix', L('Chacun choisit', 'Each person chooses')], ['obligatoire', L('Obligatoire seulement', 'Mandatory only')]];
  return (
    <div className="card col" data-testid="todo-must-settings">
      <div className="card-h"><div><h3>{L('Rubrique « Pour toi » de la liste À faire', '“For you” section of the to-do list')}</h3><p className="faint" style={{ margin: 0 }}>{L('Les suggestions facultatives (kudos à envoyer, 1:1 proposé et ses actions, offres internes, compétences à ajouter) peuvent être masquées. Les formations obligatoires, le plan d’onboarding, les validations et les formulaires restent toujours affichés.', 'Optional suggestions (kudos to send, suggested 1:1 and its actions, internal jobs, skills to add) can be hidden. Mandatory training, the onboarding plan, approvals and forms always stay.')}</p></div></div>
      <table className="tbl"><tbody>{ROLES.map(([r, fr, en]) => (
        <tr key={r}><td>{L(fr, en)}</td><td><div className="seg" role="group" aria-label={L(fr, en)} style={{ marginTop: 0 }}>{M.map(([k, l]) => <button key={k} className={(c.roles[r] ?? 'tout') === k ? 'on' : ''} data-testid={`tm-${r}-${k}`} onClick={() => act.setConfig({ todoMust: { ...c, roles: { ...c.roles, [r]: k } } })}>{l}</button>)}</div></td></tr>
      ))}</tbody></table>
      <label className="row" style={{ gap: 8 }}><span>{L('Formations obligatoires : apparaître dans À faire', 'Mandatory training: show in the to-do list')}</span><input className="input num" style={{ width: 80 }} type="number" min={7} max={365} value={c.soonDays} onChange={e => act.setConfig({ todoMust: { ...c, soonDays: Math.max(7, Math.min(365, Number(e.target.value) || 90)) } })} /><span>{L('jours avant l’échéance', 'days before the deadline')}</span></label>
      <small className="faint">{L('L’échéance se règle dans la fiche de chaque formation obligatoire (Formation, catalogue).', 'The deadline is set on each mandatory course (Learning, catalogue).')}</small>
    </div>
  );
}
