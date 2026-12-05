// Administration > Groupe et harmonisation (version 42) : structure, réglages hérités, harmonisation,
// modèles groupe, notifications, marques, documentation. Tout se fait aussi en parlant à Orla.
import React, { useState } from 'react';
import { useStore } from '../store';
import { LANG } from '../i18n';
import { askVela } from '../askVela';
import { PALETTES, paletteById } from '../brand';
import { orgPeople } from '../OrgChart';
import {
  SETTINGS, SettingDef, Level, LEVEL_L, LEVEL_AXIS, AXIS_L, Val, GroupCfg, groupOf, allowed, groupVal, overrideAt, fmtVal, canOverride,
  withinMargin, gaps, scoreAt, scoreGroup, compare, chainFor, contrast, docText, tx, HEADCOUNT, VOCAB_TERMS, T2,
} from '../group';
import '../group.css';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
type Sub = Exclude<Level, 'groupe'>;
const LEVELS: Level[] = ['groupe', 'FR', 'UK', 'tramo'];

function useGroup() {
  const { s, act } = useStore();
  const g = groupOf(s);
  const save = (patch: Partial<GroupCfg>) => act.setConfig({ group: { ...g, ...patch } } as never);
  return { s, act, g, save };
}

/** Badge d'état d'un réglage à un niveau : hérité, modifié ici, verrouillé, ne varie pas. */
export function StateTag({ d, lvl, g }: { d: SettingDef; lvl: Level; g: GroupCfg }) {
  const lk = g.locks[d.id];
  if (lvl === 'groupe') return lk ? <span className="gtag lk">{lk.margin !== undefined ? L(`Verrouillé, marge ${String(lk.margin).replace('.', ',')} pt`, `Locked, ${lk.margin} pt margin`) : L('Verrouillé', 'Locked')}</span> : <span className="gtag grp">{L('Valeur du groupe', 'Group value')}</span>;
  if (!allowed(d, lvl)) return <span className="gtag no">{L(`Ne varie pas par ${tx(AXIS_L[LEVEL_AXIS[lvl]])}`, `Does not vary by ${tx(AXIS_L[LEVEL_AXIS[lvl]])}`)}</span>;
  const o = overrideAt(g, d.id, lvl);
  if (o !== undefined && o !== groupVal(g, d.id)) return <span className="gtag mod">{withinMargin(g, d.id, o) ? L('Modifié ici, dans la marge', 'Changed here, within margin') : L('Modifié ici', 'Changed here')}</span>;
  if (lk && lk.margin === undefined) return <span className="gtag lk">{L('Verrouillé par le groupe', 'Locked by the group')}</span>;
  return <span className="gtag inh">{L('Hérité du groupe', 'Inherited from the group')}</span>;
}

/** Bandeau à poser sur une page de réglage existante : rappelle l'héritage et renvoie vers le groupe. */
export function InheritNote({ id }: { id: string }) {
  const { s, act } = useStore();
  const g = groupOf(s); const d = SETTINGS.find(x => x.id === id);
  if (!d) return null;
  const ov = (['FR', 'UK', 'tramo'] as Sub[]).filter(l => overrideAt(g, id, l) !== undefined && overrideAt(g, id, l) !== groupVal(g, id));
  return (
    <div className="ginote" data-testid="inherit-note">
      <span className="gtag grp">{L('Réglé au groupe', 'Set at group level')}</span>
      <span>{L(`Groupe : ${fmtVal(d, groupVal(g, id))}`, `Group: ${fmtVal(d, groupVal(g, id))}`)}{ov.map(l => <React.Fragment key={l}> · <span className="gtag mod">{tx(LEVEL_L[l])} : {fmtVal(d, overrideAt(g, id, l)!)}</span></React.Fragment>)}</span>
      <button className="btn sm ghost" onClick={() => act.go('parametrage', 'groupe/reglages')}>{L('Voir par pays et marque', 'See by country and brand')}</button>
    </div>
  );
}

export function GroupSection({ sec }: { sec: string }) {
  switch (sec) {
    case 'reglages': return <Settings />;
    case 'harmonisation': return <Harmony />;
    case 'modeles': return <Templates />;
    case 'notifs': return <Notifs />;
    case 'marques': return <Brands />;
    case 'doc': return <Doc />;
    default: return <Structure />;
  }
}

function Chips({ list }: { list: [string, string][] }) {
  return <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>{list.map(([fr, en]) => <button key={fr} className="chip" onClick={() => askVela(L(fr, en))}>{L(fr, en)}</button>)}</div>;
}

