// Objectifs d'équipe en cascade, visibilité publique ou privée, objectifs d'entreprise à la demande et organigramme des objectifs.
import React, { useEffect, useState } from 'react';
import { useStore, State, ROLE_PERSON } from './store';
import { Avatar, Modal } from './ui';
import { fmtDate } from './util';
import { Mini, inOrg } from './team';
import { orgPeople, isHR } from './OrgChart';
import { entityOf } from './brand';
import { TeamObj, Vis, Obj, rootGoal, canSeeObj, SCOPE_L } from './objectives';
import { LANG } from './i18n';

type Goal = { id: string; title: string; scope?: 'global' | 'FR' | 'UK' };
export const viewerOf = (s: State) => ROLE_PERSON[s.role];
export const cascadeCfg = (s: State) => s.config.objCascade;
const mgrOf = (s: State, id: string) => orgPeople(s).find(p => p.id === id)?.managerId;
const nameOf = (s: State, id: string) => orgPeople(s).find(p => p.id === id)?.name ?? id;
export const myCountry = (s: State): 'FR' | 'UK' => (entityOf(s) === 'Orféo UK Ltd' ? 'UK' : 'FR');

/** Un objectif d'équipe privé reste visible du manager qui le porte, de son propre manager et de son équipe. */
export function seeTeamObj(s: State, t: TeamObj) {
  const me = viewerOf(s), cfg = cascadeCfg(s);
  if (me === t.owner || me === mgrOf(s, t.owner) || mgrOf(s, me) === t.owner) return true;
  if (isHR(s.role) && cfg.hrSeesPrivate) return true;
  return cfg.publicAllowed && t.vis === 'public';
}
/** Un objectif individuel privé n'est visible que de la personne et de son manager (et des RH si l'option est active). */
export const seeObj = (s: State, pid: string, o: Obj) => canSeeObj(o.vis, pid, mgrOf(s, pid), viewerOf(s), isHR(s.role), cascadeCfg(s));

/** Libellé d'un objectif parent : objectif d'équipe (avec son porteur) ou priorité de l'entreprise. */
export function parentLabel(s: State, id?: string): { title: string; who?: string } | null {
  if (!id) return null;
  const t = s.teamObjs.find(x => x.id === id);
  if (t) return { title: t.title, who: nameOf(s, t.owner) };
  const g = s.config.objLink.goals.find(x => x.id === id);
  return g ? { title: g.title, who: SCOPE_L[g.scope ?? 'global'] === 'Groupe' ? 'Orféo' : `Orféo ${SCOPE_L[g.scope ?? 'global']}` } : null;
}
/** Objectifs auxquels un objectif peut se rattacher : ceux de l'équipe du manager, puis les priorités de l'entreprise (pays et groupe). */
export function parentOptions(s: State, pid: string): { id: string; title: string; group: string }[] {
  const cfg = cascadeCfg(s), m = mgrOf(s, pid);
  const p = orgPeople(s).find(x => x.id === pid);
  const country = p?.location === 'Londres' ? 'UK' : 'FR';
  const team = cfg.on && m ? s.teamObjs.filter(t => t.owner === m && seeTeamObj(s, t)).map(t => ({ id: t.id, title: t.title, group: LANG === 'en' ? `${nameOf(s, m)}’s team goals` : `Objectifs d’équipe de ${nameOf(s, m)}` })) : [];
  const goals = s.config.objLink.on ? s.config.objLink.goals.filter(g => (g.scope ?? 'global') === 'global' || g.scope === country).map(g => ({ id: g.id, title: g.title, group: LANG === 'en' ? 'Orféo priorities' : 'Priorités d’Orféo' })) : [];
  return [...team, ...goals];
}

export function VisPill({ vis }: { vis?: Vis }) {
  const { s } = useStore();
  if (!cascadeCfg(s).publicAllowed) return null;
  return vis === 'public' ? <span className="pill vis-pub" title="Visible par toute l’entreprise">Public</span> : <span className="pill vis-priv" title="Visible par la personne et son manager">🔒 Privé</span>;
}

