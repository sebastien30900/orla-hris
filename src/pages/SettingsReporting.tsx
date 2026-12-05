// Administration > Reporting : toutes les formules des indicateurs (modifiables), ajout d'indicateurs et de graphiques, affichage par rôle.
import React, { useMemo, useRef, useState } from 'react';
import { useStore } from '../store';
import { Drawer, Field } from '../ui';
import { LANG, t as tl } from '../i18n';
import { A, DEFAULT_FILTERS, select } from '../reporting/engine';
import { checkFormula, evalFormula, toLang, usesPay, FIELDS, FUNCS, FIELD_EN } from '../reporting/formula';
import {
  Ind, Kind, RepRole, RepSec, Unit, Dim, REP_SECS, REP_ROLES, UNITS, DIMS, EXAMPLES, allInds, formulaOf, isPay, rolesOf, defaultRoles, fmtUnit,
} from '../reporting/catalog';
import { FormulaChart } from './Reporting';

const en = () => LANG === 'en';
const show = (src: string) => toLang(src, en() ? 'en' : 'fr');
const KIND_L: Record<Kind, string> = { kpi: 'Indicateur', bars: 'Graphique en barres', line: 'Courbe sur 12 mois', fixed: 'Calcul fixe' };
const SHORT: Record<RepRole, string> = { manager: 'Mgr', hrbp: 'HRBP', drh: 'DRH', rh: 'Admin', ceo: 'CEO' };
const dimL = (d?: Dim) => DIMS.find(x => x[0] === d)?.[1].toLowerCase() ?? '';
const kindText = (i: Ind) => (i.kind === 'bars' ? `${KIND_L.bars} par ${dimL(i.dim)}` : KIND_L[i.kind]);