function Structure() {
  const { g, act } = useGroup();
  const sc = (l: Sub) => scoreAt(g, l);
  const n = (l: Sub) => gaps(g).filter(x => x.level === l).length;
  const row = (lbl: string, sub: string, depth: number, badge?: React.ReactNode) => (
    <div className="gtree-r" style={{ paddingLeft: 12 + depth * 18 }}><span><b>{lbl}</b>{sub && <small className="faint"> · {sub}</small>}</span>{badge}</div>
  );
  const ec = (l: Sub) => n(l) ? <span className="gtag mod">{L(`${n(l)} écart${n(l) > 1 ? 's' : ''}`, `${n(l)} gap${n(l) > 1 ? 's' : ''}`)}</span> : <span className="gtag inh">{L('tout hérité', 'all inherited')}</span>;
  return (
    <div className="col" data-testid="grp-structure">
      <div className="card col">
        <div className="card-h"><div><h3>{L('Structure du client', 'Customer structure')}</h3><p className="faint" style={{ margin: 0 }}>{L('Un réglage se décide une fois au groupe. Chaque pays ou marque n’écrit que ses écarts. Un client avec une seule entité ne voit jamais cet écran : ses réglages restent à plat.', 'A setting is decided once at group level. Each country or brand only writes its differences. A customer with a single entity never sees this screen: settings stay flat.')}</p></div></div>
        <div className="gtree">
          {row(L('Groupe Orféo', 'Orféo group'), L(`${HEADCOUNT.groupe} personnes`, `${HEADCOUNT.groupe} people`), 0, <span className="gtag grp">{L(`Score ${scoreGroup(g)} %`, `Score ${scoreGroup(g)}%`)}</span>)}
          {row('France', L(`${HEADCOUNT.FR} personnes`, `${HEADCOUNT.FR} people`), 1, ec('FR'))}
          {row('Orféo SAS', 'Lyon, Paris, Nantes', 2)}
          {row(L('Royaume-Uni', 'United Kingdom'), L(`${HEADCOUNT.UK} personnes`, `${HEADCOUNT.UK} people`), 1, ec('UK'))}
          {row('Orféo UK Ltd', L('Londres', 'London'), 2)}
        </div>
        <p className="faint" style={{ margin: 0 }}>{L('Pour ajouter un pays ou une entité, dis-le à Orla : « Crée Orféo GmbH à Berlin, rattachée au groupe ». Elle hérite de tout, puis tu n’écris que ce qui diffère.', 'To add a country or entity, tell Orla: “Create Orféo GmbH in Berlin under the group”. It inherits everything, then you only write what differs.')}</p>
      </div>
      <div className="card col">
        <div className="card-h"><div><h3>{L('Marques, un axe transverse', 'Brands, a cross-cutting axis')}</h3><p className="faint" style={{ margin: 0 }}>{L('Une marque peut couvrir plusieurs pays. Elle porte l’image (logo, couleurs, signature, vocabulaire), le pays porte le droit.', 'A brand can span several countries. It carries the image (logo, colours, signature, vocabulary), the country carries the law.')}</p></div><button className="btn sm ghost" onClick={() => act.go('parametrage', 'groupe/marques')}>{L('Gérer les marques', 'Manage brands')}</button></div>
        {g.brands.map(b => { const p = paletteById(b.palette); return (
          <div key={b.id} className="gbrand-r"><span className="gbrand-ic" style={{ background: p.light.accent }} aria-hidden="true">{b.name[0]}</span>
            <span><b>{b.name}</b><small className="faint">{b.depts.length ? L(`${b.depts.join(', ')} · France et Royaume-Uni · ${HEADCOUNT.tramo} personnes`, `${b.depts.join(', ')} · France and United Kingdom · ${HEADCOUNT.tramo} people`) : L('Toutes les autres équipes', 'All other teams')}</small></span>
            {b.id !== 'orfeo' && <span className="row" style={{ gap: 6 }}>{ec(b.id as Sub)}</span>}</div>
        ); })}
      </div>
      <div className="card col">
        <h3>{L('Ce qui peut varier, et par quoi', 'What can vary, and by what')}</h3>
        <p className="faint" style={{ margin: 0 }}>{L('Chaque réglage connaît ses axes naturels. Quand tu modifies un réglage, seuls les niveaux qui ont du sens sont proposés : une règle légale de congés ne dépend jamais de la marque.', 'Each setting knows its natural axes. When you change a setting, only the levels that make sense are offered: a legal leave rule never depends on the brand.')}</p>
        <div className="gaxes">{SETTINGS.map(d => <div key={d.id} className="gaxes-r"><span>{tx(d.label)}</span><small className="faint">{d.axes.length ? d.axes.map(a => tx(AXIS_L[a])).join(L(' et ', ' and ')) : L('identique partout', 'same everywhere')}</small></div>)}</div>
      </div>
      <Chips list={[['Quel est le score d’harmonisation ?', 'What is the harmonisation score?'], ['Compare la France et le Royaume-Uni', 'Compare France and the United Kingdom'], ['Pourquoi Ethan est relancé au bout de 7 jours ?', 'Why is Ethan reminded after 7 days?']]} />
    </div>
  );
}