export function ParentChip({ id }: { id?: string }) {
  const { s } = useStore();
  const l = parentLabel(s, id);
  if (!l) return null;
  return <span className="goal-chip" title={l.who}>↗ {l.title}{l.who ? <small className="faint">{` · ${l.who}`}</small> : null}</span>;
}

/** Moyenne d'avancement des objectifs d'équipe qui remontent jusqu'à une priorité. */
export function goalRollup(s: State, gid: string) {
  const team = s.teamObjs.filter(t => rootGoal(t.parent, s.teamObjs) === gid);
  const indiv = Object.values(s.objectives).flat().filter(o => o.active && rootGoal(o.parent, s.teamObjs) === gid);
  const base = team.length ? team : indiv;
  const prog = base.length ? Math.round(base.reduce((a, x) => a + x.progress, 0) / base.length) : null;
  return { team: team.length, indiv: indiv.length, prog };
}

/** Objectifs d'entreprise : masqués par défaut, affichés sur demande (bouton ou Vela), pour le pays de la personne ou le groupe. */
export function CompanyGoals() {
  const { s } = useStore();
  const country = myCountry(s);
  const [open, setOpen] = useState(false);
  const [sc, setSc] = useState<'pays' | 'global'>('pays');
  useEffect(() => { const h = (e: Event) => { setOpen(true); setSc((e as CustomEvent).detail === 'global' ? 'global' : 'pays'); }; window.addEventListener('vela-goals', h); return () => window.removeEventListener('vela-goals', h); }, []);
  const goals = (s.config.objLink.goals as Goal[]).filter(g => (sc === 'global' ? (g.scope ?? 'global') === 'global' : g.scope === country));
  if (!open) return <button className="btn sm cg-btn" onClick={() => setOpen(true)} data-testid="cg-open">◎ Voir les objectifs d’entreprise</button>;
  return (
    <section className="card cg" data-testid="company-goals">
      <div className="card-h" style={{ flexWrap: 'wrap', gap: 8 }}>
        <h3>Objectifs d’entreprise</h3>
        <span className="row" style={{ gap: 8 }}>
          <div className="seg" role="group" aria-label="Périmètre" style={{ marginTop: 0 }}>
            <button className={sc === 'pays' ? 'on' : ''} onClick={() => setSc('pays')}>{`Mon pays : ${SCOPE_L[country]}`}</button>
            <button className={sc === 'global' ? 'on' : ''} onClick={() => setSc('global')}>Globaux</button>
          </div>
          <button className="btn ghost sm" onClick={() => setOpen(false)}>Masquer</button>
        </span>
      </div>
      <div className="col" style={{ gap: 10 }}>
        {goals.map(g => { const r = goalRollup(s, g.id); return (
          <div key={g.id} className="goal-row" data-goal={g.id}>
            <span><b>{g.title}</b><small className="faint">{r.team || r.indiv ? `${r.team} objectifs d’équipe · ${r.indiv} objectifs individuels` : 'Aucun objectif relié pour le moment'}</small></span>
            <div className="pbar"><span style={{ width: (r.prog ?? 0) + '%' }} /></div>
            <b className="num">{r.prog === null ? '·' : `${r.prog} %`}</b>
          </div>); })}
        {!goals.length && <p className="faint">Aucun objectif d’entreprise pour ce périmètre.</p>}
      </div>
    </section>
  );
}