export function RepIndicators() {
  const { s, act } = useStore();
  const rep = s.report;
  const rows = useMemo(() => select(DEFAULT_FILTERS), []);
  const [edit, setEdit] = useState<Ind | 'new' | null>(null);
  const inds = allInds(rep);
  const nMod = Object.keys(rep.formulas).length;
  return (
    <>
      <div className="card col">
        <h3>Indicateurs et formules</h3>
        <p className="muted">Chaque indicateur et graphique du reporting, avec sa formule. Les valeurs sont celles de tout Orféo à fin novembre 2026. Une formule modifiée s’applique tout de suite au reporting de chaque rôle, avec les mêmes seuils de confidentialité.</p>
        <div className="pol-stats">
          <span><b className="num">{inds.length}</b> indicateurs et graphiques</span>
          <span className={nMod ? 'warn' : ''}><b className="num">{nMod}</b> formules modifiées</span>
          <span><b className="num">{rep.custom.length}</b> ajoutés</span>
        </div>
        <div className="row">
          <button className="btn primary" onClick={() => setEdit('new')}>Ajouter un indicateur ou un graphique</button>
          <button className="btn ghost" onClick={() => act.go('parametrage', 'reporting/roles')}>Affichage par rôle</button>
          <button className="btn ghost" onClick={() => act.go('reporting')}>Voir le reporting</button>
        </div>
      </div>
      {REP_SECS.map(([sec, label]) => {
        const l = inds.filter(i => i.sec === sec);
        return (
          <section className="card ind-sec" key={sec}>
            <div className="card-h"><h3>{label}</h3><span className="faint">{l.length}</span></div>
            {l.map(i => {
              const src = formulaOf(i, rep);
              const val = i.kind === 'kpi' && src ? fmtUnit(i.unit, evalFormula(src, rows, A)) : null;
              const mod = !!rep.formulas[i.id];
              return (
                <div className="ind-row" key={i.id} data-ind={i.id}>
                  <div className="ind-h">
                    <span className="ind-name"><b>{i.label}</b>
                      <span className="ind-tags">
                        <span className="pill">{kindText(i)}</span>
                        {isPay(i, rep) && <span className="pill">Rémunération</span>}
                        {mod && <span className="pill warn">Formule modifiée</span>}
                        {i.custom && <span className="pill accent">Ajouté</span>}
                      </span>
                    </span>
                    {val !== null && <b className="num ind-val">{val}</b>}
                    {i.kind !== 'fixed' && <button className="btn sm" onClick={() => setEdit(i)}>Modifier</button>}
                  </div>
                  {src && i.kind !== 'fixed' ? <code className="formula" data-noi18n>{show(src)}</code> : <p className="faint ind-how">{i.how}</p>}
                </div>
              );
            })}
          </section>
        );
      })}
      <FormulaHelp />
      {edit && <IndEditor ind={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function FormulaHelp() {
  return (
    <details className="card fold">
      <summary><h3>Écrire une formule</h3><span className="faint">Fonctions et champs disponibles</span></summary>
      <p className="muted" style={{ marginTop: 10 }} data-noi18n>{en()
        ? 'A formula is written as in a spreadsheet, in English or in French. Conditions combine with AND, OR and NOT. Text goes between quotes, for example gender = "F" or department = "Tech". Arguments are separated by a semicolon. Formulas are stored once and shown in each user’s language.'
        : 'Une formule s’écrit comme dans un tableur, en français ou en anglais. Les conditions se combinent avec ET, OU et NON. Les textes s’écrivent entre guillemets, par exemple genre = "F" ou departement = "Tech". Les arguments sont séparés par un point-virgule. La formule est enregistrée une fois et affichée dans la langue de chacun.'}</p>
      <h4 className="ind-h4">Fonctions</h4>
      <dl className="kv defs fx">{FUNCS.map(([fr, , dfr, den]) => { const [sig, d] = (en() ? den : dfr).split(/ ?: /); return <React.Fragment key={fr}><dt data-noi18n><code>{sig}</code></dt><dd data-noi18n>{d}</dd></React.Fragment>; })}</dl>
      <h4 className="ind-h4">Champs</h4>
      <dl className="kv defs fx">{FIELDS.map(([n, dfr, den]) => <React.Fragment key={n}><dt data-noi18n><code>{en() ? FIELD_EN[n] : n}</code></dt><dd data-noi18n>{en() ? den : dfr}</dd></React.Fragment>)}</dl>
      <p className="faint" style={{ marginTop: 8 }}>Confidentialité : aucun résultat sous 5 personnes, et sous 10 dès qu’une formule utilise une donnée de rémunération.</p>
    </details>
  );
}

function IndEditor({ ind, onClose }: { ind: Ind | null; onClose: () => void }) {
  const { s, act } = useStore();
  const rep = s.report;
  const rows = useMemo(() => select(DEFAULT_FILTERS), []);
  const builtin = !!ind && !ind.custom;
  const [label, setLabel] = useState(ind?.label ?? '');
  const [kind, setKind] = useState<Kind>(ind?.kind ?? 'kpi');
  const [sec, setSec] = useState<RepSec>(ind?.sec ?? 'eff');
  const [unit, setUnit] = useState<Unit>(ind?.unit ?? 'pct');
  const [good, setGood] = useState<Ind['good']>(ind?.good ?? 'none');
  const [dim, setDim] = useState<Dim>(ind?.dim ?? 'departement');
  const [roles, setRoles] = useState<RepRole[]>(ind ? rolesOf(ind, rep) : ['manager', 'hrbp', 'drh', 'rh', 'ceo']);
  const [src, setSrc] = useState(() => show((ind && formulaOf(ind, rep)) ?? ''));
  const ta = useRef<HTMLTextAreaElement>(null);
  const err = src.trim() ? checkFormula(src) : null;
  const pay = !err && usesPay(src);
  const draft: Ind = { id: ind?.id ?? 'new', label: label || 'Aperçu', sec, kind, unit, good, dim: kind === 'bars' ? dim : undefined, formula: src, custom: true };
  const insert = (t: string) => {
    const el = ta.current; if (!el) { setSrc(src + t); return; }
    const a = el.selectionStart ?? src.length, b = el.selectionEnd ?? a;
    const next = src.slice(0, a) + t + src.slice(b); setSrc(next);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + t.length, a + t.length); });
  };
  const fromExample = (x: typeof EXAMPLES[number]) => { setLabel(tl(x.label)); setKind(x.kind); setUnit(x.unit); setGood(x.good); setSec(x.sec); if (x.dim) setDim(x.dim); setSrc(show(x.formula)); };
  const canSave = !!src.trim() && !err && (builtin || !!label.trim());
  const save = () => {
    const fr = toLang(src, 'fr').trim();
    if (builtin) { act.setRepFormula(ind!.id, fr === ind!.formula ? null : fr); act.toast(fr === ind!.formula ? 'Formule d’origine conservée' : `Formule de « ${ind!.label} » modifiée`); }
    else {
      const r = pay ? roles.filter(x => x !== 'manager') : roles;
      act.saveRepInd({ id: ind?.id ?? 'x-' + Date.now().toString(36), label: label.trim(), sec, kind, unit, good, dim: kind === 'bars' ? dim : undefined, formula: fr, custom: true, roles: r });
      act.toast(ind ? `« ${label.trim()} » mis à jour` : `« ${label.trim()} » ajouté au reporting`);
    }
    onClose();
  };
  const preview = !err && src.trim() ? (
    kind === 'kpi'
      ? <div className="ind-prev"><span className="faint">Tout Orféo, novembre 2026</span><b className="num">{fmtUnit(unit, evalFormula(src, rows, A))}</b><span className="faint">Un an avant : {fmtUnit(unit, evalFormula(src, rows, A - 12))}</span></div>
      : <div className="ind-prev chart-prev"><FormulaChart ind={draft} src={src} rows={rows} e={A} /></div>
  ) : null;

  return (
    <Drawer title={ind ? ind.label : 'Nouvel indicateur'} sub={builtin ? 'Indicateur fourni avec Orla : seule la formule se modifie.' : 'Il apparaît dans le reporting des rôles choisis, dans la section choisie.'} onClose={onClose}
      footer={<>
        {builtin && rep.formulas[ind!.id] && <button className="btn ghost" onClick={() => { act.setRepFormula(ind!.id, null); act.toast('Formule d’origine rétablie'); onClose(); }}>Revenir à la formule d’origine</button>}
        {ind?.custom && <button className="btn ghost danger" onClick={() => { act.removeRepInd(ind.id); act.toast(`« ${ind.label} » retiré du reporting`); onClose(); }}>Supprimer</button>}
        <button className="btn primary" disabled={!canSave} onClick={save}>Enregistrer</button>
      </>}>
      <div className="col" style={{ gap: 14 }}>
        {!ind && (
          <div className="fgroup"><div className="fgroup-t">Partir d’un exemple</div>
            <div className="chips">{EXAMPLES.map(x => <button key={x.label} className="chip" onClick={() => fromExample(x)}>{x.label}</button>)}</div></div>
        )}
        {!builtin && <>
          <Field label="Nom"><input className="input" value={label} onChange={e => setLabel(e.target.value)} placeholder={tl('Part des moins de 30 ans')} /></Field>
          <div className="fgroup"><div className="fgroup-t">Type</div>
            <div className="seg" role="group" aria-label="Type">{(['kpi', 'bars', 'line'] as Kind[]).map(k => <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{k === 'kpi' ? 'Indicateur' : k === 'bars' ? 'Barres' : 'Courbe'}</button>)}</div></div>
          {kind === 'bars' && <Field label="Une barre par"><select className="input" value={dim} onChange={e => setDim(e.target.value as Dim)}>{DIMS.map(([d, l]) => <option key={d} value={d}>{l}</option>)}</select></Field>}
          <div className="grid2 tight">
            <Field label="Section du reporting"><select className="input" value={sec} onChange={e => setSec(e.target.value as RepSec)}>{REP_SECS.filter(([x]) => x !== 'msgs' && x !== 'cmp').map(([x, l]) => <option key={x} value={x}>{l}</option>)}</select></Field>
            <Field label="Unité"><select className="input" value={unit} onChange={e => setUnit(e.target.value as Unit)}>{UNITS.map(([u, l]) => <option key={u} value={u}>{l}</option>)}</select></Field>
          </div>
          <div className="fgroup"><div className="fgroup-t">Une hausse est</div>
            <div className="seg" role="group" aria-label="Sens">{([['up', 'Bonne nouvelle'], ['down', 'Mauvaise nouvelle'], ['none', 'Neutre']] as const).map(([g, l]) => <button key={g} className={good === g ? 'on' : ''} onClick={() => setGood(g)}>{l}</button>)}</div></div>
        </>}
        {builtin && <div className="adm-row"><span className="faint">Type</span><b>{kindText(ind!)}</b></div>}
        <Field label="Formule" hint={err ? undefined : 'Clique sur une fonction ou un champ pour l’insérer.'}>
          <textarea ref={ta} className={'input formula-in' + (err ? ' bad' : '')} rows={3} value={src} onChange={e => setSrc(e.target.value)} spellCheck={false} aria-label="Formule" />
        </Field>
        {err && <p className="form-err" role="alert">{en() ? err.en : err.fr}{err.pos ? ` (${en() ? 'position' : 'position'} ${err.pos + 1})` : ''}</p>}
        <div className="chips ins">
          {FUNCS.map(([fr, e]) => <button key={fr} className="chip sm" data-noi18n onClick={() => insert(`${en() ? e : fr}(`)}>{en() ? e : fr}</button>)}
        </div>
        <div className="chips ins">
          {FIELDS.map(([n]) => <button key={n} className="chip sm ghost" data-noi18n onClick={() => insert(en() ? FIELD_EN[n] : n)}>{en() ? FIELD_EN[n] : n}</button>)}
        </div>
        {pay && <div className="callout"><span className="ico">€</span><div>Cette formule utilise des données de rémunération : elle n’est visible qu’avec le droit rémunération, jamais par les managers, et jamais sous 10 personnes.</div></div>}
        {preview && <div className="fgroup"><div className="fgroup-t">Aperçu</div>{preview}</div>}
        {!builtin && (
          <div className="fgroup"><div className="fgroup-t">Visible par</div>
            <div className="chips">{REP_ROLES.map(([r, l]) => { const off = pay && r === 'manager'; const on = roles.includes(r) && !off; return <button key={r} className={'chip' + (on ? ' on' : '')} disabled={off} title={off ? 'Droit rémunération requis' : undefined} aria-pressed={on} onClick={() => setRoles(on ? roles.filter(x => x !== r) : [...roles, r])}>{l}</button>; })}</div></div>
        )}
      </div>
    </Drawer>
  );
}

export function RepRoles() {
  const { s, act } = useStore();
  const rep = s.report;
  const inds = allInds(rep);
  const tog = (i: Ind, r: RepRole) => {
    const cur = rep.vis[i.id] ?? defaultRoles(i);
    const next = cur.includes(r) ? cur.filter(x => x !== r) : [...cur, r];
    act.setRepVis(i.id, next);
  };
  const setAll = (l: Ind[], r: RepRole, on: boolean) => l.forEach(i => {
    if (on && isPay(i, rep) && r === 'manager') return;
    const cur = rep.vis[i.id] ?? defaultRoles(i);
    act.setRepVis(i.id, on ? Array.from(new Set([...cur, r])) : cur.filter(x => x !== r));
  });
  const count = (r: RepRole) => inds.filter(i => rolesOf(i, rep).includes(r)).length;
  return (
    <>
      <div className="card col">
        <h3>Affichage par rôle</h3>
        <p className="muted">Choisis ce que chaque rôle voit dans sa page Reporting. Chacun reste limité à son périmètre : un manager voit sa ligne hiérarchique, un HRBP ses départements. Les données de rémunération exigent toujours le droit rémunération.</p>
        <div className="row">
          <button className="btn ghost" onClick={() => { act.resetRepVis(); act.toast('Affichage par défaut rétabli'); }} disabled={!Object.keys(rep.vis).length}>Rétablir l’affichage par défaut</button>
          <button className="btn ghost" onClick={() => act.go('parametrage', 'reporting/indicateurs')}>Indicateurs et formules</button>
        </div>
      </div>
      <div className="card scroll-x" style={{ padding: 0 }}>
        <table className="t vis-t">
          <thead><tr><th>Indicateur ou graphique</th>{REP_ROLES.map(([r, l]) => <th key={r} className="c"><span className="r-long">{l}</span><span className="r-short">{SHORT[r]}</span></th>)}</tr></thead>
          <tbody>
            {REP_SECS.map(([sec, label]) => {
              const l = inds.filter(i => i.sec === sec);
              if (!l.length) return null;
              return (
                <React.Fragment key={sec}>
                  <tr className="vis-sec"><td><b>{label}</b></td>{REP_ROLES.map(([r, rl]) => {
                    const elig = l.filter(i => !(isPay(i, rep) && r === 'manager'));
                    const all = elig.length > 0 && elig.every(i => rolesOf(i, rep).includes(r));
                    return <td key={r} className="c"><input type="checkbox" checked={all} disabled={!elig.length} onChange={() => setAll(l, r, !all)} aria-label={`${label}, ${rl}, tout`} title={!elig.length ? 'Droit rémunération requis' : 'Toute la section'} /></td>;
                  })}</tr>
                  {l.map(i => (
                    <tr key={i.id} data-ind={i.id}>
                      <td className="vis-l">{i.label}{i.custom && <span className="pill accent" style={{ marginLeft: 6 }}>Ajouté</span>}</td>
                      {REP_ROLES.map(([r, rl]) => {
                        const off = isPay(i, rep) && r === 'manager';
                        return <td key={r} className="c"><input type="checkbox" checked={!off && rolesOf(i, rep).includes(r)} disabled={off} onChange={() => tog(i, r)} aria-label={`${i.label}, ${rl}`} title={off ? 'Droit rémunération requis' : undefined} /></td>;
                      })}
                    </tr>
                  ))}
                </React.Fragment>
              );
            })}
          </tbody>
          <tfoot><tr className="total"><td>Éléments affichés</td>{REP_ROLES.map(([r]) => <td key={r} className="c num">{count(r)}</td>)}</tr></tfoot>
        </table>
      </div>
      <p className="faint" style={{ marginTop: 8 }}>Une case grisée signale une donnée de rémunération : le rôle manager n’a pas ce droit. Les exceptions par personne se règlent dans Rôles et accès.</p>
    </>
  );
}
