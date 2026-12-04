import React, { useEffect, useRef, useState } from 'react';

export const C_CUR = 'var(--accent)';
export const C_LY = 'var(--ly)';

export function useWidth<T extends HTMLElement>(): [React.RefObject<T>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(320);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(e => setW(Math.max(240, Math.floor(e[0].contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

const nice = (max: number) => { const p = Math.pow(10, Math.floor(Math.log10(max || 1))); const c = [1, 2, 2.5, 5, 10].find(x => x * p >= max) ?? 10; return c * p; };

type Series = { label: string; values: (number | null)[]; color: string; dash?: boolean };

export function LineChart({ series, labels, fmt, h = 180, minZero = true, tickEvery = 3 }: { series: Series[]; labels: string[]; fmt: (v: number) => string; h?: number; minZero?: boolean; tickEvery?: number }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const all = series.flatMap(s => s.values.filter((v): v is number => v !== null));
  const lo0 = minZero ? 0 : Math.min(...all) * 0.96, hi = nice(Math.max(...all) * 1.05);
  const lo = minZero ? 0 : Math.floor(lo0 / (hi / 10)) * (hi / 10);
  const L = 40, R = 12, T = 10, B = 24, iw = w - L - R, ih = h - T - B, n = labels.length;
  const x = (i: number) => L + (n === 1 ? iw / 2 : (i / (n - 1)) * iw);
  const y = (v: number) => T + ih - ((v - lo) / (hi - lo || 1)) * ih;
  const ticks = [0, 1, 2, 3, 4].map(k => lo + ((hi - lo) * k) / 4);
  const every = w < 420 ? tickEvery * 2 : tickEvery;
  return (
    <div ref={ref} className="chart" onMouseLeave={() => setHover(null)}>
      <svg width={w} height={h} role="img" aria-label={series.map(s => s.label).join(', ')}
        onMouseMove={e => { const r = (e.currentTarget as SVGElement).getBoundingClientRect(); const i = Math.round(((e.clientX - r.left - L) / iw) * (n - 1)); setHover(i >= 0 && i < n ? i : null); }}>
        {ticks.map(t => <g key={t}><line x1={L} x2={w - R} y1={y(t)} y2={y(t)} className="grid-l" /><text x={L - 6} y={y(t) + 4} textAnchor="end" className="ax">{fmt(t)}</text></g>)}
        {labels.map((l, i) => (i % every === 0 || i === n - 1) && <text key={i} x={x(i)} y={h - 6} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} className="ax">{l}</text>)}
        {series.map(s => {
          let d = '';
          s.values.forEach((v, i) => { if (v === null) return; d += (d && s.values[i - 1] !== null ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); });
          return <path key={s.label} d={d} fill="none" stroke={s.color} strokeWidth={2} strokeDasharray={s.dash ? '5 4' : undefined} strokeLinejoin="round" strokeLinecap="round" />;
        })}
        {series.map(s => { const i = s.values.length - 1; const v = s.values[i]; return v === null ? null : <circle key={s.label} cx={x(i)} cy={y(v)} r={3.5} fill={s.color} />; })}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={T} y2={T + ih} className="hover-l" />}
        {hover !== null && series.map(s => s.values[hover] !== null && <circle key={s.label} cx={x(hover)} cy={y(s.values[hover]!)} r={4} fill="var(--surface)" stroke={s.color} strokeWidth={2} />)}
      </svg>
      {hover !== null && (
        <div className="tip" style={{ left: Math.min(Math.max(x(hover) - 70, 0), w - 150) }}>
          <b>{labels[hover]}</b>{series.map(s => <div key={s.label}><span className="sw" style={{ background: s.color }} />{s.label} : {s.values[hover] === null ? 'n/a' : fmt(s.values[hover]!)}</div>)}
        </div>
      )}
      <Legend items={series.map(s => [s.label, s.color, s.dash])} />
    </div>
  );
}

export function Legend({ items }: { items: [string, string, boolean?][] }) {
  return <div className="legend">{items.map(([l, c, d]) => <span key={l}><span className={'sw' + (d ? ' dash' : '')} style={{ background: d ? undefined : c, borderColor: c }} />{l}</span>)}</div>;
}

export function FlowBars({ data, h = 170 }: { data: { label: string; hires: number; exits: number }[]; h?: number }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const hi = nice(Math.max(...data.map(d => Math.max(d.hires, d.exits)), 4));
  const L = 28, R = 6, T = 8, B = 24, iw = w - L - R, ih = h - T - B, n = data.length, slot = iw / n, bw = Math.min(14, slot / 2 - 2);
  const y = (v: number) => T + ih - (v / hi) * ih;
  return (
    <div ref={ref} className="chart" onMouseLeave={() => setHover(null)}>
      <svg width={w} height={h} role="img" aria-label="Entrées et sorties par mois">
        {[0, hi / 2, hi].map(t => <g key={t}><line x1={L} x2={w - R} y1={y(t)} y2={y(t)} className="grid-l" /><text x={L - 6} y={y(t) + 4} textAnchor="end" className="ax">{t}</text></g>)}
        {data.map((d, i) => {
          const cx = L + slot * i + slot / 2;
          return (
            <g key={i} onMouseEnter={() => setHover(i)}>
              <rect x={L + slot * i} y={T} width={slot} height={ih} fill="transparent" />
              <rect x={cx - bw - 1} y={y(d.hires)} width={bw} height={ih + T - y(d.hires)} rx={2} fill={C_CUR} />
              <rect x={cx + 1} y={y(d.exits)} width={bw} height={ih + T - y(d.exits)} rx={2} fill="var(--signal)" />
              {(w > 420 || i % 2 === 0) && <text x={cx} y={h - 6} textAnchor="middle" className="ax">{d.label}</text>}
            </g>
          );
        })}
      </svg>
      {hover !== null && <div className="tip" style={{ left: Math.min(Math.max(L + slot * hover - 50, 0), w - 140) }}><b>{data[hover].label}</b><div>Entrées : {data[hover].hires}</div><div>Sorties : {data[hover].exits}</div></div>}
      <Legend items={[['Entrées', C_CUR], ['Sorties', 'var(--signal)']]} />
    </div>
  );
}

/** Barres horizontales groupées : N et N-1 par ligne, avec une valeur de référence éventuelle. */
export function HBars({ rows, fmt, max }: { rows: { label: string; cur: number | null; ly: number | null; onClick?: () => void }[]; fmt: (v: number) => string; max?: number }) {
  const hi = max ?? nice(Math.max(...rows.flatMap(r => [r.cur ?? 0, r.ly ?? 0]), 0.01));
  return (
    <div className="hbars">
      {rows.map(r => (
        <button key={r.label} className="hb" onClick={r.onClick} disabled={!r.onClick}>
          <span className="hb-l">{r.label}</span>
          <span className="hb-bars">
            <span className="hb-track"><span className="hb-fill" style={{ width: r.cur === null ? 0 : `${(r.cur / hi) * 100}%`, background: C_CUR }} /></span>
            <span className="hb-track sm"><span className="hb-fill" style={{ width: r.ly === null ? 0 : `${(r.ly / hi) * 100}%`, background: C_LY }} /></span>
          </span>
          <span className="hb-v num">{r.cur === null ? 'n/a' : fmt(r.cur)}<small>{r.ly === null ? 'n/a' : fmt(r.ly)}</small></span>
        </button>
      ))}
    </div>
  );
}

/** Barres divergentes autour de zéro (écart de salaire par grade). */
export function GapBars({ rows }: { rows: { label: string; gap: number | null; n: number }[] }) {
  const hi = Math.max(0.06, ...rows.map(r => Math.abs(r.gap ?? 0))) * 1.1;
  return (
    <div className="gapbars">
      {rows.map(r => (
        <div key={r.label} className="gb">
          <span className="gb-l">{r.label}</span>
          <span className="gb-track">
            <span className="gb-axis" />
            {r.gap !== null && <span className="gb-fill" style={r.gap >= 0 ? { left: '50%', width: `${(r.gap / hi) * 50}%`, background: r.gap > 0.03 ? 'var(--signal)' : C_CUR } : { right: '50%', width: `${(-r.gap / hi) * 50}%`, background: C_LY }} />}
          </span>
          <span className="gb-v num">{r.gap === null ? <span className="faint">n/a</span> : (r.gap * 100).toFixed(1).replace('.', ',') + ' %'}</span>
        </div>
      ))}
      <div className="gb-scale faint"><span>Femmes mieux payées</span><span>Hommes mieux payés</span></div>
    </div>
  );
}

/** Plage P25 à P75 du marché, médiane, et repère interne. */
export function RangeBar({ p25, p50, p75, own, lo, hi }: { p25: number; p50: number; p75: number; own: number | null; lo: number; hi: number }) {
  const pc = (v: number) => `${Math.min(100, Math.max(0, ((v - lo) / (hi - lo)) * 100))}%`;
  return (
    <span className="rbar" aria-label={`Marché de ${Math.round(p25 / 1000)} à ${Math.round(p75 / 1000)} k€, médiane ${Math.round(p50 / 1000)} k€${own ? `, Orféo ${Math.round(own / 1000)} k€` : ''}`}>
      <span className="rbar-band" style={{ left: pc(p25), width: `calc(${pc(p75)} - ${pc(p25)})` }} />
      <span className="rbar-mid" style={{ left: pc(p50) }} />
      {own !== null && <span className={'rbar-own' + (own < p25 ? ' low' : '')} style={{ left: pc(own) }} />}
    </span>
  );
}

const k = (v: number) => Math.round(v / 1000) + ' k€';
/** Bandes de salaire par grade : plage minimum à maximum, du 1er au 3e quartile, médiane. */
export function BandChart({ rows }: { rows: { label: string; min: number; max: number; mid: number; p25: number | null; p50: number | null; p75: number | null; n: number }[] }) {
  const lo = Math.floor(Math.min(...rows.map(r => Math.min(r.min, r.p25 ?? r.min))) / 10000) * 10000;
  const hi = Math.ceil(Math.max(...rows.map(r => Math.max(r.max, r.p75 ?? r.max))) / 10000) * 10000;
  const pc = (v: number) => `${((v - lo) / (hi - lo || 1)) * 100}%`;
  const ticks = [0, 1, 2, 3, 4].map(i => lo + ((hi - lo) * i) / 4);
  return (
    <div className="bandc">
      {rows.map(r => (
        <div key={r.label} className="bc-row" title={`${r.label} : bande ${k(r.min)} à ${k(r.max)}${r.p50 !== null ? `, médiane ${k(r.p50)}` : ''}, ${r.n} personnes`}>
          <span className="bc-l">{r.label}</span>
          <span className="bc-track">
            <span className="bc-band" style={{ left: pc(r.min), width: `calc(${pc(r.max)} - ${pc(r.min)})` }} />
            <span className="bc-mid" style={{ left: pc(r.mid) }} />
            {r.p25 !== null && r.p75 !== null && <span className="bc-box" style={{ left: pc(r.p25), width: `calc(${pc(r.p75)} - ${pc(r.p25)})` }} />}
            {r.p50 !== null && <span className="bc-med" style={{ left: pc(r.p50) }} />}
          </span>
          <span className="bc-v num">{r.p50 === null ? <span className="faint">n/a</span> : k(r.p50)}<small>{`${r.n} pers.`}</small></span>
        </div>
      ))}
      <div className="bc-axis faint num">{ticks.map(t => <span key={t}>{k(t)}</span>)}</div>
      <Legend items={[['Bande min. à max.', 'var(--line-strong)'], ['Du 1er au 3e quartile', C_CUR], ['Médiane', 'var(--ink)']]} />
    </div>
  );
}

/** Colonnes simples, valeur au-dessus de chaque barre. */
export function ColBars({ data, h = 160, fmt = (v: number) => String(v) }: { data: { label: string; v: number; color?: string }[]; h?: number; fmt?: (v: number) => string }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const hi = nice(Math.max(...data.map(d => d.v), 4));
  const T = 18, B = 34, ih = h - T - B, n = data.length, slot = w / n, bw = Math.min(46, slot * 0.6);
  const y = (v: number) => T + ih - (v / hi) * ih;
  return (
    <div ref={ref} className="chart">
      <svg width={w} height={h} role="img" aria-label={data.map(d => `${d.label} ${fmt(d.v)}`).join(', ')}>
        <line x1={0} x2={w} y1={T + ih} y2={T + ih} className="grid-l" />
        {data.map((d, i) => {
          const cx = slot * i + slot / 2;
          return (
            <g key={i}>
              <rect x={cx - bw / 2} y={y(d.v)} width={bw} height={T + ih - y(d.v)} rx={3} fill={d.color ?? C_CUR} />
              <text x={cx} y={y(d.v) - 5} textAnchor="middle" className="ax" style={{ fontWeight: 700, fill: 'var(--ink-2)' }}>{fmt(d.v)}</text>
              {d.label.split('\n').map((l, j) => <text key={j} x={cx} y={T + ih + 14 + j * 12} textAnchor="middle" className="ax">{l}</text>)}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
