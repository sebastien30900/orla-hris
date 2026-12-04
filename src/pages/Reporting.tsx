import { GoalContribution } from './Objectives';
import { ACTIVE as ALL_ACTIVE } from '../team';
import React, { useMemo, useState } from 'react';
import { useStore } from '../store';
import { cap } from '../claude';
import { Drawer } from '../ui';
import {
  A, K0, DATA, DEPTS, SITES, COUNTRIES, CONTRACTS, JOB_FAMILIES, GRADES, Filters, DEFAULT_FILTERS, isScoped, select, kpis, K,
  headcountSeries, flowSeries, absSeries, pay, engagement, performance, keyMessages, mLabel, mShort, managerScope,
} from '../reporting/engine';
import { LineChart, FlowBars, HBars, GapBars, C_CUR, C_LY } from '../reporting/charts';

export const pct = (v: number | null | undefined, d = 1) => (v === null || v === undefined ? 'n/a' : (v * 100).toFixed(d).replace('.', ',') + ' %');
const num = (v: number | null, d = 1) => (v === null ? 'n/a' : v.toFixed(d).replace('.', ','));
const keur = (v: number) => (v >= 1e6 ? (v / 1e6).toFixed(1).replace('.', ',') + ' M€' : Math.round(v / 1000) + ' k€');

/** Manager Orféo du rôle « manager » de la démo : Marc Dubois, directeur Produit. */
export const MARC_MGR = 1;

export function useScope() {
  const { s } = useStore();
  const locked = s.role === 'manager';
  const canPay = s.role === 'rh' || s.role === 'drh' || s.role === 'ceo' || s.role === 'hrbp';
  return { locked, canPay };
}

