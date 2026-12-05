// Vue éditeur simulée : ce que voit l'équipe produit d'Orla (pas le client). Bugs remontés par tous les clients
// avec la priorité proposée par Orla et l'envoi au backlog, idées classées par score avec fusion des doublons,
// roadmap à publier et mise en production qui alimente les nouveautés.
import React, { useState } from 'react';
import { useStore } from '../store';
import { LANG } from '../i18n';
import { t as tx } from '../i18n';
import { fmtDate, euros } from '../util';
import { STATUS_L, TSTATUS_L, SEV_L, MODULE_L, L2, votesOf, suggestPrio, ideaScore, similar, Idea, IdeaStatus, TicketStatus, RoadCol } from '../ideas';
import '../ideas.css';

const EN = () => LANG === 'en';
const L = (fr: string, en: string) => (EN() ? en : fr);
const mod = (m: string) => (EN() ? MODULE_L[m] ?? m : m);
type Tab = 'bugs' | 'idees' | 'roadmap';

function Bugs() {
  const { s, act } = useStore();
  const en = EN();
  const list = [...s.tickets].sort((a, b) => (a.status === 'corrige' ? 1 : 0) - (b.status === 'corrige' ? 1 : 0) || suggestPrio(a).prio.localeCompare(suggestPrio(b).prio));
  const fresh = s.tickets.filter(t => t.status === 'nouveau');
  const top = fresh.map(t => ({ t, p: suggestPrio(t) })).sort((a, b) => a.p.prio.localeCompare(b.p.prio))[0];
  const toBacklog = (id: string) => {
    const n = 2231 + s.tickets.filter(t => t.backlog && Number(t.backlog.slice(5)) >= 2231).length;
    const t = s.tickets.find(x => x.id === id)!;
    act.setTicket(id, { backlog: `ORLA-${n}`, prio: t.prio ?? suggestPrio(t).prio, status: t.status === 'nouveau' ? 'analyse' : t.status });
    act.toast(L(`Issue ORLA-${n} créée dans le backlog GitHub (simulé), avec le contexte technique`, `Issue ORLA-${n} created in the GitHub backlog (simulated), with technical context`));
  };
  return (
    <section className="card col">
      <div className="po-orla"><span className="say-orb" aria-hidden="true">◉</span><span>{fresh.length ? L(`${fresh.length} bug${fresh.length > 1 ? 's' : ''} à trier. Orla propose de commencer par ${top.t.id} en ${top.p.prio} : ${top.p.why[0].toLowerCase()}.`, `${fresh.length} bug${fresh.length > 1 ? 's' : ''} to triage. Orla suggests starting with ${top.t.id} as ${top.p.prio}: ${top.p.why[1].toLowerCase()}.`) : L('Tous les bugs sont triés.', 'All bugs are triaged.')}</span></div>
      <div className="scroll-x"><table className="t resp po-t" data-testid="po-bugs">
        <thead><tr><th>{L('Ticket', 'Ticket')}</th><th>{L('Problème', 'Issue')}</th><th>{L('Impact', 'Impact')}</th><th>{L('Proposé par Orla', 'Suggested by Orla')}</th><th>{L('Priorité', 'Priority')}</th><th>{L('Statut', 'Status')}</th><th>Backlog</th></tr></thead>
        <tbody>{list.map(t => { const p = suggestPrio(t); return (
          <tr key={t.id} data-ticket={t.id}>
            <td className="num">{t.id}<small className="faint" style={{ display: 'block' }}>{tx(fmtDate(t.created, { short: true }))}</small></td>
            <td className="lead">{L2(t.title, en)}<small className="faint" style={{ display: 'block' }}>{mod(t.module)}{t.followers.length ? ', Orféo' : ''}</small></td>
            <td><span className={'pill ' + (t.severity === 'bloquant' ? 'bad' : t.severity === 'genant' ? 'warn' : '')}>{L2(SEV_L[t.severity], en)}</span><small className="faint" style={{ display: 'block' }}>{L(`${t.companies} client${t.companies > 1 ? 's' : ''}, ${t.reports} signalement${t.reports > 1 ? 's' : ''}`, `${t.companies} customer${t.companies > 1 ? 's' : ''}, ${t.reports} report${t.reports > 1 ? 's' : ''}`)}</small></td>
            <td><b>{p.prio}</b><small className="faint" style={{ display: 'block' }}>{L2(p.why, en)}</small></td>
            <td><select className="input sm" value={t.prio ?? ''} onChange={e => act.setTicket(t.id, { prio: e.target.value as never })} aria-label={L(`Priorité de ${t.id}`, `${t.id} priority`)}><option value="">{L('À trier', 'To triage')}</option>{['P1', 'P2', 'P3', 'P4'].map(x => <option key={x}>{x}</option>)}</select></td>
            <td><select className="input sm" value={t.status} onChange={e => { const v = e.target.value as TicketStatus; act.setTicket(t.id, { status: v, fixDate: v === 'prevu' && !t.fixDate ? fmtNext(s.today) : t.fixDate }); if (v === 'corrige' && t.followers.length) act.toast(L('Correction annoncée aux personnes qui ont signalé le bug', 'Fix announced to the people who reported the bug')); }} aria-label={L(`Statut de ${t.id}`, `${t.id} status`)} data-testid={`po-st-${t.id}`}>{(Object.keys(TSTATUS_L) as TicketStatus[]).map(k => <option key={k} value={k}>{L2(TSTATUS_L[k], en)}</option>)}</select></td>
            <td>{t.backlog ? <span className="pill info" title={L('Issue GitHub simulée', 'Simulated GitHub issue')}>{t.backlog}</span> : <button className="btn sm" onClick={() => toBacklog(t.id)} data-testid={`po-bl-${t.id}`}>{L('Envoyer au backlog', 'Send to backlog')}</button>}</td>
          </tr>
        ); })}</tbody>
      </table></div>
    </section>
  );
}
const fmtNext = (today: string) => { const d = new Date(today + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 7); return d.toISOString().slice(0, 10); };

