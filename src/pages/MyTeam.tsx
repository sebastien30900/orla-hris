import React, { useState } from 'react';
import { useStore, schedule } from '../store';
import { Avatar, Modal } from '../ui';
import { fmtDate, diffDays, addDays } from '../util';
import { ALL, byId, reportsOf, PROFILES, Profile, STATIC_VACANCY, REQUESTS, Mini, hash, Step } from '../team';
import { ManagerTeam } from './Manager';

const ME = 'marc';
const DECIDED: Record<string, 'ok' | 'ko'> = {};
const years = (from: string, to: string) => diffDays(to, from) / 365.25;
const num1 = (v: number) => v.toFixed(1).replace('.', ',');

function journehMini(s: ReturnType<typeof useStore>['s']): Mini | null {
  const o = s.onboarding;
  if (!o?.employeeId) return null;
  return { id: 'journeh', name: 'Journeh Karimi', title: 'Cheffe de produit', dept: 'Produit', location: 'Lyon', hue: 12, managerId: ME, hireDate: o.startDate };
}

export function MyTeam() {
  const { s } = useStore();
  if (s.pageArg && s.pageArg !== 'arrivees') return <Summary id={s.pageArg} />;
  return <TeamHome />;
}

function TeamHome() {
  const { s, act } = useStore();
  const [all, setAll] = useState(false);
  const [plan, setPlan] = useState(false);
  const [, bump] = useState(0);
  const people = reportsOf(ME, all);
  const j = journehMini(s);
  const arriving = j && s.today < j.hireDate! ? j : null;
  const members = [...people, ...(j && !arriving ? [j] : [])];
  const profiled = members.filter(p => PROFILES[p.id]);
  const vacancies = [
    ...s.positions.filter(p => p.managerId === ME && p.status === 'approuvee' && !p.holderId).map(p => ({ id: p.id, code: p.code, title: p.title, grade: p.grade, managerId: ME, location: p.location, since: p.createdAt })),
    ...(all || STATIC_VACANCY.managerId === ME ? [STATIC_VACANCY] : []),
  ];
  const avgOrf = members.reduce((a, p) => a + years(p.hireDate ?? s.today, s.today), 0) / Math.max(1, members.length);
  const avgRole = profiled.reduce((a, p) => a + years(PROFILES[p.id].roleSince, s.today), 0) / Math.max(1, profiled.length);
  const trained = profiled.filter(p => PROFILES[p.id].trainedLastYear).length / Math.max(1, profiled.length);
  const reviewed = profiled.filter(p => PROFILES[p.id].reviewed).length / Math.max(1, profiled.length);
  const reqs = REQUESTS.filter(r => (all ? people.some(p => p.id === r.who) : byId(r.who)?.managerId === ME));
  const pending = reqs.filter(r => !DECIDED[r.id]);
  const decide = (id: string, d: 'ok' | 'ko') => { DECIDED[id] = d; bump(n => n + 1); act.toast(d === 'ok' ? 'Demande approuvée, le collaborateur est prévenu' : 'Demande refusée, un message est demandé au collaborateur'); };

  return (
    <>
      <div className="page-h">
        <div><div className="eyebrow">Espace manager</div><h1>Mon équipe</h1><p className="muted">Produit · {people.length} personnes {all ? 'sur toute ta ligne' : 'en direct'}</p></div>
        <div className="seg" role="group" aria-label="Périmètre">
          <button className={!all ? 'on' : ''} onClick={() => setAll(false)}>Équipe directe</button>
          <button className={all ? 'on' : ''} onClick={() => setAll(true)}>Toute ma ligne</button>
        </div>
      </div>

      <section className="card glance">
        <div className="card-h"><h3>En un coup d’œil</h3><button className="link" onClick={() => act.go('reporting')}>Voir le reporting de ma ligne</button></div>
        <div className="glance-g">
          <G ico="◉" v={String(members.length)} l="Personnes dans mon équipe" />
          <G ico="◷" v={num1(avgOrf) + ' ans'} l="Ancienneté moyenne chez Orféo" />
          <G ico="◴" v={num1(avgRole) + ' ans'} l="Ancienneté moyenne dans le poste" />
          <G ico="✎" v={Math.round(trained * 100) + ' %'} l="Formés sur les 12 derniers mois" />
          <G ico="◬" v={Math.round(reviewed * 100) + ' %'} l="Évalués lors de la dernière revue" />
          <G ico="➜" v={String(vacancies.length + (arriving ? 1 : 0))} l={`${vacancies.length} poste${vacancies.length > 1 ? 's' : ''} vacant${vacancies.length > 1 ? 's' : ''}, ${arriving ? 1 : 0} arrivée`} />
        </div>
      </section>

      <section className="card">
        <div className="card-h"><h3>Organigramme</h3><span className="faint">Touche une personne pour ouvrir sa fiche</span></div>
        <div className="scroll-x"><div className="otree">
          <Node p={byId(ME)!} root onOpen={id => act.go('equipe', id)} />
          <Children parent={ME} all={all} s={s} vacancies={vacancies} arriving={arriving} onOpen={id => act.go('equipe', id)} onVacant={id => s.positions.some(p => p.id === id) ? act.go('recrutement') : act.toast('Demande de recrutement envoyée à Camille Laurent')} />
        </div></div>
        <div className="legend" style={{ marginTop: 10 }}><span><span className="sw round" style={{ background: 'var(--good)' }} />Arrivée prévue</span><span><span className="sw round" style={{ background: 'var(--signal)' }} />Poste vacant</span></div>
      </section>

      {s.onboarding?.sent.manager && (
        <section className="card arrive-sec">
          <div className="card-h"><h3>Préparer l’arrivée de Journeh</h3><span className="pill good">{diffDays(s.onboarding.startDate, s.today) > 0 ? `Arrive dans ${diffDays(s.onboarding.startDate, s.today)} jours` : 'Arrivée'}</span></div>
          <ManagerTeam embedded />
        </section>
      )}

      <section className="card">
        <div className="card-h"><h3>Mes validations <span className="todo-n" style={{ marginLeft: 6 }}>{pending.length}</span></h3><span className="faint">Congés, télétravail, formation, notes de frais</span></div>
        {!reqs.length && <p className="faint">Aucune demande.</p>}
        <div className="scroll-x">
          <table className="t resp appr">
            <thead><tr><th>Collaborateur</th><th>Demande</th><th>Période</th><th>Statut</th><th>Actions</th></tr></thead>
            <tbody>
              {reqs.map(r => { const p = byId(r.who)!; const d = DECIDED[r.id]; return (
                <tr key={r.id}>
                  <td className="lead"><button className="person-l" onClick={() => act.go('equipe', p.id)}><Avatar name={p.name} hue={p.hue} size="sm" /><span><b>{p.name}</b><small>{p.title}</small></span></button></td>
                  <td data-label="Demande"><b>{r.kind}</b><div><span className="pill">{r.cat}</span>{r.detail && <span className="faint"> {r.detail}</span>}</div></td>
                  <td data-label="Période">{fmtDate(r.from, { short: true })}{r.to && r.to !== r.from ? ` au ${fmtDate(r.to, { short: true })}` : ''}{r.days && <div className="faint">{r.days}</div>}</td>
                  <td data-label="Statut"><span className={'pill ' + (d === 'ok' ? 'good' : d === 'ko' ? 'bad' : 'warn')}>{d === 'ok' ? 'Approuvée' : d === 'ko' ? 'Refusée' : 'En attente'}</span></td>
                  <td data-label="Actions">{!d && <span className="row" style={{ gap: 6 }}><button className="btn sm primary" onClick={() => decide(r.id, 'ok')} aria-label="Approuver">✓</button><button className="btn sm danger" onClick={() => decide(r.id, 'ko')} aria-label="Refuser">✕</button></span>}</td>
                </tr>
              ); })}
            </tbody>
          </table>
        </div>
        {pending.length > 1 && <button className="btn sm" style={{ marginTop: 10 }} onClick={() => { pending.forEach(r => (DECIDED[r.id] = 'ok')); bump(n => n + 1); act.toast(`${pending.length} demandes approuvées`); }}>Tout approuver</button>}
      </section>

      <section className="card">
        <div className="card-h"><h3>Soldes de congés</h3><button className="btn sm" onClick={() => setPlan(true)}>Voir le planning de l’équipe</button></div>
        <Balances people={profiled} onOpen={id => act.go('equipe', id)} />
      </section>

      {plan && <Planning people={profiled} onClose={() => setPlan(false)} />}
    </>
  );
}

