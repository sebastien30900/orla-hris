// Profil public : ce que toute l'entreprise voit d'une personne hors de son périmètre.
// Rattachement dans l'organigramme (navigable par les photos), ancienneté, et une partie que le collaborateur enrichit lui-même.
import { BadgeShelf, openKudo } from './Recognition';
import React, { useState } from 'react';
import { useStore } from '../store';
import { Avatar } from '../ui';
import { fmtDate, diffDays } from '../util';
import { Mini } from '../team';
import { orgPeople } from '../OrgChart';
import { publicOf, hireOf, Pub } from '../profile';
import { LANG } from '../i18n';
import { PublicGoals } from '../teamGoals';

/** Carte « Profil public », modifiable par la personne elle-même. */
export function PubCard({ p, editable }: { p: Mini; editable: boolean }) {
  const { s, act } = useStore();
  const pub = publicOf(p, s);
  const [d, setD] = useState<Pub | null>(null);
  if (d) {
    const up = (patch: Partial<Pub>) => setD({ ...d, ...patch });
    return (
      <div className="col pub-ed" style={{ gap: 10 }}>
        <div className="field"><label>À propos</label><textarea className="input" rows={3} value={d.about} onChange={e => up({ about: e.target.value })} /></div>
        <div className="field"><label>Avant Orféo</label>
          {d.before.map((b, i) => <div key={i} className="row pub-exp" style={{ gap: 6 }}>
            <input className="input" value={b.role} aria-label="Poste" onChange={e => up({ before: d.before.map((x, j) => j === i ? { ...x, role: e.target.value } : x) })} />
            <input className="input" value={b.company} aria-label="Entreprise" onChange={e => up({ before: d.before.map((x, j) => j === i ? { ...x, company: e.target.value } : x) })} />
            <input className="input" value={b.years} aria-label="Années" style={{ maxWidth: 120 }} onChange={e => up({ before: d.before.map((x, j) => j === i ? { ...x, years: e.target.value } : x) })} />
            <button className="btn ghost sm" aria-label="Retirer" onClick={() => up({ before: d.before.filter((_, j) => j !== i) })}>✕</button>
          </div>)}
          <button className="btn sm" onClick={() => up({ before: [...d.before, { role: '', company: '', years: '' }] })}>+ Ajouter une expérience</button>
        </div>
        <div className="field"><label>Compétences, séparées par des virgules</label><input className="input" value={d.skills.join(', ')} onChange={e => up({ skills: e.target.value.split(',').map(x => x.trim()).filter(Boolean) })} /></div>
        <div className="field"><label>Langues</label><input className="input" value={d.languages} onChange={e => up({ languages: e.target.value })} /></div>
        <div className="field"><label>Centres d’intérêt</label><input className="input" value={d.interests} onChange={e => up({ interests: e.target.value })} /></div>
        <div className="field"><label>Je peux aider sur</label><input className="input" value={d.help} onChange={e => up({ help: e.target.value })} /></div>
        <div className="row" style={{ gap: 6, justifyContent: 'flex-end' }}><button className="btn ghost sm" onClick={() => setD(null)}>Annuler</button><button className="btn primary sm" onClick={() => { act.setPub(p.id, d); setD(null); act.toast('Profil public mis à jour'); }}>Enregistrer</button></div>
      </div>
    );
  }
  return (
    <div className="col pub" style={{ gap: 12 }}>
      <p style={{ margin: 0 }}>{pub.about}</p>
      <div><h4>Avant Orféo</h4>{pub.before.length ? <ul className="pub-l">{pub.before.map((b, i) => <li key={i}><b>{b.role}</b><span className="faint">{b.company}{b.years ? ' · ' + (LANG === 'en' ? b.years.replace(/ à /g, ' to ') : b.years) : ''}</span></li>)}</ul> : <p className="faint">Non renseigné.</p>}</div>
      <div><h4>Compétences</h4><div className="chips">{pub.skills.map(x => <span key={x} className="chip on">{x}</span>)}</div></div>
      <div className="pub-kv"><span><small className="faint">Langues</small>{pub.languages}</span><span><small className="faint">Centres d’intérêt</small>{pub.interests}</span></div>
      <p className="faint" style={{ margin: 0 }}>{pub.help}</p>
      {editable && <div><button className="btn sm" onClick={() => setD(pub)}>✎ Modifier mon profil public</button> <span className="faint">Visible par toute l’entreprise. Tu peux aussi le dicter à Orla.</span></div>}
    </div>
  );
}

