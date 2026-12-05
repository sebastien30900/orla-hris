// Talent review : matrice des talents du périmètre, lancement sur un périmètre, séance (one pager, positionnement,
// successeurs avec horizon, risque, notes), compte rendu envoyé et décisions enregistrées avec la date du jour.
import React, { useMemo, useState } from 'react';
import { useStore, State, ROLE_PERSON } from '../store';
import { Avatar, Modal } from '../ui';
import { orgPeople } from '../OrgChart';
import { Mini } from '../team';
import { fmtDate, diffDays } from '../util';
import { LANG, t as tx } from '../i18n';
import { askVela } from '../askVela';
import { Icon } from '../icons';
import { PERF_L } from '../forms';
import { fullProfile } from '../profile';
import { GRADES } from '../data';
import {
  TRCfg, TReview, TRScope, Draft, Horizon, HORIZONS, HORIZON_L, RISK_L, Risk, boxName, boxTone, lastPlacement, riskOf, successorsOf, canSucceed,
  scopePeopleTR, scopeLabel, sessionDate, propose, suggestSuccessors, priorOf, skillsLite, aspirationOf, lastTwoReviews, lastRating,
  canSeeTalent as canSeeTalentSafe, canEditRisk as canEditRiskSafe,
} from '../talentReview';
import '../talentReview.css';

const EN = () => LANG === 'en';
const L = (fr: string, en: string) => (EN() ? en : fr);

// ---------- Grille ----------
type Item = { pid: string; perf: number; pot: number; moved?: number };
export function TalentGrid({ cfg, items, current, onCell, compact, people }: { cfg: TRCfg; items: Item[]; current?: string; onCell?: (perf: number, pot: number) => void; compact?: boolean; people: Mini[] }) {
  const P = (id: string) => people.find(p => p.id === id);
  const cur = items.find(i => i.pid === current);
  return (
    <div className={'tr-grid-w' + (compact ? ' compact' : '')}>
      <div className="tr-yaxis"><span>{cfg.yLabel}</span></div>
      <div className={'tr-grid cols' + cfg.cols} role="grid" aria-label={`Matrice ${cfg.xLabel} et ${cfg.yLabel}`}>
        {[2, 1, 0].map(pot => (
          <React.Fragment key={pot}>
            <div className="tr-ylev">{cfg.yLevels[pot]}</div>
            {Array.from({ length: cfg.cols }, (_, perf) => {
              const here = items.filter(i => i.perf === perf && i.pot === pot);
              const on = cur && cur.perf === perf && cur.pot === pot;
              return (
                <button key={perf} type="button" role="gridcell" className={'tr-cell ' + boxTone(cfg, perf, pot) + (on ? ' on' : '') + (onCell ? ' click' : '')} onClick={() => onCell?.(perf, pot)} aria-label={`${boxName(cfg, perf, pot)}, ${here.length} personne${here.length > 1 ? 's' : ''}`} data-box={`${perf}-${pot}`}>
                  <span className="tr-bn">{boxName(cfg, perf, pot)}</span>
                  <span className="tr-faces">{here.slice(0, compact ? 4 : 8).map(i => { const p = P(i.pid); return p ? <span key={i.pid} className={'tr-face' + (i.pid === current ? ' me' : '')} title={p.name}><Avatar name={p.name} hue={p.hue} size="sm" pid={null} />{!!i.moved && <i className={'tr-mv ' + (i.moved > 0 ? 'up' : 'down')} aria-label={i.moved > 0 ? 'En progression' : 'En recul'}>{i.moved > 0 ? '↑' : '↓'}</i>}</span> : null; })}{here.length > (compact ? 4 : 8) && <span className="tr-more">+{here.length - (compact ? 4 : 8)}</span>}</span>
                  {!compact && <span className="tr-n">{here.length || ''}</span>}
                </button>
              );
            })}
          </React.Fragment>
        ))}
        <div />
        {cfg.xLevels.map(l => <div key={l} className="tr-xlev">{l}</div>)}
      </div>
      <div className="tr-xaxis">{cfg.xLabel} →</div>
    </div>
  );
}

const fd = (d: string) => fmtDate(d, { short: true });
const pl = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** Rôles RH qui animent les séances : HRBP sur son périmètre, DRH sur toute l'entreprise. */
export const trScopeDepts = (s: State) => (s.role === 'hrbp' ? ['Produit', 'Tech'] : null);

