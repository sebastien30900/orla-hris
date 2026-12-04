// Administration : plans d'onboarding et d'offboarding. Chaque action a un type, une position par rapport
// à la date pivot (arrivée ou dernier jour), un responsable et des personnes informées. Les checklists de
// chaque acteur en découlent automatiquement.
import React, { useState } from 'react';
import { useStore } from '../store';
import { JAction, JActionType, JActor } from '../data';

export const JTYPE: Record<JActionType, [string, string]> = {
  tache: ['✓', 'Tâche'], evenement: ['◷', 'Événement'], formation: ['▶', 'Formation'], formulaire: ['▭', 'Formulaire'], document: ['✎', 'Document à signer'], mail: ['✉', 'Mail'],
};
export const JACTOR: Record<JActor, string> = { collab: 'Collaborateur', manager: 'Manager', hrbp: 'HRBP', rh: 'RH', it: 'IT et workplace', buddy: 'Buddy' };
const CORE_FIELDS = ['Adresse postale', 'IBAN', 'Contact d’urgence', 'Numéro de sécurité sociale', 'Pièce d’identité', 'E-mail personnel', 'Taille de t-shirt', 'Régime alimentaire'];
type Plan = 'onboarding' | 'offboarding';

export const jDay = (o: number) => (o === 0 ? 'J' : o < 0 ? `J${o}` : `J+${o}`);
const phase = (o: number, plan: Plan) => o <= -15 ? 'Un mois avant' : o < 0 ? 'Les deux semaines avant' : o === 0 ? (plan === 'onboarding' ? 'Jour d’arrivée' : 'Dernier jour') : o <= 30 ? (plan === 'onboarding' ? 'Premier mois' : 'Après le départ') : (plan === 'onboarding' ? 'Après le premier mois' : 'Plus tard');
const sorted = (l: JAction[]) => [...l].sort((a, b) => a.offset - b.offset);

function usePlans() {
  const { s, act } = useStore();
  const plans = s.config.journeyPlans;
  const save = (plan: Plan, l: JAction[]) => {
    const next = { ...plans, [plan]: sorted(l) };
    const patch: Record<string, unknown> = { journeyPlans: next };
    if (plan === 'onboarding') {
      // Les checklists utilisées par l'onboarding suivent le plan.
      const by = (w: JActor) => sorted(next.onboarding).filter(a => a.owner === w).map(a => a.title);
      patch.managerChecklist = by('manager');
      patch.onbChecklists = { rh: by('rh'), it: by('it'), collab: by('collab') };
    }
    act.setConfig(patch as any);
  };
  return { plans, save };
}

