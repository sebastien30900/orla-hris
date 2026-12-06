// Organigramme unique de l'application : arbre classique sur ordinateur, liste indentée sur mobile.
import React, { useEffect, useRef, useState } from 'react';
import { useStore, State } from './store';
import { leilaOf } from './journey';
import { Avatar } from './ui';
import { fmtDate, diffDays } from './util';
import { ALL, Mini, STATIC_VACANCY, inOrg } from './team';

export type Vacancy = { id: string; code: string; title: string; grade: string; managerId: string; location: string; since: string; status?: string };

export function journehMini(s: State): Mini | null {
  const o = s.onboarding;
  if (!o?.employeeId) return null;
  const L = leilaOf(s);
  if (L.status === 'alumni') return null;
  return { id: 'journeh', name: 'Leïla Karimi', title: L.title, dept: L.dept, location: L.location, hue: 12, managerId: L.managerId, hireDate: L.start, exitDate: L.lastDay };
}

/** Organisation courante : données de base + réorganisations faites pendant la démo. */
export function orgPeople(s: State): Mini[] {
  const j = journehMini(s);
  return [...ALL, ...s.org.added, ...(j ? [j] : [])].filter(p => !s.org.removed.includes(p.id))
    .map(p => ({ ...p, managerId: s.org.moves[p.id] ?? p.managerId, title: s.org.titles[p.id] ?? p.title, dept: s.org.depts[p.id] ?? p.dept }));
}
/** Managers successifs d'une personne, pour déplier l'organigramme jusqu'à elle. */
export function ancestors(s: State, id?: string) {
  const ppl = orgPeople(s); const out: string[] = []; let p = ppl.find(x => x.id === id);
  for (let i = 0; p?.managerId && i < 10; i++) { out.push(p.managerId); p = ppl.find(x => x.id === p!.managerId); }
  return out;
}
export const isHR = (r: string) => r === 'rh' || r === 'drh' || r === 'hrbp';

export function vacanciesOf(s: State): Vacancy[] {
  return [
    ...s.positions.filter(p => !p.holderId && p.status !== 'refusee' && p.status !== 'pourvue').map(p => ({ id: p.id, code: p.code, title: p.title, grade: p.grade, managerId: p.managerId, location: p.location, since: p.createdAt, status: p.status })),
    STATIC_VACANCY,
  ];
}

const DEPT_COL: Record<string, string> = { Direction: 'var(--ink)', Produit: 'var(--accent)', Tech: 'var(--info)', Sales: 'var(--signal)', Marketing: '#b0558a', 'Customer Success': 'var(--good)', RH: '#7a5bb0', IT: '#4f7f8f', 'Opérations': '#8a7a50' };

type Props = {
  root: string; all?: boolean; scope?: string[]; chain?: boolean; defaultOpen?: string[];
  onOpen: (id: string) => void; onVacant?: (v: Vacancy) => void; highlight?: string;
  /** Affiche une carte « + Créer une position » sous chaque équipe visible (manager, 6 déc. 2026). */
  onAdd?: (managerId: string) => void;
};