// ---------- Page ----------
export function TalentReviewPage() {
  const { s, act } = useStore();
  const tr = s.talentReview;
  const [launch, setLaunch] = useState(false);
  const [openMin, setOpenMin] = useState<string | null>(null);
  const [dept, setDept] = useState<string>('all');
  const people = orgPeople(s);
  if (tr.session && s.pageArg?.startsWith('seance')) return <Session />;
  const depts = trScopeDepts(s);
  const pool = people.filter(p => (!depts || depts.includes(p.dept)) && p.id !== 'thomas' && !(p.exitDate && p.exitDate < s.today) && !(p.hireDate && p.hireDate > s.today));
  const deptList = [...new Set(pool.map(p => p.dept))];
  const shown = pool.filter(p => dept === 'all' || p.dept === dept);
  const items: Item[] = shown.map(p => { const lp = lastPlacement(tr, p.id); if (!lp) return null; const prev = tr.history.filter(h => h.pid === p.id && h.date < lp.date).sort((a, b) => b.date.localeCompare(a.date))[0]; return { pid: p.id, perf: lp.perf, pot: lp.pot, moved: prev ? Math.sign(lp.perf + lp.pot - prev.perf - prev.pot) : 0 }; }).filter(Boolean) as Item[];
  const notReviewed = shown.filter(p => !lastPlacement(tr, p.id));
  // Successions à risque : positions Leadership sans successeur prêt maintenant.
  const gaps = pool.filter(p => s.leaders.includes(p.id)).map(p => ({ p, succ: successorsOf(tr, p.id), risk: riskOf(tr, p.id) })).filter(g => !g.succ.some(x => x.h === 'now'));
  const atRisk = pool.filter(p => (riskOf(tr, p.id)?.level ?? 0) >= 3);
  const upcoming = tr.reviews.filter(r => r.status === 'preparee').sort((a, b) => a.session.localeCompare(b.session));
  const closed = tr.reviews.filter(r => r.status === 'cloturee').sort((a, b) => (b.closedAt ?? '').localeCompare(a.closedAt ?? ''));
  const minR = tr.reviews.find(r => r.id === openMin);
  const chips = s.role === 'hrbp' ? ['Lance une talent review sur le département Produit', 'Lance une talent review sur les N-1 et N-2 de Claire', 'Qui sont les successeurs de Marc ?'] : ['Lance une talent review sur le département Marketing', 'Lance une talent review sur l’équipe de Thomas', 'Qui sont les successeurs de Claire ?'];
  return (
    <>
      <div className="page-h"><div><div className="eyebrow">Talent</div><h1>Talent review</h1><p className="muted">Performance, potentiel et successions, préparés par Orla et décidés en séance.</p></div>
        <div className="row" style={{ gap: 8 }}><button className="btn primary" onClick={() => setLaunch(true)} data-testid="tr-launch"><Icon n="spark" s={15} />Lancer une talent review</button></div></div>

      <section className="card tr-orla">
        <span className="ai-orb" aria-hidden="true" />
        <div><b>Dis à Orla sur qui porte la séance</b><small className="faint">Un département, l’équipe N-1 ou N-2 d’un manager, toute sa ligne. Orla prépare un one pager par personne, propose une position dans la grille et des successeurs, et demande le risque de départ aux managers qui ne l’ont pas renseigné.</small>
          <div className="tr-chips">{chips.map(c => <button key={c} type="button" className="chip" onClick={() => askVela(c)}>{c}</button>)}</div></div>
      </section>

      {upcoming.length > 0 && <section className="card" data-testid="tr-upcoming">
        <div className="card-h"><h3>Séances à venir</h3></div>
        {upcoming.map(r => (
          <div key={r.id} className="tr-rev">
            <div className="tr-rev-i"><b>{r.label}</b><small className="faint">{`${fmtDate(r.session, { day: true })} · ${pl(r.people.length, 'personne', 'personnes')} · ${r.scopeLabel}`}</small>
              <span className="tr-avs">{r.people.slice(0, 9).map(id => { const p = people.find(x => x.id === id); return p ? <Avatar key={id} name={p.name} hue={p.hue} size="sm" pid={null} /> : null; })}</span></div>
            <button className="btn primary sm" onClick={() => startSession(s, act, r)} data-testid="tr-start">{tr.session?.id === r.id ? 'Reprendre la séance' : 'Démarrer la séance'}</button>
          </div>
        ))}
      </section>}

      <div className="tr-cols">
        <section className="card" data-testid="tr-matrix">
          <div className="card-h"><div><h3>{`Matrice ${s.talentReview.cfg.cols === 4 ? '12' : '9'} cases`}</h3><small className="faint">Dernière position de chaque personne, toutes séances confondues. ↑ ↓ : évolution depuis la séance précédente.</small></div>
            {deptList.length > 1 && <select className="input" value={dept} onChange={e => setDept(e.target.value)} aria-label="Département"><option value="all">Tout mon périmètre</option>{deptList.map(d => <option key={d} value={d}>{d}</option>)}</select>}</div>
          <TalentGrid cfg={tr.cfg} items={items} people={people} onCell={undefined} />
          {notReviewed.length > 0 && <p className="faint" style={{ marginTop: 10 }}>{`Jamais revus : ${notReviewed.slice(0, 6).map(p => p.name).join(', ')}${notReviewed.length > 6 ? ` et ${notReviewed.length - 6} autres` : ''}.`}</p>}
        </section>
        <div className="col" style={{ gap: 16 }}>
          <section className="card tr-alert" data-testid="tr-gaps">
            <div className="card-h"><h3><span className="ai-chip">IA</span> Orla a repéré</h3></div>
            {gaps.length === 0 && atRisk.length === 0 && <p className="faint">Rien à signaler sur les successions.</p>}
            {gaps.slice(0, 4).map(g => <div key={g.p.id} className="tr-gap"><Avatar name={g.p.name} hue={g.p.hue} size="sm" /><div><b>{g.p.title}</b><small className="faint">{g.succ.length ? `${g.p.name} · ${g.succ.length} successeur${g.succ.length > 1 ? 's' : ''}, aucun prêt maintenant` : `${g.p.name} · position Leadership sans successeur identifié`}</small></div></div>)}
            {atRisk.slice(0, 3).map(p => <div key={p.id} className="tr-gap"><Avatar name={p.name} hue={p.hue} size="sm" /><div><b>{p.name}</b><small className="faint">{`Risque de départ élevé · ${fullProfileSafe(p, s)}`}</small></div><button className="btn sm ghost" onClick={() => act.go('profil', p.id)}>Profil</button></div>)}
          </section>
          <section className="card">
            <div className="card-h"><h3>Séances passées</h3></div>
            {closed.length === 0 && <p className="faint">Aucune séance enregistrée.</p>}
            {closed.map(r => <div key={r.id} className="tr-rev"><div className="tr-rev-i"><b>{r.label}</b><small className="faint">{`Enregistrée le ${fmtDate(r.closedAt ?? r.session)} · ${pl(r.people.length, 'personne', 'personnes')}`}</small></div><button className="btn sm" onClick={() => setOpenMin(r.id)}>Compte rendu</button></div>)}
          </section>
        </div>
      </div>
      {launch && <LaunchModal onClose={() => setLaunch(false)} />}
      {minR && <Modal title={minR.label} sub={`Enregistrée le ${fmtDate(minR.closedAt ?? minR.session)}${minR.sentTo?.length ? ` · envoyée à ${minR.sentTo.length} participants` : ''}`} onClose={() => setOpenMin(null)} footer={<><button className="btn" onClick={() => exportPpt(act, minR)}>Exporter en PowerPoint</button><button className="btn primary" onClick={() => setOpenMin(null)}>Fermer</button></>}><pre className="tr-min">{minR.minutes}</pre></Modal>}
    </>
  );
}
function fullProfileSafe(p: Mini, s: State) { const r = riskOf(s.talentReview, p.id); return r ? `évalué le ${fd(r.date)}` : ''; }