function Ideas() {
  const { s, act } = useStore();
  const en = EN();
  const list = [...s.ideas].sort((a, b) => ideaScore(b, s.ideaVotes) - ideaScore(a, s.ideaVotes));
  const [reply, setReply] = useState<Record<string, string>>({});
  // Doublons repérés par Orla : une idée peu votée très proche d'une idée plus votée.
  const dups: [Idea, Idea][] = [];
  for (const i of s.ideas) {
    const m = similar(`${i.title[0]} ${i.desc[0]}`, s.ideas.filter(x => x.id !== i.id)).filter(x => x.score >= 3)[0]?.idea;
    if (m && votesOf(m, s.ideaVotes) > votesOf(i, s.ideaVotes) && !dups.some(([a, b]) => a.id === i.id || b.id === i.id)) dups.push([m, i]);
  }
  return (
    <div className="col">
      {dups.map(([keep, drop]) => (
        <div key={drop.id} className="po-orla dup" data-testid="po-dup"><span className="say-orb" aria-hidden="true">◉</span>
          <span>{L(`Doublon probable : « ${drop.title[0]} » (${votesOf(drop, s.ideaVotes)} votes) ressemble à « ${keep.title[0]} » (${votesOf(keep, s.ideaVotes)} votes).`, `Likely duplicate: “${drop.title[1]}” (${votesOf(drop, s.ideaVotes)} votes) looks like “${keep.title[1]}” (${votesOf(keep, s.ideaVotes)} votes).`)}</span>
          <button className="btn sm primary" onClick={() => { act.mergeIdeas(keep.id, drop.id); act.toast(L('Idées fusionnées : les votes sont regroupés, sans compter deux fois la même personne', 'Ideas merged: votes are combined, without counting the same person twice')); }}>{L('Fusionner', 'Merge')}</button>
        </div>
      ))}
      <section className="card col">
        <p className="faint" style={{ margin: 0 }}>{L('Score Orla : votes, plus deux points par entreprise demandeuse, plus le revenu mensuel des clients concernés. Les votes sont limités à 3 par mois et par utilisateur, ce qui donne un signal plus net qu’un vote illimité.', 'Orla score: votes, plus two points per requesting company, plus the monthly revenue of the customers involved. Votes are capped at 3 per month per user, which gives a clearer signal than unlimited voting.')}</p>
        <div className="scroll-x"><table className="t resp po-t" data-testid="po-ideas">
          <thead><tr><th>Score</th><th>{L('Idée', 'Idea')}</th><th>{L('Votes', 'Votes')}</th><th>{L('Revenu concerné', 'Revenue involved')}</th><th>{L('Statut', 'Status')}</th><th>{L('Réponse publiée aux clients', 'Reply published to customers')}</th></tr></thead>
          <tbody>{list.map(i => (
            <tr key={i.id} data-idea={i.id}>
              <td className="num"><b>{ideaScore(i, s.ideaVotes)}</b></td>
              <td className="lead">{L2(i.title, en)}<small className="faint" style={{ display: 'block' }}>{mod(i.module)}{i.mine ? ', Orféo' : ''}</small></td>
              <td className="num">{votesOf(i, s.ideaVotes)}<small className="faint" style={{ display: 'block' }}>{L(`${i.companies} entreprise${i.companies > 1 ? 's' : ''}`, `${i.companies} compan${i.companies > 1 ? 'ies' : 'y'}`)}</small></td>
              <td className="num">{i.mrr ? `${euros(i.mrr)}${L(' par mois', ' a month')}` : '·'}</td>
              <td><select className="input sm" value={i.status} onChange={e => act.setIdea(i.id, { status: e.target.value as IdeaStatus })} aria-label={L('Statut', 'Status')} data-testid={`po-is-${i.id}`}>{(Object.keys(STATUS_L) as IdeaStatus[]).map(k => <option key={k} value={k}>{L2(STATUS_L[k], en)}</option>)}</select></td>
              <td><input className="input sm" value={reply[i.id] ?? (i.reply ? L2(i.reply, en) : '')} placeholder={L('Un mot pour les clients…', 'A word for customers…')} onChange={e => setReply({ ...reply, [i.id]: e.target.value })} onBlur={e => { const v = e.target.value.trim(); if (v !== (i.reply ? L2(i.reply, en) : '')) { act.setIdea(i.id, { reply: v ? [v, v] : undefined }); act.toast(L('Réponse publiée dans la boîte à idées', 'Reply published in the idea box')); } }} /></td>
            </tr>
          ))}</tbody>
        </table></div>
      </section>
    </div>
  );
}