function ValueInput({ d, value, onChange, disabled }: { d: SettingDef; value: Val; onChange: (v: Val) => void; disabled?: boolean }) {
  if (d.options) return <select className="input gval" value={String(value)} disabled={disabled} onChange={e => onChange(e.target.value)} aria-label={tx(d.label)}>{d.options.map(o => <option key={o[0]} value={o[0]}>{tx(o)}</option>)}</select>;
  if (typeof d.def === 'number') return <span className="row" style={{ gap: 6 }}><input className="input gval num" type="number" step={d.step ?? 1} value={Number(value)} disabled={disabled} onChange={e => onChange(Number(e.target.value))} aria-label={tx(d.label)} /><small className="faint">{d.unit ? tx(d.unit) : ''}</small></span>;
  return <input className="input gval" value={String(value)} disabled={disabled} onChange={e => onChange(e.target.value)} aria-label={tx(d.label)} />;
}

function Settings() {
  const { s, g, save, act } = useGroup();
  const [lvl, setLvl] = useState<Level>((s.pageArg ?? '').split('/')[2] as Level || 'groupe');
  const setVal = (d: SettingDef, v: Val) => {
    if (lvl === 'groupe') { save({ values: { ...g.values, [d.id]: v } }); return; }
    const c = canOverride(g, d.id, v);
    if (!c.ok) { act.toast(tx(c.why!)); return; }
    const cur = { ...(g.overrides[d.id] ?? {}) };
    if (v === groupVal(g, d.id)) delete cur[lvl]; else cur[lvl] = v;
    save({ overrides: { ...g.overrides, [d.id]: cur } });
  };
  const reset = (d: SettingDef) => { const cur = { ...(g.overrides[d.id] ?? {}) }; delete cur[lvl as Sub]; save({ overrides: { ...g.overrides, [d.id]: cur } }); act.toast(L(`${tx(d.label)} : ${tx(LEVEL_L[lvl])} revient à la valeur du groupe`, `${tx(d.label)}: ${tx(LEVEL_L[lvl])} goes back to the group value`)); };
  const lock = (d: SettingDef, mode: 'none' | 'full' | 'margin') => {
    const locks = { ...g.locks };
    if (mode === 'none') delete locks[d.id]; else locks[d.id] = mode === 'margin' ? { margin: d.step ? 1 : 2 } : {};
    save({ locks });
  };
  const fams = [...new Set(SETTINGS.map(d => tx(d.fam)))];
  return (
    <div className="col" data-testid="grp-settings">
      <div className="card col">
        <div className="card-h"><div><h3>{L('Réglages hérités', 'Inherited settings')}</h3><p className="faint" style={{ margin: 0 }}>{L('Choisis le niveau que tu modifies. Les badges disent d’où vient chaque valeur.', 'Choose the level you are editing. Badges show where each value comes from.')}</p></div></div>
        <div className="seg gseg" role="group" aria-label={L('Niveau modifié', 'Level edited')}>{LEVELS.map(l => <button key={l} className={lvl === l ? 'on' : ''} onClick={() => setLvl(l)} data-lvl={l}>{tx(LEVEL_L[l])}</button>)}</div>
        <p className="faint" style={{ margin: 0 }}>{lvl === 'groupe' ? L(`Tu modifies la valeur de tout le groupe (${HEADCOUNT.groupe} personnes). Tu peux aussi verrouiller un réglage, en entier ou avec une marge locale.`, `You are editing the value for the whole group (${HEADCOUNT.groupe} people). You can also lock a setting, fully or with a local margin.`) : L(`Tu modifies ${tx(LEVEL_L[lvl])} (${HEADCOUNT[lvl]} personnes). Une valeur égale à celle du groupe redevient héritée.`, `You are editing ${tx(LEVEL_L[lvl])} (${HEADCOUNT[lvl]} people). A value equal to the group’s becomes inherited again.`)}</p>
      </div>
      {fams.map(f => (
        <div key={f} className="card col gfam">
          <h4>{f}</h4>
          {SETTINGS.filter(d => tx(d.fam) === f).map(d => {
            const ok = allowed(d, lvl);
            const lk = g.locks[d.id];
            const val = lvl === 'groupe' ? groupVal(g, d.id) : (overrideAt(g, d.id, lvl) ?? groupVal(g, d.id));
            const mod = lvl !== 'groupe' && overrideAt(g, d.id, lvl) !== undefined && overrideAt(g, d.id, lvl) !== groupVal(g, d.id);
            const fullLock = lvl !== 'groupe' && lk && lk.margin === undefined;
            return (
              <div key={d.id} className={'gset' + (mod ? ' mod' : '')} data-set={d.id}>
                <div className="gset-h"><b>{tx(d.label)}</b><StateTag d={d} lvl={lvl} g={g} /></div>
                <div className="gset-b">
                  <ValueInput d={d} value={val} onChange={v => setVal(d, v)} disabled={!ok || !!fullLock} />
                  {mod && <small className="faint">{L(`Groupe : ${fmtVal(d, groupVal(g, d.id))}`, `Group: ${fmtVal(d, groupVal(g, d.id))}`)}</small>}
                  {mod && <button className="btn sm ghost" onClick={() => reset(d)} data-testid="g-reset">{L('Revenir à l’héritage', 'Back to inherited')}</button>}
                  {lvl === 'groupe' && <select className="input glock" value={lk ? (lk.margin !== undefined ? 'margin' : 'full') : 'none'} onChange={e => lock(d, e.target.value as 'none')} aria-label={L(`Verrou de ${tx(d.label)}`, `Lock for ${tx(d.label)}`)}>
                    <option value="none">{L('Modifiable localement', 'Editable locally')}</option>
                    <option value="full">{L('Verrouillé', 'Locked')}</option>
                    {typeof d.def === 'number' && <option value="margin">{L(`Verrouillé avec une marge de ${d.step ? '1 point' : '2'}`, `Locked with a margin of ${d.step ? '1 point' : '2'}`)}</option>}
                  </select>}
                </div>
                {lvl === 'UK' && d.legal && <small className="faint">{tx(d.legal)}</small>}
              </div>
            );
          })}
        </div>
      ))}
      <Chips list={[['Au Royaume-Uni, la relance des validations passe à 5 jours', 'In the United Kingdom, set the approval reminder to 5 days'], ['Verrouille le budget de la revue salariale avec une marge de 0,5 point', 'Lock the salary review budget with a margin of 0.5 point'], ['Aligne le Royaume-Uni sur le groupe', 'Align the United Kingdom with the group']]} />
    </div>
  );
}