export function exportPpt(act: ReturnType<typeof useStore>['act'], r: TReview) {
  act.toast(L(`Présentation générée : ${r.people.length + 3} diapositives (grille, une par personne, successions, actions). Fichier « ${r.label} ».pptx`, `Deck generated: ${r.people.length + 3} slides (grid, one per person, successions, actions). File “${r.label}”.pptx`));
}

/** Prépare la séance : une proposition d'Orla par personne. */
export function startSession(s: State, act: ReturnType<typeof useStore>['act'], r: TReview) {
  const drafts: Record<string, Draft> = {};
  for (const pid of r.people) { const p = propose(s, pid); drafts[pid] = { perf: p.perf, pot: p.pot, successors: p.successors, note: '', risk: p.risk }; }
  act.trStart(r.id, drafts);
  act.go('talentreview', 'seance');
}

/** Crée la séance sur un périmètre (bouton ou Orla). */
export function createReview(s: State, act: ReturnType<typeof useStore>['act'], sc: TRScope, date?: string): TReview {
  const ppl = scopePeopleTR(s, sc).map(p => p.id);
  const label = sc.kind === 'dept' ? `Talent review ${sc.dept}` : `Talent review ${scopeLabel(s, sc)}`;
  const me = ROLE_PERSON[s.role];
  const r: TReview = { id: 'tr-' + Date.now().toString(36), label, scope: sc, scopeLabel: scopeLabel(s, sc), people: ppl, createdAt: s.today, session: date ?? sessionDate(s.today), by: s.role, status: 'preparee', participants: trParticipants(s, sc, me) };
  act.trCreate(r);
  return r;
}
/** Participants : l'animateur RH, la DRH et les managers du périmètre qui ne sont pas eux-mêmes revus. */
export function trParticipants(s: State, sc: TRScope, me: string) {
  const ppl = scopePeopleTR(s, sc).map(p => p.id);
  const mgrs = [...new Set(scopePeopleTR(s, sc).map(p => p.managerId).filter(Boolean) as string[])].filter(m => !ppl.includes(m));
  return [...new Set([me, 'helene', ...mgrs])];
}
/** Managers du périmètre qui n'ont pas encore renseigné le risque de départ. */
export function missingRisk(s: State, ppl: string[]) { return ppl.filter(id => !riskOf(s.talentReview, id)); }

