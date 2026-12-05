// Administration > Compensation : workflow de la revue, colonnes, budgets et guidelines par pays, plans de bonus.
import React, { useState } from 'react';
import { useStore } from '../store';
import { askVela } from '../askVela';
import { Icon } from '../icons';
import { useComp, patchCfg, patchCountry, patchBonus, rowsIn, lineOf } from './store';
import { CM_RULES, COLS, CTRY, CTRIES, Ctry, COMPA_BANDS, GUIDE_MODES, STEP_L, cmOf, pct, fmt, bonusOf, CmRule, GuideMode, ColId, population } from './model';
import { PERF_L } from '../forms';

const GRADES = ['G8', 'G9', 'G10', 'G11', 'G12'];
const Hint = ({ say }: { say: string }) => <button className="btn ghost sm cr-say" onClick={() => askVela(say)} title="Le faire à la voix"><Icon n="mic" s={14} /> <span>{say}</span></button>;

export function CompWorkflow() {
  const { s } = useStore();
  const cs = useComp();
  const c = cs.cfg;
  const rows = rowsIn(s, cs);
  const cms = new Set(rows.map(r => cmOf(r, c).key));
  const marc = rows.filter(r => cmOf(r, c).key === 'marc').map(r => r.name.split(' ')[0]);
  const setStep = (id: string, p: object) => patchCfg({ steps: c.steps.map(x => x.id === id ? { ...x, ...p } : x) });
  return (
    <div className="stack">
      <div className="card col">
        <h3>Qui propose : les compensation managers</h3>
        <p className="muted">La règle s’applique à toute la population au lancement. Orla montre tout de suite l’impact.</p>
        {CM_RULES.map(([k, l, d]) => (
          <label key={k} className={'cr-opt' + (c.cmRule === k ? ' on' : '')}>
            <input type="radio" name="cmrule" checked={c.cmRule === k} onChange={() => patchCfg({ cmRule: k as CmRule })} />
            <span><b>{l}</b>{k === 'grade' && <select className="input sm" style={{ marginLeft: 8 }} value={c.cmGrade} onChange={e => patchCfg({ cmGrade: e.target.value, cmRule: 'grade' })} aria-label="Grade minimum">{GRADES.map(g => <option key={g}>{g}</option>)}</select>}<small className="faint">{d}</small></span>
          </label>
        ))}
        <p className="callout">Impact : {cms.size} compensation managers pour {rows.length} personnes éligibles. Marc Dubois revoit {marc.length ? marc.join(', ') : 'personne'}.</p>
        <Hint say="Les compensation managers sont les N+2" />
      </div>
      <div className="card col">
        <h3>Circuit de validation</h3>
        <div className="flow">
          <span className="flow-n start">Compensation manager</span>
          {c.steps.map(sp => (
            <React.Fragment key={sp.id}><span className="flow-a" aria-hidden="true">→</span>
              <span className={'flow-n' + (sp.on ? '' : ' off')}>
                <label className="check"><input type="checkbox" checked={sp.on} onChange={e => setStep(sp.id, { on: e.target.checked })} /><span>{STEP_L[sp.id]}</span></label>
                {sp.id === 'drh' && <span className="row" style={{ gap: 4 }}><small>au-delà de</small><input className="input sm" style={{ width: 48 }} value={sp.pct} onChange={e => setStep('drh', { pct: Number(e.target.value) || 0 })} aria-label="Seuil DRH en pourcentage" /><small>%</small></span>}
                {sp.id === 'ceo' && <span className="row" style={{ gap: 4 }}><small>dès</small><select className="input sm" value={sp.grade} onChange={e => setStep('ceo', { grade: e.target.value })} aria-label="Grade de validation CEO">{GRADES.map(g => <option key={g}>{g}</option>)}</select></span>}
              </span></React.Fragment>
          ))}
          <span className="flow-a" aria-hidden="true">→</span><span className="flow-n end">Executive review</span>
        </div>
        <p className="faint">Une étape conditionnelle ne s’applique que si la feuille contient une augmentation au-delà du seuil ou un grade concerné. La DRH peut valider à tout moment.</p>
      </div>
      <div className="card col">
        <h3>Executive review</h3>
        {(['drh', 'ceo', 'hrbp'] as const).map(r => (
          <div key={r} className="adm-row"><span>{{ drh: 'DRH', ceo: 'CEO', hrbp: 'HRBP (sur leur périmètre)' }[r]}</span>
            <span className="row" style={{ gap: 10 }}>
              <label className="check"><input type="checkbox" checked={c.exec.roles.includes(r)} onChange={e => patchCfg({ exec: { ...c.exec, roles: e.target.checked ? [...c.exec.roles, r] : c.exec.roles.filter(x => x !== r) } })} /><span>Voit</span></label>
              <label className="check"><input type="checkbox" checked={c.exec.edit.includes(r)} onChange={e => patchCfg({ exec: { ...c.exec, edit: e.target.checked ? [...c.exec.edit, r] : c.exec.edit.filter(x => x !== r) } })} /><span>Modifie</span></label>
            </span></div>
        ))}
      </div>
      <div className="card col">
        <h3>Éligibilité et saisie</h3>
        <div className="adm-row"><span>Arrivés avant le</span><input type="date" className="input sm" value={c.elig.hiredBefore} onChange={e => patchCfg({ elig: { ...c.elig, hiredBefore: e.target.value } })} aria-label="Date d’arrivée limite" /></div>
        <div className="adm-row"><span>Saisie des augmentations</span>
          <div className="seg" role="group" aria-label="Saisie">{([['both', '% et montant'], ['pct', '% seulement'], ['amount', 'Montant seulement']] as const).map(([k, l]) => <button key={k} className={c.input === k ? 'on' : ''} onClick={() => patchCfg({ input: k })}>{l}</button>)}</div></div>
        <p className="faint">Avec « % et montant », saisir l’un met l’autre à jour.</p>
      </div>
    </div>
  );
}

