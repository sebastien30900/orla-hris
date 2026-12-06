// Écrans de l'ajout de candidats avec Orla, de la cooptation et de la visibilité des offres.
// Tout passe par Orla : les boutons ouvrent la conversation avec le profil collé ou le CV joint.
import React, { useState } from 'react';
import { useStore, Job } from '../store';
import type { Candidate } from '../data';
import { personById } from '../data';
import { Modal, Avatar, Empty } from '../ui';
import { MicButton } from '../voice';
import { fmtDate, firstName, addDays } from '../util';
import { LANG } from '../i18n';
import { openOffer } from './Skills';
import { matchJob, JOB_SKILLS } from '../skills';
import { allOffers, applyFilters, FilterBar, NOF, placeOf, brandName, careersCfg, latestOffers, openShare, InternalPagesStrip, type Filters } from '../careers';
import { groupOf } from '../group';
const tOff = (t: [string, string]) => (LANG === 'en' ? t[1] : t[0]);
import { orgPeople } from '../OrgChart';
import {
  consentOf, consentPill, isExternalNow, visOf, Visibility, VIS_LABEL, publishedJobs, myReferrals, referralStatus, externalFrom, DEFAULT_INTERNAL_DAYS, isGone,
} from '../candidates';

const openOrla = (text: string) => window.dispatchEvent(new CustomEvent('vela-open', { detail: text }));
const me = (role: string) => ({ rh: 'camille', hrbp: 'ines', recruteur: 'lucie', drh: 'helene', ceo: 'thomas', manager: 'marc', collab: 'louis', journeh: 'journeh' } as Record<string, string>)[role];

/** Nom lu dans le nom du fichier (« CV_Nora_Valette.pdf » donne Nora Valette). */
export function nameFromFile(fn: string) {
  const base = fn.replace(/\.[a-z0-9]+$/i, '').replace(/\b(cv|resume|curriculum|vitae|profil|profile|linkedin|\d{4})\b/gi, ' ').replace(/[_\-.]+/g, ' ').replace(/\s+/g, ' ').trim();
  return base.split(' ').filter(Boolean).slice(0, 3).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
}

/** Fenêtre « Ajouter un candidat » ou « Recommander quelqu'un » : coller un profil, joindre un CV, ou le dire à Orla. */
export function AddCandSheet({ job, mode, onClose }: { job?: Job; mode: 'add' | 'ref'; onClose: () => void }) {
  const [text, setText] = useState('');
  const [file, setFile] = useState<string | null>(null);
  const ref = mode === 'ref';
  const lead = ref ? `Je recommande quelqu’un${job ? ` pour l’offre ${job.title}` : ''}` : `Ajoute ce candidat${job ? ` pour l’offre ${job.title}` : ''}`;
  const send = (body: string) => { onClose(); openOrla(body ? `${lead} :\n${body}` : lead); };
  const onFile = (f: File) => {
    setFile(f.name);
    if (/^text\//.test(f.type) || /\.(txt|md)$/i.test(f.name)) { const r = new FileReader(); r.onload = () => setText(String(r.result ?? '')); r.readAsText(f); return; }
    // PDF ou Word : Orla lit le nom dans le fichier et pose les questions qui manquent.
    const n = nameFromFile(f.name);
    onClose();
    openOrla(ref ? `Je recommande ${n}${job ? ` pour l’offre ${job.title}` : ''} (CV joint : ${f.name})` : `Ajoute le candidat ${n}${job ? ` pour l’offre ${job.title}` : ''} (CV joint : ${f.name})`);
  };
  return (
    <Modal title={ref ? 'Recommander quelqu’un' : 'Ajouter un candidat'} sub={job ? `Offre ${job.title}` : ref ? undefined : 'Orla rattache le profil à l’offre la plus proche'} onClose={onClose}
      footer={<>
        <button className="btn ghost" onClick={onClose}>Annuler</button>
        <button className="btn" onClick={() => send('')}>Le dire à Orla</button>
        <button className="btn primary" disabled={!text.trim()} onClick={() => send(text.trim())} data-testid="cand-send">Envoyer à Orla</button>
      </>}>
      <div className="col" style={{ gap: 10 }} data-testid="cand-sheet">
        <p className="faint" style={{ margin: 0 }}>{ref
          ? 'Colle son profil LinkedIn ou son CV. Orla lui écrit de ta part pour lui demander son accord, puis transmet son profil au recrutement. Rien n’est gardé sans son accord.'
          : 'Sur LinkedIn, sélectionne tout le texte de la page de profil et colle-le ici, ou joins un CV. Orla remplit la fiche, pose les questions qui manquent et envoie la demande d’accord RGPD au candidat.'}</p>
        <textarea className="input" rows={8} value={text} onChange={e => setText(e.target.value)} placeholder={ref ? 'Profil LinkedIn ou CV de la personne' : 'Profil LinkedIn ou CV du candidat'} aria-label="Profil ou CV" />
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <label className="btn sm" style={{ cursor: 'pointer' }}>Joindre un CV<input type="file" accept=".pdf,.doc,.docx,.txt,.md" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) onFile(f); }} /></label>
          <MicButton className="btn sm voice" label="Dicter" onText={setText} />
          {file && <span className="faint">{file}</span>}
        </div>
      </div>
    </Modal>
  );
}