function LaunchModal({ onClose }: { onClose: () => void }) {
  const { s, act } = useStore();
  const depts = trScopeDepts(s) ?? ['Produit', 'Tech', 'Marketing', 'Sales', 'Customer Success'];
  const mgrs = orgPeople(s).filter(p => orgPeople(s).some(x => x.managerId === p.id) && (!trScopeDepts(s) || trScopeDepts(s)!.includes(p.dept) || p.id === 'thomas'));
  const [kind, setKind] = useState<'dept' | 'mgr'>('dept');
  const [dept, setDept] = useState(depts[0]);
  const [mgr, setMgr] = useState(s.role === 'hrbp' ? 'claire' : 'thomas');
  const [depth, setDepth] = useState<1 | 2 | 9>(1);
  const [date, setDate] = useState(sessionDate(s.today));
  const sc: TRScope = kind === 'dept' ? { kind: 'dept', dept } : { kind: 'mgr', mgr, depth };
  const ppl = scopePeopleTR(s, sc);
  const miss = missingRisk(s, ppl.map(p => p.id));
  const go = () => { const r = createReview(s, act, sc, date); act.toast(`${r.label} préparée pour le ${fmtDate(r.session)} : ${pl(r.people.length, 'one pager', 'one pagers')}${miss.length ? `, risque de départ demandé pour ${miss.length} personne${miss.length > 1 ? 's' : ''}` : ''}`); onClose(); };
  return (
    <Modal title="Lancer une talent review" sub="Choisis le périmètre : Orla prépare le reste." onClose={onClose} footer={<><button className="btn" onClick={onClose}>Annuler</button><button className="btn primary" disabled={!ppl.length} onClick={go} data-testid="tr-create">Préparer la séance</button></>}>
      <div className="seg" role="group" aria-label="Type de périmètre" style={{ marginBottom: 12 }}><button className={kind === 'dept' ? 'on' : ''} onClick={() => setKind('dept')}>Département</button><button className={kind === 'mgr' ? 'on' : ''} onClick={() => setKind('mgr')}>Équipe d’un manager</button></div>
      {kind === 'dept' ? <div className="field"><label>Département</label><select className="input" value={dept} onChange={e => setDept(e.target.value)}>{depts.map(d => <option key={d}>{d}</option>)}</select></div>
        : <><div className="field"><label>Manager</label><select className="input" value={mgr} onChange={e => setMgr(e.target.value)}>{mgrs.map(m => <option key={m.id} value={m.id}>{m.name}, {m.title}</option>)}</select></div>
          <div className="seg" role="group" aria-label="Profondeur"><button className={depth === 1 ? 'on' : ''} onClick={() => setDepth(1)}>N-1</button><button className={depth === 2 ? 'on' : ''} onClick={() => setDepth(2)}>N-1 et N-2</button><button className={depth === 9 ? 'on' : ''} onClick={() => setDepth(9)}>Toute la ligne</button></div></>}
      <div className="field" style={{ marginTop: 12 }}><label>Date de la séance</label><input className="input" type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
      <div className="tr-pop"><b>{pl(ppl.length, 'personne', 'personnes')}</b><span className="tr-avs">{ppl.slice(0, 12).map(p => <Avatar key={p.id} name={p.name} hue={p.hue} size="sm" pid={null} />)}</span></div>
      <ul className="tr-prep">
        <li>Un one pager par personne : parcours chez Orféo et avant, compétences, aspirations, risque de départ, objectifs en cours, deux dernières évaluations.</li>
        <li>Une position proposée dans la grille à partir des notes calibrées et de la séance précédente, et des successeurs suggérés.</li>
        {miss.length > 0 && <li>{`Risque de départ demandé aux managers pour ${miss.length} personne${miss.length > 1 ? 's' : ''} qui n’en ont pas.`}</li>}
      </ul>
    </Modal>
  );
}

