import React, { useState } from 'react';
import { useStore } from '../store';
import { PEOPLE, personById } from '../data';
import { Avatar } from '../ui';

const MODULES = ['Core HR', 'Données perso', 'Rémunération', 'Recrutement', 'Onboarding', 'Formation', 'Performance', 'Reporting', 'Paramétrage'];
type Lvl = 'E' | 'L' | '-' | 'S';
const ROLES: { name: string; who: string; scope: string; rights: Lvl[] }[] = [
  { name: 'RH', who: 'Camille Laurent', scope: 'Toute l’entreprise', rights: ['E', 'E', 'E', 'E', 'E', 'E', 'E', 'E', 'E'] },
  { name: 'DRH', who: 'Hélène Marchal', scope: 'Toute l’entreprise', rights: ['E', 'E', 'E', 'L', 'L', 'L', 'E', 'E', 'E'] },
  { name: 'HRBP', who: 'Inès Haddad', scope: 'Hiérarchie de POS-0112 Head of Product', rights: ['E', 'L', 'S', 'L', 'E', 'L', 'E', 'L', '-'] },
  { name: 'Responsable recrutement', who: 'Camille Laurent', scope: 'Toute l’entreprise', rights: ['L', '-', 'L', 'E', 'E', '-', '-', 'L', '-'] },
  { name: 'Chargé de recrutement', who: 'Lucie Garnier', scope: 'Ses annonces uniquement', rights: ['-', '-', '-', 'E', '-', '-', '-', '-', '-'] },
  { name: 'Admin learning', who: 'Inès Haddad, en plus de HRBP', scope: 'Catalogue de formation de toute l’entreprise', rights: ['L', '-', '-', '-', 'L', 'E', '-', 'L', '-'] },
  { name: 'CEO', who: 'Thomas Bernard', scope: 'Toute l’entreprise, via les tableaux de bord', rights: ['L', '-', 'L', 'L', 'L', 'L', 'L', 'E', '-'] },
  { name: 'Manager', who: 'Tous les managers', scope: 'Son équipe directe et indirecte (N-n)', rights: ['L', '-', 'S', 'L', 'E', 'L', 'E', 'L', '-'] },
  { name: 'Collaborateur', who: 'Tout le monde', scope: 'Lui-même', rights: ['L', 'E', 'L', '-', 'L', 'L', 'L', '-', '-'] },
];
const LVL: Record<Lvl, [string, string]> = { E: ['Écriture', 'good'], L: ['Lecture', 'info'], S: ['Avec exceptions', 'warn'], '-': ['Aucun', ''] };

