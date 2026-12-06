// Échelles de notation des formulaires (6 déc. 2026) : notes de 1 à 5, étoiles, ou liste de valeurs nommées,
// réglées par l'Admin HRIS pour les objectifs et pour les compétences. Une valeur « Non applicable » n'entre pas
// dans les moyennes. Les réponses restent stockées en nombre (1 à 5, 0 pour non applicable) : les calculs,
// la calibration et les exports ne changent pas.
import React from 'react';
import { useStore, State } from './store';
import { LANG } from './i18n';
import { norm } from './util';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
export type ScaleKind = 'notes' | 'etoiles' | 'valeurs';
export interface ScaleVal { label: string; labelEn?: string; score: number }
export interface ScaleCfg { kind: ScaleKind; values: ScaleVal[]; progress?: boolean }
export type ScaleFor = 'obj' | 'cmp';
/** Valeur stockée pour « Non applicable » : comptée comme répondue, exclue des moyennes. */
export const NA = 0;

export const DEFAULT_SCALES: Record<ScaleFor, ScaleCfg> = {
  obj: { kind: 'valeurs', progress: false, values: [
    { label: 'Non applicable', labelEn: 'Not applicable', score: NA },
    { label: 'Non atteint', labelEn: 'Not achieved', score: 1 },
    { label: 'Partiellement atteint', labelEn: 'Partly achieved', score: 2 },
    { label: 'Atteint', labelEn: 'Achieved', score: 3 },
    { label: 'Dépassé', labelEn: 'Exceeded', score: 4 },
  ] },
  cmp: { kind: 'etoiles', values: [
    { label: 'Début', labelEn: 'Beginner', score: 1 },
    { label: 'Intermédiaire', labelEn: 'Intermediate', score: 3 },
    { label: 'Expert', labelEn: 'Expert', score: 5 },
  ] },
};
export const scaleOf = (s: Pick<State, 'config'>, k: ScaleFor): ScaleCfg => (s.config as { scales?: Record<ScaleFor, ScaleCfg> }).scales?.[k] ?? DEFAULT_SCALES[k];
const vl = (v: ScaleVal) => (LANG === 'en' ? v.labelEn || v.label : v.label);

/** Valeur de la liste la plus proche d'une note (une note 5 saisie avant un changement d'échelle reste lisible). */
export function snap(sc: ScaleCfg, v?: number): number | undefined {
  if (typeof v !== 'number' || sc.kind !== 'valeurs' || sc.values.some(x => x.score === v)) return v;
  const l = sc.values.filter(x => x.score !== NA);
  return l.length ? l.reduce((b, x) => (Math.abs(x.score - v) < Math.abs(b.score - v) ? x : b)).score : v;
}

/** Libellé d'une note selon l'échelle : valeur nommée, ou libellé du niveau (Lx) pour les notes et les étoiles. */
export function labelOf(sc: ScaleCfg, Lx: string[], v?: number): string {
  if (typeof v !== 'number') return '';
  if (sc.kind === 'valeurs') { const k = snap(sc, v); return vl(sc.values.find(x => x.score === k) ?? { label: String(v), score: v }); }
  if (v === NA) return L('Non applicable', 'Not applicable');
  return Lx[Math.round(v)] ?? String(v);
}
/** Affichage court d'une note (badge « Collab. … ») : étoiles, chiffre ou valeur. */
export function shortOf(sc: ScaleCfg, Lx: string[], v: number): string {
  if (sc.kind === 'etoiles') return v === NA ? L('n/a', 'n/a') : '★'.repeat(Math.round(v));
  if (sc.kind === 'valeurs') return labelOf(sc, Lx, v);
  return String(v);
}
/** Valeur citée dans une phrase (« atteint », « dépassé », « non applicable »). */
export function valueIn(sc: ScaleCfg, t: string): number | undefined {
  if (sc.kind !== 'valeurs') return undefined;
  const l = [...sc.values].sort((a, b) => b.label.length - a.label.length);
  return l.find(x => t.includes(norm(x.label)) || (x.labelEn && t.includes(norm(x.labelEn))))?.score;
}
/** Phrase d'aide qui liste l'échelle, pour Orla. */
export function scaleHelp(sc: ScaleCfg, Lx: string[]) {
  if (sc.kind === 'valeurs') return sc.values.map(x => { const l = vl(x); return l.charAt(0).toLowerCase() + l.slice(1); }).join(', ');
  return Lx.slice(1).map((l, k) => `${k + 1}${sc.kind === 'etoiles' ? ' ★' : ''} ${l.toLowerCase()}`).join(', ');
}