// ---------- One pager ----------
export function OnePager({ pid, draft }: { pid: string; draft?: Draft }) {
  const { s } = useStore();
  const p = orgPeople(s).find(x => x.id === pid); if (!p) return null;
  const F = fullProfile(p, s);
  const g = GRADES.find(x => x.code === F.grade);
  const ten = p.hireDate ? diffDays(s.today, p.hireDate) / 365.25 : 0;
  const asp = aspirationOf(s, pid);
  const sk = skillsLite(s, pid);
  const rk = draft?.risk ? { level: draft.risk } : riskOf(s.talentReview, pid);
  const rkFull = riskOf(s.talentReview, pid);
  const objs = (s.objectives[pid] ?? []).filter(o => o.active).slice(0, 3);
  const revs = lastTwoReviews(s, pid);
  const steps = F.timeline.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const prior = priorOf(p);
  const mgr = orgPeople(s).find(x => x.id === p.managerId);
  return (
    <article className="card tr-op" data-testid="tr-onepager">
      <header className="tr-op-h">
        <Avatar name={p.name} hue={p.hue} size="lg" />
        <div className="tr-op-id"><h2>{p.name}</h2><span className="muted">{p.title} · {p.dept} · {p.location}</span>
          <small className="faint">{`${g ? g.code : F.grade} · chez Orféo depuis ${ten < 1 ? `${Math.max(1, Math.round(ten * 12))} mois` : `${ten.toFixed(1).replace('.', ',')} ans`}${mgr ? ` · manager ${mgr.name}` : ''}`}</small>
          <span className="tr-flags">{s.hipo.includes(pid) && <span className="pill accent">★ High potential</span>}{s.leaders.includes(pid) && <span className="pill info">◆ Leadership position</span>}{rk && <span className={'pill ' + (rk.level >= 3 ? 'bad' : rk.level === 2 ? 'warn' : 'good')}>{`Risque de départ ${RISK_L[rk.level].toLowerCase()}`}</span>}</span></div>
      </header>
      <div className="tr-op-g">
        <section><h4>Parcours chez Orféo</h4><ul className="tr-tl">{steps.map(x => <li key={x.date + x.title}><span className="faint">{fd(x.date)}</span><span>{x.title}{x.detail ? <small className="faint"> · {x.detail}</small> : null}</span></li>)}</ul>
          <h4>Avant Orféo</h4><ul className="tr-tl">{prior.map(x => <li key={x}><span>{x}</span></li>)}</ul></section>
        <section><h4>Compétences</h4><div className="tr-skills">{sk.map(x => <span key={x.name} className="tr-sk"><span>{x.name}</span><span className="tr-dots" aria-label={['', 'Débutant', 'Avancé', 'Expert'][x.level]}>{[1, 2, 3].map(i => <i key={i} className={i <= x.level ? 'on' : ''} />)}</span></span>)}</div>
          <h4>Aspirations</h4>{asp ? <p className="tr-asp">« {asp.text} »{asp.open ? <small className="faint"> · ouvert à la mobilité</small> : null}</p> : <p className="faint">Pas encore exprimées.</p>}
          <h4>Risque de départ</h4>{rkFull ? <p className="tr-risk">{`${RISK_L[rkFull.level]}, évalué le ${fd(rkFull.date)} (${rkFull.src.toLowerCase()})`}</p> : <p className="faint">Non renseigné : Orla l’a demandé au manager.</p>}</section>
        <section><h4>Objectifs en cours</h4>{objs.length ? objs.map(o => <div key={o.id} className="tr-obj"><span>{o.title}</span><div className="pbar"><span style={{ width: o.progress + '%' }} /></div><small className="faint">{o.progress} %</small></div>) : <p className="faint">Aucun objectif actif.</p>}
          <h4>Deux dernières évaluations</h4>{revs.length ? <div className="tr-revs">{revs.map(r => <div key={r.year} className="tr-rv"><b className="num">{r.perf}/5</b><span>{r.label}</span><small className="faint">{PERF_L[r.perf]}{r.self ? ` · auto-évaluation ${r.self}/5` : ''}{r.done ? '' : ' · en cours'}</small></div>)}</div> : <p className="faint">Pas encore d’évaluation.</p>}</section>
      </div>
    </article>
  );
}

