// Administration, version 15 : apparence par entité, types d'absence par pays, enquêtes et sources de formation.
import React, { useState } from 'react';
import { useStore } from '../store';
import { Field } from '../ui';
import { PALETTES, BACKGROUNDS, ENTITIES, brandOf, bgCss, EntityBrand } from '../brand';
import { AbsType, AbsCat, AbsValid, AbsAttach, CAT_L, VALID_L, ATTACH_L, THEMES } from '../catalog';

export function Appearance() {
  const { s, act } = useStore();
  const [ent, setEnt] = useState<string>(ENTITIES[0]);
  const b = brandOf(s, ent);
  const set = (p: Partial<EntityBrand>) => { act.setConfig({ brand: { ...s.config.brand, [ent]: { ...b, ...p } } }); };
  const upload = (f?: File) => {
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) { act.toast('Image trop lourde : 2 Mo maximum'); return; }
    const r = new FileReader();
    r.onload = () => { const img = new Image(); img.onload = () => { set({ img: String(r.result), bg: 'image' }); act.toast(img.width / img.height < 3 ? `Image importée (${img.width} × ${img.height}). Elle sera recadrée : le format idéal est 1920 × 480 px` : 'Image importée, visible sur l’accueil de toute l’entité'); }; img.src = String(r.result); };
    r.readAsDataURL(f);
  };
  const hero = bgCss(b);
  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="card col">
        <div className="card-h"><h3>Apparence par entité</h3><div className="seg" role="group" aria-label="Entité">{ENTITIES.map(e => <button key={e} className={ent === e ? 'on' : ''} onClick={() => setEnt(e)}>{e}</button>)}</div></div>
        <p className="muted">Chaque entité peut avoir ses couleurs et son image d’accueil. Les collaborateurs voient celles de leur entité, sur ordinateur et sur mobile. Tu peux aussi dire à Orla « passe Orféo UK en palette Forêt ».</p>
        <b>Palette de couleurs</b>
        <div className="pal-grid">{PALETTES.map(p => (
          <button key={p.id} className={'pal' + (b.palette === p.id ? ' on' : '')} onClick={() => { set({ palette: p.id }); act.toast(`Palette ${p.label} appliquée à ${ent}`); }} aria-pressed={b.palette === p.id}>
            <span className="pal-prev" aria-hidden="true"><i style={{ background: p.light.nav }} /><i style={{ background: p.light.accent }} /><i style={{ background: p.light.soft }} /></span>
            <span><b>{p.label}</b><small className="faint">{p.desc}</small></span>
          </button>
        ))}</div>
        <p className="faint">Les palettes sont pensées pour rester lisibles (contraste AA) en mode clair comme en mode sombre.</p>
      </div>
      <div className="card col">
        <h3>Image de fond de l’accueil</h3>
        <div className="bg-grid">
          {BACKGROUNDS.map(x => <button key={x.id} className={'bg-t' + (b.bg === x.id && !b.img ? ' on' : '')} style={x.css ? { background: x.css } : undefined} onClick={() => set({ bg: x.id, img: undefined })}><span>{x.label}</span></button>)}
          <label className={'bg-t up' + (b.img ? ' on' : '')} style={b.img ? { background: `url("${b.img}") center/cover` } : undefined}><span>{b.img ? 'Ton image' : '＋ Importer'}</span><input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e => upload(e.target.files?.[0])} /></label>
        </div>
        <p className="faint">Format conseillé : 1920 × 480 px (bandeau 4:1), JPG, PNG ou WebP, 2 Mo maximum. Garde le tiers gauche assez uni : le message d’accueil s’y affiche.</p>
        <b>Aperçu</b>
        <div className={'home-h' + (hero ? ' hero' : '')} style={hero ? { background: hero } : undefined}><div><div className="eyebrow">Aujourd’hui</div><h1>Bonjour Louis</h1></div></div>
      </div>
    </div>
  );
}

