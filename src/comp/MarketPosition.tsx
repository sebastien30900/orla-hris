// Positionnement des salariés face au marché, avant et après la revue de rémunération : nombre de personnes par
// tranche de % de la médiane du marché (moins de 80 %, 80 à 90 %...). Les seuils des tranches sont réglés par l'Admin HRIS.
import React, { useState } from 'react';
import { useStore } from '../store';
import { LANG } from '../i18n';
import { askVela } from '../askVela';
import { useComp, rowsIn, lineOf, campOf } from './store';
import { CTRY, CTRIES, Ctry } from './model';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
export const DEFAULT_MKT_BANDS = [80, 90, 100, 110, 120];
export const bandLabels = (b: number[]) => [L(`Moins de ${b[0]} %`, `Below ${b[0]}%`), ...b.slice(1).map((x, i) => L(`${b[i]} à ${x} %`, `${b[i]} to ${x}%`)), L(`${b[b.length - 1]} % et plus`, `${b[b.length - 1]}% and above`)];
const bandIx = (v: number, b: number[]) => { const i = b.findIndex(x => v < x); return i < 0 ? b.length : i; };

/** Répartition avant et après revue, pour un pays ou pour tout le groupe. */
export function marketSplit(s: Parameters<typeof rowsIn>[0], cs: Parameters<typeof rowsIn>[1], bands: number[], ctry?: Ctry) {
  const lines = rowsIn(s, cs, { ctry }).map(r => lineOf(cs, r, s.today));
  const n = bands.length + 1;
  const before = Array(n).fill(0), after = Array(n).fill(0);
  for (const l of lines) { before[bandIx(l.r.salary / l.r.band.mid * 100, bands)]++; after[bandIx(l.newSal / l.r.band.mid * 100, bands)]++; }
  return { total: lines.length, before, after, launched: ctry ? !!campOf(cs, ctry) : CTRIES.some(c => campOf(cs, c)) };
}

export function MarketPosition() {
  const { s, act } = useStore();
  const cs = useComp();
  const [ctry, setCtry] = useState<Ctry | 'all'>('all');
  const [edit, setEdit] = useState(false);
  const bands = s.config.marketBands;
  const m = marketSplit(s, cs, bands, ctry === 'all' ? undefined : ctry);
  const lab = bandLabels(bands);
  const pc = (x: number) => (m.total ? Math.round(x / m.total * 100) : 0);
  const below = (a: number[]) => a.slice(0, bandIx(100, bands)).reduce((x, y) => x + y, 0);
  const max = Math.max(1, ...m.before, ...m.after);
  const admin = s.role === 'rh';
  return (
    <section className="card col" data-testid="mkt-pos">
      <div className="card-h"><div><h3>{L('Positionnement marché, avant et après la revue', 'Market positioning, before and after the review')}</h3>
        <span className="faint">{L('Salaire de base comparé à la médiane du marché du grade et du pays. « Après » intègre les augmentations saisies dans la revue en cours.', 'Base salary compared with the market median for the grade and country. “After” includes raises entered in the current review.')}</span></div>
        <div className="seg" role="tablist">{(['all', ...CTRIES] as const).map(c => <button key={c} className={ctry === c ? 'on' : ''} onClick={() => setCtry(c)}>{c === 'all' ? L('Groupe', 'Group') : CTRY[c].label}</button>)}</div>
      </div>
      <div className="tiles">
        <div className="tile"><span className="t-l">{L('Sous la médiane avant', 'Below median before')}</span><b className="num">{below(m.before)}</b><span className="faint">{`${pc(below(m.before))} %`}</span></div>
        <div className="tile"><span className="t-l">{L('Sous la médiane après', 'Below median after')}</span><b className="num">{below(m.after)}</b><span className="faint">{`${pc(below(m.after))} %`}</span></div>
        <div className="tile"><span className="t-l">{L(`Moins de ${bands[0]} % avant, puis après`, `Below ${bands[0]}% before, then after`)}</span><b className="num" data-testid="mkt-low">{`${m.before[0]} → ${m.after[0]}`}</b><span className="faint">{L(`${m.total} salariés`, `${m.total} employees`)}</span></div>
      </div>
      <div className="scroll-x"><table className="t" data-testid="mkt-table"><thead><tr><th>{L('Tranche', 'Band')}</th><th>{L('Avant', 'Before')}</th><th>{L('Après', 'After')}</th><th className="w-bar"></th><th>{L('Écart', 'Change')}</th></tr></thead><tbody>
        {lab.map((l, i) => <tr key={l} data-band={i}><td>{l}</td><td className="num">{`${m.before[i]} (${pc(m.before[i])} %)`}</td><td className="num">{`${m.after[i]} (${pc(m.after[i])} %)`}</td>
          <td className="w-bar"><div className="mkt-bars"><i style={{ width: `${m.before[i] / max * 100}%` }} className="b0" /><i style={{ width: `${m.after[i] / max * 100}%` }} className="b1" /></div></td>
          <td className="num">{m.after[i] - m.before[i] > 0 ? `+${m.after[i] - m.before[i]}` : m.after[i] - m.before[i]}</td></tr>)}
      </tbody></table></div>
      <div className="legend"><span><span className="sw mkt-b0" />{L('Avant la revue', 'Before the review')}</span><span><span className="sw mkt-b1" />{L('Après la revue', 'After the review')}</span></div>
      {!m.launched && <p className="faint" style={{ margin: 0 }}>{L('Aucune revue lancée sur ce périmètre : avant et après sont identiques.', 'No review launched for this scope: before and after are identical.')}</p>}
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <span className="faint">{L(`Tranches : ${bands.join(', ')} %. Réglées par l’Admin HRIS.`, `Bands: ${bands.join(', ')}%. Set by the HRIS admin.`)}</span>
        {admin && <button className="btn sm ghost" data-testid="mkt-edit" onClick={() => setEdit(!edit)}>{L('Modifier les tranches', 'Edit the bands')}</button>}
        <button className="btn sm ghost" onClick={() => askVela(L('Combien de personnes sont sous 80 % du marché avant et après la revue ?', 'How many people are below 80% of market before and after the review?'))}>{L('Demander à Orla', 'Ask Orla')}</button>
      </div>
      {edit && <div className="row" style={{ gap: 6, flexWrap: 'wrap' }} data-testid="mkt-bands">{bands.map((b, i) => <input key={i} className="input sm num" style={{ width: 64 }} aria-label={L(`Seuil ${i + 1}`, `Threshold ${i + 1}`)} defaultValue={b} onBlur={e => { const v = Number(e.target.value); if (!v) return; const nb = [...bands]; nb[i] = v; act.setConfig({ marketBands: [...new Set(nb)].sort((x, y) => x - y) } as never); }} />)}
        <button className="btn sm ghost" onClick={() => act.setConfig({ marketBands: [...bands, bands[bands.length - 1] + 10] } as never)}>{L('+ Seuil', '+ Threshold')}</button>
        {bands.length > 2 && <button className="btn sm ghost" onClick={() => act.setConfig({ marketBands: bands.slice(0, -1) } as never)}>{L('− Seuil', '− Threshold')}</button>}</div>}
    </section>
  );
}
