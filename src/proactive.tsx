// Alertes proactives de Vela : vivier trop maigre pour le recruteur, validations bloquées pour les RH.
import React, { useState } from 'react';
import { useStore, State, Job, candsOf } from './store';
import { personById } from './data';
import { Avatar } from './ui';
import { diffDays, fmtDate } from './util';
import { byId, REQUESTS } from './team';

// ---------- Vivier trop maigre ----------

/** Repère de démo : à 3 semaines, une offre Orféo compte en moyenne 6 candidats qualifiés. */
export const PIPE_REF = { days: 21, qualified: 6 };
export const pipelineOf = (s: State, job: Job) => {
  const cands = job.status === 'publiee' ? candsOf(s, job) : [];
  const qualified = cands.filter(c => c.stars >= 4 && c.stage !== 'refuse');
  const days = job.publishedAt ? diffDays(s.today, job.publishedAt) : 0;
  const thin = job.status === 'publiee' && days >= 14 && qualified.length < 3 && !s.guards['vivier-' + job.id];
  return { cands, qualified, days, thin };
};
export const thinJobs = (s: State, recruiter?: string) => s.jobs.filter(j => (!recruiter || j.positionIds.some(id => s.positions.find(p => p.id === id)?.recruiterId === recruiter)) && pipelineOf(s, j).thin);

const SOURCING: Record<string, { name: string; title: string; why: string; hue: number; internal?: boolean }[]> = {
  'job-data': [
    { name: 'Manon Lefèvre', title: 'Analyste BI, Orféo (équipe Finance)', why: 'Mobilité interne : SQL et Looker au quotidien, a demandé à rejoindre le Produit lors de son entretien', hue: 140, internal: true },
    { name: 'Adrien Caron', title: 'Data analyst, Ulys', why: 'Analyses d’usage d’une app B2B, basé à Lyon, 3 ans', hue: 30 },
    { name: 'Sofia Mendes', title: 'Product analyst, Cegid', why: 'SaaS B2B lyonnais, tableaux de bord produit, 4 ans', hue: 250 },
    { name: 'Bastien Huet', title: 'Data analyst, Kardinal', why: 'Données de tournées et de livraisons, connaît nos clients', hue: 190 },
  ],
};
const DEFAULT_SOURCING = SOURCING['job-data'];

/** Bandeau de l'offre quand le vivier est trop maigre : diagnostic, profils et message prêt, à valider en un geste. */
export function ThinPipeline({ job }: { job: Job }) {
  const { s, act } = useStore();
  const [sent, setSent] = useState<string[]>([]);
  const [boost, setBoost] = useState(false);
  const h = pipelineOf(s, job);
  if (!h.thin) return null;
  const mgr = personById(s.positions.find(p => p.id === job.positionIds[0])?.managerId ?? '');
  const profiles = SOURCING[job.id] ?? DEFAULT_SOURCING;
  const msg = `Bonjour {prénom}, je recrute un ou une ${job.title.toLowerCase()} chez Orféo à ${job.location}, au sein de l’équipe de ${mgr?.name ?? 'notre manager'}. Votre parcours m’a fait penser à vous : auriez-vous 20 minutes cette semaine pour en parler ?`;
  const sendAll = () => { setSent(profiles.map(p => p.name)); act.toast(`${profiles.length} messages envoyés, dont 1 à un collaborateur en mobilité interne. Vela te prévient dès qu’une réponse arrive.`); };
  return (
    <section className="card thin-pipe" data-testid="thin-pipeline">
      <div className="card-h"><div><span className="ai-chip">IA</span> <b>Vivier trop maigre</b>
        <p className="faint" style={{ margin: '4px 0 0' }}>{`En ligne depuis ${h.days} jours : ${h.qualified.length} candidat${h.qualified.length > 1 ? 's' : ''} qualifié${h.qualified.length > 1 ? 's' : ''} (4 étoiles et plus) sur ${h.cands.length}, contre ${PIPE_REF.qualified} en moyenne chez Orféo à 3 semaines. Vela propose 3 actions.`}</p></div>
        <button className="btn ghost sm" onClick={() => { act.setGuard('vivier-' + job.id, true); act.toast('Alerte masquée pour cette offre'); }}>Ignorer</button></div>
      <h4>Profils à approcher</h4>
      <div className="col" style={{ gap: 6 }}>{profiles.map(p => (
        <div key={p.name} className="thin-prof">
          <Avatar name={p.name} hue={p.hue} size="sm" />
          <span><span className="row" style={{ gap: 6 }}><b>{p.name}</b>{p.internal && <span className="pill info">Interne</span>}</span><small className="faint">{p.title} · {p.why}</small></span>
          {sent.includes(p.name) ? <span className="pill good">Message envoyé</span> : <button className="btn sm" onClick={() => { setSent([...sent, p.name]); act.toast(`Message envoyé à ${p.name}`); }}>Envoyer</button>}
        </div>))}</div>
      <h4>Message préparé</h4>
      <p className="letter thin-msg">{msg}</p>
      <h4>Élargir la diffusion</h4>
      <p className="faint" style={{ margin: 0 }}>{boost ? 'Annonce diffusée aussi sur Welcome to the Jungle et l’Apec, et relayée aux salariés pour la cooptation (prime de 1 000 €).' : 'Ajouter Welcome to the Jungle et l’Apec, et relancer la cooptation auprès des équipes Produit et Tech.'}</p>
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn primary" disabled={sent.length === profiles.length} onClick={sendAll}>Envoyer les {profiles.length} messages</button>
        <button className="btn" disabled={boost} onClick={() => { setBoost(true); act.updateJob(job.id, { channels: { ...job.channels, wttj: true } }); act.toast('Diffusion élargie et appel à cooptation envoyé'); }}>{boost ? 'Diffusion élargie' : 'Élargir la diffusion'}</button>
      </div>
    </section>
  );
}