export function AbsenceTypes() {
  const { s, act } = useStore();
  const [c, setC] = useState<'FR' | 'UK'>('FR');
  const [nt, setNt] = useState<{ label: string; cat: AbsCat; validation: AbsValid; perEvent: number }>({ label: '', cat: 'evenement', validation: 'manager', perEvent: 1 });
  const list = s.config.absTypes.filter(t => t.country === c);
  const up = (id: string, p: Partial<AbsType>) => act.setConfig({ absTypes: s.config.absTypes.map(t => t.id === id ? { ...t, ...p } : t) });
  return (
    <div className="card col">
      <div className="card-h"><h3>Types d’absence</h3><div className="seg" role="group" aria-label="Pays">{(['FR', 'UK'] as const).map(k => <button key={k} className={c === k ? 'on' : ''} onClick={() => setC(k)}>{k === 'FR' ? 'France' : 'Royaume-Uni'}</button>)}</div></div>
      <p className="muted">Avec compteur (congés payés, RTT) ou à l’événement (mariage, déménagement). Pour chaque type : validation par le manager, ou simple information comme le télétravail, et pièce jointe aucune, facultative ou obligatoire.</p>
      <div className="scroll-x"><table className="t resp">
        <thead><tr><th>Type</th><th>Catégorie</th><th>Droit</th><th>Circuit</th><th>Demi-journée</th><th>Pièce jointe</th></tr></thead>
        <tbody>{list.map(t => (
          <tr key={t.id}>
            <td className="lead"><b>{t.label}</b>{t.note && <div className="faint">{t.note}</div>}</td>
            <td data-label="Catégorie">{CAT_L[t.cat]}</td>
            <td data-label="Droit" className="num">{t.cat === 'teletravail'
              ? <select className="input" value={t.maxPerWeek ?? 0} onChange={e => { const n = Number(e.target.value); up(t.id, { maxPerWeek: n || undefined }); act.toast(n ? `Télétravail limité à ${n} j par semaine` : 'Télétravail sans limite par semaine'); }} aria-label={`Plafond pour ${t.label}`}>{[0, 1, 2, 3, 4].map(n => <option key={n} value={n}>{n ? `Au plus ${n} j par semaine` : 'Sans limite'}</option>)}</select>
              : t.perYear ? `${t.perYear} j par an` : t.perEvent ? `${t.perEvent} j par événement` : 'n/a'}</td>
            <td data-label="Circuit"><select className="input" value={t.validation} onChange={e => { up(t.id, { validation: e.target.value as AbsValid }); act.toast(`${t.label} : ${VALID_L[e.target.value as AbsValid].toLowerCase()}`); }} aria-label={`Circuit pour ${t.label}`}>{(Object.keys(VALID_L) as AbsValid[]).map(v => <option key={v} value={v}>{VALID_L[v]}</option>)}</select></td>
            <td data-label="Demi-journée"><input type="checkbox" checked={t.half} onChange={e => up(t.id, { half: e.target.checked })} aria-label={`Demi-journée pour ${t.label}`} /></td>
            <td data-label="Pièce jointe"><select className="input" value={t.attach} onChange={e => { const a = e.target.value as AbsAttach; up(t.id, { attach: a }); act.toast(`Pièce jointe ${ATTACH_L[a].toLowerCase()} pour ${t.label}`); }} aria-label={`Pièce jointe pour ${t.label}`}>{(Object.keys(ATTACH_L) as AbsAttach[]).map(a => <option key={a} value={a}>{ATTACH_L[a]}</option>)}</select></td>
          </tr>
        ))}</tbody>
      </table></div>
      <b>Ajouter un type</b>
      <div className="ce-ses">
        <input className="input" value={nt.label} onChange={e => setNt({ ...nt, label: e.target.value })} placeholder="Ex. Don du sang" aria-label="Libellé" />
        <select className="input" value={nt.cat} onChange={e => setNt({ ...nt, cat: e.target.value as AbsCat })} aria-label="Catégorie">{(Object.keys(CAT_L) as AbsCat[]).map(k => <option key={k} value={k}>{CAT_L[k]}</option>)}</select>
        <input className="input" type="number" min={0} value={nt.perEvent} onChange={e => setNt({ ...nt, perEvent: Number(e.target.value) })} aria-label="Jours" />
        <select className="input" value={nt.validation} onChange={e => setNt({ ...nt, validation: e.target.value as AbsValid })} aria-label="Circuit">{(Object.keys(VALID_L) as AbsValid[]).map(v => <option key={v} value={v}>{VALID_L[v]}</option>)}</select>
        <button className="btn sm" disabled={!nt.label} onClick={() => { act.setConfig({ absTypes: [...s.config.absTypes, { id: 'x' + Date.now(), country: c, label: nt.label, cat: nt.cat, perEvent: nt.perEvent || undefined, validation: nt.validation, half: false, attach: 'non' }] }); act.toast(`Type « ${nt.label} » ajouté pour ${c === 'FR' ? 'la France' : 'le Royaume-Uni'}`); setNt({ ...nt, label: '' }); }}>Ajouter</button>
      </div>
    </div>
  );
}

