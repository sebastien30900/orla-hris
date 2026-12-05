// Revue de salaire et de bonus : campagnes par pays, feuille du compensation manager, validations, executive review consolidée.
import React, { useEffect, useMemo, useState } from 'react';
import { useStore, ROLE_PERSON, State } from '../store';
import { Avatar, Drawer, Modal, Field } from '../ui';
import { Icon } from '../icons';
import { askVela } from '../askVela';
import { fmtDate, addDays } from '../util';
import { useNarrow } from '../simplify';
import { byId } from '../team';
import { CTRY, CTRIES, Ctry, fmt, pct, COLS, ColId, CAMP_DEFAULTS, campName, tenureTxt, perfLabel, PERF_SHORT, Campaign, toEur, STEP_L, CRow, prevBonusOf } from './model';
import { useComp, getComp, rowsIn, lineOf, budgetOf, sheetOf, routeOf, setEntry, launch, submitSheet, approveSheet, closeCycle, campOf, Line, CompState, logComp, setComp } from './store';
import './comp.css';
import { LANG } from '../i18n';
const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
const SUR = () => L(' sur ', ' of ');

const me = (s: State) => ROLE_PERSON[s.role];
const nameOf = (id: string) => byId(id)?.name ?? id;
const num = (v: string) => { const n = parseFloat(v.replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) ? n : undefined; };
const dec = (n: number, d = 1) => (Math.round(n * 10 ** d) / 10 ** d).toString().replace('.', document.documentElement.lang === 'en' ? '.' : ',');

/** Champ numérique : garde la saisie en cours, valide à chaque frappe lisible. */
function NumIn({ value, onCommit, suffix, label, disabled, w = 70 }: { value: number | undefined; onCommit: (n: number | undefined) => void; suffix: string; label: string; disabled?: boolean; w?: number }) {
  const [txt, setTxt] = useState<string | null>(null);
  const shown = txt ?? (value === undefined ? '' : suffix === '%' ? dec(value, 1) : String(Math.round(value)));
  return (
    <span className="cr-num"><input className="input sm" style={{ width: w }} inputMode="decimal" aria-label={label} value={shown} disabled={disabled}
      onFocus={() => setTxt(shown)} onBlur={() => setTxt(null)}
      onChange={e => { setTxt(e.target.value); const n = num(e.target.value); onCommit(e.target.value.trim() === '' ? undefined : n); }} /><small>{suffix}</small></span>
  );
}

export function CompReview() {
  const { s, act } = useStore();
  const cs = useComp();
  const pid = me(s);
  const mine = rowsIn(s, cs, { cm: pid, launchedOnly: true });
  const tabs: [string, string][] = [];
  if (mine.length) tabs.push(['feuille', 'Ma revue']);
  if (['rh', 'drh'].includes(s.role)) tabs.push(['campagnes', 'Campagnes']);
  if (['drh', 'hrbp', 'ceo'].includes(s.role)) tabs.push(['validations', 'À valider']);
  if (cs.cfg.exec.roles.includes(s.role as 'drh') || s.role === 'rh') tabs.push(['executive', 'Executive review']);
  const tab = tabs.some(t => t[0] === s.pageArg) ? s.pageArg! : tabs[0]?.[0] ?? 'none';
  const nVal = pendingFor(s, cs).length;
  return (
    <>
      <div className="page-h"><div><div className="eyebrow">Rémunération</div><h1>Revue de salaire et bonus</h1>
        <p className="muted">Augmentations et bonus 2026 calculés à partir du core HR, budget suivi en direct, une campagne par pays et une executive review qui consolide tout.</p></div>
        <button className="btn" onClick={() => askVela(s.role === 'manager' ? 'Propose une répartition de mon enveloppe' : s.role === 'rh' ? 'Prépare la revue de salaire 2027' : 'Où en est la revue de salaire ?')}><span className="ai-chip">IA</span>{s.role === 'manager' ? 'Remplir avec Orla' : 'Demander à Orla'}</button>
      </div>
      {tabs.length > 1 && <div className="tabs" role="tablist">{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={'tab' + (tab === k ? ' active' : '')} onClick={() => act.go('remu', k)}>{l}{k === 'validations' && nVal > 0 && <span className="pill warn">{nVal}</span>}</button>)}</div>}
      {tab === 'feuille' && <Worksheet cm={pid} />}
      {tab === 'campagnes' && <Campaigns />}
      {tab === 'validations' && <Validations />}
      {tab === 'executive' && <Executive />}
      {tab === 'none' && <section className="card empty-c"><h3>Aucune revue ouverte pour toi</h3><p className="muted">Quand l’Admin HRIS lance une campagne dont tu es compensation manager, ta feuille apparaît ici et dans tes actions à faire.</p></section>}
    </>
  );
}

// ---------- Feuille du compensation manager ----------