export function CompColumns() {
  const { s } = useStore();
  const cs = useComp();
  const on = cs.cfg.cols;
  const toggle = (id: ColId) => patchCfg({ cols: on.includes(id) ? on.filter(x => x !== id) : COLS.map(c => c.id).filter(x => on.includes(x) || x === id) });
  const ex = population(s).find(r => r.id === 'hugo');
  return (
    <div className="stack">
      <div className="card col">
        <h3>Colonnes de la feuille du compensation manager</h3>
        <p className="muted">Toutes viennent du core HR et de son historique daté : rien à ressaisir. Salaire actuel et nouveau salaire, augmentation, bonus de l’an dernier et nouveau bonus sont toujours affichés côte à côte.</p>
        <div className="cr-cols">{COLS.filter(c => c.id !== 'salary').map(c => (
          <label key={c.id} className={'cr-col' + (on.includes(c.id) ? ' on' : '')}><input type="checkbox" checked={on.includes(c.id)} onChange={() => toggle(c.id)} /><span><b>{c.label}</b><small className="faint">{c.hint}</small></span></label>
        ))}</div>
        <Hint say="Ajoute la colonne ancienneté Orféo à la revue" />
      </div>
      {ex && <div className="card col"><h3>Aperçu avec Hugo Martin</h3>
        <div className="cr-kv">{COLS.filter(c => on.includes(c.id)).map(c => <span key={c.id}><small className="faint">{c.short}</small>{c.id === 'lastRaise' ? (ex.lastRaisePct ? pct(ex.lastRaisePct) : 'Aucune') : c.id === 'lastRaiseDate' ? ex.lastRaiseDate ?? '' : c.id === 'perf' ? PERF_L[ex.perf ?? 3] : c.id === 'salary' ? fmt(ex.salary) : c.id === 'compa' ? ex.compa.toFixed(2) : c.id === 'grade' ? ex.grade : c.id === 'bonusTarget' ? ex.bonusPct + ' %' : '·'}</span>)}</div>
      </div>}
    </div>
  );
}