/** Création et modification d'un objectif d'équipe. */
function TeamObjEditor({ owner, t, onClose }: { owner: string; t?: TeamObj; onClose: () => void }) {
  const { s, act } = useStore();
  const cfg = cascadeCfg(s);
  const opts = parentOptions(s, owner);
  const [title, setTitle] = useState(t?.title ?? '');
  const [parent, setParent] = useState(t?.parent ?? opts[0]?.id ?? '');
  const [due, setDue] = useState(t?.due ?? '2027-12-31');
  const [vis, setVis] = useState<Vis>(t?.vis ?? (cfg.publicAllowed ? cfg.defaultVis : 'prive'));
  const groups = [...new Set(opts.map(o => o.group))];
  const save = () => {
    const patch = { title: title.trim(), parent: parent || undefined, due, vis };
    if (t) act.updateTeamObj(t.id, patch); else act.addTeamObj(owner, { ...patch, progress: 0 });
    act.toast(t ? 'Objectif d’équipe modifié' : 'Objectif d’équipe ajouté'); onClose();
  };
  return (
    <Modal title={t ? 'Modifier l’objectif d’équipe' : 'Nouvel objectif d’équipe'} sub={`Porté par ${nameOf(s, owner)}. Les objectifs de l’équipe peuvent s’y rattacher.`} onClose={onClose}
      footer={<>{t && <button className="btn ghost" onClick={() => { act.removeTeamObj(t.id); act.toast('Objectif d’équipe supprimé'); onClose(); }}>Supprimer</button>}<button className="btn ghost" onClick={onClose}>Annuler</button><button className="btn primary" disabled={!title.trim()} onClick={save}>{t ? 'Enregistrer' : 'Ajouter'}</button></>}>
      <div className="col" style={{ gap: 12 }}>
        <label className="fld"><span>Intitulé</span><textarea className="input" rows={2} value={title} onChange={e => setTitle(e.target.value)} placeholder="Ex. Livrer la planification multi-dépôts avant fin mars 2027" /></label>
        {cfg.on && <label className="fld"><span>Contribue à</span>
          <select className="input" value={parent} onChange={e => setParent(e.target.value)} data-testid="team-parent">
            <option value="">Aucun objectif parent</option>
            {groups.map(g => <optgroup key={g} label={g}>{opts.filter(o => o.group === g).map(o => <option key={o.id} value={o.id}>{o.title}</option>)}</optgroup>)}
          </select></label>}
        <div className="ob-grid">
          <label className="fld"><span>Échéance</span><input className="input" type="date" value={due} onChange={e => setDue(e.target.value)} /></label>
          {cfg.publicAllowed && <label className="fld"><span>Visibilité</span><select className="input" value={vis} onChange={e => setVis(e.target.value as Vis)}><option value="public">Public : toute l’entreprise</option><option value="prive">Privé : le manager, son manager et l’équipe</option></select></label>}
        </div>
      </div>
    </Modal>
  );
}

