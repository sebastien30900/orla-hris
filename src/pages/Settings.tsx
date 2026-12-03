import React, { useState } from 'react';
import { useStore } from '../store';
import { SUBREASONS, GRADES } from '../data';
import { Field } from '../ui';

export function Settings() {
  const { s, act } = useStore();
  const c = s.config;
  const [tab, setTab] = useState('val');
  const [newItem, setNewItem] = useState('');
  const [newField, setNewField] = useState({ label: '', type: 'texte' as const as 'texte' | 'note' | 'nombre' | 'liste' });
  const num = (k: 'welcomeDelayDays' | 'infoRequestDaysBefore' | 'managerBriefDaysBefore' | 'itListDaysBefore' | 'surveyDaysAfter', label: string, hint: string) => (
    <Field label={label} hint={hint}><input className="input num" type="number" min={0} value={c[k]} onChange={e => act.setConfig({ [k]: Number(e.target.value) } as any)} /></Field>
  );
  return (
    <>
      <div className="page-h"><div><div className="eyebrow">Administration</div><h1>Paramétrage</h1><p className="muted">Tout se règle ici en quelques clics, ou à la voix : « Vela, envoie le mail de bienvenue 2 jours après l’embauche ».</p></div></div>
      <div className="tabs">
        {[['val', 'Validation des positions'], ['onb', 'Parcours d’onboarding'], ['rec', 'Recrutement'], ['ref', 'Référentiels'], ['notif', 'Notifications']].map(([k, l]) => <button key={k} className={'tab' + (tab === k ? ' active' : '')} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {tab === 'val' && (
        <div className="card col" style={{ maxWidth: 560 }}>
          <h3>Circuit de validation des positions</h3>
          <p className="muted">Étape 1 : la DRH valide toutes les créations de position. Étape 2 : le CEO valide seulement à partir d’un certain grade.</p>
          <Field label="Validation CEO requise à partir du grade"><select className="input" value={c.ceoGradeThreshold} onChange={e => act.setConfig({ ceoGradeThreshold: e.target.value })}>{GRADES.map(g => <option key={g.code} value={g.code}>{g.label}</option>)}</select></Field>
        </div>
      )}
      {tab === 'onb' && (
        <div className="grid2">
          <div className="card col">
            <h3>Délais des étapes automatiques</h3>
            {num('welcomeDelayDays', 'Mail de bienvenue (jours après l’embauche)', 'Invite à signer la promesse d’embauche.')}
            {num('infoRequestDaysBefore', 'Demande d’informations (jours avant l’arrivée)', 'Immédiate si l’arrivée est plus proche.')}
            {num('managerBriefDaysBefore', 'Consignes au manager (jours avant l’arrivée)', '')}
            {num('itListDaysBefore', 'Liste IT et workplace (jours avant l’arrivée)', '')}
            {num('surveyDaysAfter', 'Questionnaire (jours après l’arrivée)', '')}
          </div>
          <div className="stack">
            <div className="card col">
              <h3>Checklist du manager</h3>
              {c.managerChecklist.map((it, i) => <div key={i} className="row" style={{ justifyContent: 'space-between', borderBottom: '1px solid var(--line)', paddingBottom: 6 }}><span>{it}</span><button className="btn ghost sm" onClick={() => act.setConfig({ managerChecklist: c.managerChecklist.filter((_, j) => j !== i) })} aria-label="Retirer">✕</button></div>)}
              <div className="row"><input className="input" style={{ flex: 1 }} value={newItem} onChange={e => setNewItem(e.target.value)} placeholder="Nouvelle action" /><button className="btn sm" disabled={!newItem} onClick={() => { act.setConfig({ managerChecklist: [...c.managerChecklist, newItem] }); setNewItem(''); }}>Ajouter</button></div>
            </div>
            <div className="card col">
              <h3>Questionnaire à 1 mois</h3>
              {c.surveyQuestions.map((q, i) => <div key={i} className="row" style={{ justifyContent: 'space-between' }}><span>{i + 1}. {q.q}</span><span className="pill">{q.type === 'note' ? 'Note 1 à 5' : q.type === 'choix' ? 'Choix' : 'Texte'}</span></div>)}
            </div>
          </div>
        </div>
      )}
      {tab === 'rec' && (
        <div className="grid2">
          <div className="card col">
            <h3>Fiche d’entretien</h3>
            {c.interviewFields.map((f, i) => <div key={f.id} className="row" style={{ justifyContent: 'space-between', borderBottom: '1px solid var(--line)', paddingBottom: 6 }}><span>{f.label}</span><span className="row"><span className="pill">{f.type}</span><button className="btn ghost sm" onClick={() => act.setConfig({ interviewFields: c.interviewFields.filter((_, j) => j !== i) })} aria-label="Retirer">✕</button></span></div>)}
            <div className="row">
              <input className="input" style={{ flex: 1, minWidth: 140 }} value={newField.label} onChange={e => setNewField({ ...newField, label: e.target.value })} placeholder="Ex. Disponibilité" />
              <select className="input" style={{ width: 110 }} value={newField.type} onChange={e => setNewField({ ...newField, type: e.target.value as any })}><option value="texte">Texte</option><option value="note">Note</option><option value="nombre">Nombre</option></select>
              <button className="btn sm" disabled={!newField.label} onClick={() => { act.setConfig({ interviewFields: [...c.interviewFields, { id: 'f' + Date.now(), ...newField }] }); setNewField({ label: '', type: 'texte' }); }}>Ajouter</button>
            </div>
          </div>
          <div className="card col">
            <h3>Modèle d’annonce Orféo</h3>
            <Field label="Présentation de l’entreprise"><textarea className="input" rows={4} value={c.adTemplate.intro} onChange={e => act.setConfig({ adTemplate: { ...c.adTemplate, intro: e.target.value } })} /></Field>
            <Field label="Avantages"><textarea className="input" rows={4} value={c.adTemplate.perks.join('\n')} onChange={e => act.setConfig({ adTemplate: { ...c.adTemplate, perks: e.target.value.split('\n') } })} /></Field>
            <p className="faint">Commun à toutes les offres. Chaque annonce y ajoute la fiche de poste de la position.</p>
          </div>
        </div>
      )}
      {tab === 'ref' && (
        <div className="grid2">
          <div className="card col"><h3>Sous-motifs d’événement</h3>{SUBREASONS.map(x => <span key={x}>{x}</span>)}<p className="faint">Référentiel propre à Orféo, utilisé sur les événements Hire, mobilité et départ.</p></div>
          <div className="card col"><h3>Champs personnalisés</h3><p className="muted">Prochain lot : ajout de champs (liste, nombre, texte libre) affichés selon le pays, la division ou le département, et structure organisationnelle modifiable.</p></div>
        </div>
      )}
      {tab === 'notif' && (
        <div className="card col">
          <label className="check"><input type="checkbox" checked={c.birthdayNotif} onChange={e => act.setConfig({ birthdayNotif: e.target.checked })} /><span>Notifier les managers 1 jour ouvré avant l’anniversaire (naissance et ancienneté) d’un membre de leur équipe</span></label>
        </div>
      )}
    </>
  );
}