export function Reporting() {
  const { s, act } = useStore();
  const { locked, canPay } = useScope();
  const [f, setF] = useState<Filters>(() => (locked ? { ...DEFAULT_FILTERS, mgr: MARC_MGR } : s.role === 'hrbp' ? { ...DEFAULT_FILTERS, d: [0, 1] } : DEFAULT_FILTERS));
  const [e, setE] = useState(A);
  const [panel, setPanel] = useState(false);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<number | null>(null);
  const [perfOpen, setPerfOpen] = useState(e % 12 <= 3);
  const ff = locked ? { ...f, mgr: f.mgr ?? MARC_MGR } : f;

  const calc = useMemo(() => {
    const rows = select(ff);
    const scoped = isScoped(ff);
    const refRows = scoped ? select(ff, true) : null;
    const k = kpis(rows, e), ly = kpis(rows, e - 12), ref = refRows ? kpis(refRows, e) : null;
    const depts = ff.d.length ? ff.d : ff.mgr !== null && ff.mgr > 0 && ff.mgr <= 8 ? [ff.mgr - 1] : [];
    const p = pay(rows, e), eng = engagement(depts);
    const from = Math.max(K0, e - 24);
    const hc = headcountSeries(rows, from, e);
    const hcLy = headcountSeries(rows, from - 12, e - 12).map((v, i) => (from - 12 + i >= K0 ? v : null));
    const flows = flowSeries(rows, e - 11, e);
    const abs = absSeries(rows, e - 11, e), absLy = absSeries(rows, e - 23, e - 12);
    const byDept = DEPTS.map((name, d) => {
      const r = rows.filter(x => x.d === d);
      return { d, name, k: kpis(r, e), ly: kpis(r, e - 12) };
    }).filter(x => x.k.hc > 0);
    const scopeLabel = scopeText(ff);
    const msgs = keyMessages({ scope: scopeLabel, month: mLabel(e, true), k, ly, ref, refLabel: 'Orféo', pay: canPay ? p : null, eng });
    return { rows, k, ly, ref, p, eng, from, hc, hcLy, flows, abs, absLy, byDept, scopeLabel, msgs, depts };
  }, [JSON.stringify(ff), e, canPay]);

  const { k, ly, ref } = calc;
  const msgKey = (i: number) => `${calc.scopeLabel}|${e}|${i}`;
  const canEdit = s.role === 'rh' || s.role === 'drh';
  const months = Array.from({ length: 12 }, (_, i) => A - i);
  const setDept = (d: number) => !locked && setF({ ...f, d: [d], mgr: null });

  return (
    <>
      <div className="page-h">
        <div>
          <div className="eyebrow">Pilotage</div>
          <h1>Reporting</h1>
          <p className="muted">Données au {mLabel(e, true) === mLabel(A, true) ? '30 novembre 2026' : 'dernier jour de ' + mLabel(e, true)}, cumul depuis janvier. Comparaisons avec l’an dernier{isScoped(ff) ? ' et avec l’ensemble d’Orféo' : ''}.</p>
        </div>
        <div className="row">
          <select className="input" value={e} onChange={ev => setE(Number(ev.target.value))} aria-label="Mois de référence" style={{ width: 'auto' }}>
            {months.map(m => <option key={m} value={m}>{mLabel(m, true)}</option>)}
          </select>
          <button className="btn" onClick={() => setPanel(true)}>Filtres{activeCount(ff, locked) ? <span className="count-b">{activeCount(ff, locked)}</span> : null}</button>
          <button className="btn" onClick={() => exportCsv(calc.byDept, e)}>Export Excel</button>
        </div>
      </div>

      {s.role === 'ceo' && <GoalContribution people={ALL_ACTIVE} title="Où en sont les priorités de l’année" />}
      <div className="scope-bar">
        <span className="pill accent">{calc.scopeLabel}</span>
        {locked && <span className="faint">Périmètre limité à ta ligne hiérarchique (N-1 à N-n).</span>}
        {!locked && isScoped(ff) && <button className="link" onClick={() => setF(DEFAULT_FILTERS)}>Revenir à tout Orféo</button>}
        <span className="faint">CDI et CDD{ff.ct.length !== 2 ? ' (filtre contrat modifié)' : ''} · {k.hc} personnes</span>
      </div>

      <section className="card msgs">
        <div className="card-h"><h3>Messages clés</h3><span className="ai-chip">Rédigés par Vela, modifiables</span></div>
        <ol>
          {calc.msgs.filter(Boolean).map((m, i) => (
            <li key={i}>
              {editing === i ? (
                <div className="col"><textarea className="input" rows={4} value={edits[msgKey(i)] ?? m} onChange={ev => setEdits({ ...edits, [msgKey(i)]: ev.target.value })} />
                  <div className="row"><button className="btn sm primary" onClick={() => setEditing(null)}>Valider</button><button className="btn sm ghost" onClick={() => { const c = { ...edits }; delete c[msgKey(i)]; setEdits(c); setEditing(null); }}>Revenir au texte de Vela</button></div></div>
              ) : (
                <p>{edits[msgKey(i)] ?? m}{canEdit && <button className="link sm" onClick={() => setEditing(i)}>Modifier</button>}{edits[msgKey(i)] && <span className="pill" style={{ marginLeft: 6 }}>Modifié</span>}</p>
              )}
            </li>
          ))}
        </ol>
      </section>

      <h2 className="sec-t">Effectifs</h2>
      <div className="tiles">
        <Tile label="Effectif fin de mois" v={String(k.hc)} cur={k.hc} ly={ly.hc} refV={ref?.hc} fmt={v => String(Math.round(v))} good="up" noRef />
        <Tile label="Part de femmes" v={pct(k.women)} cur={k.women} ly={ly.women} refV={ref?.women} fmt={v => pct(v)} />
        <Tile label="Âge moyen" v={num(k.age) + ' ans'} cur={k.age} ly={ly.age} refV={ref?.age} fmt={v => num(v) + ' ans'} />
        <Tile label="Ancienneté moyenne" v={num(k.sen) + ' ans'} cur={k.sen} ly={ly.sen} refV={ref?.sen} fmt={v => num(v) + ' ans'} />
      </div>
      <div className="grid2">
        <div className="card"><div className="card-h"><h3>Évolution de l’effectif</h3><span className="faint">{calc.hc.length} mois</span></div>
          <LineChart labels={calc.hc.map((_, i) => mShort(calc.from + i))} fmt={v => String(Math.round(v))} minZero={false}
            series={[{ label: 'Effectif', values: calc.hc, color: C_CUR }, { label: 'Un an avant', values: calc.hcLy, color: C_LY, dash: true }]} />
        </div>
        <div className="card"><div className="card-h"><h3>Entrées et sorties</h3><span className="faint">{k.hires} entrées, {k.leavers} sorties depuis janvier</span></div>
          <FlowBars data={calc.flows.map(x => ({ label: mShort(x.m).split(' ')[0].replace('.', ''), hires: x.hires, exits: x.exits }))} />
        </div>
      </div>

      <h2 className="sec-t">Rétention</h2>
      <div className="tiles">
        <Tile label="Attrition annualisée" v={pct(k.attr)} cur={k.attr} ly={ly.attr} refV={ref?.attr} fmt={v => pct(v)} good="down" />
        <Tile label="Dont volontaire" v={pct(k.vattr)} cur={k.vattr} ly={ly.vattr} refV={ref?.vattr} fmt={v => pct(v)} good="down" />
        <Tile label="Turnover moins d’un an" v={pct(k.early)} cur={k.early} ly={ly.early} refV={ref?.early} fmt={v => pct(v)} good="down" />
        <Tile label="Femmes en G10 et plus" v={pct(k.w10)} cur={k.w10} ly={ly.w10} refV={ref?.w10} fmt={v => pct(v)} good="up" />
      </div>
      <div className="card">
        <div className="card-h"><h3>Attrition par département</h3><span className="faint">Annualisée, cette année et l’an dernier. Touche une ligne pour filtrer.</span></div>
        <HBars fmt={v => pct(v)} rows={calc.byDept.map(x => ({ label: x.name, cur: x.k.attr, ly: x.ly.attr, onClick: locked ? undefined : () => setDept(x.d) }))} />
        <div className="legend"><span><span className="sw" style={{ background: C_CUR }} />{e >= A - 11 ? 2026 : 2025}</span><span><span className="sw" style={{ background: C_LY }} />Un an avant</span></div>
      </div>

      <h2 className="sec-t">Comparaison par département</h2>
      <div className="card scroll-x" style={{ padding: 0 }}>
        <table className="t resp cmp">
          <thead><tr><th>Département</th><th>Effectif</th><th>Attrition</th><th>Moins d’un an</th><th>Femmes</th><th>Absentéisme</th><th>Formés</th></tr></thead>
          <tbody>
            {calc.byDept.map(x => (
              <tr key={x.d} className={locked ? '' : 'click'} onClick={() => setDept(x.d)}>
                <td className="lead"><b>{x.name}</b></td>
                <td data-label="Effectif" className="num">{x.k.hc} <Delta cur={x.k.hc} ly={x.ly.hc} fmt={v => String(Math.round(v))} good="up" abs /></td>
                <td data-label="Attrition" className="num">{pct(x.k.attr)} <Delta cur={x.k.attr} ly={x.ly.attr} good="down" /></td>
                <td data-label="Moins d’un an" className="num">{pct(x.k.early)}</td>
                <td data-label="Femmes" className="num">{pct(x.k.women, 0)}</td>
                <td data-label="Absentéisme" className="num">{pct(x.k.absRate)}</td>
                <td data-label="Formés" className="num">{pct(x.k.trained, 0)}</td>
              </tr>
            ))}
            <tr className="total"><td className="lead"><b>{calc.scopeLabel}</b></td><td data-label="Effectif" className="num">{k.hc}</td><td data-label="Attrition" className="num">{pct(k.attr)}</td><td data-label="Moins d’un an" className="num">{pct(k.early)}</td><td data-label="Femmes" className="num">{pct(k.women, 0)}</td><td data-label="Absentéisme" className="num">{pct(k.absRate)}</td><td data-label="Formés" className="num">{pct(k.trained, 0)}</td></tr>
          </tbody>
        </table>
      </div>

      <h2 className="sec-t">Absences et formation</h2>
      <div className="tiles">
        <Tile label="Absentéisme maladie" v={pct(k.absRate)} cur={k.absRate} ly={ly.absRate} refV={ref?.absRate} fmt={v => pct(v)} good="down" />
        <Tile label="Jours d’absence par personne" v={num(k.absDays)} cur={k.absDays} ly={ly.absDays} refV={ref?.absDays} fmt={v => num(v)} good="down" />
        <Tile label="Salariés formés" v={pct(k.trained, 0)} cur={k.trained} ly={ly.trained} refV={ref?.trained} fmt={v => pct(v, 0)} good="up" />
        <Tile label="Heures de formation par personne" v={num(k.hours)} cur={k.hours} ly={ly.hours} refV={ref?.hours} fmt={v => num(v)} good="up" />
      </div>
      <div className="card">
        <div className="card-h"><h3>Taux d’absentéisme mensuel</h3><span className="faint">Maladie et accident, jours ouvrés</span></div>
        <LineChart labels={calc.abs.map((_, i) => mShort(e - 11 + i))} fmt={v => pct(v)} tickEvery={2}
          series={[{ label: '12 derniers mois', values: calc.abs, color: C_CUR }, { label: 'Un an avant', values: calc.absLy, color: C_LY, dash: true }]} />
      </div>

      <h2 className="sec-t">Rémunération et égalité</h2>
      {!canPay ? <div className="card restricted">Données réservées aux rôles autorisés (exception module rémunération).</div> : !calc.p ? <div className="card restricted">Moins de 10 personnes dans ce périmètre : les données de rémunération ne sont pas affichées.</div> : (
        <div className="grid2">
          <div className="col" style={{ gap: 12 }}>
            <div className="tiles two">
              <div className="tile"><span className="t-l">Masse salariale annuelle de base</span><b className="num">{keur(calc.p.mass)}</b><small className="faint">CDI et CDD, en équivalent temps plein</small></div>
              <div className="tile"><span className="t-l">Salaire de base moyen</span><b className="num">{keur(calc.p.avgBase)}</b><small className="faint">Arrondi au millier</small></div>
            </div>
            <div className={'callout' + ((calc.p.gap ?? 0) > 0.03 ? ' warn' : '')}><span className="ico">⚖</span><div><b>Écart femmes hommes à grade égal : {pct(calc.p.gap)}</b><div className="faint">Moyenne pondérée des grades où l’on compte au moins 5 femmes et 5 hommes. Seuil de vigilance : 3 %.</div></div></div>
            <button className="btn" onClick={() => act.go('benchmark')}>Voir le positionnement marché</button>
          </div>
          <div className="card"><div className="card-h"><h3>Écart de salaire par grade</h3></div>
            <GapBars rows={calc.p.byGrade.map(g => ({ label: 'G' + g.gr, gap: g.gap, n: g.n }))} />
          </div>
        </div>
      )}

      <h2 className="sec-t">Engagement</h2>
      {!calc.eng ? <div className="card restricted">Moins de 5 répondants dans ce périmètre.</div> : (
        <div className="tiles">
          <Tile label="Engagement" v={pct(calc.eng.e[0], 0)} cur={calc.eng.e[0]} ly={calc.eng.e[1]} fmt={v => pct(v, 0)} good="up" pts />
          <Tile label="Intention de rester" v={pct(calc.eng.its[0], 0)} cur={calc.eng.its[0]} ly={calc.eng.its[1]} fmt={v => pct(v, 0)} good="up" pts />
          <Tile label="Sentiment d’inclusion" v={pct(calc.eng.inc[0], 0)} cur={calc.eng.inc[0]} ly={calc.eng.inc[1]} fmt={v => pct(v, 0)} good="up" pts />
          <Tile label="Bien-être" v={pct(calc.eng.wb[0], 0)} cur={calc.eng.wb[0]} ly={calc.eng.wb[1]} fmt={v => pct(v, 0)} good="up" pts />
        </div>
      )}
      <p className="faint" style={{ marginTop: 6 }}>Enquête d’octobre 2026, {calc.eng?.n ?? 0} répondants, comparée à octobre 2025. Résultats non affichés sous 5 répondants.</p>

      <details className="card fold" open={perfOpen} onToggle={ev => setPerfOpen((ev.target as HTMLDetailsElement).open)}>
        <summary><h3>Performance et bien-être</h3><span className="faint">Revue annuelle 2025, mise en avant de janvier à avril</span></summary>
        {(() => { const p = performance(calc.depts); return (
          <div className="col" style={{ marginTop: 12 }}>
            {p.y.map((y, i) => (
              <div key={y} className="stack-row"><span className="faint num">{y}</span>
                <span className="pstack">{p.dist[i].map((v, j) => <span key={j} style={{ width: `${v * 100}%`, background: ['var(--accent)', 'var(--line-strong)', 'var(--signal)'][j] }} title={pct(v, 0)} />)}</span>
                <span className="num faint">{pct(p.dist[i][0], 0)} au-dessus des attentes</span></div>
            ))}
            <div className="legend"><span><span className="sw" style={{ background: 'var(--accent)' }} />4 et 5</span><span><span className="sw" style={{ background: 'var(--line-strong)' }} />3</span><span><span className="sw" style={{ background: 'var(--signal)' }} />1 et 2</span></div>
            <p className="faint">Note de bien-être moyenne {num(p.wb[0])} sur 10 ({num(p.wb[1])} un an avant), {pct(p.wbLow[0], 0)} des répondants sous 5.</p>
          </div>); })()}
      </details>

      <details className="card fold">
        <summary><h3>Définitions et règles de calcul</h3></summary>
        <dl className="kv defs">
          <dt>Effectif</dt><dd>Salariés actifs le dernier jour du mois, CDI et CDD par défaut. Alternants et stagiaires via le filtre contrat.</dd>
          <dt>Attrition annualisée</dt><dd>Sorties depuis janvier divisées par la moyenne de l’effectif de décembre et du mois, ramenées à 12 mois.</dd>
          <dt>Turnover moins d’un an</dt><dd>Même calcul sur les salariés de moins de 12 mois d’ancienneté.</dd>
          <dt>Comparaison Orféo</dt><dd>Même indicateur calculé sans les filtres de périmètre (département, pays, site, manager).</dd>
          <dt>Absentéisme</dt><dd>Jours de maladie et d’accident divisés par les jours ouvrés théoriques au prorata du temps de travail.</dd>
          <dt>Confidentialité</dt><dd>Aucun taux sous 5 personnes, aucune donnée de rémunération sous 10, écart femmes hommes seulement avec 5 femmes et 5 hommes par grade. Jamais de nom.</dd>
        </dl>
      </details>

      {panel && <FilterPanel f={ff} locked={locked} onChange={setF} onClose={() => setPanel(false)} />}
    </>
  );
}

