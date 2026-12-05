import React, { useState } from 'react';
import { useStore } from '../store';
import { PEOPLE, personById } from '../data';
import { Avatar, Modal, Field, Empty } from '../ui';
import { fmtDate, diffDays, addDays } from '../util';
import { mgrOnbTasks } from '../onboard';

export function ManagerTeam({ embedded }: { embedded?: boolean } = {}) {
  const { s, act } = useStore();
  const o = s.onboarding;
  const team = PEOPLE.filter(p => p.managerId === 'marc');
  const [evOpen, setEvOpen] = useState(false);
  const showOnb = o && o.sent.manager;
  const tasks = mgrOnbTasks(s);
  if (embedded) return o && showOnb ? (
    <div className="grid2">
      <div>
        <div className="progress" style={{ marginBottom: 8 }}><i style={{ width: `${(o.checklist.filter(c => c.done).length / o.checklist.length) * 100}%` }} /></div>
        {o.checklist.map((c, i) => (
          <label key={i} className={'check' + (c.done ? ' done' : '')}>
            <input type="checkbox" checked={c.done} onChange={() => act.updateOnb({ checklist: o.checklist.map((x, j) => j === i ? { ...x, done: !x.done } : x) })} />
            <span>{c.label}{(() => { const k = tasks.find(x => x.title === c.label); return k ? <small className={'faint' + (k.late ? ' late-t' : '')} style={{ display: 'block' }} data-testid="onb-due">{k.done ? `Fait` : k.late ? `En retard, prévu le ${fmtDate(k.due, { short: true })}` : `Avant le ${fmtDate(k.due, { short: true })}`}</small> : null; })()}</span>
            {/accueil/i.test(c.label) && <button className="btn sm" style={{ marginLeft: 'auto' }} onClick={e => { e.preventDefault(); setEvOpen(true); }}>Créer l’événement</button>}
          </label>
        ))}
      </div>
      <div>
        <div className="card-h" style={{ marginBottom: 6 }}><b>Événements d’accueil</b><button className="btn sm" onClick={() => setEvOpen(true)}>Nouvel événement</button></div>
        {o.events.length === 0 ? <p className="faint">Aucun événement pour l’instant. Exemple : un petit-déjeuner d’accueil le premier jour.</p> :
          o.events.map(e => <div key={e.id} className="row" style={{ justifyContent: 'space-between', borderTop: '1px solid var(--line)', padding: '8px 0' }}><div><b>{e.title}</b><div className="faint">{fmtDate(e.date, { day: true })} à {e.time} · {e.place}</div></div><span className="faint">{e.invitees.length} invités</span></div>)}
      </div>
      {evOpen && <EventModal start={o.startDate} onClose={() => setEvOpen(false)} />}
    </div>
  ) : null;
  return (
    <>
      <div className="page-h"><div><div className="eyebrow">Espace manager</div><h1>Mon équipe et arrivées</h1></div></div>
      <div className="grid-side">
        <div className="stack">
          {!o && <Empty>Aucune arrivée prévue dans ton équipe.</Empty>}
          {o && !showOnb && <div className="card"><h3>Arrivée de Leïla Karimi le {fmtDate(o.startDate)}</h3><p className="muted" style={{ marginTop: 6 }}>Tes consignes et ta checklist d’accueil arriveront le {fmtDate(addDays(o.startDate, -s.config.managerBriefDaysBefore))}, un mois avant son arrivée.</p></div>}
          {o && showOnb && (
            <>
              <div className="card">
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <div className="row"><Avatar name="Leïla Karimi" hue={12} size="lg" /><div><h2>Leïla Karimi</h2><div className="faint">Product project manager · arrive le {fmtDate(o.startDate, { day: true })}</div></div></div>
                  <span className="pill warn">{diffDays(o.startDate, s.today) > 0 ? `J-${diffDays(o.startDate, s.today)}` : 'Arrivée'}</span>
                </div>
              </div>
              <div className="card">
                <div className="card-h"><h3>Ma checklist d’accueil</h3><span className="faint">{o.checklist.filter(c => c.done).length}/{o.checklist.length} faites</span></div>
                <div className="progress" style={{ marginBottom: 8 }}><i style={{ width: `${(o.checklist.filter(c => c.done).length / o.checklist.length) * 100}%` }} /></div>
                {o.checklist.map((c, i) => (
                  <label key={i} className={'check' + (c.done ? ' done' : '')}>
                    <input type="checkbox" checked={c.done} onChange={() => act.updateOnb({ checklist: o.checklist.map((x, j) => j === i ? { ...x, done: !x.done } : x) })} />
                    <span>{c.label}</span>
                    {/accueil/i.test(c.label) && <button className="btn sm" style={{ marginLeft: 'auto' }} onClick={e => { e.preventDefault(); setEvOpen(true); }}>Créer l’événement</button>}
                  </label>
                ))}
              </div>
              <div className="card">
                <div className="card-h"><h3>Événements d’accueil</h3><button className="btn sm" onClick={() => setEvOpen(true)}>Nouvel événement</button></div>
                {o.events.length === 0 ? <p className="faint">Aucun événement pour l’instant. Exemple : un petit-déjeuner d’accueil le premier jour.</p> :
                  o.events.map(e => <div key={e.id} className="row" style={{ justifyContent: 'space-between', borderTop: '1px solid var(--line)', padding: '8px 0' }}><div><b>{e.title}</b><div className="faint">{fmtDate(e.date, { day: true })} à {e.time} · {e.place}</div></div><span className="faint">{e.invitees.length} invités</span></div>)}
              </div>
            </>
          )}
        </div>
        <div className="card">
          <h3 style={{ marginBottom: 10 }}>Mon équipe ({team.length + (o?.employeeId ? 1 : 0)})</h3>
          <div className="col">
            {team.map(p => <div key={p.id} className="row"><Avatar name={p.name} hue={p.hue} size="sm" /><div><b>{p.name}</b><div className="faint">{p.title}</div></div></div>)}
            {o?.employeeId && <div className="row"><Avatar name="Leïla Karimi" hue={12} size="sm" /><div><b>Leïla Karimi</b><div className="faint">Product project manager · {s.today < o.startDate ? 'préboarding' : 'nouvelle arrivante'}</div></div></div>}
          </div>
        </div>
      </div>
      {evOpen && o && <EventModal start={o.startDate} onClose={() => setEvOpen(false)} />}
    </>
  );
}