/** Objectifs d'équipe d'un manager, avec ceux de son propre manager pour la cascade (et ceux de sa ligne). */
export function TeamGoals({ owner, line }: { owner: string; line?: boolean }) {
  const { s, act } = useStore();
  const cfg = cascadeCfg(s);
  const [edit, setEdit] = useState<TeamObj | 'new' | null>(null);
  const [showUp, setShowUp] = useState(false);
  if (!cfg.on) return null;
  const mine = s.teamObjs.filter(t => t.owner === owner);
  const up = mgrOf(s, owner);
  const upObjs = up ? s.teamObjs.filter(t => t.owner === up && seeTeamObj(s, t)) : [];
  const subs = line ? orgPeople(s).filter(p => inOrg(p, s.today) && p.id !== owner && chainHas(s, p.id, owner) && s.teamObjs.some(t => t.owner === p.id)) : [];
  const contrib = (id: string) => Object.entries(s.objectives).reduce((a, [, l]) => a + l.filter(o => o.active && o.parent === id).length, 0) + s.teamObjs.filter(x => x.parent === id).length;
  const row = (t: TeamObj, editable: boolean) => (
    <div key={t.id} className="tg-row" data-tobj={t.id}>
      <div className="tg-h"><b>{t.title}</b><VisPill vis={t.vis} /></div>
      <div className="tg-meta"><ParentChip id={t.parent} /><small className="faint">{`Échéance ${fmtDate(t.due, { short: true })} · ${contrib(t.id)} objectifs rattachés`}</small></div>
      <div className="ob-gauge">
        <input type="range" min={0} max={100} step={5} value={t.progress} disabled={!editable} onChange={e => act.updateTeamObj(t.id, { progress: Number(e.target.value) })} aria-label={'Progression de ' + t.title} style={{ ['--v' as string]: t.progress + '%' }} />
        <b className="num">{t.progress} %</b>
      </div>
      {editable && <div className="ob-act">
        <button className="btn sm ghost" onClick={() => setEdit(t)}>✎ Modifier</button>
        {cfg.publicAllowed && <button className="btn sm ghost" onClick={() => { act.updateTeamObj(t.id, { vis: t.vis === 'public' ? 'prive' : 'public' }); act.toast(t.vis === 'public' ? 'Objectif rendu privé' : 'Objectif rendu public'); }}>{t.vis === 'public' ? 'Rendre privé' : 'Rendre public'}</button>}
      </div>}
    </div>
  );
  return (
    <section className="card tg" data-testid="team-goals">
      <div className="card-h" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div><h3>Objectifs de l’équipe</h3><p className="faint" style={{ margin: 0 }}>{up ? `Rattache-les aux objectifs de ${nameOf(s, up)} : les objectifs de ton équipe peuvent ensuite s’y rattacher à leur tour.` : 'Rattache-les aux priorités d’Orféo.'}</p></div>
        <button className="btn sm primary" onClick={() => setEdit('new')}>+ Objectif d’équipe</button>
      </div>
      <div className="col" style={{ gap: 0 }}>{mine.map(t => row(t, true))}{!mine.length && <p className="faint">Aucun objectif d’équipe pour le moment.</p>}</div>
      {upObjs.length > 0 && <div className="tg-up">
        <button className="link sm" onClick={() => setShowUp(!showUp)} aria-expanded={showUp}>{showUp ? `▴ Objectifs de ${nameOf(s, up!)}` : `▾ Objectifs de ${nameOf(s, up!)} (${upObjs.length})`}</button>
        {showUp && <div className="col" style={{ gap: 0 }}>{upObjs.map(t => row(t, false))}</div>}
      </div>}
      {subs.map(p => <div key={p.id} className="tg-sub"><h4 className="row" style={{ gap: 8 }}><Avatar name={p.name} hue={p.hue} size="sm" />{`Objectifs de l’équipe de ${p.name}`}</h4>{s.teamObjs.filter(t => t.owner === p.id && seeTeamObj(s, t)).map(t => row(t, false))}</div>)}
      {edit && <TeamObjEditor owner={owner} t={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} />}
    </section>
  );
}
function chainHas(s: State, id: string, anc: string) { for (let i = 0, m = mgrOf(s, id); m && i < 10; i++) { if (m === anc) return true; m = mgrOf(s, m); } return false; }