function scopeText(f: Filters) {
  const parts: string[] = [];
  if (f.mgr !== null) { const m = DATA.mgrs[f.mgr]; parts.push(`${m.name}${f.direct ? ' (N-1)' : ' (N-n)'}`); }
  if (f.d.length) parts.push(f.d.length > 2 ? `${f.d.length} départements` : f.d.map(d => DEPTS[d]).join(', '));
  if (f.co.length) parts.push(f.co.map(c => COUNTRIES[c]).join(', '));
  if (f.s.length) parts.push(f.s.map(x => SITES[x]).join(', '));
  return parts.length ? parts.join(' · ') : 'Tout Orféo';
}
const activeCount = (f: Filters, locked: boolean) => f.d.length + f.co.length + f.s.length + f.jf.length + f.g.length + f.gr.length + (f.ct.length !== 2 ? 1 : 0) + (f.mgr !== null && !locked ? 1 : 0);

function Delta({ cur, ly, fmt, good, abs }: { cur: number | null; ly: number | null; fmt?: (v: number) => string; good: 'up' | 'down' | 'none'; abs?: boolean }) {
  if (cur === null || ly === null || ly === undefined) return null;
  const d = cur - ly;
  const eps = abs ? 0.5 : 0.0005;
  if (Math.abs(d) < eps) return <span className="delta flat">=</span>;
  const better = good === 'none' ? null : (d > 0) === (good === 'up');
  const txt = abs ? (d > 0 ? '+' : '') + Math.round(d) : (d > 0 ? '+' : '') + (fmt ? fmt(d) : (d * 100).toFixed(1).replace('.', ',') + ' pt');
  if (!abs && /^[+-]?0(,0)? (pt|ans)?$/.test(txt.trim())) return <span className="delta flat">=</span>;
  return <span className={'delta ' + (better === null ? 'flat' : better ? 'good' : 'bad')}>{d > 0 ? '▲' : '▼'} {txt}</span>;
}

