// Administration > Talent review : grille (9 ou 12 cases, axes et noms des cases), visibilité par rôle, risque de départ.
import React from 'react';
import { useStore } from '../store';
import { askVela } from '../askVela';
import { gridOf, boxTone, SUCC_ROLE_L, TRCfg, HORIZON_L, HORIZONS } from '../talentReview';

export function TRGridSettings() {
  const { s, act } = useStore();
  const c = s.talentReview.cfg;
  const setBox = (row: number, col: number, v: string) => act.trCfg({ boxes: c.boxes.map((r, i) => i === row ? r.map((x, j) => j === col ? v : x) : r) });
  const setLev = (k: 'xLevels' | 'yLevels', i: number, v: string) => act.trCfg({ [k]: c[k].map((x, j) => j === i ? v : x) } as Partial<TRCfg>);
  return (
    <>
      <section className="card" data-testid="tr-adm-grid">
        <div className="card-h"><div><h3>Grille de la talent review</h3><small className="faint">Une seule grille pour toute l’entreprise, pour comparer les séances entre elles.</small></div>
          <div className="seg" role="group" aria-label="Taille de la grille"><button className={c.cols === 3 ? 'on' : ''} onClick={() => act.trCfg(gridOf(3, c))}>9 cases</button><button className={c.cols === 4 ? 'on' : ''} onClick={() => act.trCfg(gridOf(4, c))} data-testid="tr-adm-12">12 cases</button></div></div>
        <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
          <div className="field" style={{ flex: 1, minWidth: 180 }}><label>Axe horizontal</label><input className="input" value={c.xLabel} onChange={e => act.trCfg({ xLabel: e.target.value })} /></div>
          <div className="field" style={{ flex: 1, minWidth: 180 }}><label>Axe vertical</label><input className="input" value={c.yLabel} onChange={e => act.trCfg({ yLabel: e.target.value })} /></div>
        </div>
        <div className="tr-adm-grid" style={{ gridTemplateColumns: `90px repeat(${c.cols}, minmax(0, 1fr))` }}>
          {[0, 1, 2].map(row => (
            <React.Fragment key={row}>
              <input className="input" value={c.yLevels[2 - row]} onChange={e => setLev('yLevels', 2 - row, e.target.value)} aria-label={`Niveau ${3 - row} de l’axe vertical`} />
              {c.boxes[row].map((b, col) => <input key={col} className={'input tr-cell-in ' + boxTone(c, col, 2 - row)} value={b} onChange={e => setBox(row, col, e.target.value)} aria-label="Nom de la case" />)}
            </React.Fragment>
          ))}
          <span />
          {c.xLevels.map((l, i) => <input key={i} className="input" value={l} onChange={e => setLev('xLevels', i, e.target.value)} aria-label={`Niveau ${i + 1} de l’axe horizontal`} />)}
        </div>
        <p className="faint" style={{ marginTop: 10 }}>Orla préremplit les niveaux et les noms des cases quand tu changes la taille de la grille. Tu peux aussi lui dire : « passe la grille en 12 cases » ou « renomme l’axe vertical en Valeurs ».</p>
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <div className="card-h"><h3>Horizons de succession</h3></div>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{HORIZONS.map(h => <span key={h} className="pill">{HORIZON_L[h]}</span>)}</div>
        <p className="faint" style={{ marginTop: 8 }}>Les successeurs sont rattachés à la position : si la personne change de poste, la succession reste sur le siège.</p>
      </section>
    </>
  );
}

export function TRVisibility() {
  const { s, act } = useStore();
  const c = s.talentReview.cfg;
  const tog = (r: TRCfg['succRoles'][number]) => act.trCfg({ succRoles: c.succRoles.includes(r) ? c.succRoles.filter(x => x !== r) : [...c.succRoles, r] });
  return (
    <>
      <section className="card" data-testid="tr-adm-vis">
        <div className="card-h"><div><h3>Qui voit la talent review dans le profil privé</h3><small className="faint">Position dans la grille, successeurs potentiels avec leur horizon, postes auxquels la personne peut succéder.</small></div></div>
        {(Object.keys(SUCC_ROLE_L) as TRCfg['succRoles']).map(r => <label key={r} className="check"><input type="checkbox" checked={c.succRoles.includes(r)} onChange={() => tog(r)} /><span>{SUCC_ROLE_L[r]}</span></label>)}
        <label className="check"><input type="checkbox" checked={false} disabled /><span>Le collaborateur lui-même <small className="faint">jamais, pour ne pas figer une étiquette</small></span></label>
      </section>
      <section className="card" style={{ marginTop: 16 }} data-testid="tr-adm-risk">
        <div className="card-h"><div><h3>Risque de départ</h3><small className="faint">Faible, moyen ou élevé, daté et tracé. Visible par les RH, la talent review et les rôles ci-dessus.</small></div></div>
        <label className="check"><input type="checkbox" checked={c.riskInForm} onChange={e => act.trCfg({ riskInForm: e.target.checked })} /><span>Demandé au manager dans la revue annuelle</span></label>
        <label className="check"><input type="checkbox" checked={c.riskOnProfile} onChange={e => act.trCfg({ riskOnProfile: e.target.checked })} /><span>Modifiable à tout moment sur le profil, par le manager direct et les RH</span></label>
        <div className="row" style={{ gap: 6, marginTop: 10, flexWrap: 'wrap' }}>{['Les managers voient les successeurs de leur équipe', 'Le risque de départ se renseigne seulement dans la revue'].map(t => <button key={t} className="chip" onClick={() => askVela(t)}>{t}</button>)}</div>
      </section>
    </>
  );
}