export function AddCandButton({ job, primary }: { job?: Job; primary?: boolean }) {
  const [open, setOpen] = useState(false);
  return <>
    <button className={'btn' + (primary ? ' primary' : '')} onClick={() => setOpen(true)} data-testid="add-cand"><span className="ai-chip">IA</span>Ajouter un candidat</button>
    {open && <AddCandSheet job={job} mode="add" onClose={() => setOpen(false)} />}
  </>;
}

/** Accord RGPD et cooptation dans la fiche du candidat. */
export function ConsentBox({ c }: { c: Candidate }) {
  const { s, act } = useStore();
  const pill = consentPill(s, c);
  const st = consentOf(s, c);
  const by = c.referral ? personById(c.referral.by) : undefined;
  const add = c.addedBy ? personById(c.addedBy) : undefined;
  if (!pill && !c.referral) return null;
  return (
    <div className="col" style={{ gap: 8 }} data-testid="consent-box">
      {c.referral && <div className="callout"><span className="ico">♥</span><div>{`Recommandé par ${by?.name ?? 'un collaborateur'} le ${fmtDate(c.referral.date, { short: true })}${c.referral.relation ? ` (${c.referral.relation.toLowerCase()})` : ''}.`}{c.referral.why && <> {`« ${c.referral.why} »`}</>}</div></div>}
      {pill && <div className={'callout' + (st === 'attente' ? ' warn' : '')}><span className="ico">⚖</span><div className="col" style={{ gap: 6 }}>
        <span><span className={'pill ' + pill.cls}>{pill.label}</span></span>
        <span className="faint">{st === 'attente'
          ? `Demande envoyée le ${fmtDate(c.consent!.sent, { short: true })}${add ? ` par Orla pour ${add.name}` : ''}${c.consent!.reminded ? `, relancé le ${fmtDate(c.consent!.reminded, { short: true })}` : s.config.cands.reminderDays && s.today >= addDays(c.consent!.sent, s.config.cands.reminderDays) ? `, relance automatique le ${fmtDate(addDays(c.consent!.sent, s.config.cands.reminderDays), { short: true })}` : ''}. Sans réponse, le profil est supprimé s’il n’a pas été rencontré.`
          : st === 'accepte' ? `Accord donné le ${fmtDate(c.consent!.answered!, { short: true })}. Le profil reste dans la base candidats et peut être proposé sur d’autres offres.` : 'Le profil est retiré de la base, seule la trace de la suppression reste dans le journal d’audit.'}</span>
        {st === 'attente' && <span className="row demo-sim" style={{ gap: 6, flexWrap: 'wrap' }}><span className="faint">Démo, réponse du candidat :</span><button className="btn sm" onClick={() => act.consentAnswer(c.id, true)} data-testid="consent-yes">Accepte</button><button className="btn sm ghost" onClick={() => act.consentAnswer(c.id, false)}>Refuse</button></span>}
      </div></div>}
    </div>
  );
}