function Tile({ label, v, cur, ly, refV, fmt, good = 'none', noRef, pts }: { label: string; v: string; cur: number | null; ly: number | null; refV?: number | null; fmt: (v: number) => string; good?: 'up' | 'down' | 'none'; noRef?: boolean; pts?: boolean }) {
  const ptsFmt = (d: number) => (d * 100).toFixed(pts ? 0 : 1).replace('.', ',') + ' pt';
  const isPct = v.includes('%');
  return (
    <div className="tile">
      <span className="t-l">{label}</span>
      <b className="num">{v}</b>
      <span className="t-c">
        {cur !== null && ly !== null ? <Delta cur={cur} ly={ly} good={good} abs={!isPct && label.startsWith('Effectif')} fmt={isPct ? ptsFmt : d => num(d)} /> : null}
        <span className="faint">vs N-1 {ly === null ? 'n/a' : fmt(ly)}</span>
      </span>
      {refV !== undefined && refV !== null && !noRef && <span className="t-ref faint">Orféo {fmt(refV)}</span>}
    </div>
  );
}

function FilterPanel({ f, locked, onChange, onClose }: { f: Filters; locked: boolean; onChange: (f: Filters) => void; onClose: () => void }) {
  const tog = (key: 'd' | 'co' | 's' | 'jf' | 'ct' | 'g' | 'gr', i: number) => onChange({ ...f, [key]: f[key].includes(i) ? f[key].filter(x => x !== i) : [...f[key], i] });
  const group = (title: string, key: 'd' | 'co' | 's' | 'jf' | 'ct' | 'g' | 'gr', labels: string[]) => (
    <div className="fgroup"><div className="fgroup-t">{title}</div><div className="chips">{labels.map((l, i) => <button key={l} className={'chip' + (f[key].includes(i) ? ' on' : '')} onClick={() => tog(key, i)} aria-pressed={f[key].includes(i)}>{l}</button>)}</div></div>
  );
  const managers = locked ? DATA.mgrs.filter(m => managerScope(MARC_MGR, false).has(m.id)) : DATA.mgrs;
  return (
    <Drawer title="Filtres" sub="Les comparaisons Orféo ignorent les filtres de périmètre." onClose={onClose}
      footer={<><button className="btn ghost" onClick={() => onChange(locked ? { ...DEFAULT_FILTERS, mgr: MARC_MGR } : DEFAULT_FILTERS)}>Réinitialiser</button><button className="btn primary" onClick={onClose}>Voir les résultats</button></>}>
      <div className="col" style={{ gap: 16 }}>
        <div className="fgroup">
          <div className="fgroup-t">Manager</div>
          <select className="input" value={f.mgr ?? ''} onChange={e => onChange({ ...f, mgr: e.target.value === '' ? null : Number(e.target.value) })}>
            {!locked && <option value="">Tous</option>}
            {managers.map(m => <option key={m.id} value={m.id}>{m.name}, {m.title}</option>)}
          </select>
          <div className="seg" role="group" aria-label="Profondeur">
            <button className={!f.direct ? 'on' : ''} onClick={() => onChange({ ...f, direct: false })}>Toute la ligne (N-n)</button>
            <button className={f.direct ? 'on' : ''} onClick={() => onChange({ ...f, direct: true })}>Équipe directe (N-1)</button>
          </div>
          {locked && <p className="faint">Ton périmètre de sécurité est ta ligne hiérarchique. Tu peux te concentrer sur un de tes managers.</p>}
        </div>
        {!locked && group('Département', 'd', DEPTS)}
        {!locked && group('Pays', 'co', COUNTRIES)}
        {!locked && group('Site', 's', SITES)}
        {group('Job family', 'jf', JOB_FAMILIES)}
        {group('Contrat', 'ct', CONTRACTS)}
        {group('Genre', 'g', ['Femmes', 'Hommes'])}
        {group('Grade', 'gr', GRADES.map(g => 'G' + g))}
      </div>
    </Drawer>
  );
}