// ---------- Séance ----------
function Session() {
  const { s, act } = useStore();
  const tr = s.talentReview; const se = tr.session!;
  const r = tr.reviews.find(x => x.id === se.id)!;
  const people = orgPeople(s);
  const pid = r.people[se.idx];
  const d = se.drafts[pid];
  const [addOpen, setAddOpen] = useState(false);
  const why = useMemo(() => propose(s, pid).why, [pid]);
  if (se.done) return <Minutes r={r} />;
  const items: Item[] = r.people.map(id => ({ pid: id, perf: se.drafts[id].perf, pot: se.drafts[id].pot }));
  const sugg = suggestSuccessors(s, pid, d.successors.map(x => x.id));
  const P = (id: string) => people.find(x => x.id === id);
  const last = se.idx === r.people.length - 1;
  return (
    <div className="tr-session" data-testid="tr-session">
      <div className="tr-s-top">
        <button className="btn ghost sm" onClick={() => act.go('talentreview')}>← Talent review</button>
        <div className="tr-s-t"><b>{r.label}</b><small className="faint">{`Séance du ${fmtDate(s.today, { day: true })} · ${se.idx + 1} sur ${r.people.length}`}</small></div>
        <div className="tr-dots-p" aria-label="Avancement">{r.people.map((id, i) => <button key={id} className={(i === se.idx ? 'on ' : '') + (se.drafts[id].touched ? 'done' : '')} onClick={() => act.trGo(i)} title={P(id)?.name} aria-label={P(id)?.name} />)}</div>
        <div className="row" style={{ gap: 6 }}><button className="btn sm" disabled={se.idx === 0} onClick={() => act.trGo(se.idx - 1)}>Précédent</button>{last ? <button className="btn sm primary" onClick={() => act.trGo(se.idx, true)} data-testid="tr-finish">Terminer la séance</button> : <button className="btn sm primary" onClick={() => act.trGo(se.idx + 1)} data-testid="tr-next">Suivant</button>}</div>
      </div>
      <div className="tr-s-grid">
        <OnePager pid={pid} draft={d} />
        <aside className="col tr-s-side">
          <section className="card">
            <div className="card-h"><h3>Position</h3><span className={'pill ' + (boxTone(tr.cfg, d.perf, d.pot) === 'top' || boxTone(tr.cfg, d.perf, d.pot) === 'good' ? 'good' : boxTone(tr.cfg, d.perf, d.pot) === 'low' ? 'bad' : 'warn')} data-testid="tr-box">{boxName(tr.cfg, d.perf, d.pot)}</span></div>
            <TalentGrid cfg={tr.cfg} items={items} current={pid} people={people} compact onCell={(perf, pot) => act.trDraft(pid, { perf, pot })} />
            {!d.touched && why.length > 0 && <div className="tr-why"><span className="ai-chip">IA</span><span>{`Proposé par Orla : ${why.join(' ; ')}.`}</span></div>}
          </section>
          <section className="card">
            <div className="card-h"><h3>{`Successeurs de ${P(pid)?.name.split(' ')[0]}`}</h3><button className="btn sm" onClick={() => setAddOpen(!addOpen)}>+ Ajouter</button></div>
            {d.successors.length === 0 && <p className="faint">Aucun successeur pour l’instant.</p>}
            {d.successors.map(x => { const q = P(x.id); return q ? (
              <div key={x.id} className="tr-succ"><Avatar name={q.name} hue={q.hue} size="sm" /><span className="tr-succ-n"><b>{q.name}</b><small className="faint">{q.title}</small></span>
                <select className="input sm" value={x.h} onChange={e => act.trDraft(pid, { successors: d.successors.map(y => y.id === x.id ? { ...y, h: e.target.value as Horizon } : y) })} aria-label="Horizon">{HORIZONS.map(h => <option key={h} value={h}>{HORIZON_L[h]}</option>)}</select>
                <button className="btn ghost sm" aria-label={`Retirer ${q.name}`} onClick={() => act.trDraft(pid, { successors: d.successors.filter(y => y.id !== x.id) })}>✕</button></div>) : null; })}
            {(addOpen || d.successors.length === 0) && sugg.length > 0 && <div className="tr-sugg"><small className="faint">Suggestions d’Orla</small>{sugg.map(x => { const q = P(x.id); return q ? <button key={x.id} className="tr-sugg-b" onClick={() => { act.trDraft(pid, { successors: [...d.successors, { id: x.id, h: x.h }] }); setAddOpen(false); }}><Avatar name={q.name} hue={q.hue} size="sm" pid={null} /><span><b>{q.name}</b><small className="faint">{`${HORIZON_L[x.h]} · ${x.why}`}</small></span><span className="tr-plus">+</span></button> : null; })}</div>}
          </section>
          <section className="card">
            <div className="card-h"><h3>Risque de départ</h3></div>
            <div className="seg" role="group" aria-label="Risque de départ">{([1, 2, 3] as Risk[]).map(k => <button key={k} className={d.risk === k ? 'on' : ''} onClick={() => act.trDraft(pid, { risk: k })}>{RISK_L[k]}</button>)}</div>
            <div className="field" style={{ marginTop: 12 }}><label>Notes de séance</label><textarea className="input" rows={3} value={d.note} onChange={e => act.trDraft(pid, { note: e.target.value })} placeholder="Ex. : mentorat par Marc, mission transverse au premier semestre" /></div>
            <button className="btn sm" onClick={() => askVela(`Note pour ${P(pid)?.name.split(' ')[0]} : `)}><Icon n="mic" s={14} />Dicter à Orla</button>
          </section>
        </aside>
      </div>
      <p className="faint tr-voice-hint">{`À la voix : « place ${P(pid)?.name.split(' ')[0]} en ${boxName(tr.cfg, tr.cfg.cols - 1, 2)} », « ${sugg[0] ? P(sugg[0].id)?.name.split(' ')[0] : 'Paul'} successeur dans 1 à 2 ans », « risque de départ moyen », « suivant », « termine la séance ».`}</p>
    </div>
  );
}

