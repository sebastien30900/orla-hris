import { MarketPosition } from '../comp/MarketPosition';
import React, { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store';
import { Drawer } from '../ui';
import { JOB_FAMILIES, SITES, A } from '../reporting/engine';
import { POINTS, Point, cells, Cell, runScan, pointLabel, monthOf, SITES_WEB, RECRUITERS, BENCH_MIN, TITLES, jobOf, quant } from '../reporting/bench';
import { ExportMenu } from '../ExportMenu';
import { RangeBar } from '../reporting/charts';

const k = (v: number) => Math.round(v / 1000) + ' k€';

/** Point de marché issu de l'entretien de Leïla, s'il a été saisi. */
export function livePoints(s: ReturnType<typeof useStore>['s']): Point[] {
  const f = s.candidates.find(c => c.id === 'cand-journeh')?.interview?.form;
  if (!f?.remu_actuelle) return [];
  return [{ id: 'live-journeh', src: 'entretien', m: A, jf: JOB_FAMILIES.indexOf('Product Management'), gr: 9, s: 0, fixe: Number(f.remu_actuelle) * 1000, variable: Number(f.variable_actuel) || 0, employer: 'Éditeur SaaS de 200 à 500 salariés', recruiter: 'Lucie Garnier', live: true }];
}

export function Benchmark() {
  const { s } = useStore();
  const isRec = s.role === 'recruteur';
  const [tab, setTab] = useState(isRec ? 'collecte' : s.pageArg === 'revue' ? 'revue' : 'position');
  useEffect(() => { if (!isRec && s.pageArg === 'revue') setTab('revue'); }, [s.pageArg]);
  const [country, setCountry] = useState<0 | 1>(0);
  const [jf, setJf] = useState(-1);
  const [fam, setFam] = useState(0);
  const [sub, setSub] = useState<'jobs' | 'veille' | 'collecte' | 'regles'>('jobs');
  const [open, setOpen] = useState<Cell | null>(null);
  const [scan, setScan] = useState<{ step: number; found: Point[] } | null>(null);
  const [, bump] = useState(0);
  const live = livePoints(s);
  const all = useMemo(() => cells(country, live), [country, live.length, POINTS.length]);
  const [every, setEvery] = useState(false);
  const shown = all.filter(c => (jf < 0 || c.jf === jf) && (every || isRec || c.ownN > 0));
  const last12 = [...POINTS, ...live].filter(p => p.m > A - 12);
  const nE = last12.filter(p => p.src === 'entretien').length, nO = last12.filter(p => p.src === 'offre').length;
  const staffCovered = all.filter(c => c.n >= BENCH_MIN).reduce((a, c) => a + c.ownN, 0), staff = all.reduce((a, c) => a + c.ownN, 0);
  const low = all.filter(c => c.compa !== null && c.compa < 0.95).sort((a, b) => a.compa! - b.compa!);
  const lowCount = low.reduce((a, c) => a + c.below, 0);

  const view = isRec ? tab : tab === 'sources' ? sub : tab;
  const startScan = () => {
    if (isRec) setTab('veille'); else { setTab('sources'); setSub('veille'); }
    setScan({ step: 0, found: [] });
    SITES_WEB.forEach((_, i) => setTimeout(() => setScan(x => x && { ...x, step: i + 1 }), 550 * (i + 1)));
    setTimeout(() => { const f = runScan(); setScan({ step: SITES_WEB.length + 1, found: f }); bump(n => n + 1); }, 550 * (SITES_WEB.length + 1));
  };

  const tabs: [string, string][] = isRec ? [['collecte', 'Ma collecte'], ['position', 'Fourchettes marché'], ['veille', 'Veille IA']] : [['position', 'Positionnement'], ['revue', 'Avant / après revue'], ['sources', 'Données de marché']];
  return (
    <>
      <div className="page-h">
        <div><div className="eyebrow">Rémunération</div><h1>{isRec ? 'Fourchettes de marché' : 'Compensation'}</h1>
          <p className="muted">{isRec ? 'Les fourchettes du marché pour cadrer tes échanges avec les candidats, et ta collecte en entretien.' : 'Où se situent les salaires d’Orféo face au marché, par job family et par grade.'}</p></div>
        {(isRec || tab === 'sources') && <button className="btn primary" onClick={startScan} disabled={!!scan && scan.step <= SITES_WEB.length}><span className="ai-chip">IA</span>Lancer la veille Orla</button>}
      </div>

      {isRec && <div className="tiles">
        <div className="tile"><span className="t-l">Points de marché, 12 mois</span><b className="num">{nE + nO}</b><span className="faint">sans achat d’enquête</span></div>
        <div className="tile"><span className="t-l">Collectés en entretien</span><b className="num">{nE}</b><span className="faint">fixe, variable, type d’employeur</span></div>
        <div className="tile"><span className="t-l">Lus dans les offres par Orla</span><b className="num">{nO}</b><span className="faint">fourchettes publiées</span></div>
        <div className="tile"><span className="t-l">{isRec ? 'Taux de collecte de l’équipe' : 'Salariés couverts par le benchmark'}</span><b className="num">{isRec ? '78 %' : Math.round((staffCovered / Math.max(1, staff)) * 100) + ' %'}</b><span className="faint">{isRec ? 'des entretiens avec la rému renseignée' : `${country === 0 ? 'France' : 'Royaume-Uni'}, au moins ${BENCH_MIN} points`}</span></div>
      </div>}

      {!isRec && tab === 'position' && low.length > 0 && (
        <div className="callout warn" style={{ marginBottom: 16 }}><span className="ico">◆</span>
          <div><b>Orla a repéré {low.length} populations sous la médiane du marché</b>
            <div>{low.slice(0, 3).map(c => `${JOB_FAMILIES[c.jf]} G${c.gr} (compa-ratio ${c.compa!.toFixed(2).replace('.', ',')})`).join(', ')}. {lowCount} salariés sont sous le premier quartile du marché. À croiser avec l’attrition de ces équipes dans le reporting, et à traiter dans la prochaine revue de rémunération.</div></div>
        </div>
      )}

      <div className="tabs">{tabs.map(([id, l]) => <button key={id} className={'tab' + (tab === id ? ' active' : '')} onClick={() => setTab(id)}>{l}{id === 'veille' && scan?.found.length ? <span className="pill accent">{scan.found.length} nouvelles</span> : null}</button>)}</div>

      {!isRec && tab === 'sources' && (
        <div className="row" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
          <div className="seg" role="group" aria-label="Source">{([['jobs', 'Par job'], ['veille', 'Lu dans les offres par Orla'], ['collecte', 'Collecté en entretien'], ['regles', 'Règles de calcul']] as const).map(([id, l]) => <button key={id} className={sub === id ? 'on' : ''} onClick={() => setSub(id)}>{l}</button>)}</div>
          <span className="faint">{nE + nO} points de marché sur 12 mois, sans achat d’enquête : {nO} offres publiées, {nE} entretiens.</span>
        </div>
      )}

      {!isRec && tab === 'revue' && <MarketPosition />}
      {!isRec && tab === 'position' && <FamilyView all={all} fam={fam} setFam={setFam} country={country} setCountry={setCountry} onOpen={setOpen} covered={Math.round((staffCovered / Math.max(1, staff)) * 100)} />}

      {isRec && tab === 'position' && (
        <>
          <div className="row" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
            <div className="seg"><button className={country === 0 ? 'on' : ''} onClick={() => setCountry(0)}>France</button><button className={country === 1 ? 'on' : ''} onClick={() => setCountry(1)}>Royaume-Uni</button></div>
            <select className="input" style={{ width: 'auto' }} value={jf} onChange={e => setJf(Number(e.target.value))}><option value={-1}>Toutes les job families</option>{JOB_FAMILIES.map((j, i) => <option key={j} value={i}>{j}</option>)}</select>
            {!isRec && <label className="row faint" style={{ gap: 6 }}><input type="checkbox" checked={every} onChange={e => setEvery(e.target.checked)} />Inclure les grades sans salarié Orféo</label>}
            <span className="faint">Salaire fixe annuel brut, 12 mois glissants{country === 1 ? ', converti en euros' : ''}. Points : entretiens + offres.</span>
          </div>
          <div className="card scroll-x" style={{ padding: 0 }}>
            <table className="t resp bench">
              <thead><tr><th>Job family et grade</th><th>Marché P25 · médiane · P75</th><th className="w-bar">Position</th>{!isRec && <th>Orféo médiane</th>}{!isRec && <th>Compa-ratio</th>}<th>Points</th></tr></thead>
              <tbody>
                {shown.map(c => {
                  const ok = c.n >= BENCH_MIN;
                  return (
                    <tr key={c.jf + '-' + c.gr} className="click" onClick={() => setOpen(c)}>
                      <td className="lead"><b>{JOB_FAMILIES[c.jf]}</b> <span className="pill">G{c.gr}</span></td>
                      <td data-label="Marché" className="num">{ok ? `${k(c.p25)} · ${k(c.p50)} · ${k(c.p75)}` : <span className="faint">n/a, moins de {BENCH_MIN} points</span>}</td>
                      <td data-label="Position" className="w-bar">{ok && <RangeBar p25={c.p25} p50={c.p50} p75={c.p75} own={isRec ? null : c.own} lo={c.p25 * 0.75} hi={c.p75 * 1.2} />}</td>
                      {!isRec && <td data-label="Orféo médiane" className="num">{c.own ? `${k(c.own)} (${c.ownN})` : <span className="faint">n/a ({c.ownN})</span>}</td>}
                      {!isRec && <td data-label="Compa-ratio">{c.compa === null ? <span className="faint">n/a</span> : <span className={'pill ' + (c.compa < 0.95 ? 'warn' : c.compa > 1.05 ? 'info' : 'good')}>{c.compa.toFixed(2).replace('.', ',')}</span>}</td>}
                      <td data-label="Points" className="num faint nowrap" title={`${c.nE} entretiens, ${c.nO} offres`}>{c.nE} + {c.nO}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="legend" style={{ marginTop: 8 }}><span><span className="sw" style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent)' }} />P25 à P75 du marché</span><span><span className="sw" style={{ background: 'var(--ink)' }} />Médiane marché</span>{!isRec && <span><span className="sw round" style={{ background: 'var(--accent)' }} />Médiane Orféo</span>}</div>
          {isRec && <p className="faint" style={{ marginTop: 8 }}>Les salaires internes d’Orféo sont réservés à l’équipe C&amp;B et aux RH. Tu vois les fourchettes du marché pour cadrer tes échanges avec les candidats.</p>}
        </>
      )}

      {view === 'jobs' && <JobsView live={live} country={country} setCountry={setCountry} />}
      {view === 'collecte' && <Collecte live={live} isRec={isRec} />}

      {view === 'veille' && (
        <div className="grid-side">
          <div className="card col">
            <div className="card-h"><h3>Dernière passe de veille</h3>{scan && scan.step > SITES_WEB.length ? <span className="pill good">Terminée</span> : scan ? <span className="pill warn">En cours</span> : <span className="faint">Cette nuit, 2 h 00</span>}</div>
            {!scan && <p className="muted">Chaque nuit, Orla parcourt les offres publiées sur les job boards, garde celles qui affichent une fourchette de salaire, rattache le poste à une job family et estime le niveau à partir de l’intitulé, de l’expérience demandée et du périmètre. Lance une passe pour le voir faire.</p>}
            {scan && (
              <div className="scan">
                {SITES_WEB.map((w, i) => <div key={w} className={'scan-row' + (scan.step > i ? ' done' : scan.step === i ? ' on' : '')}><span className="dot" /><span>{w}</span><span className="faint">{scan.step > i ? `${[212, 168, 341, 57, 96][i]} offres lues, ${[31, 22, 18, 9, 7][i]} avec salaire` : scan.step === i ? 'Lecture des offres…' : 'En attente'}</span></div>)}
              </div>
            )}
            {scan && scan.found.length > 0 && (
              <>
                <h4 style={{ marginTop: 8 }}>{scan.found.length} nouvelles offres retenues pour tes job families</h4>
                <div className="offers">
                  {scan.found.map(p => (
                    <div key={p.id} className="offer">
                      <div><b>{p.title}</b><div className="faint">{p.company} · {SITES[p.s]} · {p.site}</div></div>
                      <div className="num"><b>{k(p.min!)} à {k(p.max!)}</b><div className="faint">{JOB_FAMILIES[p.jf]}, niveau estimé G{p.gr}</div></div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="card col">
            <h3>Pourquoi maintenant</h3>
            <p className="muted">La directive européenne sur la transparence salariale (2023/970) oblige les employeurs à communiquer la fourchette de rémunération avant l’entretien. De plus en plus d’offres affichent donc un salaire : c’est une source de benchmark gratuite, fraîche et très granulaire, à condition de la collecter et de la normaliser.</p>
            <h4>Sources suivies</h4>
            <div className="chips">{SITES_WEB.map(w => <span key={w} className="chip on">{w}</span>)}</div>
            <h4>Ce que fait Orla</h4>
            <ul className="plain">
              <li>Déduplique une même offre publiée sur plusieurs sites</li>
              <li>Ramène tout en fixe annuel brut, en euros</li>
              <li>Rattache l’intitulé à tes job families et à tes grades</li>
              <li>Écarte les fourchettes trop larges (plus de 40 % d’écart)</li>
            </ul>
          </div>
        </div>
      )}

      {view === 'regles' && (
        <div className="card">
          <dl className="kv defs">
            <dt>Période</dt><dd>12 mois glissants. Les points plus anciens restent visibles dans l’historique, pas dans les statistiques.</dd>
            <dt>Valeur retenue</dt><dd>Fixe annuel brut. Pour une offre, le milieu de la fourchette publiée. Le variable déclaré en entretien est suivi à part.</dd>
            <dt>Confidentialité</dt><dd>Aucune statistique sous {BENCH_MIN} points. Les points d’entretien ne contiennent ni nom de candidat ni nom d’employeur, seulement un type d’employeur.</dd>
            <dt>Consentement</dt><dd>Le candidat est informé que ses données de rémunération alimentent un benchmark anonyme. Conservation 24 mois, conformément à la politique RGPD d’Orféo.</dd>
            <dt>Accès</dt><dd>RH et C&amp;B voient la position d’Orféo. Les recruteurs voient seulement les fourchettes du marché et leur propre collecte.</dd>
            <dt>Compa-ratio</dt><dd>Médiane Orféo divisée par la médiane du marché, au moins {BENCH_MIN} salariés. Sous 0,95 la population est signalée.</dd>
          </dl>
        </div>
      )}

      {open && <CellDrawer c={open} country={country} live={live} isRec={isRec} onClose={() => setOpen(null)} />}
    </>
  );
}

/** Vue job family : tous les grades sur une même échelle, effectifs et position face au marché. Un clic ouvre le détail du poste. */
function FamilyView({ all, fam, setFam, country, setCountry, onOpen, covered }: { all: Cell[]; fam: number; setFam: (n: number) => void; country: 0 | 1; setCountry: (c: 0 | 1) => void; onOpen: (c: Cell) => void; covered: number }) {
  const fams = JOB_FAMILIES.map((name, i) => { const l = all.filter(c => c.jf === i); const n = l.reduce((a, c) => a + c.ownN, 0); const w = l.filter(c => c.compa !== null); const compa = w.length ? w.reduce((a, c) => a + c.compa! * c.ownN, 0) / Math.max(1, w.reduce((a, c) => a + c.ownN, 0)) : null; return { i, name, n, compa }; }).filter(f => f.n > 0);
  const rows = all.filter(c => c.jf === fam).sort((a, b) => a.gr - b.gr);
  const ok = (c: Cell) => c.n >= BENCH_MIN;
  const vals = rows.flatMap(c => [ok(c) ? c.p25 : 0, ok(c) ? c.p75 : 0, c.own ?? 0]).filter(Boolean);
  const lo = Math.min(...vals) * 0.9, hi = Math.max(...vals) * 1.05;
  const ticks = [0, 1, 2, 3].map(i => lo + ((hi - lo) * i) / 3);
  const tot = rows.reduce((a, c) => a + c.ownN, 0);
  return (
    <>
      <div className="row" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
        <div className="seg"><button className={country === 0 ? 'on' : ''} onClick={() => setCountry(0)}>France</button><button className={country === 1 ? 'on' : ''} onClick={() => setCountry(1)}>Royaume-Uni</button></div>
        <span className="faint">{covered} % des salariés sont couverts par le benchmark. Salaire fixe annuel brut, 12 mois glissants{country === 1 ? ', converti en euros' : ''}.</span>
      </div>
      <div className="fam-chips">{fams.map(f => (
        <button key={f.i} className={'fam-chip' + (f.i === fam ? ' on' : '')} onClick={() => setFam(f.i)}>
          <b>{f.name}</b><small>{f.n} salarié{f.n > 1 ? 's' : ''}{f.compa !== null ? ` · compa ${f.compa.toFixed(2).replace('.', ',')}` : ''}</small>
        </button>
      ))}</div>
      <section className="card fam-chart">
        <div className="card-h"><div><h3>{JOB_FAMILIES[fam]}</h3><span className="faint">{tot} salariés sur {rows.length} grades. Touche un grade pour le détail.</span></div></div>
        <div className="fam-axis" aria-hidden="true"><span />{ticks.map((t, i) => <span key={i} style={{ left: `${(i / 3) * 100}%` }}>{k(t)}</span>)}</div>
        {rows.map(c => (
          <button key={c.gr} className="fam-row" onClick={() => onOpen(c)}>
            <span className="fam-l"><b>G{c.gr} · {TITLES[JOB_FAMILIES[c.jf]]?.[Math.min((TITLES[JOB_FAMILIES[c.jf]]?.length ?? 1) - 1, c.gr - 7)] ?? ''}</b><small className="faint">{c.ownN} salarié{c.ownN > 1 ? 's' : ''}</small></span>
            <span className="fam-bar">{ok(c) ? <RangeBar p25={c.p25} p50={c.p50} p75={c.p75} own={c.own} lo={lo} hi={hi} /> : <span className="faint">Moins de {BENCH_MIN} points de marché</span>}</span>
            <span className="fam-r">{c.compa === null ? <span className="faint">n/a</span> : <span className={'pill ' + (c.compa < 0.95 ? 'warn' : c.compa > 1.05 ? 'info' : 'good')}>{c.compa.toFixed(2).replace('.', ',')}</span>}</span>
          </button>
        ))}
        <div className="legend" style={{ marginTop: 10 }}><span><span className="sw" style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent)' }} />Marché P25 à P75</span><span><span className="sw" style={{ background: 'var(--ink)' }} />Médiane marché</span><span><span className="sw round" style={{ background: 'var(--accent)' }} />Médiane Orféo</span><span>Pastille : compa-ratio</span></div>
      </section>
    </>
  );
}

function Collecte({ live, isRec }: { live: Point[]; isRec: boolean }) {
  const pts = [...live, ...POINTS.filter(p => p.src === 'entretien')].filter(p => p.m > A - 12).sort((a, b) => b.m - a.m || (a.live ? -1 : 1));
  const by = RECRUITERS.map(r => ({ r, n: pts.filter(p => p.recruiter === r).length, rate: r === 'Lucie Garnier' ? 0.84 : r === 'Camille Laurent' ? 0.71 : 0.93 }));
  return (
    <div className="grid-side">
      <div className="card col">
        <div className="card-h"><h3>Derniers points collectés</h3><span className="faint">Anonymisés à la saisie</span></div>
        <div className="feed">
          {pts.slice(0, 12).map(p => (
            <div key={p.id} className={'feed-row' + (p.live ? ' live' : '')}>
              <div><b>{pointLabel(p)}</b><div className="faint">{p.employer} · entretien {monthOf(p)} · {p.recruiter}</div></div>
              <div className="num right"><b>{k(p.fixe)}</b><div className="faint">{p.variable ? `+ ${p.variable} % variable` : 'pas de variable'}</div></div>
              {p.live && <span className="pill accent">Nouveau, entretien de Leïla</span>}
            </div>
          ))}
        </div>
        {!live.length && <p className="faint">Astuce démo : dicte la fiche d’entretien de Leïla dans Recrutement, sa rémunération actuelle apparaîtra ici, anonymisée.</p>}
      </div>
      <div className="col" style={{ gap: 16 }}>
        <div className="card col">
          <h3>Comment ça marche</h3>
          <ol className="plain num-list">
            <li>Dans la fiche d’entretien, le recruteur raconte l’échange à voix haute.</li>
            <li>Orla range la rémunération actuelle, le variable, les prétentions et le type d’employeur dans les bons champs.</li>
            <li>À l’enregistrement, un point de marché anonyme est créé et rattaché à une job family et à un grade.</li>
          </ol>
        </div>
        <div className="card col">
          <div className="card-h"><h3>{isRec ? 'Collecte de l’équipe' : 'Collecte par recruteur'}</h3><span className="faint">Objectif 80 %</span></div>
          {by.map(x => (
            <div key={x.r} className="col" style={{ gap: 4 }}>
              <div className="row" style={{ justifyContent: 'space-between' }}><span>{x.r}</span><span className="num faint">{x.n} points · {Math.round(x.rate * 100)} %</span></div>
              <div className="progress"><i style={{ width: `${x.rate * 100}%`, background: x.rate >= 0.8 ? "var(--good)" : "var(--signal)" }} /></div>
            </div>
          ))}
          <p className="faint">Taux d’entretiens avec la rémunération renseignée. Orla relance le recruteur quand le champ reste vide.</p>
        </div>
      </div>
    </div>
  );
}

function CellDrawer({ c, country, live, isRec, onClose }: { c: Cell; country: 0 | 1; live: Point[]; isRec: boolean; onClose: () => void }) {
  const pts = [...POINTS, ...live].filter(p => p.m > A - 12 && p.jf === c.jf && p.gr === c.gr && (country === 1 ? p.s === 3 : p.s !== 3)).sort((a, b) => b.m - a.m);
  const ok = c.n >= BENCH_MIN;
  const lo = Math.min(...pts.map(p => p.fixe), c.own ?? Infinity) * 0.95, hi = Math.max(...pts.map(p => p.fixe), c.own ?? 0) * 1.05;
  const x = (v: number) => `${((v - lo) / (hi - lo || 1)) * 100}%`;
  return (
    <Drawer title={`${JOB_FAMILIES[c.jf]}, grade G${c.gr}`} sub={`${country === 0 ? 'France' : 'Royaume-Uni'}, 12 mois glissants`} onClose={onClose}>
      <div className="col" style={{ gap: 14 }}>
        {!ok ? <div className="restricted">Moins de {BENCH_MIN} points : pas de statistique affichée. Orla élargit la veille à cette famille.</div> : (
          <>
            <div className="tiles three">
              <div className="tile"><span className="t-l">P25</span><b className="num">{k(c.p25)}</b></div>
              <div className="tile"><span className="t-l">Médiane</span><b className="num">{k(c.p50)}</b></div>
              <div className="tile"><span className="t-l">P75</span><b className="num">{k(c.p75)}</b></div>
            </div>
            <div className="dots" aria-label="Distribution des points">
              <span className="dots-band" style={{ left: x(c.p25), width: `calc(${x(c.p75)} - ${x(c.p25)})` }} />
              {pts.map(p => <span key={p.id} className={'dot ' + p.src} style={{ left: x(p.fixe), top: p.src === 'offre' ? '30%' : '62%' }} title={`${k(p.fixe)}`} />)}
              {!isRec && c.own && <span className="own" style={{ left: x(c.own) }}><span>Orféo {k(c.own)}</span></span>}
            </div>
            <div className="legend"><span><span className="sw round" style={{ background: 'var(--info)' }} />Offre publiée</span><span><span className="sw round" style={{ background: 'var(--accent)' }} />Entretien</span></div>
            {!isRec && c.compa !== null && <div className={'callout' + (c.compa < 0.95 ? ' warn' : '')}><span className="ico">€</span><div>Compa-ratio de {c.compa.toFixed(2).replace('.', ',')}. {c.below ? `${c.below} salariés d’Orféo sous le premier quartile du marché.` : 'Aucun salarié sous le premier quartile.'}{c.compa < 0.95 ? ' Orla proposera une enveloppe de rattrapage dans la revue de rémunération.' : ''}</div></div>}
          </>
        )}
        <h4>Points récents</h4>
        <div className="feed">
          {pts.slice(0, 10).map(p => (
            <div key={p.id} className="feed-row">
              <div><b>{pointLabel(p)}</b><div className="faint">{p.src === 'offre' ? `${p.company} · ${p.site}` : `${p.employer} · entretien`} · {monthOf(p)}</div></div>
              <div className="num right"><b>{p.src === 'offre' ? `${k(p.min!)} à ${k(p.max!)}` : k(p.fixe)}</b></div>
            </div>
          ))}
        </div>
      </div>
    </Drawer>
  );
}


/** Données de marché par job : chaque point collecté (offre lue par Orla ou entretien), avec export Excel. */
function JobsView({ live, country, setCountry }: { live: Point[]; country: 0 | 1; setCountry: (c: 0 | 1) => void }) {
  const [fam, setFam] = useState(-1);
  const [open, setOpen] = useState<string | null>(null);
  const pts = [...POINTS, ...live].filter(p => p.m > A - 12 && (country === 1 ? p.s === 3 : p.s !== 3) && (fam < 0 || p.jf === fam));
  const jobs = new Map<string, Point[]>();
  pts.forEach(p => { const key = JOB_FAMILIES[p.jf] + '|' + jobOf(p); jobs.set(key, [...(jobs.get(key) ?? []), p]); });
  const list = [...jobs.entries()].sort((a, b) => b[1].length - a[1].length);
  const src = (p: Point) => p.src === 'offre' ? `Offre ${p.site ?? ''}` : `Entretien, ${p.recruiter ?? ''}`;
  const who = (p: Point) => p.src === 'offre' ? p.company ?? '' : p.employer ?? '';
  const sal = (p: Point) => p.src === 'offre' && p.min && p.max ? `${k(p.min)} à ${k(p.max)}` : k(p.fixe);
  const sheets = () => [{ name: 'Points de marché', rows: [['Job family', 'Job', 'Grade', 'Site', 'Mois', 'Source', 'Employeur', 'Fixe min', 'Fixe max', 'Fixe retenu', 'Variable %'], ...list.flatMap(([key, l]) => l.map(p => [key.split('|')[0], jobOf(p), 'G' + p.gr, SITES[p.s], monthOf(p), src(p), who(p), p.min ?? p.fixe, p.max ?? p.fixe, Math.round(p.fixe), p.variable]))] },
    { name: 'Synthèse par job', rows: [['Job family', 'Job', 'Points', 'Offres', 'Entretiens', 'P25', 'Médiane', 'P75'], ...list.map(([key, l]) => { const v = l.map(p => p.fixe); const ok = l.length >= BENCH_MIN; return [key.split('|')[0], key.split('|')[1], l.length, l.filter(p => p.src === 'offre').length, l.filter(p => p.src === 'entretien').length, ok ? Math.round(quant(v, 0.25)) : 'n/a', ok ? Math.round(quant(v, 0.5)) : 'n/a', ok ? Math.round(quant(v, 0.75)) : 'n/a']; })] }];
  return (
    <section className="card">
      <div className="card-h" style={{ flexWrap: 'wrap', gap: 8 }}>
        <h3>Données collectées par job</h3>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <div className="seg" style={{ marginTop: 0 }}><button className={country === 0 ? 'on' : ''} onClick={() => setCountry(0)}>France</button><button className={country === 1 ? 'on' : ''} onClick={() => setCountry(1)}>Royaume-Uni</button></div>
          <select className="input sm" value={fam} onChange={e => setFam(Number(e.target.value))} aria-label="Job family"><option value={-1}>Toutes les job families</option>{JOB_FAMILIES.map((j, i) => <option key={j} value={i}>{j}</option>)}</select>
          <ExportMenu file="orfeo_donnees_marche" sheets={sheets} />
        </div>
      </div>
      <p className="faint" style={{ marginTop: 0 }}>{pts.length} points sur 12 mois pour {list.length} jobs. Touche un job pour voir chaque donnée collectée et sa source.</p>
      <div className="mk-jobs">{list.map(([key, l]) => {
        const [jfam, job] = key.split('|'); const v = l.map(p => p.fixe); const ok = l.length >= BENCH_MIN; const isOpen = open === key;
        return (
          <div key={key} className={'mk-job' + (isOpen ? ' open' : '')}>
            <button className="mk-job-h" onClick={() => setOpen(isOpen ? null : key)} aria-expanded={isOpen}>
              <span className="mk-job-t"><b>{job}</b><small className="faint">{jfam}</small></span>
              <span className="faint num nowrap">{l.filter(p => p.src === 'offre').length} offres · {l.filter(p => p.src === 'entretien').length} entretiens</span>
              <span className="num nowrap">{ok ? `${k(quant(v, 0.25))} · ${k(quant(v, 0.5))} · ${k(quant(v, 0.75))}` : <span className="faint">moins de {BENCH_MIN} points</span>}</span>
              <span aria-hidden="true">{isOpen ? '▴' : '▾'}</span>
            </button>
            {isOpen && <div className="scroll-x"><table className="t resp">
              <thead><tr><th>Mois</th><th>Source</th><th>Employeur</th><th>Grade</th><th>Site</th><th>Fixe annuel brut</th><th>Variable</th></tr></thead>
              <tbody>{[...l].sort((a, b) => b.m - a.m).map(p => <tr key={p.id}><td className="lead">{monthOf(p)}</td><td data-label="Source"><span className={'pill ' + (p.src === 'offre' ? 'info' : 'accent')}>{src(p)}</span></td><td data-label="Employeur">{who(p)}</td><td data-label="Grade">G{p.gr}</td><td data-label="Site">{SITES[p.s]}</td><td data-label="Fixe" className="num">{sal(p)}</td><td data-label="Variable" className="num">{p.variable ? p.variable + ' %' : <span className="faint">n/a</span>}</td></tr>)}</tbody>
            </table></div>}
          </div>
        );
      })}</div>
    </section>
  );
}