export function Access() {
  const { s, act } = useStore();
  const [mgr, setMgr] = useState('thomas');
  const below = (id: string, depth = 1): { id: string; depth: number }[] => PEOPLE.filter(p => p.managerId === id).flatMap(p => [{ id: p.id, depth }, ...below(p.id, depth + 1)]);
  const list = below(mgr);
  const withJ = (mgr === 'marc' || mgr === 'thomas') && s.onboarding?.employeeId;
  const maxDepth = list.reduce((m, x) => Math.max(m, x.depth), 0);
  return (
    <>
      <div className="page-h"><div><button className="btn ghost sm" onClick={() => act.go('parametrage')} style={{ marginBottom: 6 }}>← Administration</button><div className="eyebrow">Administration</div><h1>Rôles et accès</h1><p className="muted">Trois couches : périmètre par données organisationnelles, périmètre par hiérarchie, puis exceptions par personne et par module.</p></div></div>
      <div className="card scroll-x" style={{ marginBottom: 16 }}>
        <div className="card-h"><h3>Rôles</h3><span className="faint">Un rôle = des modules et un périmètre</span></div>
        <table className="t">
          <thead><tr><th>Rôle</th><th>Périmètre</th>{MODULES.map(m => <th key={m}>{m}</th>)}</tr></thead>
          <tbody>{ROLES.map(r => <tr key={r.name}><td><b>{r.name}</b><div className="faint">{r.who}</div></td><td className="faint" style={{ minWidth: 160 }}>{r.scope}</td>{r.rights.map((x, i) => <td key={i}><span className={'pill ' + LVL[x][1]}>{LVL[x][0]}</span></td>)}</tr>)}</tbody>
        </table>
      </div>
      <div className="grid2">
        <div className="card col">
          <h3>Périmètre par hiérarchie</h3>
          <p className="muted">Inès Haddad (HRBP) est rattachée à la position <b>POS-0112 Head of Product</b>, pas à une personne. Elle voit toute la ligne en dessous, et son périmètre suit automatiquement les arrivées, départs et réorganisations.</p>
          <div className="orgbox scope row" style={{ gap: 8 }}><Avatar name="Marc Dubois" hue={190} size="sm" /><div><b>POS-0112 Head of Product</b><div className="faint">Marc Dubois · point d’ancrage du périmètre</div></div></div>
          <div className="org-children">
            {PEOPLE.filter(p => p.managerId === 'marc').map(p => <div key={p.id} className="orgbox row" style={{ gap: 8 }}><Avatar name={p.name} hue={p.hue} size="sm" /><div><b>{p.name}</b><div className="faint">{p.title}</div></div></div>)}
            {s.positions.filter(p => p.managerId === 'marc' && !['pos-002', 'pos-003', 'pos-004'].includes(p.id)).map(p => <div key={p.id} className="orgbox" style={{ borderStyle: p.holderId ? 'solid' : 'dashed' }}><b>{p.holderId === 'emp-journeh' ? 'Leïla Karimi' : 'Position vacante'}</b><div className="faint">{p.code} {p.title} · ajoutée automatiquement</div></div>)}
          </div>
          <div className="divider" />
          <h4>Exceptions</h4>
          <table className="t"><tbody>
            <tr><td>Inès Haddad</td><td>Rémunération</td><td><span className="pill bad">Retiré</span></td><td className="faint">Comité de direction exclu</td></tr>
            <tr><td>Lucie Garnier</td><td>Recrutement, prétentions salariales</td><td><span className="pill bad">Masqué</span></td><td className="faint">Rôle chargé de recrutement</td></tr>
            <tr><td>Nadia Ferrand</td><td>Rémunération</td><td><span className="pill good">Ajouté</span></td><td className="faint">Toute l’entreprise, pour les revues</td></tr>
          </tbody></table>
        </div>
        <div className="card col">
          <h3>Filtre manager dans les rapports</h3>
          <p className="muted">Choisis un manager : le rapport prend son équipe directe ou toute sa ligne (N-1 à N-n), avec les mêmes exceptions.</p>
          <select className="input" value={mgr} onChange={e => setMgr(e.target.value)}>{PEOPLE.filter(p => PEOPLE.some(x => x.managerId === p.id)).map(p => <option key={p.id} value={p.id}>{p.name}, {p.title}</option>)}</select>
          <div className="row"><span className="pill accent">{list.length + (withJ ? 1 : 0)} personnes</span><span className="pill">{maxDepth + (withJ && mgr === 'thomas' ? 0 : 0)} niveau{maxDepth > 1 ? 'x' : ''}</span></div>
          <table className="t"><thead><tr><th>Niveau</th><th>Nom</th><th>Poste</th></tr></thead>
            <tbody>
              {list.map(x => { const p = personById(x.id)!; return <tr key={x.id}><td><span className="pill">N-{x.depth}</span></td><td>{p.name}</td><td className="faint">{p.title}</td></tr>; })}
              {withJ && <tr><td><span className="pill">N-{mgr === 'marc' ? 1 : 2}</span></td><td>Leïla Karimi</td><td className="faint">Product project manager (préboarding)</td></tr>}
            </tbody></table>
        </div>
      </div>
    </>
  );
}