/** Compte rendu rédigé par Orla à partir des décisions de séance. */
export function buildMinutes(s: State, r: TReview): string {
  const se = s.talentReview.session; if (!se) return r.minutes ?? '';
  const P = (id: string) => orgPeople(s).find(x => x.id === id);
  const c = s.talentReview.cfg;
  const lines: string[] = [];
  const en = EN();
  lines.push(en ? `${r.label}, session of ${fmtDate(s.today)}. ${r.people.length} people reviewed. Participants: ${r.participants.map(id => P(id)?.name).filter(Boolean).join(', ')}.` : `${r.label}, séance du ${fmtDate(s.today)}. ${r.people.length} personnes revues. Participants : ${r.participants.map(id => P(id)?.name).filter(Boolean).join(', ')}.`);
  lines.push('');
  lines.push(en ? 'Positions' : 'Positions');
  for (const pid of r.people) {
    const d = se.drafts[pid]; const p = P(pid); if (!p) continue;
    const prev = lastPlacement(s.talentReview, pid);
    const mv = prev ? (d.perf + d.pot > prev.perf + prev.pot ? (en ? ', up since the last review' : ', en progression depuis la séance précédente') : d.perf + d.pot < prev.perf + prev.pot ? (en ? ', down since the last review' : ', en recul depuis la séance précédente') : '') : (en ? ', first review' : ', première talent review');
    lines.push(`  ${p.name}${en ? ':' : ' :'} ${tx(boxName(c, d.perf, d.pot))} (${tx(c.xLabel).toLowerCase()} ${tx(c.xLevels[d.perf]).toLowerCase()}, ${tx(c.yLabel).toLowerCase()} ${tx(c.yLevels[d.pot]).toLowerCase()})${mv}${d.risk ? (en ? `, flight risk ${['', 'low', 'medium', 'high'][d.risk]}` : `, risque de départ ${RISK_L[d.risk].toLowerCase()}`) : ''}.`);
  }
  const succ = r.people.filter(pid => se.drafts[pid].successors.length);
  if (succ.length) { lines.push(''); lines.push(en ? 'Successions' : 'Successions'); for (const pid of succ) lines.push(`  ${tx(P(pid)?.title ?? '')} (${P(pid)?.name})${en ? ':' : ' :'} ${se.drafts[pid].successors.map(x => `${P(x.id)?.name} ${en ? { now: 'ready now', '1-2': 'in 1 to 2 years', '3-5': 'in 3 to 5 years' }[x.h] : HORIZON_L[x.h].toLowerCase()}`).join(', ')}.`); }
  const notes = r.people.filter(pid => se.drafts[pid].note.trim());
  const high = r.people.filter(pid => (se.drafts[pid].risk ?? 0) >= 3);
  lines.push(''); lines.push(en ? 'Actions' : 'Actions');
  for (const pid of notes) lines.push(`  ${P(pid)?.name}${en ? ':' : ' :'} ${se.drafts[pid].note.trim()}`);
  for (const pid of high) lines.push(en ? `  ${P(pid)?.name}: retention plan to agree with the manager within 30 days.` : `  ${P(pid)?.name} : plan de rétention à définir avec le manager sous 30 jours.`);
  const noNow = r.people.filter(pid => s.leaders.includes(pid) && !se.drafts[pid].successors.some(x => x.h === 'now'));
  for (const pid of noNow) lines.push(en ? `  ${tx(P(pid)?.title ?? '')}: no successor ready now, development plan for the identified successors.` : `  ${P(pid)?.title} : aucun successeur prêt maintenant, plan de développement des successeurs identifiés.`);
  if (!notes.length && !high.length && !noNow.length) lines.push(en ? '  None.' : '  Aucune.');
  lines.push('');
  lines.push(en ? `Recorded in Orla on ${fmtDate(s.today)}. Positions and successors are visible in each private profile to the roles set by the HRIS admin.` : `Enregistré dans Orla le ${fmtDate(s.today)}. Positions et successeurs visibles dans le profil privé de chacun pour les rôles choisis par l’Admin HRIS.`);
  return lines.join('\n');
}

function Minutes({ r }: { r: TReview }) {
  const { s, act } = useStore();
  const se = s.talentReview.session!;
  const people = orgPeople(s);
  const [text, setText] = useState(() => buildMinutes(s, r));
  const [to, setTo] = useState<string[]>(r.participants);
  const items: Item[] = r.people.map(id => ({ pid: id, perf: se.drafts[id].perf, pot: se.drafts[id].pot }));
  const close = () => { act.trClose(r.id, text, to); act.go('talentreview'); act.toast(`Séance enregistrée le ${fmtDate(s.today)} : ${pl(r.people.length, 'décision', 'décisions')} datées dans les profils, compte rendu envoyé à ${pl(to.length, 'participant', 'participants')}`); };
  return (
    <div className="tr-session" data-testid="tr-minutes">
      <div className="tr-s-top"><button className="btn ghost sm" onClick={() => act.trGo(r.people.length - 1)}>← Revenir à la séance</button><div className="tr-s-t"><b>Compte rendu</b><small className="faint">Rédigé par Orla à partir des décisions, modifiable avant envoi</small></div></div>
      <div className="tr-s-grid">
        <section className="card"><textarea className="input tr-min-edit" value={text} onChange={e => setText(e.target.value)} aria-label="Compte rendu" rows={18} /></section>
        <aside className="col tr-s-side">
          <section className="card"><div className="card-h"><h3>Grille après séance</h3></div><TalentGrid cfg={s.talentReview.cfg} items={items} people={people} compact /></section>
          <section className="card"><div className="card-h"><h3>Envoyer à</h3></div>
            {r.participants.map(id => { const p = people.find(x => x.id === id); return p ? <label key={id} className="check"><input type="checkbox" checked={to.includes(id)} onChange={e => setTo(e.target.checked ? [...to, id] : to.filter(x => x !== id))} /><span>{p.name}, {p.title}</span></label> : null; })}
            <div className="col" style={{ gap: 8, marginTop: 12 }}>
              <button className="btn primary" onClick={close} data-testid="tr-close">Enregistrer et envoyer le compte rendu</button>
              <button className="btn" onClick={() => exportPpt(act, r)}>Exporter en PowerPoint</button>
            </div>
            <small className="faint" style={{ display: 'block', marginTop: 8 }}>{`Chaque décision est enregistrée avec la date du ${fmtDate(s.today)} et reste consultable dans l’historique.`}</small>
          </section>
        </aside>
      </div>
    </div>
  );
}