/** Accueil du recrutement : demandes d'accord en cours. */
export function ConsentSummary() {
  const { s, act } = useStore();
  const all = s.candidates.filter(c => c.consent);
  const pend = all.filter(c => consentOf(s, c) === 'attente');
  const ok = all.filter(c => consentOf(s, c) === 'accepte').length;
  const gone = all.filter(c => isGone(s, c)).length;
  const refs = s.candidates.filter(c => c.referral && !isGone(s, c));
  return (
    <section className="card" data-testid="consent-summary">
      <div className="card-h"><div><h3>Candidats ajoutés et cooptations</h3><p className="faint">Colle un profil LinkedIn ou un CV, Orla remplit la fiche, la rattache à l’offre et demande l’accord RGPD au candidat. Les profils recommandés par les collaborateurs arrivent ici dès que la personne accepte.</p></div><AddCandButton primary /></div>
      {!all.length ? <p className="faint">Aucun candidat ajouté pour l’instant.</p> : (
        <div className="col" style={{ gap: 8 }}>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}><span className="pill warn">{`${pend.length} accord(s) en attente`}</span><span className="pill good">{`${ok} accord(s) reçu(s)`}</span>{gone > 0 && <span className="pill">{`${gone} profil(s) supprimé(s)`}</span>}{refs.length > 0 && <span className="pill accent">{`${refs.length} cooptation(s)`}</span>}</div>
          {pend.map(c => { const j = s.jobs.find(x => x.id === c.jobId); return (
            <div key={c.id} className="row" style={{ justifyContent: 'space-between', borderTop: '1px solid var(--line)', paddingTop: 8 }}>
              <span className="row" style={{ gap: 8, minWidth: 0 }}><Avatar name={c.name} hue={c.hue} size="sm" /><span style={{ minWidth: 0 }}><b>{c.name}</b><div className="faint">{`${j ? j.title + ' · ' : ''}réponse avant le ${fmtDate(c.consent!.deadline, { short: true })}${c.referral ? ' · cooptation' : ''}`}</div></span></span>
              {j && <button className="btn sm ghost" onClick={() => act.go('recrutement', j.id)}>Voir l’offre</button>}
            </div>
          ); })}
          {pend.length > 0 && <div><button className="btn sm" onClick={() => act.consentRemind(pend.map(c => c.id))}>{`Relancer les ${pend.length} sans réponse`}</button></div>}
        </div>
      )}
    </section>
  );
}

/** Choix de la visibilité à la création de l'offre. */
export function VisibilityCard({ job, readOnly }: { job: Job; readOnly: boolean }) {
  const { s, act } = useStore();
  const v = visOf(job);
  const locked = readOnly || job.status !== 'brouillon';
  const days = job.internalDays ?? DEFAULT_INTERNAL_DAYS;
  const matches = JOB_SKILLS[job.id] ? orgPeople(s).map(p => ({ p, m: matchJob(s, p.id, job) })).filter(x => x.m.score >= 60).sort((a, b) => b.m.score - a.m.score).slice(0, 3) : [];
  const desc: Record<Visibility, string> = {
    externe: 'Publiée en interne et sur les job boards cochés. Les collaborateurs peuvent recommander quelqu’un.',
    interne_dabord: `Réservée aux collaborateurs pendant ${days} jours, puis publiée sur les job boards. La cooptation s’ouvre en même temps.`,
    interne: 'Visible des seuls collaborateurs, dans Offres ouvertes, et poussée à ceux dont les compétences correspondent. Pas de job board ni de cooptation de personnes extérieures.',
  };
  return (
    <div className="card col" data-testid="vis-card">
      <h4>Qui voit cette offre ?</h4>
      <div className="seg" role="group" aria-label="Visibilité de l’offre" style={{ marginTop: 0, flexWrap: 'wrap' }}>
        {(['externe', 'interne_dabord', 'interne'] as Visibility[]).map(k => <button key={k} className={v === k ? 'on' : ''} disabled={locked && v !== k} onClick={() => !locked && act.setJobVisibility(job.id, k)} data-vis={k}>{VIS_LABEL[k]}</button>)}
      </div>
      {v === 'interne_dabord' && !locked && <div className="row" style={{ gap: 8 }}><span>Pendant</span><select className="input" style={{ width: 'auto' }} value={days} onChange={e => act.setJobVisibility(job.id, 'interne_dabord', Number(e.target.value))} aria-label="Durée en interne">{[7, 15, 21, 30].map(n => <option key={n} value={n}>{n} jours</option>)}</select></div>}
      <p className="faint" style={{ margin: 0 }}>{desc[v]}</p>
      {job.status === 'publiee' && v === 'interne_dabord' && <span className="pill info" style={{ alignSelf: 'flex-start' }}>{(externalFrom(job) ?? '') <= s.today ? `Sur les job boards depuis le ${fmtDate(externalFrom(job)!, { short: true })}` : `Job boards le ${fmtDate(externalFrom(job)!, { short: true })}`}</span>}
      {matches.length > 0 && <div className="callout"><span className="ico">✦</span><div>{`Orla : ${matches.length} collaborateur${matches.length > 1 ? 's ont' : ' a'} déjà les compétences attendues (${matches.map(x => `${x.p.name} ${x.m.score} %`).join(', ')}). L’interne d’abord leur laisse le temps de postuler.`}</div></div>}
    </div>
  );
}

