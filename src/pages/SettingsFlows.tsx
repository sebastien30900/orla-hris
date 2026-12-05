// Administration > Flux de validation : circuits par type de demande, communs ou propres à une entité (pays),
// et groupes de validateurs réutilisables dans tous les circuits.
import { t as tx, LANG } from '../i18n';
const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
import React, { useState } from 'react';
import { useStore } from '../store';
import { GRADES, PEOPLE } from '../data';
import { ENTITIES } from '../brand';
import { askVela } from '../askVela';

const APPROVERS = ['Manager', 'Manager N+2', 'HRBP', 'DRH', 'CEO', 'Responsable C&B', 'Hiring manager', 'Nouveau manager', 'Manager actuel', 'DAF'];
type Step = { who: string; cond: string };
const ALL = 'Toutes les entités';

export function Flows() {
  const { s, act } = useStore();
  const f = s.config.flows;
  const groups = s.config.approverGroups ?? [];
  const [ent, setEnt] = useState<string>(ALL);
  const set = (id: string, patch: Partial<typeof f[number]>) => act.setConfig({ flows: f.map(x => x.id === id ? { ...x, ...patch } : x) });
  const stepsOf = (x: typeof f[number]) => (ent !== ALL && x.byEntity?.[ent]) || x.steps;
  const own = (x: typeof f[number]) => ent !== ALL && !!x.byEntity?.[ent];
  const setSteps = (x: typeof f[number], steps: Step[]) => ent === ALL || !own(x) ? set(x.id, { steps }) : set(x.id, { byEntity: { ...x.byEntity, [ent]: steps } });
  const opts = [...APPROVERS, ...groups.map(g => 'Groupe : ' + g.name)];
  return (
    <div className="stack" data-testid="adm-flows">
      <p className="muted">Chaque circuit enchaîne des étapes de validation. Une condition rend l’étape facultative : elle ne s’applique que si la condition est remplie. Un circuit peut être propre à une entité : sinon, l’entité suit le circuit commun.</p>
      <div className="talent-tabs" role="tablist" aria-label="Entité">
        {[ALL, ...ENTITIES].map(e => <button key={e} role="tab" aria-selected={ent === e} className={ent === e ? 'on' : ''} onClick={() => setEnt(e)}>{e === ALL ? 'Circuit commun' : e}</button>)}
      </div>
      {f.map(x => (
        <div key={x.id} className="card col" data-flow={x.id}>
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <h3>{x.name}{ent !== ALL && <small className="faint" style={{ fontWeight: 400 }}>{own(x) ? L(` · circuit propre à ${ent}`, ` · flow specific to ${ent}`) : L(` · ${ent} suit le circuit commun`, ` · ${ent} follows the common flow`)}</small>}</h3>
            <span className="row" style={{ gap: 8 }}>
              {ent !== ALL && (own(x)
                ? <button className="btn ghost sm" onClick={() => { const b = { ...x.byEntity }; delete b[ent]; set(x.id, { byEntity: b }); act.toast(`${ent} reprend le circuit commun`); }}>Revenir au circuit commun</button>
                : <button className="btn sm" data-testid="flow-own" onClick={() => set(x.id, { byEntity: { ...x.byEntity, [ent]: x.steps.map(y => ({ ...y })) } })}>{L(`Créer un circuit pour ${ent}`, `Create a flow for ${ent}`)}</button>)}
              <label className="check"><input type="checkbox" checked={x.on} onChange={e => set(x.id, { on: e.target.checked })} /><span>{x.on ? 'Actif' : 'Inactif'}</span></label>
            </span>
          </div>
          {ent === ALL && x.byEntity && Object.keys(x.byEntity).length > 0 && <p className="faint" style={{ margin: 0 }}>Circuit propre à : {Object.keys(x.byEntity).join(', ')}.</p>}
          <div className={'flow' + (ent !== ALL && !own(x) ? ' flow-ro' : '')}>
            <span className="flow-n start">Demande</span>
            {stepsOf(x).map((st, i) => (
              <React.Fragment key={i}>
                <span className="flow-a" aria-hidden="true">→</span>
                <span className="flow-n">
                  <select className="input sm" value={st.who} aria-label="Valideur" disabled={ent !== ALL && !own(x)} onChange={e => setSteps(x, stepsOf(x).map((y, j) => j === i ? { ...y, who: e.target.value } : y))}>{(opts.includes(st.who) ? opts : [st.who, ...opts]).map(a => <option key={a}>{a}</option>)}</select>
                  {x.id === 'position' && st.who === 'CEO'
                    ? <select className="input sm" value={s.config.ceoGradeThreshold} aria-label="Seuil" disabled={ent !== ALL && !own(x)} onChange={e => act.setConfig({ ceoGradeThreshold: e.target.value })}>{GRADES.map(g => <option key={g.code} value={g.code}>{`Grade ${g.code} et plus`}</option>)}</select>
                    : <input className="input sm" value={st.cond} placeholder="Toujours" aria-label="Condition" disabled={ent !== ALL && !own(x)} onChange={e => setSteps(x, stepsOf(x).map((y, j) => j === i ? { ...y, cond: e.target.value } : y))} />}
                  {(ent === ALL || own(x)) && <button className="btn ghost sm" onClick={() => setSteps(x, stepsOf(x).filter((_, j) => j !== i))} aria-label="Retirer l’étape">✕</button>}
                </span>
              </React.Fragment>
            ))}
            <span className="flow-a" aria-hidden="true">→</span>
            {(ent === ALL || own(x)) && <><button className="btn sm" onClick={() => setSteps(x, [...stepsOf(x), { who: 'HRBP', cond: '' }])}>+ Étape</button><span className="flow-a" aria-hidden="true">→</span></>}
            <span className="flow-n end">Validé</span>
          </div>
        </div>
      ))}
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>{['Pour le Royaume-Uni, fais valider les positions par le groupe Validation Royaume-Uni', 'Crée un groupe Comité talents avec Hélène, Inès et Claire'].map(q => <button key={q} className="chip" onClick={() => askVela(q)}>{q}</button>)}</div>
    </div>
  );
}