// ---------- Portlet du profil privé ----------
export function TalentPortlet({ pid }: { pid: string }) {
  const { s, act } = useStore();
  const tr = s.talentReview; const me = ROLE_PERSON[s.role];
  const people = orgPeople(s);
  const see = canSeeTalentSafe(s, pid, me), edit = canEditRiskSafe(s, pid, me);
  if (!see && !edit) return null;
  const lp = lastPlacement(tr, pid); const rk = riskOf(tr, pid);
  const succ = successorsOf(tr, pid); const of = canSucceed(tr, pid);
  const P = (id: string) => people.find(x => x.id === id);
  const hist = tr.history.filter(h => h.pid === pid).sort((a, b) => b.date.localeCompare(a.date));
  return (
    <section className="card portlet" id="pl-talent" data-testid="tr-portlet">
      <div className="portlet-h"><h3><span className="portlet-i" aria-hidden="true">▣</span>Talent review</h3>{see && <button className="btn ghost sm" onClick={() => act.go('talentreview')}>Ouvrir</button>}</div>
      <div className="portlet-b">
        {see && <>
          {lp ? <div className="tr-pp"><TalentGrid cfg={tr.cfg} items={[{ pid, perf: lp.perf, pot: lp.pot }]} current={pid} people={people} compact /><div><b>{boxName(tr.cfg, lp.perf, lp.pot)}</b><small className="faint">{`Enregistré le ${fmtDate(lp.date)} · ${tr.reviews.find(x => x.id === lp.review)?.label ?? ''}`}</small>{hist.length > 1 && <small className="faint">{`Avant : ${hist.slice(1, 3).map(h => `${boxName(tr.cfg, h.perf, h.pot)} (${fd(h.date)})`).join(', ')}`}</small>}{lp.note && <small className="faint">{`Note : ${lp.note}`}</small>}</div></div> : <p className="faint">Pas encore revu en talent review.</p>}
          <div className="pf-sub">Successeurs potentiels</div>
          {succ.length ? succ.map(x => { const q = P(x.id); return q ? <div key={x.id} className="tr-succ ro"><Avatar name={q.name} hue={q.hue} size="sm" /><span className="tr-succ-n"><button className="link" onClick={() => act.go('profil', q.id)}>{q.name}</button><small className="faint">{q.title}</small></span><span className={'pill ' + (x.h === 'now' ? 'good' : x.h === '1-2' ? 'info' : '')}>{HORIZON_L[x.h]}</span></div> : null; }) : <p className="faint">Aucun successeur identifié.</p>}
          {of.length > 0 && <><div className="pf-sub">Identifié comme successeur de</div>{of.map(x => { const q = P(x.of); return q ? <div key={x.of} className="tr-succ ro"><Avatar name={q.name} hue={q.hue} size="sm" /><span className="tr-succ-n"><b>{q.title}</b><small className="faint">{q.name}</small></span><span className="pill">{HORIZON_L[x.h]}</span></div> : null; })}</>}
        </>}
        <div className="pf-sub">Risque de départ</div>
        {edit ? <div className="seg" role="group" aria-label="Risque de départ">{([1, 2, 3] as Risk[]).map(k => <button key={k} className={rk?.level === k ? 'on' : ''} onClick={() => { act.trSetRisk(pid, k, 'Profil'); act.toast(`Risque de départ ${RISK_L[k].toLowerCase()} enregistré le ${fmtDate(s.today)}`); }}>{RISK_L[k]}</button>)}</div> : null}
        <small className="faint">{rk ? `${RISK_L[rk.level]}, évalué le ${fmtDate(rk.date)} par ${P(rk.by)?.name ?? rk.by} (${rk.src.toLowerCase()})` : 'Non renseigné.'}</small>
        {see && <small className="faint" style={{ display: 'block', marginTop: 8 }}>Visible par les rôles choisis dans l’Administration, jamais par la personne elle-même.</small>}
      </div>
    </section>
  );
}
void lastRating;