export function JourneyPlans() {
  const { plans, save } = usePlans();
  const [plan, setPlan] = useState<Plan>('onboarding');
  const [edit, setEdit] = useState<string | null>(null);
  const l = sorted(plans[plan]);
  const groups: [string, JAction[]][] = [];
  l.forEach(a => { const p = phase(a.offset, plan); const g = groups.find(x => x[0] === p); g ? g[1].push(a) : groups.push([p, [a]]); });
  const upd = (id: string, patch: Partial<JAction>) => save(plan, plans[plan].map(a => a.id === id ? { ...a, ...patch } : a));
  const add = () => { const id = plan.slice(0, 3) + Date.now().toString(36); save(plan, [...plans[plan], { id, title: 'Nouvelle action', type: 'tache', offset: plan === 'onboarding' ? -7 : -7, owner: 'manager', informed: [] }]); setEdit(id); };
  return (
    <div className="card col">
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <h3>Plans d’actions</h3>
        <div className="seg" role="group" aria-label="Plan" style={{ marginTop: 0 }}>
          <button className={plan === 'onboarding' ? 'on' : ''} onClick={() => { setPlan('onboarding'); setEdit(null); }}>Onboarding</button>
          <button className={plan === 'offboarding' ? 'on' : ''} onClick={() => { setPlan('offboarding'); setEdit(null); }}>Offboarding</button>
        </div>
      </div>
      <p className="muted">Chaque action est placée par rapport à la date pivot, {plan === 'onboarding' ? 'la date d’arrivée' : 'le dernier jour'} (J). Vela les classe automatiquement, les envoie à leur responsable au bon moment et construit la checklist de chaque acteur. Tu peux aussi le demander à Vela : « ajoute une formation sécurité à J+7 pour le nouvel arrivant ».</p>
      <div className="jp">
        {groups.map(([g, acts]) => (
          <div key={g} className="jp-g">
            <div className="jp-gh">{g}</div>
            {acts.map(a => (
              <div key={a.id} className={'jp-a' + (edit === a.id ? ' open' : '')}>
                <button className="jp-row" onClick={() => setEdit(edit === a.id ? null : a.id)} aria-expanded={edit === a.id}>
                  <span className="jp-day num">{jDay(a.offset)}</span>
                  <span className={'jp-ty t-' + a.type} title={JTYPE[a.type][1]}>{JTYPE[a.type][0]}</span>
                  <span className="jp-t"><b>{a.title}</b><small className="faint">{JTYPE[a.type][1]}{a.type === 'formulaire' && a.fields?.length ? ` · alimente ${a.fields.length} champs du Core HR` : ''}{a.type === 'formation' && a.course ? ` · ${a.course}` : ''}{a.type === 'evenement' && a.duration ? ` · ${a.duration} min` : ''}</small></span>
                  <span className="jp-who"><span className="pill accent">{JACTOR[a.owner]}</span>{a.informed.length > 0 && <small className="faint">informés : {a.informed.map(i => JACTOR[i]).join(', ')}</small>}</span>
                </button>
                {edit === a.id && <ActionEditor a={a} plan={plan} onChange={p => upd(a.id, p)} onRemove={() => { save(plan, plans[plan].filter(x => x.id !== a.id)); setEdit(null); }} />}
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="row"><button className="btn sm" onClick={add}>+ Ajouter une action</button><span className="faint">{l.length} actions</span></div>
    </div>
  );
}

function ActionEditor({ a, plan, onChange, onRemove }: { a: JAction; plan: Plan; onChange: (p: Partial<JAction>) => void; onRemove: () => void }) {
  const before = a.offset < 0, days = Math.abs(a.offset);
  const setOff = (d: number, b: boolean) => onChange({ offset: d === 0 ? 0 : b ? -d : d });
  const tog = (w: JActor) => onChange({ informed: a.informed.includes(w) ? a.informed.filter(x => x !== w) : [...a.informed, w] });
  return (
    <div className="jp-ed">
      <div className="field"><label>Intitulé</label><input className="input" value={a.title} onChange={e => onChange({ title: e.target.value })} /></div>
      <div className="field"><label>Type d’action</label><div className="seg wrap" role="group" aria-label="Type">{(Object.keys(JTYPE) as JActionType[]).map(t => <button key={t} type="button" className={a.type === t ? 'on' : ''} onClick={() => onChange({ type: t })}>{JTYPE[t][0]} {JTYPE[t][1]}</button>)}</div></div>
      <div className="field"><label>Quand</label>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <input className="input num" type="number" min={0} style={{ width: 80 }} value={days} onChange={e => setOff(Math.max(0, Number(e.target.value)), before || a.offset === 0)} aria-label="Nombre de jours" />
          <span>jours</span>
          <div className="seg" style={{ marginTop: 0 }}><button type="button" className={before ? 'on' : ''} onClick={() => setOff(days || 1, true)}>avant</button><button type="button" className={a.offset === 0 ? 'on' : ''} onClick={() => setOff(0, false)}>le jour J</button><button type="button" className={a.offset > 0 ? 'on' : ''} onClick={() => setOff(days || 1, false)}>après</button></div>
          <span className="faint">{plan === 'onboarding' ? 'la date d’arrivée' : 'le dernier jour'} · {jDay(a.offset)}</span>
        </div>
      </div>
      <div className="field"><label>Responsable</label><select className="input" value={a.owner} onChange={e => onChange({ owner: e.target.value as JActor })}>{(Object.keys(JACTOR) as JActor[]).map(w => <option key={w} value={w}>{JACTOR[w]}{w === 'collab' ? (plan === 'onboarding' ? ' (nouvel arrivant)' : ' (partant)') : ''}</option>)}</select></div>
      <div className="field"><label>Informés</label><div className="chips">{(Object.keys(JACTOR) as JActor[]).filter(w => w !== a.owner).map(w => <button key={w} type="button" className={'chip' + (a.informed.includes(w) ? ' on' : '')} onClick={() => tog(w)}>{JACTOR[w]}</button>)}</div></div>
      {a.type === 'formulaire' && <div className="field"><label>Champs du Core HR alimentés par le formulaire</label><div className="chips">{CORE_FIELDS.map(f => { const on = a.fields?.includes(f); return <button key={f} type="button" className={'chip' + (on ? ' on' : '')} onClick={() => onChange({ fields: on ? (a.fields ?? []).filter(x => x !== f) : [...(a.fields ?? []), f] })}>{f}</button>; })}</div><small className="faint">Les réponses arrivent directement dans le profil, après contrôle par les RH si le champ est sensible.</small></div>}
      {a.type === 'formation' && <div className="field"><label>Module de formation</label><input className="input" value={a.course ?? ''} onChange={e => onChange({ course: e.target.value })} placeholder="Ex. Sécurité au travail · e-learning 30 min" /></div>}
      {a.type === 'evenement' && <div className="field"><label>Durée (minutes)</label><input className="input num" type="number" min={15} step={15} style={{ width: 100 }} value={a.duration ?? 30} onChange={e => onChange({ duration: Number(e.target.value) })} /><small className="faint">Vela propose un créneau libre dans l’agenda connecté et invite le responsable et les informés.</small></div>}
      <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn sm ghost" onClick={onRemove}>Retirer l’action</button></div>
    </div>
  );
}

/** Vue par acteur : la checklist que chacun reçoit, déduite du plan. */
export function ActorChecklists() {
  const { plans } = usePlans();
  const [plan, setPlan] = useState<Plan>('onboarding');
  const [who, setWho] = useState<JActor>('manager');
  const l = sorted(plans[plan]);
  const own = l.filter(a => a.owner === who), inf = l.filter(a => a.informed.includes(who));
  return (
    <div className="card col">
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <h3>Checklists par acteur</h3>
        <div className="seg" role="group" aria-label="Plan" style={{ marginTop: 0 }}><button className={plan === 'onboarding' ? 'on' : ''} onClick={() => setPlan('onboarding')}>Onboarding</button><button className={plan === 'offboarding' ? 'on' : ''} onClick={() => setPlan('offboarding')}>Offboarding</button></div>
      </div>
      <p className="muted">Générées à partir des plans d’actions : on modifie le plan, la checklist suit. Les HRBP suivent l’avancement depuis « À traiter ».</p>
      <div className="seg wrap" role="group" aria-label="Acteur">{(Object.keys(JACTOR) as JActor[]).map(w => <button key={w} className={who === w ? 'on' : ''} onClick={() => setWho(w)}>{JACTOR[w]} <span className="faint">{l.filter(a => a.owner === w).length}</span></button>)}</div>
      <h4>À faire <span className="faint">({own.length})</span></h4>
      {!own.length && <p className="faint">Aucune action pour cet acteur.</p>}
      {own.map(a => <div key={a.id} className="adm-row"><span className="row" style={{ gap: 8 }}><span className="jp-day num">{jDay(a.offset)}</span><span className={'jp-ty t-' + a.type}>{JTYPE[a.type][0]}</span>{a.title}</span><span className="pill">{JTYPE[a.type][1]}</span></div>)}
      {inf.length > 0 && <><h4>Pour information <span className="faint">({inf.length})</span></h4>
        {inf.map(a => <div key={a.id} className="adm-row faint"><span className="row" style={{ gap: 8 }}><span className="jp-day num">{jDay(a.offset)}</span>{a.title}</span><span>{JACTOR[a.owner]}</span></div>)}</>}
    </div>
  );
}