export function CompBudgets() {
  const cs = useComp();
  const [c, setC] = useState<Ctry>('FR');
  const cfg = cs.cfg.country[c];
  const setG = (perf: number, band: number, i: 0 | 1, v: number) => { const g = JSON.parse(JSON.stringify(cfg.guide)); g[perf][band][i] = v; patchCountry(c, { guide: g }); };
  return (
    <div className="stack">
      <div className="seg" role="group" aria-label="Pays">{CTRIES.map(k => <button key={k} className={c === k ? 'on' : ''} onClick={() => setC(k)}>{CTRY[k].label}</button>)}</div>
      <div className="card col">
        <h3>{`Budget ${CTRY[c].label}`}</h3>
        <label className="check"><input type="checkbox" checked={cfg.budgetOn} onChange={e => patchCountry(c, { budgetOn: e.target.checked })} /><span>Fixer une enveloppe d’augmentations</span></label>
        {cfg.budgetOn ? <div className="adm-row"><span>Mérite, en % de la masse salariale éligible de chaque compensation manager</span><span className="row" style={{ gap: 4 }}><input className="input sm" style={{ width: 56 }} value={cfg.meritPct} onChange={e => patchCountry(c, { meritPct: Number(e.target.value.replace(',', '.')) || 0 })} aria-label="Budget mérite en pourcentage" /><small>%</small></span></div>
          : <p className="faint">Sans budget : les compensation managers voient seulement ce qu’ils proposent et la moyenne obtenue.</p>}
        <label className="check"><input type="checkbox" checked={cfg.promoOn} onChange={e => patchCountry(c, { promoOn: e.target.checked })} /><span>Enveloppe séparée pour les promotions</span></label>
        {cfg.promoOn && <div className="adm-row"><span>Promotions, en % de la masse salariale</span><span className="row" style={{ gap: 4 }}><input className="input sm" style={{ width: 56 }} value={cfg.promoPct} onChange={e => patchCountry(c, { promoPct: Number(e.target.value.replace(',', '.')) || 0 })} aria-label="Budget promotions" /><small>%</small></span></div>}
        <Hint say={c === 'FR' ? 'Mets le budget France à 3 %' : 'Pas de budget pour le Royaume-Uni'} />
      </div>
      <div className="card col">
        <h3>{`Guidelines ${CTRY[c].label}`}</h3>
        <p className="muted">Fourchette conseillée selon la dernière note et le compa-ratio, comme une matrice de mérite. Orla la montre sur chaque ligne et signale les écarts.</p>
        <div className="cr-tablec"><table className="t cr-matrix">
          <thead><tr><th>Note</th>{COMPA_BANDS.map(b => <th key={b}>{b}</th>)}</tr></thead>
          <tbody>{[5, 4, 3, 2, 1].map(p => <tr key={p}><td>{PERF_L[p]}</td>{[0, 1, 2].map(b => <td key={b}><span className="row" style={{ gap: 3 }}>
            <input className="input sm" value={cfg.guide[p][b][0]} onChange={e => setG(p, b, 0, Number(e.target.value.replace(',', '.')) || 0)} aria-label={`Minimum ${PERF_L[p]} ${COMPA_BANDS[b]}`} /><small>à</small>
            <input className="input sm" value={cfg.guide[p][b][1]} onChange={e => setG(p, b, 1, Number(e.target.value.replace(',', '.')) || 0)} aria-label={`Maximum ${PERF_L[p]} ${COMPA_BANDS[b]}`} /><small>%</small></span></td>)}</tr>)}</tbody>
        </table></div>
        <div className="adm-row"><span>Hors fourchette</span><select className="input sm" value={cfg.guideMode} onChange={e => patchCountry(c, { guideMode: e.target.value as GuideMode })} aria-label="Comportement hors guideline">{GUIDE_MODES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        <p className="faint">Promotions : fourchette de 5 à 12 %, hors matrice.</p>
        <Hint say={c === 'FR' ? 'Guideline France : 3 à 5 % pour au-dessus des attentes' : 'Les guidelines du Royaume-Uni sont bloquantes'} />
      </div>
    </div>
  );
}

export function CompBonus() {
  const { s } = useStore();
  const cs = useComp();
  const [c, setC] = useState<Ctry>('FR');
  const p = cs.cfg.country[c].bonus;
  const ex = rowsIn(s, cs, { ctry: c }).find(r => r.id === (c === 'FR' ? 'lea' : 'ethan')) ?? rowsIn(s, cs, { ctry: c })[0];
  const b = ex ? bonusOf(ex, undefined, cs.cfg) : null;
  void lineOf;
  return (
    <div className="stack">
      <div className="seg" role="group" aria-label="Pays">{CTRIES.map(k => <button key={k} className={c === k ? 'on' : ''} onClick={() => setC(k)}>{CTRY[k].label}</button>)}</div>
      <div className="card col">
        <div className="row" style={{ justifyContent: 'space-between' }}><h3>{p.name}</h3><label className="check"><input type="checkbox" checked={p.on} onChange={e => patchBonus(c, { on: e.target.checked })} /><span>{p.on ? 'Inclus dans la revue' : 'Non inclus'}</span></label></div>
        <p className="muted">Le bonus se calcule seul à partir de la fiche core HR : bonus cible du grade, historique des salaires de l’année, présence, dernière note. Le compensation manager ajuste seulement la part individuelle.</p>
        <div className="adm-row"><span>Part individuelle et part collective</span><span className="row" style={{ gap: 8 }}><input type="range" min={0} max={100} step={10} value={p.indivShare} onChange={e => patchBonus(c, { indivShare: Number(e.target.value) })} aria-label="Part individuelle" /><b className="num">{p.indivShare} % individuel, {100 - p.indivShare} % collectif</b></span></div>
        <div className="adm-row"><span>Part collective calculée sur</span>
          <div className="seg" role="group" aria-label="Part collective">{([['entreprise', 'Résultats Orféo'], ['departement', 'Objectifs du département']] as const).map(([k, l]) => <button key={k} className={p.collSource === k ? 'on' : ''} onClick={() => patchBonus(c, { collSource: k })}>{l}</button>)}</div></div>
        {p.collSource === 'entreprise' ? <div className="adm-row"><span>Atteinte des résultats Orféo {p.year}</span><span className="row" style={{ gap: 4 }}><input className="input sm" style={{ width: 56 }} value={p.companyRate} onChange={e => patchBonus(c, { companyRate: Number(e.target.value) || 0 })} aria-label="Atteinte entreprise" /><small>%</small></span></div>
          : <div className="cr-kv">{Object.entries(p.deptRates).map(([d, v]) => <span key={d}><small className="faint">{d}</small><span className="row" style={{ gap: 3 }}><input className="input sm" style={{ width: 52 }} value={v} onChange={e => patchBonus(c, { deptRates: { ...p.deptRates, [d]: Number(e.target.value) || 0 } })} aria-label={`Atteinte ${d}`} /><small>%</small></span></span>)}</div>}
        <h4>Coefficient de la part individuelle selon la note</h4>
        <div className="cr-kv">{[1, 2, 3, 4, 5].map(n => <span key={n}><small className="faint">{PERF_L[n]}</small><span className="row" style={{ gap: 3 }}><input className="input sm" style={{ width: 52 }} value={p.perf[n]} onChange={e => patchBonus(c, { perf: { ...p.perf, [n]: Number(e.target.value) || 0 } })} aria-label={`Coefficient ${PERF_L[n]}`} /><small>%</small></span></span>)}</div>
        <label className="check"><input type="checkbox" checked={p.prorata} onChange={e => patchBonus(c, { prorata: e.target.checked })} /><span>Au prorata des salaires de l’année et du temps de présence (historique daté)</span></label>
        <div className="adm-row"><span>Plafond</span><span className="row" style={{ gap: 4 }}><input className="input sm" style={{ width: 56 }} value={p.cap} onChange={e => patchBonus(c, { cap: Number(e.target.value) || 0 })} aria-label="Plafond en pourcentage de la cible" /><small>% de la cible</small></span></div>
        <Hint say={c === 'FR' ? 'Bonus France : 60 % individuel, 40 % sur les objectifs du département' : 'Bonus UK 100 % collectif'} />
      </div>
      {ex && b && <div className="card col"><h3>Exemple : {ex.name}</h3>
        <div className="adm-row"><span>Salaire de référence {p.year}{p.prorata ? ', au prorata de ses salaires' : ''}</span><b className="num">{fmt(b.ref, ex.cur)}</b></div>
        <div className="adm-row"><span>Cible {ex.bonusPct} %</span><b className="num">{fmt(b.target, ex.cur)}</b></div>
        <div className="adm-row"><span>Individuel : {PERF_L[ex.perf ?? 3]}, coefficient {b.f} %</span><b className="num">{fmt(b.indiv, ex.cur)}</b></div>
        <div className="adm-row"><span>Collectif : atteinte {b.coll} %</span><b className="num">{fmt(b.collective, ex.cur)}</b></div>
        <div className="adm-row total"><span>Bonus</span><b className="num">{fmt(b.amount, ex.cur)}</b></div>
      </div>}
    </div>
  );
}
