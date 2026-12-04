import { GoalContribution } from './Objectives';
import { ACTIVE as ALL_ACTIVE } from '../team';
import React, { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store';
import { cap } from '../claude';
import { Drawer } from '../ui';
import {
  A, K0, DATA, DEPTS, SITES, COUNTRIES, CONTRACTS, JOB_FAMILIES, GRADES, Filters, DEFAULT_FILTERS, isScoped, select, kpis, K,
  headcountSeries, flowSeries, absSeries, pay, comp, engagement, performance, keyMessages, mLabel, mShort, managerScope, Row,
} from '../reporting/engine';
import { LineChart, FlowBars, HBars, GapBars, BandChart, ColBars, C_CUR, C_LY } from '../reporting/charts';
import { BUILTIN, Ind, RepSec, Unit, allInds, visibleFor, isPay, fmtUnit, evalBy, evalLine } from '../reporting/catalog';
import { evalFormula } from '../reporting/formula';
import { LANG } from '../i18n';
import { PeerGroup, PeerKey, PEER_KEYS, PEER_META, MIN_CO, groupOf, groupLabel, canPeer, better, posText, isPayKey, isRawKey, CMP_KEYS, autoStat, AutoStat, fallbackText } from '../reporting/peers';

/** Pourcentage dans la langue de l'interface : « 42,6 % » en français, « 42.6% » en anglais (un nombre seul n'est pas retraduit). */
export const pct = (v: number | null | undefined, d = 1) => (v === null || v === undefined ? 'n/a' : LANG === 'en' ? (v * 100).toFixed(d) + '%' : (v * 100).toFixed(d).replace('.', ',') + ' %');
const num = (v: number | null, d = 1) => (v === null ? 'n/a' : LANG === 'en' ? v.toFixed(d) : v.toFixed(d).replace('.', ','));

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
  const rep = s.report;
  const [f, setF] = useState<Filters>(() => (locked ? { ...DEFAULT_FILTERS, mgr: MARC_MGR } : s.role === 'hrbp' ? { ...DEFAULT_FILTERS, d: [0, 1] } : DEFAULT_FILTERS));
  const [e, setE] = useState(A);
  const [panel, setPanel] = useState(false);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<number | null>(null);
  const [perfOpen, setPerfOpen] = useState(e % 12 <= 3);
  // Benchmark entre entreprises : activé dans l'administration, pour les rôles choisis
  const peerOk = canPeer(s.peer, s.role);
  // Affichage décidé par l'administration : activé, la comparaison est toujours là, au groupe le plus fin possible.
  const group: PeerGroup | null = peerOk ? 'both' : null;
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
    const c = canPay ? comp(rows, e) : null, cLy = canPay ? comp(rows, e - 12) : null, cRef = canPay && refRows ? comp(refRows, e) : null;
    const pLy = canPay ? pay(rows, e - 12) : null, pRef = canPay && refRows ? pay(refRows, e) : null;
    return { rows, refRows, k, ly, ref, p, eng, from, hc, hcLy, flows, abs, absLy, byDept, scopeLabel, msgs, depts, c, cLy, cRef, pLy, pRef };
  }, [JSON.stringify(ff), e, canPay]);

  const { k, ly, ref, c } = calc;
  const msgKey = (i: number) => `${calc.scopeLabel}|${e}|${i}`;
  const canEdit = s.role === 'rh' || s.role === 'drh';
  const months = Array.from({ length: 12 }, (_, i) => A - i);
  const setDept = (d: number) => !locked && setF({ ...f, d: [d], mgr: null });

  // Catalogue : formules modifiées, indicateurs ajoutés et affichage par rôle (Administration > Reporting)
  const byId = useMemo(() => Object.fromEntries(allInds(rep).map(i => [i.id, i])) as Record<string, Ind>, [rep]);
  const show = (id: string) => { const i = byId[id]; return !!i && visibleFor(i, rep, s.role) && (canPay || !isPay(i, rep)); };
  const srcOf = (id: string) => rep.formulas[id] ?? (byId[id]?.custom ? byId[id].formula : undefined);
  const tagOf = (id: string) => (rep.formulas[id] ? 'Formule modifiée' : byId[id]?.custom ? 'Indicateur ajouté' : undefined);
  const tile = (id: string, b: { cur: number | null; ly: number | null; ref?: number | null }, x: { sub?: string; vs?: string; warn?: boolean; noRef?: boolean } = {}) => {
    if (!show(id)) return null;
    const i = byId[id]; const src = srcOf(id);
    const v = src ? { cur: evalFormula(src, calc.rows, e), ly: evalFormula(src, calc.rows, e - 12), ref: calc.refRows ? evalFormula(src, calc.refRows, e) : undefined } : b;
    const peer = !group || isRawKey(id) ? undefined : i.custom ? <PeerLine custom /> : (PEER_KEYS as string[]).includes(id)
      ? <PeerLine v={b.cur} st={autoStat(id as PeerKey)} unit={i.unit} good={i.good} std={!!rep.formulas[id]} /> : undefined;
    return <Tile key={id} id={id} label={i.label} unit={i.unit} v={fmtUnit(i.unit, v.cur)} cur={v.cur} ly={v.ly} refV={v.ref} fmt={u => fmtUnit(i.unit, u)} good={i.good}
      noRef={x.noRef} sub={src ? undefined : x.sub} vs={src ? undefined : x.vs} warn={!src && x.warn} tag={tagOf(id)} peer={peer} />;
  };
  const chart = (id: string, sub: React.ReactNode, body: () => React.ReactNode) => {
    if (!show(id)) return null;
    const i = byId[id]; const src = i.kind === 'fixed' ? undefined : srcOf(id); const tag = tagOf(id);
    return (
      <div className="card" key={id} data-ind={id}>
        <div className="card-h"><h3>{i.label}</h3>{tag ? <span className="pill">{tag}</span> : sub}</div>
        {src ? <FormulaChart ind={i} src={src} rows={calc.rows} e={e} onPick={i.dim === 'departement' && !locked ? setDept : undefined} /> : body()}
      </div>
    );
  };
  const customTiles = (sec: RepSec) => rep.custom.filter(i => i.sec === sec && i.kind === 'kpi').map(i => tile(i.id, { cur: null, ly: null }));
  const customCharts = (sec: RepSec) => rep.custom.filter(i => i.sec === sec && i.kind !== 'kpi').map(i => chart(i.id, null, () => null));
  const tiles = (items: React.ReactNode[]) => (items.some(Boolean) ? <div className="tiles">{items}</div> : null);
  const charts = (items: React.ReactNode[]) => { const l = items.filter(Boolean); return !l.length ? null : l.length === 1 ? <>{l}</> : <div className="grid2">{l}</div>; };
  const any = (...l: React.ReactNode[][]) => l.flat().some(Boolean);
  /** Indicateur comparable visible pour ce rôle : mêmes règles que les tuiles (rémunération jamais pour les managers). */
  const peerVisible = (key: PeerKey) => (key.startsWith('eng') ? show('eng') && !!calc.eng : show(key) && (!isPayKey(key) || (canPay && !!c)));

  const effT = [
    tile('hc', { cur: k.hc, ly: ly.hc, ref: ref?.hc }, { noRef: true }), tile('women', { cur: k.women, ly: ly.women, ref: ref?.women }),
    tile('age', { cur: k.age, ly: ly.age, ref: ref?.age }), tile('sen', { cur: k.sen, ly: ly.sen, ref: ref?.sen }), ...customTiles('eff'),
  ];
  const effC = [
    chart('hcLine', <span className="faint">{`${calc.hc.length} mois`}</span>, () => (
      <LineChart labels={calc.hc.map((_, i) => mShort(calc.from + i))} fmt={v => String(Math.round(v))} minZero={false}
        series={[{ label: 'Effectif', values: calc.hc, color: C_CUR }, { label: 'Un an avant', values: calc.hcLy, color: C_LY, dash: true }]} />)),
    chart('flows', <span className="faint">{`${k.hires} entrées, ${k.leavers} sorties depuis janvier`}</span>, () => (
      <FlowBars data={calc.flows.map(x => ({ label: mShort(x.m).split(' ')[0].replace('.', ''), hires: x.hires, exits: x.exits }))} />)),
    ...customCharts('eff'),
  ];
  const retT = [
    tile('attr', { cur: k.attr, ly: ly.attr, ref: ref?.attr }), tile('vattr', { cur: k.vattr, ly: ly.vattr, ref: ref?.vattr }),
    tile('early', { cur: k.early, ly: ly.early, ref: ref?.early }), tile('w10', { cur: k.w10, ly: ly.w10, ref: ref?.w10 }), ...customTiles('ret'),
  ];
  const yearCur = e >= A - 11 ? 2026 : 2025;
  const retC = [
    chart('attrDept', <span className="faint">Annualisée, cette année et l’an dernier. Touche une ligne pour filtrer.</span>, () => (<>
      <HBars fmt={v => pct(v)} rows={calc.byDept.map(x => ({ label: x.name, cur: x.k.attr, ly: x.ly.attr, onClick: locked ? undefined : () => setDept(x.d) }))} />
      <div className="legend"><span><span className="sw" style={{ background: C_CUR }} />{yearCur}</span><span><span className="sw" style={{ background: C_LY }} />Un an avant</span></div></>)),
    ...customCharts('ret'),
  ];
  const absT = [
    tile('absRate', { cur: k.absRate, ly: ly.absRate, ref: ref?.absRate }), tile('absDays', { cur: k.absDays, ly: ly.absDays, ref: ref?.absDays }),
    tile('trained', { cur: k.trained, ly: ly.trained, ref: ref?.trained }), tile('hours', { cur: k.hours, ly: ly.hours, ref: ref?.hours }), ...customTiles('abs'),
  ];
  const absC = [
    chart('absLine', <span className="faint">Maladie et accident, jours ouvrés</span>, () => (
      <LineChart labels={calc.abs.map((_, i) => mShort(e - 11 + i))} fmt={v => pct(v)} tickEvery={2}
        series={[{ label: '12 derniers mois', values: calc.abs, color: C_CUR }, { label: 'Un an avant', values: calc.absLy, color: C_LY, dash: true }]} />)),
    ...customCharts('abs'),
  ];
  const cl = calc.cLy, cr = calc.cRef;
  const remT = c ? [
    tile('mass', { cur: c.mass, ly: c.massLy, ref: null }, { sub: 'CDI et CDD, en équivalent temps plein', noRef: true }),
    tile('median', { cur: c.median, ly: c.medianLy, ref: cr?.median }),
    tile('compa', { cur: c.compa, ly: c.compaLy, ref: cr?.compa }, { sub: 'Salaire divisé par le milieu de bande' }),
    tile('incAvg', { cur: c.incAvg, ly: null, ref: cr?.incAvg }, { vs: `Budget ${pct(c.budget)}`, warn: (c.incAvg ?? 0) > c.budget, sub: `Revue de mars 2026, ${c.eligible} personnes éligibles` }),
    tile('below', { cur: c.belowN, ly: cl?.belowN ?? null, ref: null }, { sub: `Dont ${c.belowW} femmes. ${fmtUnit('eur', c.belowCost)} pour les remettre au minimum`, warn: c.belowN > 0, noRef: true }),
    tile('promo', { cur: c.promo, ly: null, ref: cr?.promo }, { vs: `${c.promoN} promotions, dont ${c.promoW} femmes` }),
    tile('gap', { cur: calc.p?.gap ?? null, ly: calc.pLy?.gap ?? null, ref: calc.pRef?.gap }, { sub: 'Seuil de vigilance : 3 %', warn: (calc.p?.gap ?? 0) > 0.03 }),
    tile('incW', { cur: c.incW, ly: null, ref: cr?.incW }, { vs: `Hommes : ${pct(c.incM)}`, sub: 'Hors promotions' }),
  ] : [];
  const remC = c ? [
    chart('bands', <span className="faint">France, CDI et CDD</span>, () => <BandChart rows={c.byGrade.map(g => ({ label: 'G' + g.gr, ...g }))} />),
    chart('compaHist', <span className="faint">{`${c.n} personnes`}</span>, () => (<>
      <ColBars data={['< 0,90', '0,90-0,97', '0,97-1,03', '1,03-1,10', '> 1,10'].map((label, i) => ({ label, v: c.hist[i], color: i === 0 ? 'var(--signal)' : i === 4 ? C_LY : C_CUR }))} />
      <p className="faint rep-note">{`${c.belowN} personnes sous le minimum de leur bande, ${c.aboveN} au-dessus du maximum.`}</p></>)),
    chart('incPerf', <span className="faint">Revue de mars 2026, hors promotions</span>, () => (<>
      <HBars fmt={v => pct(v)} rows={c.byPerf.filter(p => p.n > 0).map(p => ({ label: `Note ${p.perf} (${p.n})`, cur: p.inc, ly: p.guide }))} />
      <div className="legend"><span><span className="sw" style={{ background: C_CUR }} />Réalisé</span><span><span className="sw" style={{ background: C_LY }} />Grille de mérite</span></div>
      <p className="faint rep-note">{`Femmes ${pct(c.incW)}, hommes ${pct(c.incM)}. Moyenne pondérée ${pct(c.incAvg)} pour un budget de ${pct(c.budget)}.`}</p></>)),
    chart('massDept', <span className="faint">Base annuelle, cette année et l’an dernier</span>, () => (<>
      <HBars fmt={v => fmtUnit('eur', v)} rows={c.byDept.map(x => ({ label: x.name, cur: x.cur, ly: x.ly || null, onClick: locked ? undefined : () => setDept(x.d) }))} />
      <div className="legend"><span><span className="sw" style={{ background: C_CUR }} />{yearCur}</span><span><span className="sw" style={{ background: C_LY }} />Un an avant</span></div></>)),
    chart('gapGrade', <span className="faint">5 femmes et 5 hommes au moins</span>, () => calc.p ? <GapBars rows={calc.p.byGrade.map(g => ({ label: 'G' + g.gr, gap: g.gap, n: g.n }))} /> : null),
  ] : [];
  const remCustomT = customTiles('rem'), remCustomC = customCharts('rem');
  const remPayHidden = !canPay && BUILTIN.some(i => i.sec === 'rem');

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
          {s.role === 'rh' && <button className="btn ghost" onClick={() => act.go('parametrage', 'reporting/indicateurs')}>Indicateurs et formules</button>}
        </div>
      </div>

      {s.role === 'ceo' && <GoalContribution people={ALL_ACTIVE} title="Où en sont les priorités de l’année" />}
      <div className="scope-bar">
        <span className="pill accent">{calc.scopeLabel}</span>
        {locked && <span className="faint">Périmètre limité à ta ligne hiérarchique (N-1 à N-n).</span>}
        {!locked && isScoped(ff) && <button className="link" onClick={() => setF(DEFAULT_FILTERS)}>Revenir à tout Orféo</button>}
        <span className="faint">{`CDI et CDD${ff.ct.length !== 2 ? ' (filtre contrat modifié)' : ''} · ${k.hc} personnes`}</span>
      </div>

      {peerOk && <PeerBar own={ownOf(calc)} show={(key: PeerKey) => peerVisible(key)} manager={locked} />}

      {show('msgs') && <section className="card msgs">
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
      </section>}

      {any(effT, effC) && <><h2 className="sec-t">Effectifs</h2>{tiles(effT)}{charts(effC)}</>}

      {any(retT, retC) && <><h2 className="sec-t">Rétention</h2>{tiles(retT)}{charts(retC)}</>}

      {show('deptTable') && <><h2 className="sec-t">Comparaison par département</h2>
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
      </div></>}

      {any(absT, absC) && <><h2 className="sec-t">Absences et formation</h2>{tiles(absT)}{charts(absC)}</>}

      {(any(remT, remC, remCustomT, remCustomC) || remPayHidden || (canPay && !c)) && <section data-sec="rem">
        <h2 className="sec-t">Rémunération et égalité</h2>
        {!canPay ? <div className="card restricted">Données réservées aux rôles autorisés (exception module rémunération).</div>
          : !c ? <div className="card restricted">Moins de 10 personnes dans ce périmètre : les données de rémunération ne sont pas affichées.</div> : null}
        {tiles([...remT, ...remCustomT])}
        {charts([...remC, ...remCustomC])}
        {canPay && c && <div className="row" style={{ marginTop: 12 }}><button className="btn" onClick={() => act.go('benchmark')}>Voir le positionnement marché</button></div>}
      </section>}

      {show('eng') && <><h2 className="sec-t">Engagement</h2>
      {!calc.eng ? <div className="card restricted">Moins de 5 répondants dans ce périmètre.</div> : (
        <div className="tiles">
          <Tile id="engE" label="Engagement" v={pct(calc.eng.e[0], 0)} cur={calc.eng.e[0]} ly={calc.eng.e[1]} fmt={v => pct(v, 0)} good="up" pts peer={group ? <PeerLine v={calc.eng.e[0]} st={autoStat('engE')} unit="pct" good="up" /> : undefined} />
          <Tile id="engIts" label="Intention de rester" v={pct(calc.eng.its[0], 0)} cur={calc.eng.its[0]} ly={calc.eng.its[1]} fmt={v => pct(v, 0)} good="up" pts peer={group ? <PeerLine v={calc.eng.its[0]} st={autoStat('engIts')} unit="pct" good="up" /> : undefined} />
          <Tile id="engInc" label="Sentiment d’inclusion" v={pct(calc.eng.inc[0], 0)} cur={calc.eng.inc[0]} ly={calc.eng.inc[1]} fmt={v => pct(v, 0)} good="up" pts peer={group ? <PeerLine v={calc.eng.inc[0]} st={autoStat('engInc')} unit="pct" good="up" /> : undefined} />
          <Tile id="engWb" label="Bien-être" v={pct(calc.eng.wb[0], 0)} cur={calc.eng.wb[0]} ly={calc.eng.wb[1]} fmt={v => pct(v, 0)} good="up" pts peer={group ? <PeerLine v={calc.eng.wb[0]} st={autoStat('engWb')} unit="pct" good="up" /> : undefined} />
        </div>
      )}
      <p className="faint" style={{ marginTop: 6 }}>Enquête d’octobre 2026, {calc.eng?.n ?? 0} répondants, comparée à octobre 2025. Résultats non affichés sous 5 répondants.</p></>}
      {any(customTiles('eng'), customCharts('eng')) && <>{tiles(customTiles('eng'))}{charts(customCharts('eng'))}</>}

      {show('perf') && <details className="card fold" open={perfOpen} onToggle={ev => setPerfOpen((ev.target as HTMLDetailsElement).open)}>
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
      </details>}
      {any(customTiles('perf'), customCharts('perf')) && <div style={{ marginTop: 12 }}>{tiles(customTiles('perf'))}{charts(customCharts('perf'))}</div>}

      <details className="card fold">
        <summary><h3>Définitions et règles de calcul</h3></summary>
        <dl className="kv defs">
          <dt>Effectif</dt><dd>Salariés actifs le dernier jour du mois, CDI et CDD par défaut. Alternants et stagiaires via le filtre contrat.</dd>
          <dt>Attrition annualisée</dt><dd>Sorties depuis janvier divisées par la moyenne de l’effectif de décembre et du mois, ramenées à 12 mois.</dd>
          <dt>Turnover moins d’un an</dt><dd>Même calcul sur les salariés de moins de 12 mois d’ancienneté.</dd>
          <dt>Comparaison Orféo</dt><dd>Même indicateur calculé sans les filtres de périmètre (département, pays, site, manager).</dd>
          <dt>Absentéisme</dt><dd>Jours de maladie et d’accident divisés par les jours ouvrés théoriques au prorata du temps de travail.</dd>
          <dt>Compa-ratio</dt><dd>Salaire de base divisé par le milieu de la bande du grade. Bandes du Royaume-Uni majorées de 12 %.</dd>
          <dt>Augmentation moyenne</dt><dd>Augmentations de la revue de mars pondérées par le salaire avant revue, sur les personnes éligibles (arrivées avant octobre 2025, CDI et CDD).</dd>
          <dt>Confidentialité</dt><dd>Aucun taux sous 5 personnes, aucune donnée de rémunération sous 10, écart femmes hommes seulement avec 5 femmes et 5 hommes par grade. Jamais de nom.</dd>
          <dt>Formules</dt><dd>Toutes les formules sont consultables, et modifiables par l’Admin HRIS, dans Administration, Reporting.</dd>
        </dl>
      </details>

      {panel && <FilterPanel f={ff} locked={locked} onChange={setF} onClose={() => setPanel(false)} />}
    </>
  );
}