/** Saisie d'une note selon l'échelle réglée. */
export function ScaleInput({ sc, v, on, dis, label, Lx, D }: { sc: ScaleCfg; v?: number; on: (n: number) => void; dis?: boolean; label: string; Lx: string[]; D: string[] }) {
  const lvl = <small className={'fd-lvl' + (typeof v === 'number' ? '' : ' faint')}>{typeof v === 'number' ? labelOf(sc, Lx, v) : L('Pas encore noté', 'Not rated yet')}</small>;
  if (sc.kind === 'etoiles') return (
    <div className="fd-rate">
      <div className="fd-stars" role="radiogroup" aria-label={label}>{[1, 2, 3, 4, 5].map(n => (
        <button key={n} type="button" role="radio" aria-checked={v === n} className={typeof v === 'number' && v >= n ? 'on' : ''} disabled={dis} onClick={() => on(n)} title={`${n}, ${Lx[n]} : ${D[n]}`} aria-label={`${n} ${L('étoile', 'star')}${n > 1 ? 's' : ''}, ${Lx[n]}`}>★</button>
      ))}</div>{lvl}
    </div>
  );
  if (sc.kind === 'valeurs') return (
    <div className="fd-rate">
      <div className="fd-vals" role="radiogroup" aria-label={label}>{sc.values.map(x => (
        <button key={x.label} type="button" role="radio" aria-checked={snap(sc, v) === x.score} className={'chip' + (snap(sc, v) === x.score ? ' on' : '') + (x.score === NA ? ' na' : '')} disabled={dis} onClick={() => on(x.score)}>{vl(x)}</button>
      ))}</div>
    </div>
  );
  return (
    <div className="fd-rate">
      <div className="seg fd-seg" role="group" aria-label={label}>{[1, 2, 3, 4, 5].map(n => <button key={n} type="button" className={v === n ? 'on' : ''} disabled={dis} onClick={() => on(n)} title={`${n}, ${Lx[n]} : ${D[n]}`}>{n}</button>)}</div>
      {lvl}
    </div>
  );
}

/** Aide repliée par défaut : un lien discret qui déplie le texte. */
export function Hint({ label, children, testid }: { label?: string; children: React.ReactNode; testid?: string }) {
  return (
    <details className="fd-hintd" data-testid={testid}>
      <summary>{label ?? L('Aide', 'Help')}</summary>
      <div className="faint">{children}</div>
    </details>
  );
}

/** Administration > Formulaires > Échelles de notation. */
export function ScalesSettings() {
  const { s, act } = useStore();
  const all = { obj: scaleOf(s, 'obj'), cmp: scaleOf(s, 'cmp') };
  const save = (k: ScaleFor, p: Partial<ScaleCfg>) => act.setConfig({ scales: { ...all, [k]: { ...all[k], ...p } } } as never);
  const block = (k: ScaleFor, title: string) => {
    const sc = all[k];
    const setVal = (i: number, p: Partial<ScaleVal>) => save(k, { values: sc.values.map((x, j) => (j === i ? { ...x, ...p } : x)) });
    return (
      <div className="card col" data-testid={'adm-scale-' + k}>
        <h3>{title}</h3>
        <div className="seg" role="group" aria-label={title}>{([['notes', L('Notes de 1 à 5', 'Scores 1 to 5')], ['etoiles', L('Étoiles', 'Stars')], ['valeurs', L('Liste de valeurs', 'List of values')]] as const).map(([id, l]) => (
          <button key={id} className={sc.kind === id ? 'on' : ''} onClick={() => { save(k, { kind: id }); act.toast(L(`${title} : ${l.toLowerCase()}`, `${title}: ${l.toLowerCase()}`)); }} data-testid={`scale-${k}-${id}`}>{l}</button>
        ))}</div>
        {sc.kind === 'valeurs' && <>
          <small className="faint">{L('Chaque valeur compte pour une note sur 5 dans les moyennes. « Non applicable » est exclue du calcul.', 'Each value counts as a score out of 5 in averages. “Not applicable” is left out of the calculation.')}</small>
          {sc.values.map((x, i) => (
            <div key={i} className="row" style={{ gap: 6 }}>
              <input className="input" style={{ flex: 1 }} value={LANG === 'en' ? x.labelEn || x.label : x.label} onChange={e => setVal(i, LANG === 'en' ? { labelEn: e.target.value } : { label: e.target.value })} aria-label={L('Libellé', 'Label')} data-noi18n />
              <select className="input" style={{ width: 'auto' }} value={x.score} onChange={e => setVal(i, { score: Number(e.target.value) })} aria-label={L('Compte pour', 'Counts as')}>
                <option value={NA}>{L('Non applicable', 'Not applicable')}</option>{[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{`${n} / 5`}</option>)}
              </select>
              <button className="btn ghost sm" disabled={sc.values.length <= 2} onClick={() => save(k, { values: sc.values.filter((_, j) => j !== i) })} aria-label={L('Retirer', 'Remove')}>✕</button>
            </div>
          ))}
          <button className="btn sm" style={{ alignSelf: 'flex-start' }} disabled={sc.values.length >= 7} onClick={() => save(k, { values: [...sc.values, { label: L('Nouvelle valeur', 'New value'), score: 3 }] })}>{L('+ Valeur', '+ Value')}</button>
        </>}
        {k === 'obj' && <label className="check"><input type="checkbox" checked={!!sc.progress} onChange={e => save(k, { progress: e.target.checked })} data-testid="scale-obj-progress" /><span>{L('Afficher la barre d’avancement de chaque objectif à côté de la note', 'Show each objective’s progress bar next to the rating')}</span></label>}
        <div className="fd-preview"><small className="faint">{L('Aperçu', 'Preview')}</small><ScaleInput sc={sc} v={sc.kind === 'valeurs' ? sc.values[Math.min(3, sc.values.length - 1)].score : 3} on={() => undefined} label={title} Lx={['', '1', '2', '3', '4', '5']} D={['', '', '', '', '', '']} /></div>
      </div>
    );
  };
  return (
    <div className="col" style={{ gap: 12 }} data-testid="adm-scales">
      <p className="faint" style={{ margin: 0 }}>{L('Comment on note dans la revue annuelle. Les réponses déjà saisies sont gardées : seule leur présentation change.', 'How people rate in the annual review. Answers already given are kept: only how they are shown changes.')}</p>
      {block('obj', L('Objectifs', 'Objectives'))}
      {block('cmp', L('Compétences', 'Competencies'))}
    </div>
  );
}