/** Groupes de validateurs : créés une fois, réutilisés dans tous les circuits. */
export function ApproverGroups() {
  const { s, act } = useStore();
  const g = s.config.approverGroups ?? [];
  const [name, setName] = useState('');
  const set = (id: string, patch: Partial<typeof g[number]>) => act.setConfig({ approverGroups: g.map(x => x.id === id ? { ...x, ...patch } : x) });
  const used = (n: string) => s.config.flows.filter(f => [...f.steps, ...Object.values(f.byEntity ?? {}).flat()].some(st => st.who === 'Groupe : ' + n)).map(f => f.name);
  const add = () => { const n = name.trim(); if (!n) return; act.setConfig({ approverGroups: [...g, { id: 'g' + Date.now(), name: n, members: [], rule: 'un' as const }] }); setName(''); act.toast(`Groupe « ${n} » créé, ajoute ses membres`); };
  return (
    <div className="col" data-testid="adm-groups">
      <div className="card col">
        <div className="card-h"><div><h3>Groupes de validateurs</h3><p className="faint" style={{ margin: 0 }}>Un groupe se crée une fois et se réutilise dans tous les circuits : validation des positions, des offres d’embauche, des augmentations. Si un membre part, on le remplace ici et tous les circuits suivent.</p></div></div>
        {g.map(x => (
          <div key={x.id} className="grp" data-group={x.name}>
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}><b>{x.name}</b>
              <select className="input sm" value={x.rule} aria-label="Règle" onChange={e => set(x.id, { rule: e.target.value as 'un' | 'tous' })}><option value="un">Un membre suffit</option><option value="tous">Tous les membres valident</option></select></div>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {x.members.map(m => <span key={m} className="chip">{m}<button className="btn ghost sm" aria-label={`Retirer ${m}`} onClick={() => set(x.id, { members: x.members.filter(y => y !== m) })}>✕</button></span>)}
              <select className="input sm" value="" aria-label="Ajouter un membre" onChange={e => e.target.value && set(x.id, { members: [...x.members, e.target.value] })}><option value="">+ Membre</option>{PEOPLE.filter(p => !x.members.includes(p.name)).map(p => <option key={p.id} value={p.name}>{p.name}, {p.title}</option>)}</select>
            </div>
            <small className="faint">{used(x.name).length ? `Utilisé dans : ${used(x.name).map(n => tx(n)).join(', ')}` : 'Utilisé dans aucun circuit pour l’instant'}</small>
          </div>
        ))}
        <div className="row" style={{ gap: 8 }}><input className="input" placeholder="Nom du groupe, par exemple Comité talents" value={name} onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') add(); }} /><button className="btn primary sm" onClick={add}>Créer</button></div>
      </div>
    </div>
  );
}