/** Espace « Offres ouvertes » : tous les collaborateurs voient les offres (recherche, filtres, « afficher plus »), les pages internes,
 *  partagent une offre, recommandent quelqu'un et suivent leurs recommandations. */
export function OpenJobsPage() {
  const { s, act } = useStore();
  const [ref, setRef] = useState<Job | null>(null);
  const [f, setF] = useState<Filters>(NOF);
  const [n, setN] = useState(10);
  const who = me(s.role);
  const all = allOffers(s);
  const jobs = applyFilters(all, f);
  const mineL = myReferrals(s, who);
  const cfg = s.config.referral;
  const cc = careersCfg(s);
  const bonus = cfg.on && cfg.bonus ? `Prime de ${cfg.bonus.toLocaleString('fr-FR')} € bruts${cfg.afterTrial ? ' si l’embauche passe la période d’essai' : ' à l’embauche'}.` : '';
  const brands = groupOf(s).brands.map(b => ({ id: b.id, name: b.name }));
  return (
    <>
      <div className="page-h"><div><div className="eyebrow">Le groupe Orféo recrute</div><h1>Offres ouvertes</h1><p className="muted">{cfg.on ? `Tu connais quelqu’un ? Recommande-le : Orla lui demande son accord, puis transmet son profil au recrutement. ${bonus}` : 'Les offres ouvertes dans le groupe.'}</p></div>
        {cc.on && <button className="btn sm" onClick={() => act.go('carriere')} data-testid="oj-site">Voir le site carrière</button>}</div>
      <InternalPagesStrip />
      <section className="card" data-testid="open-jobs">
        <div className="card-h"><h3>{`${all.length} offre${all.length > 1 ? 's' : ''}`}</h3>{jobs.length !== all.length && <small className="faint">{`${jobs.length} avec ces filtres`}</small>}</div>
        <FilterBar list={all} f={f} set={x => { setF(x); setN(10); }} show={{ family: true, country: true, region: false, remote: true }} brands={brands} />
        {!jobs.length ? <Empty>Aucune offre ne correspond.</Empty> : <div className="col" style={{ gap: 0 }}>
          {jobs.slice(0, n).map(o => {
            const j = s.jobs.find(x => x.id === o.id);
            const v = j ? visOf(j) : o.internal ? 'interne' : 'externe'; const ext = j ? isExternalNow(s, j) : !o.internal;
            return (
              <div key={o.id} className="row open-job" style={{ justifyContent: 'space-between', gap: 10, padding: '12px 0', borderTop: '1px solid var(--line)', flexWrap: 'wrap' }} data-job={o.id}>
                <div style={{ minWidth: 0 }}><b>{tOff(o.title)}</b><div className="faint">{`${placeOf(o)} · ${o.contract} · ${brandName(s, o.brand)} · publiée le ${fmtDate(o.publishedAt, { short: true })}`}</div>
                  <div className="row" style={{ gap: 6, marginTop: 4, flexWrap: 'wrap' }}>{v === 'interne' ? <span className="pill accent">Réservée aux collaborateurs</span> : !ext && j ? <span className="pill info">{`Interne jusqu’au ${fmtDate(externalFrom(j)!, { short: true })}`}</span> : <span className="pill">Interne et externe</span>}{o.remote === 'full' && <span className="pill">Full remote</span>}</div></div>
                <div className="row" style={{ gap: 6 }}>
                  <button className="btn sm ghost" onClick={() => openOffer(o.id)} data-testid="oj-view">Voir l’offre</button>
                  <button className="btn sm ghost" onClick={() => openShare(o.id)} data-testid="oj-share">Partager</button>
                  {cfg.on && ext && j && <button className="btn sm primary" onClick={() => setRef(j)} data-testid="refer">Recommander quelqu’un</button>}
                </div>
              </div>
            );
          })}
        </div>}
        {jobs.length > n && <button className="btn ghost" style={{ marginTop: 8 }} onClick={() => setN(n + 10)} data-testid="oj-more">{`Afficher plus (${jobs.length - n})`}</button>}
      </section>
      {cfg.on && <section className="card" data-testid="my-refs">
        <div className="card-h"><h3>Mes recommandations</h3><span className="faint">{mineL.length}</span></div>
        {!mineL.length ? <p className="faint">Tu n’as recommandé personne pour l’instant. Tu peux aussi le dire à Orla : « Je recommande quelqu’un pour l’offre Business developer ».</p> : mineL.map(c => {
          const j = s.jobs.find(x => x.id === c.jobId); const st = referralStatus(s, c);
          return (
            <div key={c.id} className="row" style={{ justifyContent: 'space-between', borderTop: '1px solid var(--line)', padding: '10px 0', flexWrap: 'wrap', gap: 8 }}>
              <span className="row" style={{ gap: 8, minWidth: 0 }}><Avatar name={c.name} hue={c.hue} size="sm" /><span><b>{c.name}</b><div className="faint">{`${j ? j.title + ' · ' : ''}recommandé le ${fmtDate(c.referral!.date, { short: true })}`}</div></span></span>
              <span className="row" style={{ gap: 6 }}><span className={'pill ' + st.cls}>{st.label}</span>{consentOf(s, c) === 'attente' && <button className="btn sm ghost demo-sim" onClick={() => act.consentAnswer(c.id, true)} data-testid="ref-accept">{`Démo : ${firstName(c.name)} accepte`}</button>}</span>
            </div>
          );
        })}
        {mineL.length > 0 && <p className="faint" style={{ margin: '8px 0 0' }}>Tu vois l’avancement, jamais les comptes rendus ni la rémunération proposée.</p>}
      </section>}
      {ref && <AddCandSheet job={ref} mode="ref" onClose={() => setRef(null)} />}
    </>
  );
}