/** Organigramme des objectifs : chaque manager avec ses objectifs d'équipe et leur rattachement. Un clic sur un objectif montre sa cascade. */
export function ObjOrgTree({ root = 'thomas' }: { root?: string }) {
  const { s } = useStore();
  const [sel, setSel] = useState<string | null>(null);
  const people = orgPeople(s).filter(p => inOrg(p, s.today));
  const has = (id: string): boolean => s.teamObjs.some(t => t.owner === id) || people.some(p => p.managerId === id && has(p.id));
  const kids = (id: string) => people.filter(p => p.managerId === id && has(p.id));
  // Cascade de l'objectif choisi : ses parents et tout ce qui s'y rattache.
  const chain = new Set<string>();
  if (sel) {
    for (let i = 0, id: string | undefined = sel; id && i < 10; i++) { chain.add(id); id = s.teamObjs.find(t => t.id === id)?.parent; }
    const down = (id: string) => s.teamObjs.filter(t => t.parent === id).forEach(t => { chain.add(t.id); down(t.id); });
    down(sel);
  }
  const indiv = (tid: string) => Object.entries(s.objectives).reduce((a, [pid, l]) => a + l.filter(o => o.active && o.parent === tid && seeObj(s, pid, o)).length, 0);
  const Node = ({ p, depth }: { p: Mini; depth: number }) => {
    const all = s.teamObjs.filter(t => t.owner === p.id);
    const vis = all.filter(t => seeTeamObj(s, t));
    const ks = kids(p.id);
    return (
      <div className={'ot-node d' + Math.min(depth, 2)} data-owner={p.id}>
        <div className="ot-card">
          <div className="ot-h"><Avatar name={p.name} hue={p.hue} size="sm" pid={p.id} /><span><b>{p.name}</b><small className="faint">{p.title}</small></span></div>
          <ul className="ot-l">{vis.map(t => {
            const pl = parentLabel(s, t.parent); const n = indiv(t.id);
            return (
              <li key={t.id} className={sel ? (chain.has(t.id) ? 'on' : 'dim') : ''}>
                <button className="ot-t" onClick={() => setSel(sel === t.id ? null : t.id)} aria-pressed={sel === t.id}>
                  <span className="row" style={{ gap: 6, justifyContent: 'space-between', flexWrap: 'nowrap' }}><span>{t.title}</span><b className="num">{t.progress} %</b></span>
                  <span className="pbar"><span style={{ width: t.progress + '%' }} /></span>
                  {pl && <small className="faint">↗ {pl.title}</small>}
                  {n > 0 && <small className="faint">{n === 1 ? '1 objectif individuel y contribue' : `${n} objectifs individuels y contribuent`}</small>}
                </button>
                {t.vis === 'prive' && cascadeCfg(s).publicAllowed && <span className="ot-lock" title="Privé">🔒</span>}
              </li>);
          })}</ul>
          {all.length > vis.length && <small className="faint">{all.length - vis.length === 1 ? '🔒 1 objectif privé' : `🔒 ${all.length - vis.length} objectifs privés`}</small>}
          {!all.length && <small className="faint">Pas d’objectif d’équipe</small>}
        </div>
        {ks.length > 0 && <div className={'ot-kids' + (depth === 0 ? ' top' : '')}>{ks.map(k => <Node key={k.id} p={k} depth={depth + 1} />)}</div>}
      </div>
    );
  };
  const r = people.find(p => p.id === root);
  if (!r) return null;
  return (
    <div className="ot" data-testid="obj-org">
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <p className="faint" style={{ margin: 0 }}>{sel ? 'Cascade de l’objectif choisi : ce qu’il sert et ce qui s’y rattache. Touche-le à nouveau pour tout revoir.' : 'Chaque manager et les objectifs de son équipe, avec l’objectif qu’ils servent. Touche un objectif pour voir sa cascade.'}</p>
        <CompanyGoals />
      </div>
      <Node p={r} depth={0} />
    </div>
  );
}

/** Objectifs publics affichés sur le profil public, si l'administration l'autorise. */
export function PublicGoals({ p }: { p: Mini }) {
  const { s } = useStore();
  const cfg = cascadeCfg(s);
  if (!cfg.publicAllowed || !cfg.onProfile) return null;
  const ind = (s.objectives[p.id] ?? []).filter(o => o.active && o.vis === 'public');
  const team = s.teamObjs.filter(t => t.owner === p.id && t.vis === 'public');
  return (
    <section className="card portlet" data-testid="pub-goals"><div className="portlet-h"><h3><span className="portlet-i" aria-hidden="true">◎</span>Objectifs publics</h3></div>
      <div className="portlet-b col" style={{ gap: 10 }}>
        {team.length > 0 && <div><h4>Objectifs de son équipe</h4>{team.map(t => <div key={t.id} className="pub-goal"><b>{t.title}</b><div className="pbar"><span style={{ width: t.progress + '%' }} /></div><small className="faint">{`${t.progress} % · échéance ${fmtDate(t.due, { short: true })}`}</small></div>)}</div>}
        {ind.length > 0 && <div>{team.length > 0 && <h4>Ses objectifs</h4>}{ind.map(o => <div key={o.id} className="pub-goal"><b>{o.title}</b><div className="pbar"><span style={{ width: o.progress + '%' }} /></div><small className="faint">{`${o.progress} % · échéance ${fmtDate(o.due, { short: true })}`}</small></div>)}</div>}
        {!team.length && !ind.length && <p className="faint" style={{ margin: 0 }}>{LANG === 'en' ? `${p.name.split(' ')[0]} has no public goal.` : `${p.name.split(' ')[0]} n’a pas d’objectif public.`}</p>}
      </div>
    </section>
  );
}