/** Graphique calculé par une formule : barres par dimension, ou courbe sur 12 mois. */
export function FormulaChart({ ind, src, rows, e, onPick }: { ind: Ind; src: string; rows: Row[]; e: number; onPick?: (k: number) => void }) {
  const fmt = (v: number) => fmtUnit(ind.unit, v);
  if (ind.kind === 'bars' && ind.dim) {
    const g = evalBy(src, ind.dim, rows, e);
    if (!g.some(x => x.cur !== null)) return <p className="faint">Pas assez de personnes par groupe pour afficher ce graphique.</p>;
    return (<>
      <HBars fmt={fmt} rows={g.map(x => ({ label: x.label, cur: x.cur, ly: x.ly, onClick: onPick ? () => onPick(x.key) : undefined }))} />
      <div className="legend"><span><span className="sw" style={{ background: C_CUR }} />{mLabel(e, true)}</span><span><span className="sw" style={{ background: C_LY }} />Un an avant</span></div>
    </>);
  }
  const l = evalLine(src, rows, e);
  if (!l.cur.some(v => v !== null)) return <p className="faint">Pas assez de personnes pour afficher ce graphique.</p>;
  return <LineChart labels={l.months.map(m => mShort(m))} fmt={fmt} tickEvery={2} minZero={ind.unit !== 'nb'}
    series={[{ label: '12 derniers mois', values: l.cur, color: C_CUR }, { label: 'Un an avant', values: l.ly, color: C_LY, dash: true }]} />;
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

function Delta({ cur, ly, fmt, good, abs, rel }: { cur: number | null; ly: number | null; fmt?: (v: number) => string; good: 'up' | 'down' | 'none'; abs?: boolean; rel?: boolean }) {
  if (cur === null || ly === null || ly === undefined) return null;
  const d = rel ? (ly ? cur / ly - 1 : 0) : cur - ly;
  const eps = abs ? 0.5 : 0.0005;
  if (Math.abs(d) < eps) return <span className="delta flat">=</span>;
  const better = good === 'none' ? null : (d > 0) === (good === 'up');
  const txt = abs ? (d > 0 ? '+' : '') + Math.round(d) : (d > 0 ? '+' : '') + (fmt ? fmt(d) : (d * 100).toFixed(1).replace('.', ',') + ' pt');
  if (!abs && /^[+-]?0([.,]0+)?( pt| ans| ?%)?$/.test(txt.trim())) return <span className="delta flat">=</span>;
  return <span className={'delta ' + (better === null ? 'flat' : better ? 'good' : 'bad')}>{d > 0 ? '▲' : '▼'} {txt}</span>;
}

function Tile({ id, label, v, cur, ly, refV, fmt, good = 'none', noRef, pts, unit, sub, vs, warn, tag, peer }: { id?: string; label: string; v: string; cur: number | null; ly: number | null; refV?: number | null; fmt: (v: number) => string; good?: 'up' | 'down' | 'none'; noRef?: boolean; pts?: boolean; unit?: Unit; sub?: string; vs?: string; warn?: boolean; tag?: string; peer?: React.ReactNode }) {
  const u: Unit | 'x' = unit ?? (v.includes('%') ? 'pct' : label.startsWith('Effectif') ? 'nb' : 'x');
  const dFmt = u === 'pct' ? (d: number) => (d * 100).toFixed(pts ? 0 : 1).replace('.', ',') + ' pt' : u === 'eur' ? (d: number) => pct(d) : u === 'ratio' ? (d: number) => fmtUnit('ratio', d) : (d: number) => num(d);
  return (
    <div className={'tile' + (warn ? ' warn' : '')} data-ind={id}>
      <span className="t-l">{label}{tag && <span className="pill" style={{ marginLeft: 6 }}>{tag}</span>}</span>
      <b className="num">{v}</b>
      <span className="t-c">
        {cur !== null && ly !== null ? <Delta cur={cur} ly={ly} good={good} abs={u === 'nb'} rel={u === 'eur'} fmt={dFmt} /> : null}
        <span className="faint">{vs ?? `vs N-1 ${ly === null ? 'n/a' : fmt(ly)}`}</span>
      </span>
      {sub && <small className="faint">{sub}</small>}
      {refV !== undefined && refV !== null && !noRef && <span className="t-ref faint">Orféo {fmt(refV)}</span>}
      {peer}
    </div>
  );
}

/** Valeurs du périmètre affiché, pour le tableau de comparaison entre entreprises. */
function ownOf(calc: { k: K; c: ReturnType<typeof comp> | null; p: ReturnType<typeof pay>; eng: ReturnType<typeof engagement> }): Partial<Record<PeerKey, number | null>> {
  const { k, c, p, eng } = calc;
  return {
    hc: k.hc, women: k.women, age: k.age, sen: k.sen, attr: k.attr, vattr: k.vattr, early: k.early, w10: k.w10, absRate: k.absRate, absDays: k.absDays, trained: k.trained, hours: k.hours,
    mass: c?.mass ?? null, median: c?.median ?? null, compa: c?.compa ?? null, incAvg: c?.incAvg ?? null, below: c?.belowN ?? null, promo: c?.promo ?? null, gap: p?.gap ?? null, incW: c?.incW ?? null,
    engE: eng?.e[0] ?? null, engIts: eng?.its[0] ?? null, engInc: eng?.inc[0] ?? null, engWb: eng?.wb[0] ?? null,
  };
}

/** Ligne de benchmark sous une tuile : écart interquartile, médiane et position du périmètre. */
function PeerLine({ v, st, unit = 'nb', good = 'none', std, custom }: { v?: number | null; st?: AutoStat; unit?: Unit; good?: 'up' | 'down' | 'none'; std?: boolean; custom?: boolean }) {
  if (custom || !st) return <span className="t-peer faint" data-peer="custom">Indicateur propre à Orféo : pas de comparaison</span>;
  const EN = LANG === 'en';
  if (!st.ok) return <span className="t-peer faint" data-peer="few">{EN ? `Benchmark: fewer than ${MIN_CO} companies at every level` : `Benchmark : moins de ${MIN_CO} entreprises à tous les niveaux`}</span>;
  const fb = fallbackText(st, EN);
  const fmt = (x: number) => fmtUnit(unit, x);
  const lo = Math.min(st.p25, v ?? st.p25, st.med) * 0.85, hi = Math.max(st.p75, v ?? st.p75) * 1.1 || 1;
  const at = (x: number) => `${Math.max(0, Math.min(100, ((x - lo) / (hi - lo)) * 100))}%`;
  const b = v === null || v === undefined ? null : better(v, st, good);
  return (
    <span className="t-peer" data-peer="ok">
      <span className="pb" aria-hidden="true">
        <span className="pb-iqr" style={{ left: at(st.p25), width: `calc(${at(st.p75)} - ${at(st.p25)})` }} />
        <span className="pb-med" style={{ left: at(st.med) }} />
        {v !== null && v !== undefined && <span className={'pb-dot' + (b === null ? '' : b ? ' good' : ' bad')} style={{ left: at(v) }} />}
      </span>
      <span className="faint">{EN ? `Median ${fmt(st.med)} · ${st.n} companies` : `Médiane ${fmt(st.med)} · ${st.n} entreprises`}</span>
      {fb && <small className="faint peer-fb" data-peer-level={st.g}>{fb}</small>}
      {std && <small className="faint">Comparé avec la formule standard</small>}
    </span>
  );
}

/** Benchmark : groupe le plus fin possible, et tableau de tous les indicateurs comparés (ratios et pourcentages seulement). */
function PeerBar({ own, show, manager }: { own: Partial<Record<PeerKey, number | null>>; show: (k: PeerKey) => boolean; manager: boolean }) {
  const [open, setOpen] = useState(false);
  const keys = CMP_KEYS.filter(show);
  const EN = LANG === 'en';
  const stats = keys.map(k => ({ k, st: autoStat(k) }));
  const nFb = stats.filter(x => x.st.ok && !x.st.fine).length;
  const lvl = (g: PeerGroup) => (g === 'both' ? (EN ? 'Sector and size' : 'Secteur et taille') : g === 'secteur' ? (EN ? 'Sector' : 'Secteur') : (EN ? 'Size' : 'Taille'));
  return (
    <section className="card peer-bar" data-testid="peer-bar">
      <div className="peer-h">
        <div className="col" style={{ gap: 2 }}>
          <b>Comparaison avec les autres entreprises</b>
          <small className="faint">{EN ? 'Vela benchmark: anonymous indicators from other customers, shown from 5 companies. Only ratios and percentages are compared.' : 'Benchmark Vela : indicateurs anonymes d’autres clients, affichés à partir de 5 entreprises. Seuls les ratios et pourcentages sont comparés.'}</small>
        </div>
      </div>
      <p className="peer-g"><span className="pill accent">{groupLabel('both')}</span><span className="faint">{EN ? `${groupOf('both').length} companies in this group${manager ? ', compared with your reporting line' : ''}${nFb ? `. ${nFb} indicators use a wider group, shown next to them` : ''}` : `${groupOf('both').length} entreprises dans ce groupe${manager ? ', comparées à ta ligne hiérarchique' : ''}${nFb ? `. ${nFb} indicateurs utilisent un groupe plus large, précisé à côté` : ''}`}</span></p>
      <details className="peer-all" open={open} onToggle={ev => setOpen((ev.target as HTMLDetailsElement).open)}>
        <summary>{EN ? `All compared indicators (${keys.length})` : `Tous les indicateurs comparés (${keys.length})`}</summary>
        <div className="scroll-x">
          <table className="t resp peer-t" data-testid="peer-table">
            <thead><tr><th>Indicateur</th><th>{manager ? 'Ma ligne' : 'Orféo'}</th><th>Médiane</th><th>25 % à 75 %</th><th>Position</th><th>Groupe</th><th>Entreprises</th></tr></thead>
            <tbody>
              {stats.map(({ k, st }) => {
                const m = PEER_META[k]; const v = own[k]; const fmt = (x: number) => fmtUnit(m.unit, x);
                const b = st.ok && v !== null && v !== undefined ? better(v, st, m.good) : null;
                return (
                  <tr key={k} data-key={k} data-level={st.g} className={st.ok ? '' : 'few'}>
                    <td className="lead">{m.label}</td>
                    <td data-label={manager ? 'Ma ligne' : 'Orféo'} className="num">{v === null || v === undefined ? 'n/a' : fmt(v)}</td>
                    <td data-label="Médiane" className="num">{st.ok ? fmt(st.med) : 'n/a'}</td>
                    <td data-label="25 % à 75 %" className="num">{st.ok ? `${fmt(st.p25)} ${EN ? 'to' : 'à'} ${fmt(st.p75)}` : 'n/a'}</td>
                    <td data-label="Position">{!st.ok ? <span className="faint">{EN ? `Fewer than ${MIN_CO} companies` : `Moins de ${MIN_CO} entreprises`}</span> : v === null || v === undefined ? 'n/a' : <span className={'peer-pos' + (b === null ? '' : b ? ' good' : ' bad')}>{posText(v, st)}</span>}</td>
                    <td data-label="Groupe">{st.ok ? <span className={st.fine ? '' : 'faint'} title={fallbackText(st, EN) || undefined}>{lvl(st.g)}{st.fine ? '' : (EN ? ', wider group' : ', groupe élargi')}</span> : 'n/a'}</td>
                    <td data-label="Entreprises" className="num">{st.n}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="faint rep-note">{EN ? 'Wider group: not enough companies of the same sector and size for that indicator, so Vela compares with a wider group. ' : 'Groupe élargi : pas assez d’entreprises de même secteur et de même taille pour cet indicateur, Vela compare donc à un groupe plus large. '}{EN ? 'Values computed with Vela standard definitions, for all companies. Other companies stay anonymous and never see Orféo individual data. Raw numbers (headcount, payroll) are not compared.' : 'Valeurs calculées avec les définitions standard de Vela, pour toutes les entreprises. Les autres entreprises restent anonymes et ne voient jamais les données individuelles d’Orféo. Les nombres bruts (effectif, masse salariale) ne sont pas comparés.'}</p>
      </details>
    </section>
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