/** Carte de l'accueil : les 3 offres les plus récentes et un accès à toutes les offres (tient à 100 offres). */
export function ReferralHomeCard() {
  const { s, act } = useStore();
  if (!s.config.referral.on || ['recruteur', 'rh'].includes(s.role)) return null;
  const { top, total } = latestOffers(s, 3);
  if (!total) return null;
  return (
    <section className="card ref-home" data-testid="ref-home">
      <div className="row" style={{ justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0 }}><b>{`${total} offre${total > 1 ? 's' : ''} ouverte${total > 1 ? 's' : ''} dans le groupe`}</b><div className="faint">Les plus récentes. Tu connais quelqu’un ? Recommande-le.</div></div>
        <button className="btn sm" onClick={() => act.go('offres')} data-testid="ref-all">{`Voir toutes les offres (${total})`}</button>
      </div>
      <ul className="ref-list">{top.map(o => (
        <li key={o.id}><button onClick={() => openOffer(o.id)} data-job={o.id}><span style={{ minWidth: 0 }}><b>{tOff(o.title)}</b><div className="faint">{`${placeOf(o)} · ${brandName(s, o.brand)}`}</div></span><small className="faint" style={{ whiteSpace: 'nowrap' }}>{fmtDate(o.publishedAt, { short: true })}</small></button></li>
      ))}</ul>
    </section>
  );
}

