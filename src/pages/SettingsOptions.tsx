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
      <div className="card-h"><div><h3>Objectifs d’entreprise</h3><p className="faint" style={{ margin: 0 }}>Les priorités de l’année, pour le groupe ou par pays. En option, chaque objectif peut y être rattaché : Vela propose le rattachement d’après l’intitulé et le CEO voit l’avancement de chaque priorité dans son reporting.</p></div></div>
      <label className="check"><input type="checkbox" checked={c.on} onChange={e => { set({ on: e.target.checked }); act.toast(e.target.checked ? 'Objectifs reliés activés' : 'Objectifs reliés désactivés'); }} /><span>Relier les objectifs aux priorités de l’entreprise</span></label>
      <>
        <h4>Priorités de l’année</h4>
        <p className="faint" style={{ margin: 0 }}>Chaque priorité vaut pour tout le groupe ou pour un pays. Les collaborateurs ne les voient pas par défaut : ils les affichent d’un bouton ou en les demandant à Vela, pour leur pays ou pour le groupe.</p>
        <div className="col" style={{ gap: 6 }}>{c.goals.map((g, i) => (
          <div key={g.id} className="row goal-ed" style={{ gap: 6 }}>
            <input className="input" style={{ flex: 1, minWidth: 180 }} value={g.title} aria-label="Priorité" onChange={e => set({ goals: c.goals.map((x, j) => j === i ? { ...x, title: e.target.value } : x) })} />
            <select className="input" style={{ width: 'auto' }} value={g.scope ?? 'global'} aria-label="Périmètre" onChange={e => set({ goals: c.goals.map((x, j) => j === i ? { ...x, scope: e.target.value as 'global' | 'FR' | 'UK' } : x) })}><option value="global">Groupe</option><option value="FR">France</option><option value="UK">Royaume-Uni</option></select>
            <button className="btn ghost sm" aria-label="Retirer la priorité" onClick={() => set({ goals: c.goals.filter((_, j) => j !== i) })}>✕</button>
          </div>))}</div>
        <div className="row" style={{ gap: 6 }}>
          <input className="input" style={{ flex: 1 }} value={nt} onChange={e => setNt(e.target.value)} placeholder="Nouvelle priorité, par exemple « Réduire le turnover de 20 % »" />
          <button className="btn sm" disabled={!nt.trim()} onClick={() => { set({ goals: [...c.goals, { id: 'g-' + Date.now(), title: nt.trim(), scope: 'global' }] }); setNt(''); }}>Ajouter</button>
        </div>
      </>
    </div>
  );
}

/** Objectifs d'équipe en cascade, visibilité, profil public et organigramme des objectifs. */
export function ObjCascadeSettings() {
  const { s, act } = useStore();
  const c = s.config.objCascade;
  const set = (patch: Partial<typeof c>, msg?: string) => { act.setConfig({ objCascade: { ...c, ...patch } }); if (msg) act.toast(msg); };
  const box = (k: 'on' | 'publicAllowed' | 'onProfile' | 'orgView' | 'hrSeesPrivate', label: string, hint: string, on: string, off: string, disabled = false) => (
    <label className={'check' + (disabled ? ' off' : '')} data-opt={k}><input type="checkbox" checked={c[k] && !disabled} disabled={disabled} onChange={e => set({ [k]: e.target.checked } as Partial<typeof c>, e.target.checked ? on : off)} /><span>{label}<small className="faint">{hint}</small></span></label>
  );
  return (
    <div className="card col" data-testid="obj-cascade">
      <div className="card-h"><div><h3>Objectifs d’équipe, cascade et visibilité</h3><p className="faint" style={{ margin: 0 }}>Chaque manager crée les objectifs de son équipe et les rattache à ceux de son propre manager ; les objectifs individuels se rattachent à leur tour aux objectifs de l’équipe.</p></div></div>
      {box('on', 'Objectifs d’équipe en cascade', 'Les managers créent des objectifs d’équipe rattachés à ceux de leur manager. Désactivé : seuls les objectifs individuels existent.', 'Cascade des objectifs activée', 'Cascade des objectifs désactivée')}
      {box('publicAllowed', 'Autoriser les objectifs publics', 'Public : toute l’entreprise le voit. Privé : seuls le collaborateur et son manager. Désactivé : tous les objectifs sont privés.', 'Objectifs publics autorisés', 'Tous les objectifs sont désormais privés')}
      {c.publicAllowed && <Field label="Visibilité par défaut d’un nouvel objectif"><div className="seg" role="group" aria-label="Visibilité par défaut" style={{ marginTop: 0 }}><button className={c.defaultVis === 'prive' ? 'on' : ''} onClick={() => set({ defaultVis: 'prive' })}>Privé</button><button className={c.defaultVis === 'public' ? 'on' : ''} onClick={() => set({ defaultVis: 'public' })}>Public</button></div></Field>}
      {box('onProfile', 'Afficher les objectifs publics sur le profil public', 'Visible par toute l’entreprise sur la fiche publique du collaborateur.', 'Objectifs publics affichés sur le profil public', 'Objectifs retirés du profil public', !c.publicAllowed)}
      {box('orgView', 'Organigramme des objectifs', 'Ajoute une vue « Objectifs » sur la page Organigramme : chaque équipe avec ses objectifs et leur rattachement.', 'Organigramme des objectifs activé', 'Organigramme des objectifs désactivé', !c.on)}
      {box('hrSeesPrivate', 'Les RH voient aussi les objectifs privés', 'DRH, HRBP et Admin HRIS sur leur périmètre, pour préparer les revues et la calibration.', 'Les RH voient les objectifs privés', 'Objectifs privés réservés au collaborateur et à son manager')}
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