export function TrainingSurveys() {
  const { s, act } = useStore();
  const c = s.config;
  const [nq, setNq] = useState('');
  const [which, setWhich] = useState<'surveyHot' | 'surveyCold' | 'surveyColdMgr'>('surveyHot');
  const Block = ({ k, title, sub }: { k: 'surveyHot' | 'surveyCold' | 'surveyColdMgr'; title: string; sub: string }) => (
    <div className="col" style={{ gap: 6 }}>
      <b>{title}</b><small className="faint">{sub}</small>
      {c[k].map((q, i) => <div key={q} className="adm-row"><span>{q}</span><button className="btn ghost sm" onClick={() => act.setConfig({ [k]: c[k].filter((_, j) => j !== i) } as never)} aria-label="Retirer la question">✕</button></div>)}
    </div>
  );
  return (
    <div className="card col">
      <h3>Enquêtes de satisfaction</h3>
      <p className="muted">Envoyées automatiquement après chaque formation qui les active. Les réponses alimentent la note affichée dans le catalogue et le reporting formation.</p>
      <div className="grid2">
        <Field label="Enquête à chaud, jours après la formation"><input className="input" type="number" min={0} value={c.surveyHotDays} onChange={e => act.setConfig({ surveyHotDays: Number(e.target.value) })} /></Field>
        <Field label="Enquête à froid, mois après la formation"><input className="input" type="number" min={1} value={c.surveyColdMonths} onChange={e => act.setConfig({ surveyColdMonths: Number(e.target.value) })} /></Field>
      </div>
      <Block k="surveyHot" title="À chaud, au collaborateur" sub="Note de 1 à 5 pour chaque question" />
      <Block k="surveyCold" title="À froid, au collaborateur" sub="Mesure de l’usage sur le terrain" />
      <Block k="surveyColdMgr" title="À froid, au manager" sub="Mesure de l’efficacité observée" />
      <div className="row">
        <select className="input" style={{ width: 220 }} value={which} onChange={e => setWhich(e.target.value as typeof which)} aria-label="Enquête"><option value="surveyHot">À chaud, collaborateur</option><option value="surveyCold">À froid, collaborateur</option><option value="surveyColdMgr">À froid, manager</option></select>
        <input className="input" style={{ flex: 1, minWidth: 160 }} value={nq} onChange={e => setNq(e.target.value)} placeholder="Nouvelle question" aria-label="Nouvelle question" />
        <button className="btn sm" disabled={!nq} onClick={() => { act.setConfig({ [which]: [...c[which], nq] } as never); setNq(''); }}>Ajouter</button>
      </div>
    </div>
  );
}

export function TrainingSources() {
  return (
    <div className="card col">
      <h3>Catalogue et contenus</h3>
      <div className="adm-row"><span>LinkedIn Learning</span><span className="pill good">Connecté, progression synchronisée chaque nuit</span></div>
      <div className="adm-row"><span>Packages SCORM</span><b>SCORM 1.2 et 2004, 500 Mo maximum</b></div>
      <div className="adm-row"><span>Vidéos</span><b>MP4 hébergées dans Orla, sous-titres générés</b></div>
      <div className="adm-row"><span>Thèmes du catalogue</span><b>{THEMES.join(', ')}</b></div>
      <div className="adm-row"><span>Rôle Admin learning</span><b>Inès Haddad, en plus de son rôle HRBP</b></div>
      <p className="faint">Le rôle Admin learning crée, publie et anime les formations. Il se donne dans Rôles et accès.</p>
    </div>
  );
}