const G = ({ ico, v, l }: { ico: string; v: string; l: string }) => (
  <div className="g"><span className="g-ico" aria-hidden="true">{ico}</span><div><b className="num">{v}</b><span>{l}</span></div></div>
);

function Node({ p, root, onOpen, count, onToggle, open }: { p: Mini; root?: boolean; onOpen: (id: string) => void; count?: number; onToggle?: () => void; open?: boolean }) {
  return (
    <div className={'onode' + (root ? ' root' : '')}>
      <button className="onode-b" onClick={() => onOpen(p.id)} disabled={root}>
        <Avatar name={p.name} hue={p.hue} size="lg" />
        <b>{p.name}</b><span className="faint">{p.title}</span><span className="faint">⌖ {p.location}</span>
      </button>
      {count ? <button className="onode-c" onClick={onToggle} aria-expanded={open}>{open ? '−' : '+'} {count}</button> : null}
    </div>
  );
}

function Children({ parent, all, s, vacancies, arriving, onOpen, onVacant }: { onVacant: (id: string) => void; parent: string; all: boolean; s: ReturnType<typeof useStore>['s']; vacancies: { id: string; code: string; title: string; grade: string; managerId: string; location: string; since: string }[]; arriving: Mini | null; onOpen: (id: string) => void }) {
  const [openSet, setOpen] = useState<Set<string>>(new Set());
  const kids = ALL.filter(p => p.managerId === parent);
  const vac = vacancies.filter(v => v.managerId === parent);
  const arr = arriving && parent === ME ? arriving : null;
  const joined = !arriving && s.onboarding?.employeeId && parent === ME ? journehMini(s) : null;
  if (!kids.length && !vac.length && !arr && !joined) return null;
  return (
    <div className="okids">
      {kids.map(k => {
        const sub = ALL.filter(p => p.managerId === k.id).length + vacancies.filter(v => v.managerId === k.id).length;
        const open = all || openSet.has(k.id);
        return (
          <div key={k.id} className="obranch">
            <Node p={k} onOpen={onOpen} count={sub} open={open} onToggle={() => { const n = new Set(openSet); n.has(k.id) ? n.delete(k.id) : n.add(k.id); setOpen(n); }} />
            {sub > 0 && open && <Children parent={k.id} all={all} s={s} vacancies={vacancies} arriving={null} onOpen={onOpen} onVacant={onVacant} />}
          </div>
        );
      })}
      {joined && <div className="obranch"><Node p={joined} onOpen={onOpen} /></div>}
      {arr && (
        <div className="obranch">
          <div className="onode arriving">
            <span className="ribbon">Arrive le {fmtDate(arr.hireDate!, { short: true, year: false })}</span>
            <button className="onode-b" onClick={() => onOpen('journeh')}>
              <Avatar name={arr.name} hue={arr.hue} size="lg" />
              <b>{arr.name}</b><span className="faint">{arr.title}</span><span className="pill good">J-{diffDays(arr.hireDate!, s.today)} · préboarding</span>
            </button>
          </div>
        </div>
      )}
      {vac.map(v => (
        <div key={v.id} className="obranch">
          <div className="onode vacant">
            <button className="onode-b" onClick={() => onVacant(v.id)}>
              <span className="vac-ico" aria-hidden="true">+</span>
              <b>Poste vacant</b><span className="faint">{v.title} · {v.grade}</span><span className="pill warn">{v.code} · ouvert le {fmtDate(v.since, { short: true, year: false })}</span>
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function Balances({ people, onOpen }: { people: Mini[]; onOpen: (id: string) => void }) {
  const rows = people.map(p => { const P = PROFILES[p.id]; const cp = P.cp[0] - P.cp[1], rtt = P.rtt[0] - P.rtt[1]; return { p, cp, rtt, rollover: P.rollover, total: cp + rtt + P.rollover }; }).sort((a, b) => b.total - a.total);
  const total = rows.reduce((a, r) => a + r.total, 0);
  const R = 44, C = 2 * Math.PI * R;
  return (
    <div className="bal">
      <div className="ring">
        <svg width="120" height="120" viewBox="0 0 120 120" role="img" aria-label={`${total} jours restants au total`}>
          <circle cx="60" cy="60" r={R} fill="none" stroke="var(--line)" strokeWidth="10" />
          <circle cx="60" cy="60" r={R} fill="none" stroke="var(--accent)" strokeWidth="10" strokeDasharray={`${C * 0.72} ${C}`} transform="rotate(-90 60 60)" strokeLinecap="round" />
        </svg>
        <div className="ring-v"><b className="num">{total}</b><span className="faint">jours</span></div>
      </div>
      <div className="scroll-x" style={{ flex: 1, minWidth: 0 }}>
        <table className="t resp">
          <thead><tr><th>Collaborateur</th><th>Congés payés</th><th>RTT</th><th>Report</th><th>Total</th><th></th></tr></thead>
          <tbody>{rows.map(r => (
            <tr key={r.p.id}>
              <td className="lead"><button className="person-l" onClick={() => onOpen(r.p.id)}><Avatar name={r.p.name} hue={r.p.hue} size="sm" /><span><b>{r.p.name}</b><small>{r.p.title}</small></span></button></td>
              <td data-label="Congés payés" className="num">{r.cp} j</td><td data-label="RTT" className="num">{r.rtt} j</td><td data-label="Report" className="num">{r.rollover} j</td>
              <td data-label="Total" className="num"><b>{r.total} j</b></td>
              <td data-label="Alerte">{r.total >= 15 ? <span className="pill warn">À solder avant le 31 mai</span> : r.total <= 6 ? <span className="pill good">Bien planifié</span> : null}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}

function Planning({ people, onClose }: { people: Mini[]; onClose: () => void }) {
  const { s } = useStore();
  const start = addDays(s.today, -((new Date(s.today).getDay() + 6) % 7));
  const days = Array.from({ length: 35 }, (_, i) => addDays(start, i)).filter(d => { const w = new Date(d).getDay(); return w !== 0 && w !== 6; });
  const off = (p: Mini, d: string) => {
    const r = REQUESTS.find(x => x.who === p.id && x.cat === 'Absence' && d >= x.from && d <= (x.to ?? x.from) && DECIDED[x.id] !== 'ko');
    if (r) return DECIDED[r.id] === 'ok' ? 'ok' : 'pending';
    if (d >= '2026-12-24' && d <= '2026-12-26' || d === '2027-01-01') return 'ferie';
    return hash(p.id + d) < 0.07 ? 'ok' : hash(p.id + d + 't') < 0.2 ? 'tt' : '';
  };
  return (
    <Modal wide title="Planning de l’équipe" sub="5 semaines, jours ouvrés. Les demandes en attente apparaissent hachurées." onClose={onClose} footer={<button className="btn primary" onClick={onClose}>Fermer</button>}>
      <div className="plan scroll-x">
        <table className="plan-t">
          <thead><tr><th></th>{days.map(d => <th key={d} className={d === s.today ? 'today' : ''}>{['L', 'M', 'M', 'J', 'V'][(new Date(d).getDay() + 6) % 7]}<small>{d.slice(8)}</small></th>)}</tr></thead>
          <tbody>{people.map(p => (
            <tr key={p.id}><th>{p.name.split(' ')[0]}</th>{days.map(d => { const o = off(p, d); return <td key={d} className={'pc ' + o} title={o === 'ok' ? 'Absent' : o === 'pending' ? 'Demande en attente' : o === 'tt' ? 'Télétravail' : o === 'ferie' ? 'Fermeture' : 'Présent'} />; })}</tr>
          ))}</tbody>
        </table>
      </div>
      <div className="legend"><span><span className="sw" style={{ background: 'var(--signal)' }} />Absent</span><span><span className="sw pend" />Demande en attente</span><span><span className="sw" style={{ background: 'var(--info-soft)', borderColor: 'var(--info)' }} />Télétravail</span><span><span className="sw" style={{ background: 'var(--line-strong)' }} />Fermeture</span></div>
    </Modal>
  );
}

// ---------- Fiche collaborateur ----------
const KIND_ICO: Record<Step['kind'], string> = { entree: '➜', poste: '▦', promo: '▲', mobilite: '⇄', formation: '✎', revue: '◬', objectif: '◎', rem: '€' };
const KIND_L: Record<Step['kind'], string> = { entree: 'Entrée', poste: 'Poste', promo: 'Promotion', mobilite: 'Mobilité', formation: 'Formation', revue: 'Revue', objectif: 'Jalon', rem: 'Rémunération' };

function Summary({ id }: { id: string }) {
  const { s, act } = useStore();
  const [show, setShow] = useState<Set<Step['kind']>>(new Set(Object.keys(KIND_L) as Step['kind'][]));
  const o = s.onboarding;
  const p: Mini | undefined = id === 'journeh' ? journehMini(s) ?? undefined : byId(id);
  if (!p) return <><button className="btn ghost sm" onClick={() => act.go('equipe')}>← Mon équipe</button><p className="faint">Fiche introuvable.</p></>;
  let P: Profile | undefined = PROFILES[id];
  if (id === 'journeh' && o) {
    P = { grade: 'G9', family: 'Product Management', contract: o.hr?.contract ?? 'CDI', contractSince: o.startDate, salary: Number(o.hr?.salary) || 60000, bonus: Number(o.hr?.bonus) || 10, degree: 'Master, école de commerce', coc: o.esigned ? 'À signer à l’arrivée' : 'À signer', work: 'Lyon, 2 jours de télétravail', roleSince: o.startDate, position: s.positions.find(x => x.holderId === 'emp-journeh')?.code ?? 'POS', perf: 'Pas encore évaluée', cp: [Math.round(25 * 11 / 12), 0], rtt: [Math.round(10 * 11 / 12), 0], rollover: 0, trainedLastYear: false, reviewed: false,
      timeline: [
        { date: '2026-12-08', kind: 'entree', title: 'Candidature', detail: 'Annonce chef de produit, 5 étoiles' },
        { date: o.hireDate, kind: 'poste', title: 'Embauche validée', detail: 'Promesse envoyée en signature électronique' },
        ...schedule(s).filter(e => o.sent[e.key]).map(e => ({ date: e.date, kind: 'objectif' as const, title: e.label })),
        { date: o.startDate, kind: 'entree', title: 'Premier jour chez Orféo', detail: 'Cheffe de produit, Lyon' },
      ] };
  }
  const mgr = byId(p.managerId);
  const ten = p.hireDate ? diffDays(s.today, p.hireDate) : 0;
  const tenTxt = ten < 0 ? `arrive dans ${-ten} jours` : `${Math.floor(ten / 365.25)} an(s) et ${Math.floor((ten % 365.25) / 30.44)} mois chez Orféo`;
  const steps = (P?.timeline ?? []).filter(x => show.has(x.kind)).sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <button className="btn ghost sm" onClick={() => act.go('equipe')} style={{ marginBottom: 10 }}>← Mon équipe</button>
      <div className="card sum-h">
        <Avatar name={p.name} hue={p.hue} size="lg" />
        <div style={{ minWidth: 0, flex: 1 }}><div className="eyebrow">Fiche synthèse</div><h1>{p.name}</h1><div className="faint">{p.title} · {p.dept} · {p.location} · manager {mgr?.name}</div></div>
        <div className="row sum-a">
          <button className="btn sm" onClick={() => act.toast('Vela prépare ton 1:1 à partir des objectifs et du dernier feedback')}><span className="ai-chip">IA</span>Préparer un 1:1</button>
          <button className="btn sm" onClick={() => act.toast('Kudos publié dans le fil')}>Envoyer un kudos</button>
        </div>
      </div>
      {!P ? <p className="faint">Fiche détaillée non disponible dans la démo.</p> : (
        <div className="sum-grid">
          <div className="col" style={{ gap: 16, minWidth: 0 }}>
            <section className="card"><h3>Général</h3>
              <div className="facts">
                <F ico="◷" l="Date d’entrée" v={`${p.hireDate ? fmtDate(p.hireDate) : 'n/a'}`} sub={tenTxt} />
                <F ico="▭" l="Contrat" v={`${P.contract} depuis le ${fmtDate(P.contractSince)}`} />
                <F ico="€" l="Rémunération" v={`${P.salary.toLocaleString('fr-FR')} € brut annuel`} sub={`Bonus cible ${P.bonus} %. Visible car tu es son compensation manager.`} />
                <F ico="✎" l="Diplôme" v={P.degree} />
                <F ico="✓" l="Code de conduite" v={P.coc} />
                <F ico="⌂" l="Organisation du travail" v={P.work} />
              </div>
            </section>
            <section className="card"><h3>Poste</h3>
              <div className="facts">
                <F ico="▦" l="Position" v={`${P.position} · ${p.title}`} />
                <F ico="▲" l="Grade" v={P.grade} />
                <F ico="◇" l="Job family" v={P.family} />
                <F ico="◴" l="Dans le poste depuis" v={fmtDate(P.roleSince)} />
                <F ico="◬" l="Dernière évaluation" v={P.perf} />
                <F ico="◷" l="Congés restants" v={`${P.cp[0] - P.cp[1]} j de congés, ${P.rtt[0] - P.rtt[1]} j de RTT`} sub={P.rollover ? `${P.rollover} j reportés` : undefined} />
              </div>
            </section>
          </div>
          <section className="card">
            <div className="card-h"><h3>Parcours chez Orféo</h3></div>
            <div className="chips" style={{ marginBottom: 12 }}>
              {(Object.keys(KIND_L) as Step['kind'][]).filter(k => P!.timeline.some(x => x.kind === k)).map(k => <button key={k} className={'chip' + (show.has(k) ? ' on' : '')} onClick={() => { const n = new Set(show); n.has(k) ? n.delete(k) : n.add(k); setShow(n); }}>{KIND_L[k]}</button>)}
            </div>
            <ol className="career">
              {steps.map((x, i) => (
                <li key={i} className={'ck ' + x.kind + (x.date > s.today ? ' future' : '')}>
                  <span className="ck-dot" aria-hidden="true">{KIND_ICO[x.kind]}</span>
                  <div><span className="faint num">{fmtDate(x.date, { short: true })}{x.date > s.today ? ' · à venir' : ''}</span><b>{x.title}</b>{x.detail && <div className="faint">{x.detail}</div>}</div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </>
  );
}
const F = ({ ico, l, v, sub }: { ico: string; l: string; v: string; sub?: string }) => (
  <div className="fact"><span className="fact-i" aria-hidden="true">{ico}</span><div><span className="fact-l">{l}</span><b>{v}</b>{sub && <small className="faint">{sub}</small>}</div></div>
);