function EventModal({ start, onClose }: { start: string; onClose: () => void }) {
  const { act } = useStore();
  const [title, setTitle] = useState('Petit-déjeuner d’accueil de Leïla');
  const [date, setDate] = useState(start);
  const [time, setTime] = useState('09:00');
  const [place, setPlace] = useState('Lyon, cafétéria du 3e étage');
  const team = ['lea', 'hugo', 'sami', 'ines', 'journeh'];
  const [inv, setInv] = useState<string[]>(team);
  return (
    <Modal title="Créer un événement d’accueil" onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Annuler</button><button className="btn primary" onClick={() => { act.addEvent({ title, date, time, place, invitees: inv }); onClose(); }}>Créer et inviter</button></>}>
      <Field label="Titre"><input className="input" value={title} onChange={e => setTitle(e.target.value)} /></Field>
      <div className="grid2"><Field label="Date"><input className="input" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field><Field label="Heure"><input className="input" type="time" value={time} onChange={e => setTime(e.target.value)} /></Field></div>
      <Field label="Lieu"><input className="input" value={place} onChange={e => setPlace(e.target.value)} /></Field>
      <Field label="Invités" hint="Orla propose l’équipe, la HRBP et la nouvelle arrivante.">
        <div className="row">{team.map(id => { const n = id === 'journeh' ? 'Leïla Karimi' : personById(id)!.name; const on = inv.includes(id); return <button key={id} className={'chip'} style={on ? { borderColor: 'var(--accent)', color: 'var(--ink)', background: 'var(--accent-soft)' } : {}} onClick={() => setInv(on ? inv.filter(x => x !== id) : [...inv, id])}>{on ? '✓ ' : ''}{n}</button>; })}</div>
      </Field>
    </Modal>
  );
}