function Ring({ v }: { v: number }) {
  const c = 2 * Math.PI * 31;
  return <svg width="84" height="84" viewBox="0 0 76 76" role="img" aria-label={`${v} %`}><circle cx="38" cy="38" r="31" fill="none" stroke="var(--line)" strokeWidth="9" /><circle cx="38" cy="38" r="31" fill="none" stroke="var(--accent)" strokeWidth="9" strokeDasharray={`${(c * v) / 100} ${c}`} transform="rotate(-90 38 38)" strokeLinecap="round" /><text x="38" y="44" textAnchor="middle" fontSize="16" fontWeight="700" fill="currentColor">{v} %</text></svg>;
}

function Harmony() {
  const { s, g, save, act } = useGroup();
  const [a, setA] = useState<Sub>('FR'); const [b, setB] = useState<Sub>('UK');
  const [who, setWho] = useState('ethan');
  const diffs = compare(g, a, b);
  const align = (id: string, lvl: Sub) => { const cur = { ...(g.overrides[id] ?? {}) }; delete cur[lvl]; save({ overrides: { ...g.overrides, [id]: cur } }); act.toast(L('Aligné sur le groupe', 'Aligned with the group')); };
  const drift = gaps(g).filter(x => !x.legal && !x.margin);
  const people = orgPeople(s).filter(p => p.location).sort((x, y) => x.name.localeCompare(y.name));
  const subs: Sub[] = ['FR', 'UK', 'tramo'];
  return (
    <div className="col" data-testid="grp-harmony">
      <div className="card col">
        <div className="card-h"><h3>{L('Score d’harmonisation', 'Harmonisation score')}</h3></div>
        <div className="row gscore"><Ring v={scoreGroup(g)} /><div><b>{L('Groupe Orféo', 'Orféo group')}</b><p className="faint" style={{ margin: 0 }}>{L(`${SETTINGS.length} réglages pilotés, ${gaps(g).length} écarts dont ${drift.length} à examiner. Les écarts imposés par la loi et ceux dans la marge laissée par le groupe ne font pas baisser le score.`, `${SETTINGS.length} managed settings, ${gaps(g).length} gaps, ${drift.length} to review. Gaps required by law and those within the group’s margin do not lower the score.`)}</p></div></div>
        {subs.map(l => <div key={l} className="gbar-r"><span>{tx(LEVEL_L[l])}</span><span className="gbar"><i style={{ width: `${scoreAt(g, l)}%` }} className={scoreAt(g, l) < 80 ? 'low' : ''} /></span><b>{scoreAt(g, l)} %</b></div>)}
        {!!drift.length && <div className="orla-note"><b>Orla</b> {L(`${drift.length} écart${drift.length > 1 ? 's' : ''} sans raison légale : `, `${drift.length} gap${drift.length > 1 ? 's' : ''} with no legal reason: `)}{drift.map(x => `${tx(SETTINGS.find(d => d.id === x.id)!.label)} (${tx(LEVEL_L[x.level])})`).join(', ')}.</div>}
      </div>
      <div className="card col">
        <div className="card-h"><h3>{L('Radar des écarts', 'Gap radar')}</h3></div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <select className="input" style={{ width: 'auto' }} value={a} onChange={e => setA(e.target.value as Sub)} aria-label={L('Premier niveau', 'First level')}>{subs.map(l => <option key={l} value={l}>{tx(LEVEL_L[l])}</option>)}</select>
          <span className="faint">{L('face à', 'versus')}</span>
          <select className="input" style={{ width: 'auto' }} value={b} onChange={e => setB(e.target.value as Sub)} aria-label={L('Second niveau', 'Second level')}>{subs.map(l => <option key={l} value={l}>{tx(LEVEL_L[l])}</option>)}</select>
        </div>
        <p className="faint" style={{ margin: 0 }}>{L(`Seulement les différences : ${diffs.length} sur ${SETTINGS.length} réglages.`, `Only the differences: ${diffs.length} of ${SETTINGS.length} settings.`)}</p>
        {diffs.map(x => (
          <div key={x.d.id} className="gdiff" data-diff={x.d.id}>
            <b>{tx(x.d.label)}</b>
            <div className="gdiff-v"><span>{tx(LEVEL_L[a])} : {fmtVal(x.d, x.va)}</span><span>{tx(LEVEL_L[b])} : {fmtVal(x.d, x.vb)}</span></div>
            {x.keep ? <small className="faint">{L('À garder : ', 'Keep: ')}{tx(x.why!)}</small> : (
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                {[a, b].filter(l => overrideAt(g, x.d.id, l) !== undefined).map(l => <button key={l} className="btn sm primary" onClick={() => align(x.d.id, l)} data-testid="g-align">{L(`Aligner ${tx(LEVEL_L[l])} sur le groupe`, `Align ${tx(LEVEL_L[l])} with the group`)}</button>)}
              </div>
            )}
          </div>
        ))}
        {!diffs.length && <p className="faint">{L('Aucune différence entre ces deux niveaux.', 'No difference between these two levels.')}</p>}
      </div>
      <div className="card col">
        <div className="card-h"><div><h3>{L('Quelle règle pour qui ?', 'Which rule for whom?')}</h3><p className="faint" style={{ margin: 0 }}>{L('Choisis une personne : Orla remonte la chaîne d’héritage de chaque réglage, du groupe jusqu’à elle.', 'Pick a person: Orla walks up the inheritance chain of each setting, from the group down to them.')}</p></div></div>
        <select className="input" value={who} onChange={e => setWho(e.target.value)} aria-label={L('Personne', 'Person')} data-testid="g-who">{people.map(p => <option key={p.id} value={p.id}>{p.name} · {p.dept} · {p.location}</option>)}</select>
        <div className="gchain">
          {SETTINGS.map(d => { const c = chainFor(s, d.id, who); const last = c.steps[c.steps.length - 1]; return (
            <div key={d.id} className="gchain-r"><span>{tx(d.label)}</span><b>{fmtVal(d, c.value)}</b><small className="faint">{last.state === 'modifie' ? L(`vient de ${tx(LEVEL_L[last.level])}`, `from ${tx(LEVEL_L[last.level])}`) : c.steps.some(x => x.state === 'modifie') ? L(`vient de ${tx(LEVEL_L[[...c.steps].reverse().find(x => x.state === 'modifie')!.level])}`, `from ${tx(LEVEL_L[[...c.steps].reverse().find(x => x.state === 'modifie')!.level])}`) : L('hérité du groupe', 'inherited from the group')}</small></div>
          ); })}
        </div>
        <button className="btn sm ghost" onClick={() => act.go('profil', who)}>{L('Ouvrir son dossier', 'Open their file')}</button>
      </div>
    </div>
  );
}