export function OrgChart({ root, all, scope, chain = true, defaultOpen = [], onOpen, onVacant, highlight, onAdd }: Props) {
  const { s } = useStore();
  const [open, setOpen] = useState<Set<string>>(new Set(defaultOpen));
  const wrap = useRef<HTMLDivElement>(null);
  // Centre l'arbre sur la racine à l'affichage et à chaque dépliage
  useEffect(() => { const el = wrap.current; if (el && el.scrollWidth > el.clientWidth) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2; }, [all, root]);
  const people = orgPeople(s).filter(p => inOrg(p, s.today));
  const find = (id?: string) => people.find(p => p.id === id);
  const hr = isHR(s.role);
  const vac = vacanciesOf(s);
  const kidsOf = (id: string) => {
    let k = people.filter(p => p.managerId === id);
    if (id === root && scope) k = k.filter(p => scope.includes(p.id));
    return k;
  };
  const vacOf = (id: string) => (id === root && scope ? [] : vac.filter(v => v.managerId === id));
  const size = (id: string): number => kidsOf(id).length + vacOf(id).length;
  const toggle = (id: string) => { const n = new Set(open); n.has(id) ? n.delete(id) : n.add(id); setOpen(n); };

  const chainUp: Mini[] = [];
  if (chain) { let m = find(find(root)?.managerId); while (m) { chainUp.unshift(m); m = find(m.managerId); } }

  const Card = ({ p, isRoot }: { p: Mini; isRoot?: boolean }) => {
    const n = size(p.id), isOpen = isRoot || all || open.has(p.id);
    const arriving = p.hireDate && p.hireDate > s.today;
    const leaving = p.exitDate && p.exitDate >= s.today;
    const away = p.away && p.away.from <= s.today && p.away.to >= s.today ? p.away : null;
    return (
      <div className={'oc-card' + (arriving ? ' arriving' : '') + (isRoot ? ' root' : '') + (highlight === p.id ? ' hl' : '')} style={{ ['--stripe' as string]: DEPT_COL[p.dept] ?? 'var(--accent)' }}>
        {arriving && <span className="oc-ribbon">Arrive le {fmtDate(p.hireDate!, { short: true, year: false })}</span>}
        <button className="oc-main" onClick={() => onOpen(p.id)}>
          <span className="oc-av"><Avatar name={p.name} hue={p.hue} size="md" />{hr && (s.leaders.includes(p.id) || s.hipo.includes(p.id)) && <span className="oc-key" title="Personne clé (visible uniquement par les RH)" aria-label="Personne clé">◆</span>}</span>
          <span className="oc-txt"><b>{p.name}</b><span>{p.title}</span><small>⌖ {p.location}</small></span>
        </button>
        {(arriving || leaving || away || (hr && (s.leaders.includes(p.id) || s.hipo.includes(p.id)))) && (
          <div className="oc-tags">
            {hr && s.leaders.includes(p.id) && <span className="pill accent" title="Visible uniquement par les RH">Leadership</span>}
            {hr && s.hipo.includes(p.id) && <span className="pill hipo" title="Visible uniquement par les RH">★ High potential</span>}
            {arriving && <span className="pill good">J-{diffDays(p.hireDate!, s.today)} · préboarding</span>}
            {leaving && <span className="pill bad">Départ le {fmtDate(p.exitDate!, { short: true, year: false })}</span>}
            {away && <span className="pill info">{away.label}</span>}
          </div>
        )}
        {n > 0 && !isRoot && !all && <button className="oc-tog" onClick={() => toggle(p.id)} aria-expanded={isOpen}>{n} {isOpen ? '▴' : '▾'}</button>}
        {n > 0 && (isRoot || all) && <span className="oc-tog static">{n}</span>}
      </div>
    );
  };

  const VacCard = ({ v }: { v: Vacancy }) => (
    <div className={'oc-card vacant' + (highlight === v.id ? ' hl' : '')}>
      <button className="oc-main" onClick={() => onVacant?.(v)}>
        <span className="avatar md vac-ico" aria-hidden="true">+</span>
        <span className="oc-txt"><b>{String(v.status ?? '').startsWith('validation') ? 'Position en validation' : 'Poste vacant'}</b><span>{v.title} · {v.grade}</span><small>{v.code} · ouvert le {fmtDate(v.since, { short: true, year: false })}</small></span>
      </button>
    </div>
  );

  const AddCard = ({ id }: { id: string }) => onAdd ? (
    <div className="oc-card oc-add">
      <button className="oc-main" onClick={() => onAdd(id)} data-testid={'oc-add-' + id} aria-label={`Créer une position dans l’équipe de ${find(id)?.name ?? ''}`}>
        <span className="avatar md vac-ico" aria-hidden="true">＋</span>
        <span className="oc-txt"><b>Créer une position</b><span>{`Dans l’équipe de ${find(id)?.name.split(' ')[0] ?? ''}`}</span><small>Avec Orla, en quelques questions</small></span>
      </button>
    </div>
  ) : null;

  // Racine et premier niveau à l'horizontale, niveaux suivants empilés (lecture compacte façon organigramme RH)
  const Stack = ({ id, nested }: { id: string; nested?: boolean }) => (
    <div className={'oc-stack' + (nested ? ' nested' : '')}>
      {kidsOf(id).map(k => { const open2 = all || open.has(k.id); return (
        <div key={k.id} className="oc-si"><Card p={k} />{open2 && size(k.id) > 0 && <Stack id={k.id} nested />}</div>
      ); })}
      {vacOf(id).map(v => <div key={v.id} className="oc-si"><VacCard v={v} /></div>)}
      {onAdd && <div className="oc-si"><AddCard id={id} /></div>}
    </div>
  );
  const Branch = ({ p, depth }: { p: Mini; depth: number }) => {
    const n = kidsOf(p.id).length + vacOf(p.id).length;
    const isOpen = depth === 0 || all || open.has(p.id);
    return (
      <div className="oc-node">
        <Card p={p} isRoot={depth === 0} />
        {isOpen && n > 0 && (depth >= 1
          ? <Stack id={p.id} />
          : <div className="oc-kids">{kidsOf(p.id).map(k => <div key={k.id} className="oc-br"><Branch p={k} depth={depth + 1} /></div>)}{vacOf(p.id).map(v => <div key={v.id} className="oc-br"><div className="oc-node"><VacCard v={v} /></div></div>)}{onAdd && <div className="oc-br"><div className="oc-node"><AddCard id={p.id} /></div></div>}</div>)}
      </div>
    );
  };

  const r = find(root);
  if (!r) return null;
  return (
    <div className="scroll-x oc-wrap" ref={wrap}>
      <div className="oc">
        {chainUp.map(m => (
          <div key={m.id} className="oc-up">
            <button className="oc-mini" onClick={() => onOpen(m.id)}><Avatar name={m.name} hue={m.hue} size="sm" /><span><b>{m.name}</b> · {m.title}</span></button>
          </div>
        ))}
        <Branch p={r} depth={0} />
      </div>
    </div>
  );
}

export const OrgLegend = () => (
  <div className="legend" style={{ marginTop: 10 }}><span><span className="sw round" style={{ background: 'var(--good)' }} />Arrivée prévue</span><span><span className="sw round" style={{ background: 'var(--signal)' }} />Poste vacant</span><span><span className="sw round" style={{ background: 'var(--bad)' }} />Départ annoncé</span></div>
);

/** Diapositives d'organigramme : une par manager, avec ses rattachements directs et ses postes à recruter. */
export function orgSlides(s: State, l: Mini[]) {
  const vac = vacanciesOf(s);
  return l.filter(m => l.some(p => p.managerId === m.id)).map(m => ({ title: `Équipe de ${m.name}`, head: { name: m.name, title: m.title }, reports: [...l.filter(p => p.managerId === m.id).map(p => ({ name: p.name, title: p.title })), ...vac.filter(v => v.managerId === m.id).map(v => ({ name: 'Poste à pourvoir', title: v.title, vacant: true }))] }));
}