/** Rattachement : chaîne managériale, manager, collègues directs et équipe. Chaque photo ouvre un profil. */
export function OrgPlace({ p }: { p: Mini }) {
  const { s, act } = useStore();
  const all = orgPeople(s).filter(x => !(x.exitDate && x.exitDate < s.today));
  const chain: Mini[] = []; let m = all.find(x => x.id === p.managerId);
  for (let i = 0; m && i < 8; i++) { chain.unshift(m); m = all.find(x => x.id === m!.managerId); }
  const mgr = chain[chain.length - 1];
  const peers = mgr ? all.filter(x => x.managerId === mgr.id && x.id !== p.id) : [];
  const team = all.filter(x => x.managerId === p.id);
  const Mini_ = ({ x, me }: { x: Mini; me?: boolean }) => <span className={'op-p' + (me ? ' me' : '')}><Avatar name={x.name} hue={x.hue} size="sm" /><span><b>{x.name}</b><small className="faint">{x.title}</small></span></span>;
  return (
    <div className="col op" style={{ gap: 10 }}>
      {chain.length > 1 && <div className="op-chain faint">{chain.slice(0, -1).map((c, i) => <React.Fragment key={c.id}>{i > 0 && ' › '}<button className="link sm" onClick={() => act.go('profil', c.id)}>{c.name}</button></React.Fragment>)}</div>}
      {mgr && <div><small className="faint">Manager</small><Mini_ x={mgr} /></div>}
      <div className="op-me"><Mini_ x={p} me /></div>
      {peers.length > 0 && <div><small className="faint">Dans la même équipe ({peers.length})</small><div className="op-row">{peers.slice(0, 8).map(x => <Avatar key={x.id} name={x.name} hue={x.hue} size="sm" />)}{peers.length > 8 && <span className="faint">+{peers.length - 8}</span>}</div></div>}
      {team.length > 0 && <div><small className="faint">Son équipe ({team.length})</small><div className="op-row">{team.slice(0, 8).map(x => <Avatar key={x.id} name={x.name} hue={x.hue} size="sm" />)}{team.length > 8 && <span className="faint">+{team.length - 8}</span>}</div></div>}
      <div><button className="btn sm" onClick={() => act.go(['collab', 'recruteur', 'journeh'].includes(s.role) ? 'orga' : 'positions', p.id)}>▦ Voir dans l’organigramme</button></div>
    </div>
  );
}

/** Page vue par quelqu'un hors du périmètre de la personne. */
export function PublicProfile({ p, back, backL }: { p: Mini; back: () => void; backL: string }) {
  const { s } = useStore();
  const mgr = orgPeople(s).find(x => x.id === p.managerId);
  const hire = hireOf(p);
  const ten = diffDays(s.today, hire);
  const y = Math.floor(ten / 365.25), mo = Math.floor((ten % 365.25) / 30.44);
  const en = LANG === 'en';
  const tenTxt = ten < 0 ? (en ? `starts in ${-ten} days` : `arrive dans ${-ten} jours`) : en ? [y ? `${y} year${y > 1 ? 's' : ''}` : '', mo || !y ? `${mo} month${mo > 1 ? 's' : ''}` : ''].filter(Boolean).join(' and ') : [y ? `${y} an${y > 1 ? 's' : ''}` : '', mo || !y ? `${mo} mois` : ''].filter(Boolean).join(' et ');
  return (
    <>
      <button className="btn ghost sm" onClick={back} style={{ marginBottom: 10 }}>← {backL}</button>
      <div className="card pf-h">
        <Avatar name={p.name} hue={p.hue} size="xl" pid={null} />
        <div className="pf-id">
          <div className="eyebrow">Profil public</div>
          <h1>{p.name}</h1>
          <div className="muted">{p.title} · {p.dept} · {p.location}</div>
          <div className="pf-meta">
            {mgr && <span>Manager : {mgr.name}</span>}
            <span>Chez Orféo depuis le {fmtDate(hire)} ({tenTxt})</span>
            <span>{p.id}@orfeo.io</span>
          </div>
        </div>
      </div>
      <div className="pf-grid pub-grid">
        <section className="card portlet"><div className="portlet-h"><h3><span className="portlet-i" aria-hidden="true">◉</span>À propos</h3></div><div className="portlet-b"><PubCard p={p} editable={false} /></div></section>
        <section className="card portlet"><div className="portlet-h"><h3><span className="portlet-i" aria-hidden="true">▦</span>Dans l’organigramme</h3></div><div className="portlet-b"><OrgPlace p={p} /></div></section>
        {s.config.gamif.badges.on && <section className="card portlet"><div className="portlet-h"><h3><span className="portlet-i" aria-hidden="true">✦</span>Badges de compétence</h3></div><div className="portlet-b"><BadgeShelf who={p.id} /><button className="btn sm" style={{ marginTop: 10 }} onClick={() => openKudo(p.id)}>Envoyer un kudo</button></div></section>}
        <PublicGoals p={p} />
      </div>
      <p className="faint" style={{ marginTop: 12 }}>Tu vois le profil public, car {p.name.split(' ')[0]} n’est pas dans ton périmètre. Les informations RH restent visibles par son manager et les RH.</p>
    </>
  );
}