function exportCsv(rows: { name: string; k: K; ly: K }[], e: number) {
  const head = ['Département', 'Effectif', 'Effectif N-1', 'Attrition', 'Attrition N-1', 'Turnover moins d un an', 'Part de femmes', 'Absentéisme', 'Salariés formés'];
  const f = (v: number | null) => (v === null ? 'n/a' : (v * 100).toFixed(1).replace('.', ','));
  const lines = [head, ...rows.map(r => [r.name, r.k.hc, r.ly.hc, f(r.k.attr), f(r.ly.attr), f(r.k.early), f(r.k.women), f(r.k.absRate), f(r.k.trained)])].map(l => l.join(';'));
  const data = '\ufeff' + lines.join('\n');
  const filename = `orfeo_people_dashboard_${mShort(e).replace(/[ .]/g, '')}.csv`;
  cap('downloads').then(d => {
    if (d) return d.save({ filename, data }).catch(() => {});
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'text/csv;charset=utf-8' })); a.download = filename; a.click();
  });
}

/** Réponse en langage naturel pour « Demander aux données », avec les mêmes règles de confidentialité. */
export function askData(q: string, role: string): string | null {
  const t = q.toLowerCase();
  const locked = role === 'manager';
  const base: Filters = locked ? { ...DEFAULT_FILTERS, mgr: MARC_MGR } : { ...DEFAULT_FILTERS };
  const d = DEPTS.findIndex(x => t.includes(x.toLowerCase()) || (x === 'Tech' && /\btech|ingénier/.test(t)));
  if (d >= 0 && !locked) base.d = [d];
  if (locked && d >= 0 && d !== 0) return `Ton périmètre de reporting est ta ligne hiérarchique (Produit). Je ne peux pas te donner de chiffres sur ${DEPTS[d]}.`;
  const si = SITES.findIndex(x => t.includes(x.toLowerCase()));
  if (si >= 0 && !locked) base.s = [si];
  const rows = select(base), k = kpis(rows, A), ly = kpis(rows, A - 12);
  const ref = isScoped(base) ? kpis(select(base, true), A) : null;
  const where = scopeText(base);
  if (/attrition|turnover|départ|rotation|démission/.test(t)) {
    if (/moins d.un an|nouveaux|intégration/.test(t)) return `${where} : turnover des moins d’un an à ${pct(k.early)} annualisé depuis janvier, contre ${pct(ly.early)} un an plus tôt${ref ? ` et ${pct(ref.early)} pour Orféo` : ''}.`;
    return `${where} : attrition annualisée de ${pct(k.attr)} depuis janvier (${pct(ly.attr)} il y a un an${ref ? `, Orféo ${pct(ref.attr)}` : ''}). Volontaire ${pct(k.vattr)}, involontaire ${pct(k.iattr)}. ${k.leavers} départs depuis janvier.`;
  }
  if (/absen|maladie|arrêt/.test(t)) return `${where} : taux d’absentéisme maladie et accident de ${pct(k.absRate)} depuis janvier, contre ${pct(ly.absRate)} l’an dernier, soit ${num(k.absDays)} jours par personne.`;
  if (/femme|égalité|parité|genre|écart/.test(t)) {
    const p = pay(rows, A);
    const canPay = role === 'rh' || role === 'drh' || role === 'ceo' || role === 'hrbp';
    return `${where} : ${pct(k.women)} de femmes, ${pct(k.w10)} dans les grades G10 et plus.${canPay && p ? ` Écart de salaire à grade égal : ${pct(p.gap)}.` : canPay ? '' : ' Les données de rémunération sont réservées aux rôles autorisés.'}`;
  }
  if (/forma/.test(t)) return `${where} : ${pct(k.trained, 0)} des salariés ont suivi une formation présentielle depuis janvier (${pct(ly.trained, 0)} l’an dernier), ${num(k.hours)} heures par personne.`;
  if (/effectif|combien|headcount|taille/.test(t)) return `${where} : ${k.hc} personnes fin novembre 2026 (${ly.hc} un an plus tôt). ${k.hires} entrées et ${k.leavers} sorties depuis janvier.`;
  if (/engagement|enquête|baromètre/.test(t)) { const g = engagement(base.d.length ? base.d : locked ? [0] : []); return g ? `${where} : engagement ${pct(g.e[0], 0)} (${pct(g.e[1], 0)} en 2025), intention de rester ${pct(g.its[0], 0)}, ${g.n} répondants.` : 'Moins de 5 répondants sur ce périmètre, je ne peux pas afficher le résultat.'; }
  return null;
}