function Templates() {
  const { g, save, act } = useGroup();
  const [open, setOpen] = useState<string | null>(null);
  const [chg, setChg] = useState('');
  const publish = (id: string) => {
    const t = g.templates.find(x => x.id === id)!; const c = chg.trim();
    if (!c) { act.toast(L('Décris ce qui change dans cette version', 'Describe what changes in this version')); return; }
    const kept = t.decl.filter(x => x.status !== 'ajour');
    save({ templates: g.templates.map(x => x.id !== id ? x : { ...x, version: x.version + 1, last: [c, c], decl: x.decl.map(d => d.status === 'ajour' ? d : { ...d, status: 'conflit' as const }) }) });
    act.toast(L(`${tx(t.label)} v${t.version + 1} publiée : ${t.decl.length - kept.length} déclinaison${t.decl.length - kept.length > 1 ? 's' : ''} à jour${kept.length ? `, ${kept.length} version${kept.length > 1 ? 's' : ''} locale${kept.length > 1 ? 's' : ''} gardée${kept.length > 1 ? 's' : ''} et prévenue${kept.length > 1 ? 's' : ''}` : ''}`, `${tx(t.label)} v${t.version + 1} published: ${t.decl.length - kept.length} variant${t.decl.length - kept.length > 1 ? 's' : ''} updated${kept.length ? `, ${kept.length} local version${kept.length > 1 ? 's' : ''} kept and notified` : ''}`));
    setChg(''); setOpen(null);
  };
  const st: Record<string, T2> = { ajour: ['à jour', 'up to date'], local: ['version locale', 'local version'], conflit: ['à revoir', 'to review'] };
  return (
    <div className="col" data-testid="grp-templates">
      <p className="muted" style={{ margin: 0 }}>{L('Le groupe publie les modèles, chaque pays ou marque les décline. Une nouvelle version descend partout où personne n’a rien changé ; une version locale est gardée et son responsable est prévenu.', 'The group publishes templates, each country or brand adapts them. A new version flows down wherever nothing was changed; a local version is kept and its owner is notified.')}</p>
      {g.templates.map(t => (
        <div key={t.id} className="card col" data-tpl={t.id}>
          <div className="card-h"><div><h3>{tx(t.label)}</h3><small className="faint">{tx(t.kind)} · v{t.version}{t.last ? L(` · dernier changement : ${t.last[0]}`, ` · last change: ${t.last[0]}`) : ''}</small></div><button className="btn sm ghost" onClick={() => setOpen(open === t.id ? null : t.id)}>{L('Nouvelle version', 'New version')}</button></div>
          {t.decl.map(d => <div key={d.level} className="gtree-r"><span>{tx(LEVEL_L[d.level])}{d.local && <small className="faint"> · {tx(d.local)}</small>}</span><span className={'gtag ' + (d.status === 'ajour' ? 'inh' : d.status === 'local' ? 'mod' : 'warn')}>{tx(st[d.status])}</span></div>)}
          {open === t.id && <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><input className="input" style={{ flex: 1, minWidth: 200 }} value={chg} onChange={e => setChg(e.target.value)} placeholder={L('Ce qui change, par exemple : question sur la RSE', 'What changes, for example: question on CSR')} data-testid="tpl-chg" /><button className="btn sm primary" onClick={() => publish(t.id)} data-testid="tpl-pub">{L(`Publier la v${t.version + 1}`, `Publish v${t.version + 1}`)}</button></div>}
        </div>
      ))}
      <Chips list={[['Ajoute une question sur la RSE dans la revue annuelle', 'Add a question on CSR to the annual review']]} />
    </div>
  );
}