/** Administration > Recrutement : candidats et RGPD, cooptation. */
export function CandSettings({ sec }: { sec: 'rgpd' | 'cooptation' }) {
  const { s, act } = useStore();
  if (sec === 'cooptation') {
    const c = s.config.referral;
    return (
      <div className="card col" data-testid="adm-referral">
        <h3>Cooptation</h3>
        <p className="faint" style={{ margin: 0 }}>Les collaborateurs recommandent quelqu’un sur une offre ouverte à l’externe, en collant un profil LinkedIn ou un CV, ou à la voix. Orla écrit à la personne pour lui demander son accord avant de transmettre son profil.</p>
        <label className="check"><input type="checkbox" checked={c.on} onChange={e => act.setReferralCfg({ on: e.target.checked })} /><span>Ouvrir la cooptation aux collaborateurs</span></label>
        {c.on && <>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><span>Prime de cooptation</span><select className="input" style={{ width: 'auto' }} value={c.bonus} onChange={e => act.setReferralCfg({ bonus: Number(e.target.value) })} aria-label="Prime de cooptation">{[0, 500, 1000, 1500, 2000].map(n => <option key={n} value={n}>{n ? `${n.toLocaleString('fr-FR')} €` : 'Aucune'}</option>)}</select></div>
          {c.bonus > 0 && <label className="check"><input type="checkbox" checked={c.afterTrial} onChange={e => act.setReferralCfg({ afterTrial: e.target.checked })} /><span>Versée seulement si l’embauche passe la période d’essai</span></label>}
          <label className="check"><input type="checkbox" checked={c.waitConsent} onChange={e => act.setReferralCfg({ waitConsent: e.target.checked })} /><span>Transmettre le profil au recruteur seulement après l’accord de la personne</span></label>
        </>}
        <p className="faint" style={{ margin: 0 }}>Les offres « interne uniquement » ne sont jamais ouvertes à la cooptation de personnes extérieures ; les offres « interne d’abord » le deviennent à leur date de publication externe.</p>
      </div>
    );
  }
  const c = s.config.cands;
  return (
    <div className="card col" data-testid="adm-consent">
      <h3>Candidats ajoutés et RGPD</h3>
      <p className="faint" style={{ margin: 0 }}>Quand un recruteur ajoute un profil trouvé sur LinkedIn ou reçu par CV, Orla informe la personne et lui demande son accord pour rester dans la base candidats, comme le prévoit le RGPD (information sous un mois).</p>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><span>Délai de réponse</span><select className="input" style={{ width: 'auto' }} value={c.consentDays} onChange={e => act.setCandCfg({ consentDays: Number(e.target.value) })} aria-label="Délai de réponse">{[15, 30].map(n => <option key={n} value={n}>{n} jours</option>)}</select></div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><span>Relance automatique après</span><select className="input" style={{ width: 'auto' }} value={c.reminderDays} onChange={e => act.setCandCfg({ reminderDays: Number(e.target.value) })} aria-label="Relance">{[0, 7, 10, 14].map(n => <option key={n} value={n}>{n ? `${n} jours` : 'Pas de relance'}</option>)}</select></div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><span>Conservation avec accord</span><select className="input" style={{ width: 'auto' }} value={c.keepMonths} onChange={e => act.setCandCfg({ keepMonths: Number(e.target.value) })} aria-label="Conservation">{[12, 24].map(n => <option key={n} value={n}>{n} mois</option>)}</select></div>
      <label className="check"><input type="checkbox" checked={c.autoDelete} onChange={e => act.setCandCfg({ autoDelete: e.target.checked })} /><span>Supprimer automatiquement les profils sans réponse, s’ils n’ont pas été rencontrés</span></label>
      <p className="faint" style={{ margin: 0 }}>{`Exemple : un profil ajouté aujourd’hui sans réponse est supprimé le ${fmtDate(addDays(s.today, c.consentDays), { short: true })}. La CNIL recommande de ne pas garder un candidat plus de 2 ans après le dernier contact.`}</p>
    </div>
  );
}
