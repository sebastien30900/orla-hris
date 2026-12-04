// Administration : options issues de la veille produit (objectifs reliés, relance des validations bloquées).
import React, { useState } from 'react';
import { useStore } from '../store';
import { Field } from '../ui';

/** Objectifs reliés aux priorités de l'entreprise : activation et liste des priorités. */
export function ObjLinkSettings() {
  const { s, act } = useStore();
  const c = s.config.objLink;
  const [nt, setNt] = useState('');
  const set = (patch: Partial<typeof c>) => act.setConfig({ objLink: { ...c, ...patch } });
  return (
    <div className="card col">
      <div className="card-h"><div><h3>Objectifs reliés aux priorités</h3><p className="faint" style={{ margin: 0 }}>Optionnel. Chaque objectif individuel peut être rattaché à une priorité de l’entreprise ; Vela propose le rattachement d’après l’intitulé et le CEO voit l’avancement de chaque priorité dans son reporting.</p></div></div>
      <label className="check"><input type="checkbox" checked={c.on} onChange={e => { set({ on: e.target.checked }); act.toast(e.target.checked ? 'Objectifs reliés activés' : 'Objectifs reliés désactivés'); }} /><span>Relier les objectifs aux priorités de l’entreprise</span></label>
      {c.on && <>
        <h4>Priorités de l’année</h4>
        <div className="col" style={{ gap: 6 }}>{c.goals.map((g, i) => (
          <div key={g.id} className="row" style={{ gap: 6 }}>
            <input className="input" style={{ flex: 1 }} value={g.title} aria-label="Priorité" onChange={e => set({ goals: c.goals.map((x, j) => j === i ? { ...x, title: e.target.value } : x) })} />
            <button className="btn ghost sm" aria-label="Retirer la priorité" onClick={() => set({ goals: c.goals.filter((_, j) => j !== i) })}>✕</button>
          </div>))}</div>
        <div className="row" style={{ gap: 6 }}>
          <input className="input" style={{ flex: 1 }} value={nt} onChange={e => setNt(e.target.value)} placeholder="Nouvelle priorité, par exemple « Réduire le turnover de 20 % »" />
          <button className="btn sm" disabled={!nt.trim()} onClick={() => { set({ goals: [...c.goals, { id: 'g-' + Date.now(), title: nt.trim() }] }); setNt(''); }}>Ajouter</button>
        </div>
      </>}
    </div>
  );
}

/** Relance des validations bloquées : activation et délai. */
export function StaleSettings() {
  const { s, act } = useStore();
  const c = s.config.staleApprovals;
  const set = (patch: Partial<typeof c>) => act.setConfig({ staleApprovals: { ...c, ...patch } });
  return (
    <div className="card col">
      <div className="card-h"><div><h3>Relance des validations bloquées</h3><p className="faint" style={{ margin: 0 }}>Optionnel. Quand une validation (position, absence, formation) attend depuis trop longtemps, Vela la signale aux HRBP et à la DRH dans « À faire » et propose de relancer l’approbateur ou de confier la décision à son N+2.</p></div></div>
      <label className="check"><input type="checkbox" checked={c.on} onChange={e => { set({ on: e.target.checked }); act.toast(e.target.checked ? 'Relances activées' : 'Relances désactivées'); }} /><span>Signaler les validations bloquées</span></label>
      {c.on && <Field label="Délai avant alerte" hint="Nombre de jours calendaires depuis la demande.">
        <span className="row" style={{ gap: 8 }}><input className="input num" style={{ width: 90 }} type="number" min={1} max={30} value={c.days} onChange={e => set({ days: Math.max(1, Math.min(30, Number(e.target.value) || 1)) })} /><span>jours</span></span>
      </Field>}
    </div>
  );
}