// ---------- Validations bloquées ----------

/** Date de soumission des demandes de démo encore en attente. */
const SUBMITTED: Record<string, string> = { r1: '2026-11-24', r2: '2026-11-30', r3: '2026-12-01', r5: '2026-11-26' };
export type Stale = { id: string; label: string; who: string; approver: string; since: string; days: number; page: string };

/** Validations en attente depuis plus de N jours (paramètre de l'administration). */
export function staleApprovals(s: State): Stale[] {
  const cfg = s.config.staleApprovals;
  if (!cfg?.on) return [];
  const out: Stale[] = [];
  const add = (x: Omit<Stale, 'days'>) => { const days = diffDays(s.today, x.since); if (days > cfg.days && !s.guards['relance-' + x.id]) out.push({ ...x, days }); };
  for (const p of s.positions) {
    if (p.status === 'validation_drh') add({ id: p.id, label: `Création de la position ${p.title}`, who: p.managerId, approver: 'helene', since: p.createdAt, page: 'positions' });
    if (p.status === 'validation_ceo') add({ id: p.id, label: `Création de la position ${p.title}`, who: p.managerId, approver: 'thomas', since: p.createdAt, page: 'positions' });
  }
  for (const r of REQUESTS) {
    if (s.decided[r.id] || !SUBMITTED[r.id]) continue;
    const mgr = byId(r.who)?.managerId; if (!mgr) continue;
    add({ id: r.id, label: `Demande de ${byId(r.who)?.name ?? r.who} : ${r.kind}`, who: r.who, approver: mgr, since: SUBMITTED[r.id], page: 'absences' });
  }
  for (const e of s.learning.enroll) {
    if (e.status !== 'en_attente' || !e.date) continue;
    const mgr = byId(e.who)?.managerId; if (!mgr) continue;
    const c = s.learning.courses.find(x => x.id === e.course);
    add({ id: e.id, label: `Inscription de ${byId(e.who)?.name ?? e.who} à « ${c?.title ?? 'une formation'} »`, who: e.who, approver: mgr, since: e.date, page: 'formation' });
  }
  return out.sort((a, b) => b.days - a.days);
}

/** Détail des validations bloquées, dans « À faire » des RH : relancer ou déléguer au N+2. */
export function StaleList() {
  const { s, act } = useStore();
  const list = staleApprovals(s);
  const done = (x: Stale, text: string) => { act.setGuard('relance-' + x.id, true); act.toast(text); };
  return (
    <div className="col todo-x">
      <p className="faint" style={{ margin: 0 }}>{`En attente depuis plus de ${s.config.staleApprovals.days} jours. Vela relance l’approbateur par mail et dans Slack, ou confie la décision à son propre manager.`}</p>
      {list.map(x => { const ap = personById(x.approver) ?? byId(x.approver); const n2 = byId(x.approver)?.managerId; const n2p = n2 ? (personById(n2) ?? byId(n2)) : undefined; return (
        <div key={x.id} className="stale-row">
          <span className="row" style={{ gap: 8 }}>{ap && <Avatar name={ap.name} hue={ap.hue} size="sm" />}<span><b>{x.label}</b><small className="faint">{`Chez ${ap?.name ?? x.approver} depuis le ${fmtDate(x.since, { short: true })}, soit ${x.days} jours`}</small></span></span>
          <span className="row" style={{ gap: 6 }}>
            <button className="btn sm primary" onClick={() => done(x, `Relance envoyée à ${ap?.name ?? x.approver}`)}>Relancer</button>
            {n2p && <button className="btn sm" onClick={() => done(x, `Décision confiée à ${n2p.name}, ${ap?.name ?? ''} est prévenu`)}>Déléguer à {n2p.name.split(' ')[0]}</button>}
          </span>
        </div>); })}
      {list.length > 1 && <div><button className="btn sm" onClick={() => { list.forEach(x => act.setGuard('relance-' + x.id, true)); act.toast(`${list.length} relances envoyées`); }}>Tout relancer</button></div>}
    </div>
  );
}