function Notifs() {
  const { g, save, act } = useGroup();
  const [lvl, setLvl] = useState<'groupe' | 'FR' | 'UK'>('groupe');
  const set = (id: string, p: Partial<typeof g.notifs[number]>) => save({ notifs: g.notifs.map(n => n.id === id ? { ...n, ...p } : n) });
  const setText = (id: string, v: string) => { const n = g.notifs.find(x => x.id === id)!; if (lvl === 'groupe') set(id, { text: v }); else set(id, { byCountry: { ...(n.byCountry ?? {}), [lvl]: v } }); };
  return (
    <div className="col" data-testid="grp-notifs">
      <div className="card col">
        <div className="card-h"><div><h3>{L('Catalogue des notifications', 'Notification catalogue')}</h3><p className="faint" style={{ margin: 0 }}>{L('Une notification se définit au groupe. Orla la traduit dans toutes les langues du client, puis l’Admin HRIS d’un pays peut retoucher son texte. Chaque collaborateur choisit seulement, module par module, s’il reçoit les notifications.', 'A notification is defined at group level. Orla translates it into all the customer’s languages, then a country HRIS admin can adjust its text. Each employee only chooses, module by module, whether to receive notifications.')}</p></div></div>
        <div className="seg gseg" role="group" aria-label={L('Niveau', 'Level')}>{(['groupe', 'FR', 'UK'] as const).map(l => <button key={l} className={lvl === l ? 'on' : ''} onClick={() => setLvl(l)}>{tx(LEVEL_L[l])}</button>)}</div>
      </div>
      {g.notifs.map(n => {
        const local = lvl !== 'groupe' ? n.byCountry?.[lvl] : undefined;
        return (
          <div key={n.id} className="card col" data-notif={n.id}>
            <div className="card-h"><div><h4 style={{ margin: 0 }}>{tx(n.label)}</h4><small className="faint">{tx(n.module)}</small></div>{lvl !== 'groupe' && (local ? <span className="gtag mod">{L('Modifié ici', 'Changed here')}</span> : <span className="gtag inh">{L('Hérité du groupe', 'Inherited from the group')}</span>)}</div>
            <div className="row" style={{ gap: 14, flexWrap: 'wrap' }}>
              {([['mail', 'Mail', 'Email'], ['push', 'Push', 'Push'], ['chat', 'Teams ou Slack', 'Teams or Slack']] as const).map(([k, fr, en]) => <label key={k} className="check"><input type="checkbox" checked={n[k]} disabled={lvl !== 'groupe'} onChange={e => set(n.id, { [k]: e.target.checked })} /><span>{L(fr, en)}</span></label>)}
            </div>
            <textarea className="input" rows={2} value={local ?? n.text} onChange={e => setText(n.id, e.target.value)} aria-label={L('Texte', 'Text')} />
            <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="pill accent">{L('Traduit par Orla : français, anglais, espagnol', 'Translated by Orla: French, English, Spanish')}</span>
              {local && <button className="btn sm ghost" onClick={() => { const bc = { ...(n.byCountry ?? {}) }; delete bc[lvl as 'FR']; set(n.id, { byCountry: bc }); act.toast(L('Texte du groupe rétabli', 'Group text restored')); }}>{L('Revenir au texte du groupe', 'Back to the group text')}</button>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Brands() {
  const { g, save, act } = useGroup();
  const [bid, setBid] = useState('tramo');
  const b = g.brands.find(x => x.id === bid)!;
  const p = paletteById(b.palette);
  const ratio = contrast(p.light.accent, '#ffffff');
  const setB = (patch: Partial<typeof b>) => save({ brands: g.brands.map(x => x.id === bid ? { ...x, ...patch } : x) });
  const sig = b.id === 'orfeo' ? groupVal(g, 'signature') : (overrideAt(g, 'signature', b.id as Sub) ?? groupVal(g, 'signature'));
  const setSig = (v: string) => { if (b.id === 'orfeo') save({ values: { ...g.values, signature: v } }); else save({ overrides: { ...g.overrides, signature: { ...(g.overrides.signature ?? {}), [b.id]: v } } }); };
  const word = (fr: string) => b.vocab[fr] || fr;
  return (
    <div className="col" data-testid="grp-brands">
      <div className="seg gseg" role="group" aria-label={L('Marque', 'Brand')}>{g.brands.map(x => <button key={x.id} className={bid === x.id ? 'on' : ''} onClick={() => setBid(x.id)}>{x.name}</button>)}</div>
      <div className="card col">
        <h3>{L('Identité', 'Identity')}</h3>
        <div className="pal-grid">{PALETTES.map(q => (
          <button key={q.id} className={'pal' + (b.palette === q.id ? ' on' : '')} aria-pressed={b.palette === q.id} onClick={() => { setB({ palette: q.id }); act.toast(L(`Palette ${q.label} appliquée à ${b.name}`, `${q.label} palette applied to ${b.name}`)); }}>
            <span className="pal-prev" aria-hidden="true"><i style={{ background: q.light.nav }} /><i style={{ background: q.light.accent }} /><i style={{ background: q.light.soft }} /></span><span><b>{q.label}</b></span>
          </button>
        ))}</div>
        <p className="faint" style={{ margin: 0 }}>{L(`Contraste du texte blanc sur la couleur principale : ${ratio.toFixed(1).replace('.', ',')} pour 1, `, `White text contrast on the main colour: ${ratio.toFixed(1)} to 1, `)}<b className={ratio >= 4.5 ? 'gok' : 'gko'}>{ratio >= 4.5 ? L('conforme AA', 'AA compliant') : L('insuffisant, Orla propose une teinte plus foncée', 'too low, Orla suggests a darker shade')}</b></p>
        <label className="col" style={{ gap: 4 }}><b>{L('Signature du mail de bienvenue', 'Welcome email signature')}</b><input className="input" value={String(sig)} onChange={e => setSig(e.target.value)} data-testid="brand-sig" /></label>
        <small className="faint">{L('S’applique à l’application, aux mails, au site carrière et aux lettres d’offre, selon la marque de la position de chaque personne.', 'Applies to the app, emails, careers site and offer letters, based on the brand of each person’s position.')}</small>
      </div>
      <div className="card col">
        <h3>{L('Vocabulaire', 'Vocabulary')}</h3>
        <p className="faint" style={{ margin: 0 }}>{L('Renomme les termes du produit pour cette marque. Les écrans, les mails et Orla, à l’écrit comme à la voix, parlent la langue de la maison.', 'Rename product terms for this brand. Screens, emails and Orla, in writing and by voice, speak the house language.')}</p>
        {VOCAB_TERMS.map(t => (
          <div key={t[0]} className="gvocab"><span>{tx(t)}</span><input className="input" value={b.vocab[t[0]] ?? ''} placeholder={L('inchangé', 'unchanged')} onChange={e => { const v = { ...b.vocab }; if (e.target.value) v[t[0]] = e.target.value; else delete v[t[0]]; setB({ vocab: v }); }} aria-label={L(`Terme pour ${t[0]}`, `Term for ${t[1]}`)} /></div>
        ))}
      </div>
      <div className="card col">
        <h3>{L('Aperçu', 'Preview')}</h3>
        <div className="gprev" style={{ ['--pa' as string]: p.light.accent, ['--pn' as string]: p.light.nav, ['--ps' as string]: p.light.soft }}>
          <div className="gprev-h"><span className="gbrand-ic" style={{ background: p.light.accent }}>{b.name[0]}</span>{b.name}</div>
          <div className="gprev-b">
            <b>{L('Bonjour Sonia', 'Hello Sonia')}</b>
            <span>{L(`3 ${word('Collaborateur').toLowerCase()}s attendent ta validation.`, `3 ${(b.vocab['Collaborateur'] || 'employee').toLowerCase()}s are waiting for your approval.`)}</span>
            <span>{L(`Ton ${word('Entretien annuel').toLowerCase()} est prévu le 14 mars.`, `Your ${(b.vocab['Entretien annuel'] || 'annual review').toLowerCase()} is planned on 14 March.`)}</span>
            <small className="faint">{String(sig)}</small>
          </div>
        </div>
      </div>
      <Chips list={[['Chez Tramo, le mail de bienvenue est signé par Claire Moreau, directrice de Tramo', 'At Tramo, the welcome email is signed by Claire Moreau, head of Tramo'], ['Chez Tramo, manager devient chef d’équipe', 'At Tramo, manager becomes team lead']]} />
    </div>
  );
}

function Doc() {
  const { s, g, save, act } = useGroup();
  const txt = docText(s);
  const copy = async () => { try { await navigator.clipboard.writeText(txt); act.toast(L('Documentation copiée', 'Documentation copied')); } catch { act.toast(L('Copie impossible ici : sélectionne le texte', 'Copy not available here: select the text')); } };
  return (
    <div className="col" data-testid="grp-doc">
      <div className="card col">
        <div className="card-h"><div><h3>{L('Documentation de votre paramétrage', 'Documentation of your settings')}</h3><p className="faint" style={{ margin: 0 }}>{L(`Écrite par Orla à partir du paramétrage réel, toujours à jour${g.docAt ? `, générée le ${g.docAt}` : ''}. Utile pour un auditeur, un intégrateur ou une nouvelle Admin HRIS.`, `Written by Orla from the actual settings, always up to date${g.docAt ? `, generated on ${g.docAt}` : ''}. Useful for an auditor, an integrator or a new HRIS admin.`)}</p></div></div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><button className="btn sm primary" onClick={copy}>{L('Copier', 'Copy')}</button><button className="btn sm ghost" onClick={() => { save({ docAt: s.today }); act.toast(L('Documentation régénérée', 'Documentation regenerated')); }}>{L('Régénérer', 'Regenerate')}</button></div>
        <pre className="gdoc" data-testid="g-doc">{txt}</pre>
      </div>
      <Chips list={[['Où je règle les rappels de validation ?', 'Where do I set approval reminders?'], ['Génère la documentation du paramétrage', 'Generate the settings documentation']]} />
    </div>
  );
}
