// Objectifs de l'équipe : at a glance cliquable, édition, jauge de progression, commentaires et feedback.
import { ExportMenu, OrgFilters, applyOrgF, NO_F, OrgF } from '../ExportMenu';
import React, { useState } from 'react';
import { useStore } from '../store';
import { Avatar, Modal } from '../ui';
import { fmtDate, diffDays } from '../util';
import { Mini } from '../team';
import { orgPeople } from '../OrgChart';
import { Obj, PERIODS, periodOf, suggestGoal, rootGoal, Vis } from '../objectives';
import { seeObj, VisPill, ParentChip, parentOptions, cascadeCfg } from '../teamGoals';
import { smartCheck } from '../forms';

const active = (l: Obj[] = []) => l.filter(o => o.active);
const stale = (l: Obj[], today: string) => active(l).some(o => diffDays(today, o.setAt) > 730);

export function ObjectivesBoard({ people: peopleIn, canEdit, title, filters }: { people: Mini[]; canEdit: boolean; title?: string; filters?: boolean }) {
  const { s, act } = useStore();
  const [of, setOf] = useState<OrgF>(NO_F);
  const people = filters ? applyOrgF(peopleIn, orgPeople(s), of) : peopleIn;
  const xrows = () => [{ name: 'Objectifs', rows: [['Collaborateur', 'Poste', 'Département', 'Site', 'Manager', 'Objectif', 'Poids %', 'Avancement %', 'Échéance', 'Période', 'Fixé le', 'Statut'], ...people.flatMap(p => (s.objectives[p.id] ?? []).map(o => [p.name, p.title, p.dept, p.location, orgPeople(s).find(m => m.id === p.managerId)?.name, o.title, o.weight, o.progress, o.due, periodOf(o).label, o.setAt, o.active ? 'Actif' : 'Clos']))] }];
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState<null | 'low' | 'high' | 'old'>(null);
  const [fb, setFb] = useState<null | { pid: string; oid: string }>(null);
  const objs = (id: string) => (s.objectives[id] ?? []).filter(o => seeObj(s, id, o));
  const hiddenOf = (id: string) => active(s.objectives[id] ?? []).filter(o => !seeObj(s, id, o)).length;
  const low = people.filter(p => active(objs(p.id)).length < 2);
  const high = people.filter(p => active(objs(p.id)).length > 6);
  const old = people.filter(p => stale(objs(p.id), s.today));
  const avg = people.reduce((x, p) => x + active(objs(p.id)).length, 0) / Math.max(1, people.length);
  const shown = filter === 'low' ? low : filter === 'high' ? high : filter === 'old' ? old : people;
  const focus = (id: string) => { setOpen(id); setTimeout(() => document.getElementById('ob-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); };

  const Faces = ({ list }: { list: Mini[] }) => (
    <div className="ob-faces">{list.slice(0, 8).map(p => <button key={p.id} className="ob-face" title={p.name} aria-label={'Objectifs de ' + p.name} onClick={e => { e.stopPropagation(); focus(p.id); }}><Avatar name={p.name} hue={p.hue} size="md" /></button>)}{list.length > 8 && <span className="faint">+{list.length - 8}</span>}{!list.length && <span className="faint">Personne</span>}</div>
  );

  return (
    <>
      {filters && <OrgFilters people={peopleIn} all={orgPeople(s)} f={of} set={setOf} />}
      <section className="card glance">
        <div className="card-h"><h3>En un coup d’œil{title ? ` · ${title}` : ''}</h3><span className="row" style={{ gap: 8 }}><span className="faint">{people.length} collaborateurs · objectifs actifs</span><ExportMenu file="orfeo_objectifs" sheets={xrows} /></span></div>
        <div className="ob-g">
          <button className={'ob-k' + (filter === null ? ' on' : '')} onClick={() => setFilter(null)}><b className="num">{avg.toFixed(1).replace('.', ',')}</b><span>Objectifs actifs en moyenne par collaborateur</span></button>
          <div className={'ob-k' + (filter === 'low' ? ' on' : '')} role="button" tabIndex={0} onClick={() => setFilter(filter === 'low' ? null : 'low')}><b className="num warn-t">{low.length}</b><span>Avec moins de 2 objectifs actifs</span><Faces list={low} /></div>
          <div className={'ob-k' + (filter === 'high' ? ' on' : '')} role="button" tabIndex={0} onClick={() => setFilter(filter === 'high' ? null : 'high')}><b className="num">{high.length}</b><span>Avec plus de 6 objectifs actifs</span><Faces list={high} /></div>
          <div className={'ob-k' + (filter === 'old' ? ' on' : '')} role="button" tabIndex={0} onClick={() => setFilter(filter === 'old' ? null : 'old')}><b className="num">{old.length}</b><span>Avec un objectif actif fixé il y a plus de 24 mois</span><Faces list={old} /></div>
        </div>
      </section>

      <GoalContribution people={people} />

      <section className="card">
        <div className="card-h"><h3>Objectifs par collaborateur</h3>{filter && <button className="link sm" onClick={() => setFilter(null)}>Voir tout le monde</button>}</div>
        <div className="ob-list">
          {shown.map(p => {
            const l = objs(p.id), a = active(l);
            const prog = a.length ? Math.round(a.reduce((x, o) => x + o.progress, 0) / a.length) : 0;
            const isOpen = open === p.id;
            return (
              <div key={p.id} id={'ob-' + p.id} className={'ob-p' + (isOpen ? ' open' : '')}>
                <button className="ob-ph" onClick={() => setOpen(isOpen ? null : p.id)} aria-expanded={isOpen}>
                  <Avatar name={p.name} hue={p.hue} size="sm" />
                  <span className="ob-pn"><b>{p.name}</b><small className="faint">{p.title}</small></span>
                  <span className="ob-pm">
                    {a.length < 2 && <span className="pill warn">Moins de 2</span>}{a.length > 6 && <span className="pill">Plus de 6</span>}{stale(l, s.today) && <span className="pill bad">Plus de 24 mois</span>}
                    <span className="faint num">{a.length} actif(s)</span>
                    <span className="ob-mini"><span style={{ width: prog + '%' }} /></span><span className="num">{prog} %</span>
                  </span>
                  <span aria-hidden="true">{isOpen ? '▴' : '▾'}</span>
                </button>
                {isOpen && (
                  <div className="ob-body">
                    {!a.length && !hiddenOf(p.id) && <p className="faint">Aucun objectif actif.</p>}
                    {hiddenOf(p.id) > 0 && <p className="faint ob-hidden">{`🔒 ${hiddenOf(p.id)} objectif${hiddenOf(p.id) > 1 ? 's' : ''} privé${hiddenOf(p.id) > 1 ? 's' : ''}, visible${hiddenOf(p.id) > 1 ? 's' : ''} par ${p.name.split(' ')[0]} et son manager`}</p>}
                    {a.map(o => <ObjRow key={o.id} pid={p.id} o={o} canEdit={canEdit} onFeedback={() => setFb({ pid: p.id, oid: o.id })} />)}
                    {canEdit && <AddObj pid={p.id} dept={p.dept} />}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
      {fb && <FeedbackModal people={orgPeople(s).filter(x => x.id !== fb.pid)} onClose={() => setFb(null)} onPick={who => { act.askFeedback(fb.pid, fb.oid, who); setFb(null); }} />}
    </>
  );
}

function ObjRow({ pid, o, canEdit, onFeedback }: { pid: string; o: Obj; canEdit: boolean; onFeedback: () => void }) {
  const { s, act } = useStore();
  const [edit, setEdit] = useState(false);
  const [c, setC] = useState('');
  const [showC, setShowC] = useState(false);
  const old = diffDays(s.today, o.setAt) > 730;
  const nameOf = (id: string) => orgPeople(s).find(x => x.id === id)?.name ?? id;
  return (
    <div className={'ob-o' + (old ? ' old' : '')}>
      <div className="ob-oh">
        <b>{o.title}</b>
        <VisPill vis={o.vis} />
        {(s.config.objLink?.on || cascadeCfg(s).on) && <GoalChip pid={pid} o={o} canEdit={canEdit} />}
        <span className="faint num">{periodOf(o).label} · poids {o.weight} % · échéance {fmtDate(o.due, { short: true })} · fixé le {fmtDate(o.setAt, { short: true })}</span>
      </div>
      <div className="ob-gauge">
        <input type="range" min={0} max={100} step={5} value={o.progress} disabled={!canEdit} onChange={e => act.updateObj(pid, o.id, { progress: Number(e.target.value) })} aria-label={'Progression de ' + o.title} style={{ ['--v' as string]: o.progress + '%' }} />
        <b className="num">{o.progress} %</b>
      </div>
      {(o.comments.length > 0 || o.feedback.length > 0) && (
        <ul className="ob-thread">
          {o.comments.map((x, i) => <li key={'c' + i}><span className="faint">{fmtDate(x.date, { short: true })} · {nameOf(x.who)} :</span> {x.text}</li>)}
          {o.feedback.map((x, i) => <li key={'f' + i}>{x.status === 'demande' ? <><span className="pill warn">Feedback demandé</span> à {nameOf(x.who)} le {fmtDate(x.date, { short: true })}</> : <><span className="pill good">Feedback</span> {nameOf(x.who)} : {x.text}</>}</li>)}
        </ul>
      )}
      {canEdit && (
        <div className="ob-act">
          <button className="btn sm ghost" onClick={() => setEdit(true)}>✎ Modifier</button>
          <button className="btn sm ghost" onClick={() => setShowC(!showC)}>Commenter</button>
          <button className="btn sm ghost" onClick={onFeedback}>Demander un feedback</button>
          {cascadeCfg(s).publicAllowed && <button className="btn sm ghost" onClick={() => { act.updateObj(pid, o.id, { vis: o.vis === 'public' ? 'prive' : 'public' }); act.toast(o.vis === 'public' ? 'Objectif rendu privé' : 'Objectif rendu public'); }}>{o.vis === 'public' ? 'Rendre privé' : 'Rendre public'}</button>}
          {old && <button className="btn sm ghost" onClick={() => { act.updateObj(pid, o.id, { active: false }); act.toast('Objectif clôturé'); }}>Clôturer</button>}
        </div>
      )}
      {edit && <ObjEditor pid={pid} o={o} onClose={() => setEdit(false)} />}
      {showC && (
        <form className="row" style={{ gap: 6, marginTop: 6 }} onSubmit={e => { e.preventDefault(); if (c.trim()) { act.commentObj(pid, o.id, c.trim()); setC(''); setShowC(false); } }}>
          <input className="input" style={{ flex: 1 }} value={c} onChange={e => setC(e.target.value)} placeholder="Ton commentaire" aria-label="Commentaire" />
          <button className="btn sm primary" disabled={!c.trim()}>Publier</button>
        </form>
      )}
    </div>
  );
}

function AddObj({ pid, dept }: { pid: string; dept: string }) {
  const { act } = useStore();
  const [open, setOpen] = useState<string | null>(null);
  const sugg = dept === 'Tech' ? ['Réduire le temps de revue de code à 24 h d’ici fin mars 2027', 'Passer la certification Kubernetes avant juin 2027'] : ['Mener 6 entretiens clients par mois jusqu’en juin 2027', 'Lancer la nouvelle offre avec 20 clients pilotes d’ici fin T2 2027'];
  return (
    <div className="ob-add">
      <button className="btn sm primary" onClick={() => setOpen('')}>+ Nouvel objectif</button>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 8 }}><span className="ai-chip">IA</span><span className="faint" style={{ fontSize: 12 }}>Suggestions de Vela :</span>{sugg.map(x => <button key={x} className="chip" onClick={() => setOpen(x)}>{x}</button>)}</div>
      {open !== null && <ObjEditor pid={pid} init={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

/** Création et modification d'un objectif : intitulé, période, échéance, poids, avec contrôle SMART à l'enregistrement. */
function ObjEditor({ pid, o, init = '', onClose }: { pid: string; o?: Obj; init?: string; onClose: () => void }) {
  const { s, act } = useStore();
  const others = (s.objectives[pid] ?? []).filter(x => x.active && x.id !== o?.id);
  const [t, setT] = useState(o?.title ?? init);
  const [period, setPeriod] = useState(o ? periodOf(o).id : 'S1-2027');
  const per = PERIODS.find(p => p.id === period)!;
  const [due, setDue] = useState(o?.due ?? per.end);
  const [weight, setWeight] = useState(o?.weight ?? Math.max(5, Math.min(100, 100 - others.filter(x => periodOf(x).id === period).reduce((a, x) => a + x.weight, 0))));
  const [alert, setAlert] = useState(false);
  const [help, setHelp] = useState(false);
  const cfg = cascadeCfg(s);
  const opts = parentOptions(s, pid);
  const linkOn = !!s.config.objLink?.on || (cfg.on && opts.length > 0);
  const [vis, setVis] = useState<Vis>(o?.vis ?? (cfg.publicAllowed ? cfg.defaultVis : 'prive'));
  const [parent, setParent] = useState<string | undefined>(o ? o.parent : suggestGoal(init));
  const [parentTouched, setParentTouched] = useState(!!o);
  const sugParent = suggestGoal(t);
  const curParent = parentTouched ? parent : sugParent ?? parent;
  const [h, setH] = useState({ res: '', kpi: '', cible: '' });
  const total = others.filter(x => periodOf(x).id === period).reduce((a, x) => a + x.weight, 0) + weight;
  const outOfPeriod = due < per.start || due > per.end;
  const sm = smartCheck(t + ' ' + (due ? 'avant ' + due.slice(0, 4) : ''));
  const words = t.trim().split(/\s+/).filter(Boolean).length;
  const checks: [string, boolean, string][] = [
    ['Spécifique', words >= 5, 'Un verbe d’action et un résultat précis, compréhensible sans contexte.'],
    ['Mesurable', !sm.miss.includes('un indicateur mesurable'), 'Un chiffre, un taux ou un indicateur pour savoir s’il est atteint.'],
    ['Atteignable', weight <= 60, 'Un objectif à plus de 60 % du poids mérite d’être découpé.'],
    ['Réaliste', total <= 100, 'Le total des poids de la période ne dépasse pas 100 %.'],
    ['Temporel', !!due && !outOfPeriod, 'Une échéance comprise dans la période d’évaluation.'],
  ];
  const ok = checks.every(c => c[1]);
  const f0 = smartCheck(t).fix; const fix = f0 ? f0.replace(/ d’ici fin juin 2027$/, '') : t;
  const save = (title = t) => {
    const patch = { title: title.trim(), due, weight, period, vis, ...(linkOn ? { parent: curParent } : {}) };
    if (o) act.updateObj(pid, o.id, patch); else act.addObj(pid, patch.title, patch);
    act.toast(o ? 'Objectif modifié' : 'Objectif ajouté'); onClose();
  };
  const built = h.res && h.kpi ? `${h.res.trim().replace(/\.$/, '')}, mesuré par ${h.kpi.trim()}${h.cible ? ' (cible : ' + h.cible.trim() + ')' : ''}, d’ici le ${fmtDate(due)}` : '';
  return (
    <Modal title={o ? 'Modifier l’objectif' : 'Nouvel objectif'} sub={`Évalué dans : ${per.review}`} onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Annuler</button><button className="btn primary" disabled={!t.trim() || !due} onClick={() => (ok ? save() : setAlert(true))}>{o ? 'Enregistrer' : 'Ajouter'}</button></>}>
      <div className="col" style={{ gap: 12 }}>
        <label className="fld"><span>Intitulé</span><textarea className="input" rows={3} value={t} onChange={e => setT(e.target.value)} placeholder="Ex. Augmenter de 15 % l’adoption du module de planification" /></label>
        <button type="button" className="link sm" style={{ alignSelf: 'flex-start' }} onClick={() => setHelp(!help)}>{help ? 'Masquer l’aide' : '✦ M’aider à formuler avec Vela'}</button>
        {help && (
          <div className="ob-help">
            <label className="fld"><span>Quel résultat attends-tu ?</span><input className="input" value={h.res} onChange={e => setH({ ...h, res: e.target.value })} placeholder="Ex. Augmenter l’adoption du module de planification" /></label>
            <label className="fld"><span>Comment le mesurer ?</span><input className="input" value={h.kpi} onChange={e => setH({ ...h, kpi: e.target.value })} placeholder="Ex. le taux de clients actifs chaque semaine" /></label>
            <label className="fld"><span>Quelle cible ?</span><input className="input" value={h.cible} onChange={e => setH({ ...h, cible: e.target.value })} placeholder="Ex. 60 %, contre 45 % aujourd’hui" /></label>
            {built && <button type="button" className="fm-alt" onClick={() => { setT(built); setHelp(false); }}><small className="faint">Proposition, touche pour l’utiliser</small>{built}</button>}
          </div>
        )}
        <div className="ob-grid">
          <label className="fld"><span>Période d’évaluation</span><select className="input" value={period} onChange={e => { const np = PERIODS.find(p => p.id === e.target.value)!; setPeriod(np.id); if (due < np.start || due > np.end) setDue(np.end); }}>{PERIODS.filter(p => p.end >= s.today || p.id === period).map(p => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
          <label className="fld"><span>Échéance</span><input className="input" type="date" value={due} min={per.start} max={per.end} onChange={e => setDue(e.target.value)} /></label>
          <label className="fld"><span>Poids : {weight} %</span><input type="range" min={5} max={100} step={5} value={weight} onChange={e => setWeight(Number(e.target.value))} aria-label="Poids" /></label>
        </div>
        {linkOn && <label className="fld"><span>{cfg.on ? 'Contribue à' : 'Contribue à la priorité d’Orféo'}</span>
          <select className="input" value={curParent ?? ''} onChange={e => { setParentTouched(true); setParent(e.target.value || undefined); }} data-testid="obj-parent"><option value="">{cfg.on ? 'Aucun objectif parent' : 'Aucune priorité'}</option>{[...new Set(opts.map(x => x.group))].map(g => <optgroup key={g} label={g}>{opts.filter(x => x.group === g).map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</optgroup>)}</select>
          {!parentTouched && sugParent && curParent === sugParent && <small className="faint"><span className="ai-chip">IA</span> Proposé par Vela d’après l’intitulé</small>}</label>}
        {cfg.publicAllowed && <label className="fld"><span>Visibilité</span><select className="input" value={vis} onChange={e => setVis(e.target.value as Vis)} data-testid="obj-vis"><option value="prive">Privé : la personne et son manager</option><option value="public">Public : toute l’entreprise</option></select></label>}
        <small className={'faint' + (total > 100 ? ' warn-t' : '')}>Total des poids sur la période : {total} %{total !== 100 ? (total > 100 ? ', au-dessus de 100 %' : ', il reste ' + (100 - total) + ' %') : ''}.</small>
        <ul className="smart-l" aria-label="Contrôle SMART">{checks.map(([k, v, d]) => <li key={k} className={v ? 'ok' : 'ko'}><span aria-hidden="true">{v ? '✓' : '!'}</span><span><b>{k}</b> <small className="faint">{d}</small></span></li>)}</ul>
      </div>
      {alert && (
        <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) setAlert(false); }}>
          <div className="modal smart-pop" role="alertdialog" aria-modal="true" aria-label="Objectif pas encore SMART">
            <div className="modal-b col" style={{ gap: 10 }}>
              <h3>Cet objectif n’est pas encore SMART</h3>
              <p className="faint">Un objectif bien fixé est Spécifique, Mesurable, Atteignable, Réaliste et Temporel : on sait exactement quoi faire, comment vérifier qu’il est atteint, et pour quand. C’est ce qui permettra de l’évaluer sans débat lors de la {per.review.toLowerCase()}.</p>
              <ul className="smart-l">{checks.filter(c => !c[1]).map(([k, , d]) => <li key={k} className="ko"><span aria-hidden="true">!</span><span><b>{k}</b> <small className="faint">{d}</small></span></li>)}</ul>
              {fix !== t && <button className="fm-alt" onClick={() => { setT(fix); setAlert(false); }}><small className="faint">Proposition de Vela, touche pour l’utiliser</small>{fix}</button>}
              <div className="row" style={{ gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                <button className="btn ghost" onClick={() => { setAlert(false); setHelp(true); }}>M’aider à formuler</button>
                <button className="btn" onClick={() => save()}>Enregistrer quand même</button>
                <button className="btn primary" onClick={() => setAlert(false)}>Corriger</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

function FeedbackModal({ people, onClose, onPick }: { people: Mini[]; onClose: () => void; onPick: (id: string) => void }) {
  const [q, setQ] = useState('');
  const list = people.filter(p => !q || p.name.toLowerCase().includes(q.toLowerCase())).slice(0, 12);
  return (
    <Modal title="Demander un feedback" sub="Choisis un contributeur, il recevra une demande courte liée à cet objectif." onClose={onClose}>
      <input className="input" value={q} onChange={e => setQ(e.target.value)} placeholder="Rechercher une personne" aria-label="Rechercher une personne" />
      <div className="col" style={{ gap: 4, marginTop: 8 }}>{list.map(p => <button key={p.id} className="person-l" onClick={() => onPick(p.id)}><Avatar name={p.name} hue={p.hue} size="sm" /><span><b>{p.name}</b><small>{p.title}</small></span></button>)}</div>
    </Modal>
  );
}

/** Pastille de la priorité d'entreprise à laquelle contribue l'objectif, avec proposition de Vela s'il n'est relié à rien. */
function GoalChip({ pid, o, canEdit }: { pid: string; o: Obj; canEdit: boolean }) {
  const { s, act } = useStore();
  if (o.parent && (o.parent.startsWith('t-') || s.config.objLink.goals.some(x => x.id === o.parent))) return <ParentChip id={o.parent} />;
  if (!s.config.objLink?.on) return null;
  const sug = s.config.objLink.goals.find(x => x.id === suggestGoal(o.title));
  return (
    <span className="row" style={{ gap: 6 }}>
      <span className="pill warn">Relié à aucune priorité</span>
      {canEdit && sug && <button className="link sm" onClick={() => { act.updateObj(pid, o.id, { parent: sug.id }); act.toast(`Objectif relié à « ${sug.title} »`); }}>Relier à « {sug.title} »</button>}
    </span>
  );
}

/** Contribution des objectifs du périmètre aux priorités de l'entreprise (option « objectifs reliés »). */
export function GoalContribution({ people, title = 'Contribution aux priorités d’Orféo' }: { people: Mini[]; title?: string }) {
  const { s, act } = useStore();
  if (!s.config.objLink?.on) return null;
  const objs = people.flatMap(p => active(s.objectives[p.id] ?? []).map(o => ({ p, o })));
  const root = (o: Obj) => rootGoal(o.parent, s.teamObjs);
  const unlinked = objs.filter(x => !root(x.o) || !s.config.objLink.goals.some(g => g.id === root(x.o)));
  const linkable = unlinked.filter(x => suggestGoal(x.o.title));
  const linkAll = () => { linkable.forEach(x => act.updateObj(x.p.id, x.o.id, { parent: suggestGoal(x.o.title) })); act.toast(`${linkable.length} objectif${linkable.length > 1 ? 's' : ''} relié${linkable.length > 1 ? 's' : ''} par Vela, chaque manager peut corriger`); };
  return (
    <section className="card goal-contrib" data-testid="goal-contrib">
      <div className="card-h"><h3>{title}</h3><span className="faint">{`${objs.length - unlinked.length} objectifs reliés sur ${objs.length}`}</span></div>
      <div className="col" style={{ gap: 10 }}>{s.config.objLink.goals.map(g => {
        const l = objs.filter(x => root(x.o) === g.id);
        const prog = l.length ? Math.round(l.reduce((a, x) => a + x.o.progress, 0) / l.length) : 0;
        const ppl = new Set(l.map(x => x.p.id)).size;
        return (
          <div key={g.id} className="goal-row">
            <span><b>{g.title}</b><small className="faint">{`${l.length} objectifs · ${ppl} personnes`}</small></span>
            <div className="pbar"><span style={{ width: prog + '%' }} /></div>
            <b className="num">{prog} %</b>
          </div>);
      })}</div>
      {unlinked.length > 0 && <div className="row" style={{ marginTop: 10, justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <span className="faint">{unlinked.length > 1 ? `${unlinked.length} objectifs reliés à aucune priorité.` : 'Un objectif relié à aucune priorité.'}</span>
        {linkable.length > 0 && <button className="btn sm" onClick={linkAll}><span className="ai-chip">IA</span>Relier avec Vela</button>}
      </div>}
    </section>
  );
}