function BudgetBar({ cs, lines, compact }: { cs: CompState; lines: Line[]; compact?: boolean }) {
  const byC = CTRIES.map(c => ({ c, l: lines.filter(x => x.r.ctry === c) })).filter(x => x.l.length);
  return (
    <div className={'cr-budget' + (compact ? ' compact' : '')} aria-live="polite">
      {byC.map(({ c, l }) => {
        const b = budgetOf(cs, l); const cfg = cs.cfg.country[c]; const cur = CTRY[c].cur;
        const ratio = cfg.budgetOn && b.merit ? b.usedMerit / b.merit : 0;
        return (
          <div key={c} className="cr-bud">
            <div className="cr-bud-h"><b>{byC.length > 1 ? CTRY[c].label + ' · ' : ''}{cfg.budgetOn ? 'Enveloppe augmentations' : 'Augmentations, sans budget fixé'}</b>
              <span className="num">{cfg.budgetOn ? <>{fmt(b.usedMerit, cur) + SUR() + fmt(b.merit, cur)} <small className="faint">{`(${pct(b.base ? b.usedMerit / b.base * 100 : 0)}${SUR()}${pct(cfg.meritPct)})`}</small></> : <>{fmt(b.usedMerit, cur)} proposés <small className="faint">({pct(b.base ? b.usedMerit / b.base * 100 : 0)} de la masse)</small></>}</span></div>
            {cfg.budgetOn && <div className={'cr-bar' + (ratio > 1 ? ' over' : ratio > 0.9 ? ' near' : '')}><span style={{ width: Math.min(100, ratio * 100) + '%' }} /></div>}
            <div className="cr-bud-f faint">
              {cfg.budgetOn && <span className={ratio > 1 ? 'bad' : ''}>{ratio > 1 ? `Dépassement de ${fmt(b.usedMerit - b.merit, cur)}` : `Reste ${fmt(b.merit - b.usedMerit, cur)}`}</span>}
              {cfg.promoOn && <span>{L('Promotions : ', 'Promotions: ') + fmt(b.usedPromo, cur) + SUR() + fmt(b.promoB, cur)}</span>}
              {cfg.bonus.on && <span>Bonus {cfg.bonus.year} : {fmt(b.bonus, cur)} pour une cible de {fmt(b.bonusTarget, cur)}</span>}
              <span>{L(`${b.filled} sur ${b.n} renseignés`, `${b.filled} of ${b.n} filled in`)}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Route({ cs, cm, lines }: { cs: CompState; cm: { key: string; name: string }; lines: Line[] }) {
  const { s } = useStore();
  const sh = sheetOf(cs, cm.key, s.today);
  const route = routeOf(cs, cm, lines);
  return (
    <div className="cr-route" aria-label="Circuit de validation">
      <span className={'cr-st ' + (sh.status !== 'draft' ? 'done' : 'on')}>{cm.name.split(' ')[0]} propose</span>
      {route.map((r, i) => { const done = sh.status === 'approved' || i < sh.approvals.length; const on = sh.status === 'submitted' && i === sh.approvals.length; return <React.Fragment key={r.id}><span className="cr-arr" aria-hidden="true">→</span><span className={'cr-st' + (done ? ' done' : on ? ' on' : '')} title={r.why}>{r.who.split(' ')[0]} <small>{STEP_L[r.id]}</small></span></React.Fragment>; })}
      <span className="cr-arr" aria-hidden="true">→</span><span className={'cr-st' + (sh.status === 'approved' ? ' done' : '')}>Executive review</span>
    </div>
  );
}

function colCell(id: ColId, r: CRow, today: string, withDate = false): React.ReactNode {
  switch (id) {
    case 'grade': return r.grade;
    case 'salary': return <span className="num">{fmt(r.salary, r.cur)}</span>;
    case 'compa': return <span className={'num' + (r.compa < 0.9 ? ' bad' : r.compa > 1.1 ? ' warn' : '')}>{dec(r.compa, 2)}</span>;
    case 'band': { const w = Math.max(0, Math.min(100, (r.salary - r.band.min) / (r.band.max - r.band.min) * 100)); return <span className="cr-band" title={`${fmt(r.band.min, r.cur)} · ${fmt(r.band.mid, r.cur)} · ${fmt(r.band.max, r.cur)}`}><span style={{ left: w + '%' }} /></span>; }
    case 'lastRaise': return r.lastRaisePct ? <span className="col" style={{ gap: 0 }}><span className="num">{pct(r.lastRaisePct)}</span>{withDate && r.lastRaiseDate && <small className="faint">{fmtDate(r.lastRaiseDate, { short: true })}</small>}</span> : <span className="faint">Aucune</span>;
    case 'lastRaiseDate': return r.lastRaiseDate ? fmtDate(r.lastRaiseDate, { short: true }) : '';
    case 'roleTenure': return tenureTxt(r.roleSince, today);
    case 'tenure': return tenureTxt(r.hire, today);
    case 'perf': return r.perf ? <span className={'pill' + (r.perf >= 4 ? ' good' : r.perf <= 2 ? ' bad' : '')} title={perfLabel(r.perf)}>{PERF_SHORT[r.perf]}</span> : <span className="faint">Non évalué</span>;
    case 'hipo': return r.hipo ? <span className="pill hipo">HiPo</span> : '';
    case 'leader': return r.leader ? <span className="pill info">Leader</span> : '';
    case 'objectives': return <span className="num">{r.objectives} %</span>;
    case 'fte': return <span className="num">{Math.round(r.fte * 100)} %</span>;
    case 'bonusTarget': return r.bonusPct ? <span className="num">{r.bonusPct} %</span> : <span className="faint">Hors plan</span>;
  }
}

function RaiseInputs({ l, cs, disabled }: { l: Line; cs: CompState; disabled?: boolean }) {
  const mode = cs.cfg.input;
  const set = (p: number | undefined) => setEntry(l.r.id, { pct: p === undefined ? undefined : Math.max(0, Math.round(p * 100) / 100) });
  return (
    <span className="cr-raise">
      {mode !== 'amount' && <NumIn value={l.e?.pct} suffix="%" label={`Augmentation de ${l.r.name} en pourcentage`} onCommit={set} disabled={disabled} w={48} />}
      {mode !== 'pct' && <NumIn value={l.e?.pct === undefined ? undefined : l.amount} suffix={l.r.cur === 'GBP' ? '£' : '€'} label={`Augmentation de ${l.r.name} en montant`} onCommit={n => set(n === undefined ? undefined : n / l.r.salary * 100)} disabled={disabled} w={64} />}
    </span>
  );
}
function BonusInputs({ l, disabled }: { l: Line; disabled?: boolean }) {
  const b = l.bonus;
  if (!b.on) return <span className="faint">Hors plan</span>;
  const indivBase = b.target ? (b.indiv / (b.f / 100 || 1)) : 0; // part individuelle à 100 %
  const setAmount = (amt: number | undefined) => { if (amt === undefined || !indivBase) { setEntry(l.r.id, { bonusF: undefined }); return; } setEntry(l.r.id, { bonusF: Math.max(0, Math.round((amt - b.collective) / indivBase * 100)) }); };
  return (
    <span className="cr-raise stack2">
      <NumIn value={b.amount} suffix={l.r.cur === 'GBP' ? '£' : '€'} label={`Bonus de ${l.r.name}`} onCommit={setAmount} disabled={disabled} w={64} />
      <NumIn value={b.pctOfTarget} suffix="% cible" label={`Bonus de ${l.r.name}, part de la cible`} onCommit={p => setAmount(p === undefined ? undefined : b.target * p / 100)} disabled={disabled} w={64} />
    </span>
  );
}

export function Worksheet({ cm, readOnly }: { cm: string; readOnly?: boolean }) {
  const { s, act } = useStore();
  const cs = useComp();
  const narrow = useNarrow();
  const [open, setOpen] = useState<Line | null>(null);
  const [confirm, setConfirm] = useState(false);
  const rows = rowsIn(s, cs, { cm, launchedOnly: true });
  const lines = rows.map(r => lineOf(cs, r, s.today)).sort((a, b) => a.r.name.localeCompare(b.r.name));
  const sh = sheetOf(cs, cm, s.today);
  const locked = readOnly || sh.status !== 'draft';
  const camps = CTRIES.map(c => campOf(cs, c)).filter((c): c is Campaign => !!c && rows.some(r => r.ctry === c.ctry));
  const merged = cs.cfg.cols.includes('lastRaise') && cs.cfg.cols.includes('lastRaiseDate');
  const cols = COLS.filter(c => cs.cfg.cols.includes(c.id) && c.id !== 'salary' && !(merged && c.id === 'lastRaiseDate'));
  const by = cs.cfg.country.FR.bonus.year;
  const prevB = (l: Line) => { const p = prevBonusOf(l.r, cs.cfg); return p ? fmt(p.amount, l.r.cur) : '·'; };
  const missing = cs.cfg.country.FR.guideMode === 'justif' || cs.cfg.country.UK.guideMode === 'justif' ? lines.filter(l => l.out && cs.cfg.country[l.r.ctry].guideMode !== 'conseil' && !l.e?.note) : [];
  const blocking = lines.filter(l => l.out && cs.cfg.country[l.r.ctry].guideMode === 'bloquant');
  const empty = lines.filter(l => l.e?.pct === undefined);
  const cmP = { key: cm, name: nameOf(cm) };
  if (!lines.length) return <section className="card"><p className="muted">Personne n’est éligible dans ta revue.</p></section>;
  const status = sh.status === 'draft' ? ['Brouillon', ''] : sh.status === 'submitted' ? ['En validation', 'warn'] : ['Validée', 'good'];
  return (
    <div className="stack">
      <section className="card cr-head">
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div className="col" style={{ gap: 2 }}>
            <h3>{camps.map(c => campName(c)).join(' et ')} <span className={'pill ' + status[1]}>{status[0]}</span></h3>
            <span className="faint">{camps.map(c => `Ta feuille avant le ${fmtDate(c.deadline, { day: true })}, effet au ${fmtDate(c.effective)}`).join(' · ')}</span>
          </div>
          {!locked && <div className="row" style={{ gap: 6 }}>
            <button className="btn" onClick={() => askVela('Propose une répartition de mon enveloppe')}><span className="ai-chip">IA</span>Proposer une répartition</button>
            <button className="btn primary" onClick={() => setConfirm(true)}>Soumettre</button>
          </div>}
        </div>
        <Route cs={cs} cm={cmP} lines={lines} />
      </section>
      <BudgetBar cs={cs} lines={lines} />
      {narrow ? (
        <div className="cr-cards">
          {lines.map(l => (
            <section key={l.r.id} className={'card cr-card' + (l.out ? ' out' : '')}>
              <div className="row" style={{ gap: 10 }}><Avatar name={l.r.name} hue={l.r.hue} size="sm" pid={l.r.pid ?? null} /><div className="col" style={{ gap: 0, minWidth: 0 }}><b>{l.r.name}</b><small className="faint">{l.r.title}</small></div></div>
              <div className="cr-kv">{cols.map(c => <span key={c.id}><small className="faint">{c.short}</small>{colCell(c.id, l.r, s.today) || '·'}</span>)}</div>
              <div className="cr-kv"><span><small className="faint">Guideline</small>{dec(l.guide[0])} à {dec(l.guide[1])} %</span></div>
              <div className="cr-kv cr-oldnew"><span><small className="faint">Salaire actuel</small><span className="num">{fmt(l.r.salary, l.r.cur)}</span></span><span><small className="faint">Nouveau salaire</small><b className="num">{fmt(l.newSal, l.r.cur)}</b></span><span><small className="faint">Bonus {by - 1}</small><span className="num">{prevB(l)}</span></span><span><small className="faint">Bonus {by}</small><b className="num">{l.bonus.on ? fmt(l.bonus.amount, l.r.cur) : '·'}</b></span></div>
              <div className="cr-edit"><label>Augmentation</label><RaiseInputs l={l} cs={cs} disabled={locked} /></div>
              <div className="cr-edit"><label>Bonus <button className="link" onClick={() => setOpen(l)}>calcul</button></label><BonusInputs l={l} disabled={locked} /></div>
              {l.out && <OutNote l={l} cs={cs} locked={locked} />}
            </section>
          ))}
        </div>
      ) : (
        <section className="card cr-tablec">
          <table className="t cr-t">
            <thead><tr><th>Collaborateur</th>{cols.map(c => <th key={c.id} title={c.hint}>{c.short}</th>)}<th title="Fourchette conseillée selon la note et le compa-ratio">Guideline</th><th className="cr-old">Salaire actuel</th><th>Augmentation</th><th className="cr-new">Nouveau salaire</th><th className="cr-old" title="Bonus versé l’an dernier">Bonus {by - 1}</th><th className="cr-new">Bonus {by}</th></tr></thead>
            <tbody>{lines.map(l => (
              <React.Fragment key={l.r.id}>
                <tr className={l.out ? 'out' : ''}>
                  <td><span className="row" style={{ gap: 8 }}><Avatar name={l.r.name} hue={l.r.hue} size="sm" pid={l.r.pid ?? null} /><span className="col" style={{ gap: 0 }}><b>{l.r.name}</b><small className="faint">{l.r.title}{l.e?.promo ? ' · promotion' : ''}</small></span></span></td>
                  {cols.map(c => <td key={c.id}>{colCell(c.id, l.r, s.today, merged)}</td>)}
                  <td className="num faint">{l.e?.promo ? 'Promo ' : ''}{dec(l.guide[0])} à {dec(l.guide[1])} %</td>
                  <td className="num cr-old">{fmt(l.r.salary, l.r.cur)}</td>
                  <td><span className="row" style={{ gap: 2, flexWrap: 'nowrap' }}><RaiseInputs l={l} cs={cs} disabled={locked} />{l.out && <span className="cr-flag" title="Hors guideline">!</span>}</span></td>
                  <td className="num cr-new"><b>{fmt(l.newSal, l.r.cur)}</b><small className="faint">{L(`avant ${fmt(l.r.salary, l.r.cur)}`, `was ${fmt(l.r.salary, l.r.cur)}`)}</small></td>
                  <td className="num cr-old">{prevB(l)}</td>
                  <td><span className="row" style={{ gap: 2, flexWrap: 'nowrap' }}><BonusInputs l={l} disabled={locked} />{l.bonus.on && <button className="btn ghost sm" onClick={() => setOpen(l)} aria-label={`Calcul du bonus de ${l.r.name}`} title="Comment c’est calculé"><Icon n="help" s={15} /></button>}</span></td>
                </tr>
                {l.out && cs.cfg.country[l.r.ctry].guideMode !== 'conseil' && <tr className="cr-note"><td colSpan={cols.length + 7}><OutNote l={l} cs={cs} locked={locked} /></td></tr>}
              </React.Fragment>
            ))}</tbody>
          </table>
        </section>
      )}
      <p className="faint">Colonnes choisies par l’Admin HRIS dans Administration, Compensation. Saisis en pourcentage ou en montant : l’autre valeur se met à jour. Tout se fait aussi à la voix : « mets 4 % à Hugo », « 2 000 euros pour Sami », « bonus de Léa à 120 % ».</p>
      {open && <BonusDrawer l={open} onClose={() => setOpen(null)} />}
      {confirm && <Modal title="Soumettre ta revue" onClose={() => setConfirm(false)} footer={<><button className="btn ghost" onClick={() => setConfirm(false)}>Annuler</button><button className="btn primary" disabled={blocking.length > 0 || missing.length > 0} onClick={() => { submitSheet(cm, s.today); logComp(nameOf(cm), 'Feuille soumise', s.today); setConfirm(false); act.toast('Revue soumise, le circuit de validation démarre'); }}>Soumettre</button></>}>
        {(() => { const b = budgetOf(cs, lines); const r = routeOf(cs, cmP, lines); return <div className="col">
          <div className="adm-row"><span>Augmentations</span><b className="num">{lines.filter(l => (l.e?.pct ?? 0) > 0).length} personnes, {pct(b.avg)} en moyenne</b></div>
          {b.budgetOn && <div className="adm-row"><span>Budget</span><b className="num">{pct(b.merit ? b.usedMerit / b.merit * 100 : 0, 0)} consommé</b></div>}
          <div className="adm-row"><span>Bonus</span><b className="num">{fmt(b.bonus, lines[0].r.cur)}</b></div>
          <div className="adm-row"><span>Circuit</span><b>{r.map(x => x.who).join(', puis ') || 'Executive review'}</b></div>
          {empty.length > 0 && <p className="callout warn">{empty.length} personne{empty.length > 1 ? 's n’ont' : ' n’a'} pas de proposition : elles seront soumises à 0 %.</p>}
          {missing.length > 0 && <p className="callout warn">Commentaire obligatoire hors guideline pour {missing.map(l => l.r.name.split(' ')[0]).join(', ')}.</p>}
          {blocking.length > 0 && <p className="callout warn">Guideline bloquante dépassée pour {blocking.map(l => l.r.name.split(' ')[0]).join(', ')}.</p>}
        </div>; })()}
      </Modal>}
    </div>
  );
}

function OutNote({ l, cs, locked }: { l: Line; cs: CompState; locked: boolean }) {
  const mode = cs.cfg.country[l.r.ctry].guideMode;
  return (
    <div className="cr-out">
      <span className="faint">{(l.e?.pct ?? 0) > l.guide[1] ? 'Au-dessus' : 'En dessous'} de la guideline ({dec(l.guide[0])} à {dec(l.guide[1])} %){mode === 'justif' ? ', commentaire obligatoire' : mode === 'bloquant' ? ', guideline bloquante' : ''}</span>
      {mode !== 'conseil' && <input className={'input sm' + (!l.e?.note && mode === 'justif' ? ' bad' : '')} placeholder="Pourquoi ? (visible des valideurs)" value={l.e?.note ?? ''} disabled={locked} onChange={e => setEntry(l.r.id, { note: e.target.value })} aria-label={`Justification pour ${l.r.name}`} />}
    </div>
  );
}

function BonusDrawer({ l, onClose }: { l: Line; onClose: () => void }) {
  const cs = useComp();
  const p = cs.cfg.country[l.r.ctry].bonus; const b = l.bonus; const cur = l.r.cur;
  return (
    <Drawer title={<h2>{L(`Bonus ${p.year} de ${l.r.name}`, `${l.r.name}, ${p.year} bonus`)}</h2>} sub={`${p.name} · calculé depuis la fiche core HR`} onClose={onClose}>
      <div className="col">
        <h4>1. Salaire de référence</h4>
        {p.prorata ? <>{b.segs.map((x, i) => <div key={i} className="adm-row"><span>{L(`${fmt(x.base, cur)} du ${fmtDate(x.from, { short: true })} au ${fmtDate(addDays(x.to, -1), { short: true })}`, `${fmt(x.base, cur)} from ${fmtDate(x.from, { short: true })} to ${fmtDate(addDays(x.to, -1), { short: true })}`)}</span><b className="num">{Math.round(x.days)} j</b></div>)}
          {b.presence < 0.999 && <p className="faint">Présence sur l’année : {Math.round(b.presence * 100)} %, le salaire de référence en tient compte.</p>}</> : <p className="faint">Salaire actuel sur 12 mois (prorata désactivé).</p>}
        <div className="adm-row"><span>Salaire de référence{l.r.fte < 1 ? ` (temps de travail ${Math.round(l.r.fte * 100)} %)` : ''}</span><b className="num">{fmt(b.ref, cur)}</b></div>
        <h4>2. Bonus cible</h4>
        <div className="adm-row"><span>{l.r.bonusPct} % du salaire de référence (fiche core HR, grade {l.r.grade})</span><b className="num">{fmt(b.target, cur)}</b></div>
        <h4>3. Part individuelle ({p.indivShare} %)</h4>
        <div className="adm-row"><span>{perfLabel(l.r.perf)} : coefficient {b.defF} %{b.f !== b.defF ? `, ajusté à ${b.f} % par le compensation manager` : ''}</span><b className="num">{fmt(b.indiv, cur)}</b></div>
        <h4>4. Part collective ({100 - p.indivShare} %)</h4>
        <div className="adm-row"><span>{p.collSource === 'entreprise' ? `Résultats Orféo ${p.year}` : `Objectifs du département ${l.r.dept}`} : atteinte {b.coll} %</span><b className="num">{fmt(b.collective, cur)}</b></div>
        <div className="adm-row total"><span>Bonus proposé ({Math.round(b.pctOfTarget)} % de la cible, plafond {p.cap} %)</span><b className="num">{fmt(b.amount, cur)}</b></div>
        <p className="faint">Formule réglée par l’Admin HRIS : salaire de référence × cible × (part individuelle × coefficient de performance + part collective × taux d’atteinte). Les changements de salaire de l’année viennent de l’historique daté.</p>
      </div>
    </Drawer>
  );
}

// ---------- Campagnes (Admin HRIS, DRH) ----------

function Campaigns() {
  const { s, act } = useStore();
  const cs = useComp();
  const [edit, setEdit] = useState<Ctry | null>(null);
  return (
    <div className="stack">
      <section className="card cr-cfg">
        <div className="card-h"><h3>Cycle 2027 : ce qui sera lancé</h3><button className="btn sm ghost" onClick={() => act.go('parametrage', 'compensation/revue')}>Modifier le paramétrage</button></div>
        <div className="cr-cfg-g">
          <span><small className="faint">Compensation managers</small>{{ position: 'Ceux des positions', n1: 'Les N+1', n2: 'Les N+2', grade: `Premier manager en ${cs.cfg.cmGrade} ou plus` }[cs.cfg.cmRule]}</span>
          <span><small className="faint">Budget</small>{CTRIES.map(c => `${L(CTRY[c].label, c === 'UK' ? 'UK' : 'France')} ${cs.cfg.country[c].budgetOn ? pct(cs.cfg.country[c].meritPct) : L('sans budget', 'no budget')}`).join(' · ')}</span>
          <span><small className="faint">Bonus</small>{CTRIES.map(c => L(`${CTRY[c].label} ${cs.cfg.country[c].bonus.indivShare} % individuel, ${100 - cs.cfg.country[c].bonus.indivShare} % collectif`, `${c === 'UK' ? 'UK' : 'France'} ${cs.cfg.country[c].bonus.indivShare}% individual, ${100 - cs.cfg.country[c].bonus.indivShare}% collective`)).join(' · ')}</span>
          <span><small className="faint">Validation</small>{cs.cfg.steps.filter(x => x.on).map(x => x.id === 'drh' ? L(`DRH au-delà de ${x.pct} %`, `HR Director above ${x.pct}%`) : x.id === 'ceo' ? L(`CEO dès ${x.grade}`, `CEO from ${x.grade}`) : L(STEP_L[x.id], x.id === 'mgr' ? 'Compensation manager’s manager' : 'HRBP in scope')).join(', ')}</span>
          <span><small className="faint">Colonnes</small>{cs.cfg.cols.length} colonnes, dont précédente augmentation et dernière note</span>
        </div>
      </section>
      <div className="grid2">
        {CTRIES.map(c => {
          const camp = campOf(cs, c);
          const d = camp ?? { ...CAMP_DEFAULTS[c] };
          const rows = rowsIn(s, cs, { ctry: c });
          const cms = Array.from(new Set(rows.map(r => lineOf(cs, r, s.today).cm.key)));
          const done = cms.filter(k => sheetOf(cs, k, s.today).status !== 'draft').length;
          return (
            <section key={c} className="card cr-camp">
              <div className="card-h"><h3>{campName({ cycle: '2027', ctry: c })}</h3>{camp ? <span className={'pill ' + (camp.status === 'cloturee' ? 'good' : 'accent')}>{camp.status === 'cloturee' ? 'Clôturée' : 'Ouverte'}</span> : <span className="pill">Prête à lancer</span>}</div>
              <p className="faint">{CTRY[c].entity} · {rows.length} personnes éligibles · {cms.length} compensation managers · devise {CTRY[c].cur === 'GBP' ? 'livre sterling' : 'euro'}</p>
              <div className="cr-dates">
                <span><small className="faint">Ouverture</small>{fmtDate(d.open, { short: true })}</span>
                <span><small className="faint">Saisie managers</small>{fmtDate(d.deadline, { short: true })}</span>
                <span><small className="faint">Validations</small>{fmtDate(d.approval, { short: true })}</span>
                <span><small className="faint">Effet</small>{fmtDate(d.effective, { short: true })}</span>
              </div>
              {camp && <><div className="cr-bar"><span style={{ width: (cms.length ? done / cms.length * 100 : 0) + '%' }} /></div><small className="faint">{done} feuilles soumises sur {cms.length}</small></>}
              <div className="row" style={{ gap: 6, marginTop: 8 }}>
                {!camp && <button className="btn primary sm" onClick={() => setEdit(c)}>Lancer</button>}
                {!camp && <button className="btn sm" onClick={() => askVela(`Lance la campagne ${CTRY[c].label} avec une deadline au ${fmtDate(d.deadline)}`)}><Icon n="mic" s={14} /> À la voix</button>}
                {camp && camp.status !== 'cloturee' && <button className="btn sm" onClick={() => { act.toast(`Relance envoyée à ${cms.length - done} compensation managers`); logComp(nameOf(me(s)), `Relance ${CTRY[c].label}`, s.today); }}>Relancer les retardataires</button>}
                {camp && <button className="btn sm ghost" onClick={() => act.go('remu', 'executive')}>Executive review</button>}
              </div>
            </section>
          );
        })}
      </div>
      <p className="faint">Chaque pays a son calendrier, sa devise, son budget et ses guidelines. À la fin, tout est consolidé en euros dans l’executive review.</p>
      {edit && <LaunchModal c={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

function LaunchModal({ c, onClose }: { c: Ctry; onClose: () => void }) {
  const { s, act } = useStore();
  const [d, setD] = useState({ ...CAMP_DEFAULTS[c] });
  const f = (k: keyof typeof d, l: string) => <Field label={l}><input type="date" className="input" value={d[k] as string} onChange={e => setD({ ...d, [k]: e.target.value })} /></Field>;
  return (
    <Modal title={`Lancer la revue 2027 ${CTRY[c].label}`} sub={CTRY[c].entity} onClose={onClose} footer={<><button className="btn ghost" onClick={onClose}>Annuler</button><button className="btn primary" onClick={() => { launch(c, nameOf(me(s)), s.today, d); logComp(nameOf(me(s)), `Campagne ${CTRY[c].label} lancée`, s.today); act.toast('Campagne lancée, les compensation managers sont prévenus'); onClose(); }}>Lancer</button></>}>
      <div className="grid2 tight">{f('open', 'Ouverture')}{f('deadline', 'Saisie des managers avant le')}{f('approval', 'Validations avant le')}{f('effective', 'Date d’effet des augmentations')}{f('bonusPay', 'Versement du bonus')}</div>
    </Modal>
  );
}

// ---------- Validations ----------

function cmsOf(s: State, cs: CompState) {
  const map = new Map<string, Line[]>();
  for (const r of rowsIn(s, cs, { launchedOnly: true })) { const l = lineOf(cs, r, s.today); const k = l.cm.key; (map.get(k) ?? map.set(k, []).get(k)!).push(l); }
  return [...map.entries()].map(([key, lines]) => ({ cm: { key, name: lines[0].cm.name }, lines }));
}
function pendingFor(s: State, cs: CompState) {
  const myName = nameOf(me(s));
  return cmsOf(s, cs).filter(({ cm, lines }) => {
    const sh = sheetOf(cs, cm.key, s.today); if (sh.status !== 'submitted' || !cs.sheets[cm.key]) return false;
    const r = routeOf(cs, cm, lines); const cur = r[sh.approvals.length];
    return cur?.who === myName || (s.role === 'drh' && !!cur);
  });
}

function Validations() {
  const { s, act } = useStore();
  const cs = useComp();
  const [view, setView] = useState<string | null>(null);
  const list = pendingFor(s, cs);
  const myName = nameOf(me(s));
  return (
    <div className="stack">
      {!list.length && <section className="card"><p className="muted">Rien à valider pour l’instant. Les feuilles arrivent ici quand un compensation manager soumet sa revue.</p></section>}
      {list.map(({ cm, lines }) => {
        const b = budgetOf(cs, lines); const sh = sheetOf(cs, cm.key, s.today); const r = routeOf(cs, cm, lines); const cur = r[sh.approvals.length];
        const out = lines.filter(l => l.out).length; const cc = lines[0].r.cur;
        return (
          <section key={cm.key} className="card">
            <div className="card-h"><h3>Revue de {cm.name}</h3><span className="faint">soumise le {fmtDate(sh.submittedAt ?? s.today, { short: true })}</span></div>
            <div className="cr-cfg-g">
              <span><small className="faint">Personnes</small>{lines.length}</span>
              <span><small className="faint">Augmentation moyenne</small>{pct(b.avg)}</span>
              {b.budgetOn && <span><small className="faint">Budget</small>{fmt(b.usedMerit, cc) + SUR() + fmt(b.merit, cc)}</span>}
              <span><small className="faint">Bonus</small>{fmt(b.bonus, cc)}</span>
              <span><small className="faint">Hors guideline</small>{out ? `${out}, justifiée${out > 1 ? 's' : ''}` : 'Aucune'}</span>
            </div>
            <div className="row" style={{ gap: 6, marginTop: 10 }}>
              <button className="btn primary sm" onClick={() => { const last = s.role === 'drh' || sh.approvals.length + 1 >= r.length; approveSheet(cm.key, cur.id, myName, s.today, last); logComp(myName, `Revue de ${cm.name} validée`, s.today); act.toast(last ? `Revue de ${cm.name} validée, elle rejoint l’executive review` : `Validé, au tour de ${r[sh.approvals.length + 1].who}`); }}>Valider</button>
              <button className="btn sm" onClick={() => setView(view === cm.key ? null : cm.key)}>{view === cm.key ? 'Masquer' : 'Voir le détail'}</button>
              <button className="btn sm ghost" onClick={() => { setComp(x => ({ ...x, sheets: { ...x.sheets, [cm.key]: { status: 'draft', approvals: [] } } })); act.toast(`Revue renvoyée à ${cm.name}`); }}>Renvoyer</button>
            </div>
            {view === cm.key && <div style={{ marginTop: 12 }}><Worksheet cm={cm.key} readOnly /></div>}
          </section>
        );
      })}
    </div>
  );
}

// ---------- Executive review ----------

type GroupBy = 'ctry' | 'dept' | 'cm' | 'grade' | 'perf';
const GB: [GroupBy, string][] = [['ctry', 'Pays'], ['dept', 'Département'], ['cm', 'Compensation manager'], ['grade', 'Grade'], ['perf', 'Note']];

export function execAlerts(s: State, cs: CompState) {
  const lines = rowsIn(s, cs, { launchedOnly: true }).map(r => lineOf(cs, r, s.today));
  const out: { id: string; text: string; action: string; run: () => string }[] = [];
  // Équité femmes hommes, par département et pays, à note égale (au moins 5 de chaque).
  for (const c of CTRIES) for (const d of Array.from(new Set(lines.map(l => l.r.dept)))) {
    const g = lines.filter(l => l.r.ctry === c && l.r.dept === d && l.e?.pct !== undefined && !l.e?.promo);
    const w = g.filter(l => l.r.woman), m = g.filter(l => !l.r.woman);
    if (w.length < 5 || m.length < 5) continue;
    const gapOf = (l: Line) => (l.e!.pct! - (l.guide[0] + l.guide[1]) / 2);
    const gw = w.reduce((a, l) => a + gapOf(l), 0) / w.length, gm = m.reduce((a, l) => a + gapOf(l), 0) / m.length;
    const avgW = w.reduce((a, l) => a + l.e!.pct!, 0) / w.length, avgM = m.reduce((a, l) => a + l.e!.pct!, 0) / m.length;
    if (gm - gw > 0.5) out.push({ id: 'eq-' + c + d, text: `${d} ${CTRY[c].label} : à note et compa-ratio comparables, les femmes reçoivent ${pct(avgW)} en moyenne contre ${pct(avgM)} pour les hommes (${w.length} femmes, ${m.length} hommes).`, action: 'Corriger l’écart',
      run: () => { const k = gm - gw; for (const l of w) setEntry(l.r.id, { pct: Math.round(Math.min(l.guide[1], l.e!.pct! + k) * 10) / 10, note: 'Correction d’équité en executive review' }); return `Écart corrigé : ${w.length} propositions remontées de ${pct(k)} en moyenne, dans la limite des guidelines.`; } });
  }
  const forgot = lines.filter(l => (l.r.perf ?? 0) >= 4 && l.r.compa < 0.95 && l.e?.pct !== undefined && l.e.pct < l.guide[0]);
  if (forgot.length) out.push({ id: 'forgot', text: `${forgot.length} personne${forgot.length > 1 ? 's' : ''} au-dessus des attentes et sous le marché ${forgot.length > 1 ? 'ont' : 'a'} une augmentation sous la guideline : ${forgot.slice(0, 3).map(l => l.r.name).join(', ')}${forgot.length > 3 ? '…' : ''}. Risque de départ.`, action: 'Remonter au minimum de la guideline',
    run: () => { for (const l of forgot) setEntry(l.r.id, { pct: l.guide[0], note: 'Remontée au minimum de la guideline en executive review' }); return `${forgot.length} proposition${forgot.length > 1 ? 's' : ''} remontée${forgot.length > 1 ? 's' : ''} au minimum de la guideline.`; } });
  const byCm = cmsOf(s, cs);
  const over = byCm.map(x => ({ ...x, b: budgetOf(cs, x.lines) })).filter(x => x.b.budgetOn && x.b.usedMerit > x.b.merit * 1.02);
  if (over.length) out.push({ id: 'over', text: `Budget dépassé chez ${over.map(x => `${x.cm.name} (${fmt(x.b.usedMerit - x.b.merit, x.lines[0].r.cur)})`).join(', ')}.`, action: 'Prévenir', run: () => `Message envoyé à ${over.map(x => x.cm.name.split(' ')[0]).join(' et ')} avec le détail du dépassement.` });
  const late = byCm.filter(x => sheetOf(cs, x.cm.key, s.today).status === 'draft');
  if (late.length) out.push({ id: 'late', text: `${late.length} compensation manager${late.length > 1 ? 's n’ont' : ' n’a'} pas encore soumis : ${late.slice(0, 4).map(x => x.cm.name).join(', ')}${late.length > 4 ? '…' : ''}.`, action: 'Relancer', run: () => `Relance envoyée à ${late.length} compensation manager${late.length > 1 ? 's' : ''}.` });
  return out;
}

function Executive() {
  const { s, act } = useStore();
  const cs = useComp();
  const [gb, setGb] = useState<GroupBy>('ctry');
  const [sel, setSel] = useState<string | null>(null);
  const [onlyOut, setOnlyOut] = useState(false);
  const [q, setQ] = useState('');
  const [closing, setClosing] = useState(false);
  const [more, setMore] = useState(15);
  const [done, setDone] = useState<Record<string, string>>({});
  const narrow = useNarrow();
  const camps = cs.campaigns.filter(c => c.cycle === '2027');
  const canEdit = cs.cfg.exec.edit.includes(s.role as 'drh');
  const scopeHrbp = s.role === 'hrbp' ? ['Produit', 'Tech', 'Marketing'] : null;
  const lines = useMemo(() => rowsIn(s, cs, { launchedOnly: true }).filter(r => !scopeHrbp || scopeHrbp.includes(r.dept)).map(r => lineOf(cs, r, s.today)), [s.today, cs, s.role]);
  useEffect(() => setSel(null), [gb]);
  if (!camps.length) return <section className="card"><h3>Aucune campagne lancée</h3><p className="muted">L’executive review consolide les campagnes de tous les pays dès qu’elles sont lancées.</p>{s.role === 'rh' && <button className="btn primary" onClick={() => act.go('remu', 'campagnes')}>Préparer les campagnes</button>}</section>;
  const keyOf = (l: Line) => gb === 'ctry' ? CTRY[l.r.ctry].label : gb === 'dept' ? l.r.dept : gb === 'cm' ? l.cm.name : gb === 'grade' ? l.r.grade : perfLabel(l.r.perf);
  const groups = Array.from(new Set(lines.map(keyOf))).sort().map(k => ({ k, l: lines.filter(l => keyOf(l) === k) }));
  const tot = budgetOf(cs, lines, true);
  const sheets = cmsOf(s, cs).filter(x => !scopeHrbp || x.lines.some(l => scopeHrbp.includes(l.r.dept)));
  const sub = sheets.filter(x => sheetOf(cs, x.cm.key, s.today).status !== 'draft').length;
  const alerts = execAlerts(s, cs).filter(a => !done[a.id]);
  const detail = lines.filter(l => (!sel || keyOf(l) === sel) && (!onlyOut || l.out) && (!q || l.r.name.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => Number(b.out) - Number(a.out) || Number(!!b.r.pid) - Number(!!a.r.pid) || a.r.name.localeCompare(b.r.name));
  const w = lines.filter(l => l.r.woman && l.e?.pct !== undefined), m = lines.filter(l => !l.r.woman && l.e?.pct !== undefined);
  const avg = (x: Line[]) => x.length ? x.reduce((a, l) => a + (l.e?.pct ?? 0), 0) / x.length : 0;
  const closed = camps.every(c => c.status === 'cloturee');
  return (
    <div className="stack">
      <div className="tiles">
        <div className="tile"><span className="t-l">Population revue</span><b className="num">{lines.length}</b><span className="faint">{camps.map(c => CTRY[c.ctry].label).join(' et ')}, consolidé en euros</span></div>
        <div className="tile"><span className="t-l">Augmentations proposées</span><b className="num">{fmt(tot.used)}</b><span className="faint">{pct(tot.avg)} de la masse salariale{tot.budgetOn ? `, budget ${fmt(tot.merit + tot.promoB)}` : ''}</span></div>
        <div className={'tile' + (tot.budgetOn && tot.used > tot.merit + tot.promoB ? ' warn' : '')}><span className="t-l">Consommation du budget</span><b className="num">{tot.budgetOn ? pct((tot.used) / Math.max(1, tot.merit + tot.promoB) * 100, 0) : 'Sans budget'}</b><span className="faint">dont promotions {fmt(tot.usedPromo)}</span></div>
        <div className="tile"><span className="t-l">Bonus {cs.cfg.country.FR.bonus.year}</span><b className="num">{fmt(tot.bonus)}</b><span className="faint">{L('cible ', 'target ')}{fmt(tot.bonusTarget)}{L(', soit ', ', i.e. ')}{pct(tot.bonusTarget ? tot.bonus / tot.bonusTarget * 100 : 0, 0)}</span></div>
        <div className="tile"><span className="t-l">Feuilles soumises</span><b className="num">{sub} / {sheets.length}</b><span className="faint">compensation managers</span></div>
      </div>

      <div className="grid2">
        {camps.map(c => { const l = lines.filter(x => x.r.ctry === c.ctry); const b = budgetOf(cs, l); const cur = CTRY[c.ctry].cur; return (
          <section key={c.id} className="card cr-ctry">
            <div className="card-h"><h3>{campName(c)}</h3><span className={'pill ' + (c.status === 'cloturee' ? 'good' : 'accent')}>{c.status === 'cloturee' ? 'Clôturée' : `Saisie jusqu’au ${fmtDate(c.deadline, { short: true })}`}</span></div>
            <BudgetBar cs={cs} lines={l} compact />
            <small className="faint">Effet au {fmtDate(c.effective)}, bonus versé le {fmtDate(c.bonusPay)} · {l.length} personnes · {fmt(b.base, cur)} de masse salariale</small>
          </section>); })}
      </div>

      {alerts.length > 0 && <section className="card cr-alerts">
        <div className="card-h"><h3><span className="ai-chip">IA</span> Orla a repéré</h3><span className="faint">avant de valider</span></div>
        {alerts.map(a => <div key={a.id} className="cr-alert"><p>{a.text}</p>{(canEdit || ['over', 'late'].includes(a.id)) && <button className="btn sm" onClick={() => { const r = a.run(); setDone(d => ({ ...d, [a.id]: r })); act.toast(r); }}>{a.action}</button>}</div>)}
      </section>}
      {Object.values(done).length > 0 && <p className="faint">{Object.values(done).join(' ')}</p>}

      <section className="card">
        <div className="card-h" style={{ flexWrap: 'wrap', gap: 8 }}><h3>Vue consolidée</h3>
          <div className="seg wrap" role="group" aria-label="Regrouper par">{GB.map(([k, l]) => <button key={k} className={gb === k ? 'on' : ''} onClick={() => setGb(k)}>{l}</button>)}</div></div>
        <div className="cr-tablec"><table className="t cr-t">
          <thead><tr><th>{GB.find(g => g[0] === gb)![1]}</th><th>Effectif</th>{!narrow && <th>Masse salariale</th>}<th>Proposé</th><th>% moyen</th>{!narrow && <th>Budget</th>}<th>Hors guideline</th>{!narrow && <th>Bonus</th>}</tr></thead>
          <tbody>{groups.map(g => { const b = budgetOf(cs, g.l, true); const o = g.l.filter(l => l.out).length; return (
            <tr key={g.k} className={'cr-click' + (sel === g.k ? ' on' : '')} onClick={() => setSel(sel === g.k ? null : g.k)}>
              <td><b>{g.k}</b></td><td className="num">{g.l.length}</td>{!narrow && <td className="num">{fmt(b.base)}</td>}<td className="num">{fmt(b.used)}</td><td className="num">{pct(b.avg)}</td>
              {!narrow && <td>{b.budgetOn ? <span className="row" style={{ gap: 6 }}><span className={'cr-bar sm' + (b.used > b.merit + b.promoB ? ' over' : '')}><span style={{ width: Math.min(100, b.used / Math.max(1, b.merit + b.promoB) * 100) + '%' }} /></span><small className="num">{Math.round(b.used / Math.max(1, b.merit + b.promoB) * 100)} %</small></span> : <span className="faint">Sans budget</span>}</td>}
              <td className="num">{o || ''}</td>{!narrow && <td className="num">{fmt(b.bonus)}</td>}
            </tr>); })}</tbody>
        </table></div>
        <p className="faint">Montants en euros, les livres converties au taux de la maquette. Touche une ligne pour filtrer le détail.</p>
      </section>

      <section className="card">
        <div className="card-h" style={{ flexWrap: 'wrap', gap: 8 }}><h3>Détail{sel ? ` : ${sel}` : ''} <span className="faint">({detail.length})</span></h3>
          <div className="row" style={{ gap: 8 }}><input className="input sm" placeholder="Rechercher" value={q} onChange={e => setQ(e.target.value)} aria-label="Rechercher une personne" />
            <label className="check"><input type="checkbox" checked={onlyOut} onChange={e => setOnlyOut(e.target.checked)} /><span>Hors guideline</span></label></div></div>
        <div className="cr-tablec"><table className="t cr-t">
          <thead><tr><th>Collaborateur</th>{!narrow && <th>Compensation manager</th>}<th>Grade</th><th>Perf.</th><th>Compa</th><th>Guideline</th>{!narrow && <th>Salaire actuel</th>}<th>Augmentation</th><th>Nouveau salaire</th>{!narrow && <th>Bonus précédent</th>}{!narrow && <th>Nouveau bonus</th>}</tr></thead>
          <tbody>{detail.slice(0, more).map(l => (
            <tr key={l.r.id} className={l.out ? 'out' : ''}>
              <td><span className="col" style={{ gap: 0 }}>{l.r.pid ? <button className="link" style={{ fontWeight: 600, textAlign: 'left' }} onClick={() => act.go('profil', l.r.pid)}>{l.r.name}</button> : <b>{l.r.name}</b>}<small className="faint">{l.r.dept} · {CTRY[l.r.ctry].label}{l.r.hipo ? ' · HiPo' : ''}</small></span></td>
              {!narrow && <td>{l.cm.name}</td>}<td>{l.r.grade}</td><td>{l.r.perf ?? '·'}</td><td className="num">{dec(l.r.compa, 2)}</td><td className="num faint">{dec(l.guide[0])} à {dec(l.guide[1])}</td>
              {!narrow && <td className="num cr-old">{fmt(l.r.salary, l.r.cur)}</td>}
              <td>{canEdit && !closed ? <RaiseInputs l={l} cs={cs} /> : <span className="num">{l.e?.pct !== undefined ? pct(l.e.pct) : '·'}</span>}</td>
              <td className="num cr-new"><b>{fmt(l.newSal, l.r.cur)}</b></td>
              {!narrow && <td className="num cr-old">{(() => { const p = prevBonusOf(l.r, cs.cfg); return p ? fmt(p.amount, l.r.cur) : '·'; })()}</td>}
              {!narrow && <td className="num cr-new">{l.bonus.on ? <b>{fmt(l.bonus.amount, l.r.cur)}</b> : ''}</td>}
            </tr>))}</tbody>
        </table></div>
        {detail.length > more && <div className="row" style={{ gap: 8, marginTop: 8 }}><button className="btn sm" onClick={() => setMore(more + 30)}>Afficher plus</button><small className="faint">{more} lignes affichées sur {detail.length}, les écarts aux guidelines d’abord</small></div>}
      </section>

      <section className="card">
        <div className="card-h"><h3>Équité femmes hommes</h3><span className="faint">propositions renseignées, seuil de 5 personnes</span></div>
        {w.length >= 5 && m.length >= 5 ? <div className="cr-cfg-g"><span><small className="faint">Femmes</small>{pct(avg(w))} en moyenne ({w.length})</span><span><small className="faint">Hommes</small>{pct(avg(m))} en moyenne ({m.length})</span><span><small className="faint">Écart</small>{pct(Math.abs(avg(m) - avg(w)), 2)}</span></div> : <p className="faint">Pas assez de propositions pour comparer.</p>}
      </section>

      {s.role === 'drh' && !closed && <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn primary" onClick={() => setClosing(true)}>Clôturer la revue 2027</button></div>}
      {closed && <section className="card"><p><b>Revue clôturée.</b> {L(`Les nouveaux salaires et bonus sont créés dans le dossier de chacun, datés au ${camps.map(c => `${fmtDate(c.effective)} (${CTRY[c.ctry].label})`).join(' et ')}, et restent modifiables par les RH depuis le dossier. Les lettres individuelles sont prêtes et l’export paie est planifié.${camps.some(c => c.effective < s.today.slice(0, 7) + '-01') ? ` Effet rétroactif pour ${camps.filter(c => c.effective < s.today.slice(0, 7) + '-01').map(c => CTRY[c.ctry].label).join(' et ')} : Orla calcule le rappel de chaque personne depuis la date d’effet et l’ajoute au prochain export de paie, sans modifier les bulletins déjà émis.` : ''}`, `New salaries and bonuses are created in each employee record, effective ${camps.map(c => `${fmtDate(c.effective)} (${c.ctry === 'UK' ? 'UK' : 'France'})`).join(' and ')}, and HR can still edit them from the record. Individual letters are ready and the payroll export is scheduled.${camps.some(c => c.effective < s.today.slice(0, 7) + '-01') ? ' Retroactive effect: Orla computes each person’s back pay from the effective date and adds it to the next payroll export, without changing payslips already issued.' : ''}`)}</p></section>}
      {closing && <Modal title="Clôturer la revue 2027" onClose={() => setClosing(false)} footer={<><button className="btn ghost" onClick={() => setClosing(false)}>Annuler</button><button className="btn primary" onClick={() => { const n = closeCycle('2027', s); logComp(nameOf(me(s)), 'Revue 2027 clôturée', s.today); setClosing(false); act.toast(`Revue clôturée : ${n} dossiers mis à jour, lettres et export paie prêts`); }}>Clôturer</button></>}>
        <div className="col">
          <div className="adm-row"><span>Augmentations</span><b className="num">{fmt(tot.used)}, {pct(tot.avg)}</b></div>
          <div className="adm-row"><span>Bonus</span><b className="num">{fmt(tot.bonus)}</b></div>
          <div className="adm-row"><span>Effet</span><b>{camps.map(c => `${CTRY[c.ctry].label} au ${fmtDate(c.effective)}`).join(', ')}</b></div>
          {sub < sheets.length && <p className="callout warn">{sheets.length - sub} feuille{sheets.length - sub > 1 ? 's' : ''} non soumise{sheets.length - sub > 1 ? 's' : ''} : les propositions en cours seront retenues, 0 % sinon.</p>}
          <p className="faint">À la clôture : nouveaux salaires dans l’historique daté de chaque dossier, lettres individuelles générées dans la langue de chacun, export vers la paie de chaque entité.</p>
        </div>
      </Modal>}
    </div>
  );
}

/** Actions à faire de la page d'accueil. */
export function compTodos(s: State): { id: string; label: string; tag: string; arg: string; n: number }[] {
  const cs = getComp();
  const out: { id: string; label: string; tag: string; arg: string; n: number }[] = [];
  const pid = me(s);
  const mine = rowsIn(s, cs, { cm: pid, launchedOnly: true });
  if (mine.length && sheetOf(cs, pid, s.today).status === 'draft') {
    const c = campOf(cs, mine[0].ctry)!;
    out.push({ id: 'comp-r', label: `Remplir ta revue de salaire et bonus (${mine.length} personnes)`, tag: `Rémunération · avant le ${fmtDate(c.deadline, { short: true })}`, arg: 'feuille', n: mine.length });
  }
  const p = pendingFor(s, cs);
  if (p.length) out.push({ id: 'comp-v', label: 'Valider des revues de salaire', tag: 'Rémunération', arg: 'validations', n: p.length });
  void toEur;
  return out;
}