const SHIP_ICO: Record<string, string> = { 'Absences': '🏖️', 'Orla et voix': '🎙️', 'Notes de frais': '🧾', 'Engagement': '💬', 'Core HR': '🗂️', 'Général': '⚙️', 'Reporting': '📊' };

function Road() {
  const { s, act } = useStore();
  const en = EN();
  const planned = s.ideas.filter(i => (i.status === 'prevue' || i.status === 'en_cours') && !s.roadmap.some(r => r.idea === i.id));
  const COLS: [RoadCol, string, string][] = [['now', 'En cours', 'Now'], ['next', 'Prochainement', 'Next'], ['later', 'Plus tard', 'Later']];
  return (
    <div className="col">
      <section className="card col">
        <div className="card-h"><div><h3>{L('Roadmap', 'Roadmap')}</h3><p className="faint" style={{ margin: 0 }}>{L('Seuls les éléments publiés sont visibles des clients. « Mettre en production » retire l’élément de la roadmap, l’ajoute aux nouveautés de la semaine et prévient les clients qui avaient voté.', 'Only published items are visible to customers. “Ship” removes the item from the roadmap, adds it to this week’s updates and notifies the customers who voted.')}</p></div></div>
        <div className="scroll-x"><table className="t resp po-t" data-testid="po-road">
          <thead><tr><th>{L('Élément', 'Item')}</th><th>{L('Colonne', 'Column')}</th><th>{L('Quand', 'When')}</th><th>{L('Publié', 'Published')}</th><th /></tr></thead>
          <tbody>{s.roadmap.map(r => (
            <tr key={r.id} data-road={r.id}>
              <td className="lead">{L2(r.title, en)}<small className="faint" style={{ display: 'block' }}>{mod(r.module)}{r.idea ? L(', idée de clients', ', customer idea') : ''}</small></td>
              <td><select className="input sm" value={r.col} onChange={e => act.setRoad(r.id, { col: e.target.value as RoadCol })} aria-label={L('Colonne', 'Column')}>{COLS.map(([k, fr, e2]) => <option key={k} value={k}>{en ? e2 : fr}</option>)}</select></td>
              <td>{L2(r.when, en)}</td>
              <td><label className="check"><input type="checkbox" checked={r.published} onChange={e => act.setRoad(r.id, { published: e.target.checked })} /><span>{r.published ? L('Visible', 'Visible') : L('Interne', 'Internal')}</span></label></td>
              <td>{r.col === 'now' && <button className="btn sm primary" onClick={() => { act.shipRoad(r.id, SHIP_ICO[r.module] ?? '✨', r.desc); act.toast(L('En production : ajouté aux nouveautés, les clients qui avaient voté sont prévenus', 'Live: added to what’s new, customers who voted are notified')); }} data-testid={`po-ship-${r.id}`}>{L('Mettre en production', 'Ship')}</button>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      </section>
      {!!planned.length && <section className="card col">
        <div className="card-h"><h3>{L('Idées prévues pas encore sur la roadmap', 'Planned ideas not yet on the roadmap')}</h3></div>
        {planned.map(i => (
          <div key={i.id} className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
            <span><b>{L2(i.title, en)}</b> <small className="faint">{votesOf(i, s.ideaVotes)} votes</small></span>
            <button className="btn sm" onClick={() => { act.addRoad({ id: `r-${i.id}`, title: i.title, desc: i.desc, module: i.module, col: i.status === 'en_cours' ? 'now' : 'next', when: i.status === 'en_cours' ? ['Bientôt', 'Soon'] : ['À préciser', 'To be set'], idea: i.id, published: true }); act.toast(L('Ajoutée à la roadmap publiée', 'Added to the published roadmap')); }}>{L('Ajouter à la roadmap', 'Add to roadmap')}</button>
          </div>
        ))}
      </section>}
    </div>
  );
}

export function ProductOwnerPage() {
  const [tab, setTab] = useState<Tab>('bugs');
  const { s } = useStore();
  const T: [Tab, string, string, number][] = [['bugs', 'Bugs à prioriser', 'Bugs to prioritise', s.tickets.filter(t => t.status === 'nouveau').length], ['idees', 'Idées', 'Ideas', 0], ['roadmap', 'Roadmap et mises en production', 'Roadmap and releases', 0]];
  return (
    <div className="ideas" data-testid="po-page">
      <div className="po-banner">{L('Vue éditeur, simulée pour la démo : ce que voit l’équipe produit d’Orla, tous clients confondus. Les clients n’y ont pas accès.', 'Vendor view, simulated for the demo: what the Orla product team sees across all customers. Customers have no access to it.')}</div>
      <div className="page-h"><div><div className="eyebrow">{L('Équipe produit Orla', 'Orla product team')}</div><h1>{L('Backlog produit', 'Product backlog')}</h1><p className="muted">{L('Tout arrive d’une phrase dite à Orla par un utilisateur : Orla classe, rapproche les doublons et propose une priorité.', 'Everything comes from a sentence a user said to Orla: Orla classifies, spots duplicates and suggests a priority.')}</p></div></div>
      <div className="seg ideas-tabs" role="tablist">{T.map(([k, fr, en, n]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)} data-tab={k}>{EN() ? en : fr}{n ? ` (${n})` : ''}</button>)}</div>
      {tab === 'bugs' && <Bugs />}
      {tab === 'idees' && <Ideas />}
      {tab === 'roadmap' && <Road />}
    </div>
  );
}
