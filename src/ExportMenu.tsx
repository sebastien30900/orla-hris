// Menu « trois points » des sections : exports Excel ou PowerPoint, aussi demandables à Orla à la voix.
import React, { useEffect, useRef, useState } from 'react';
import { useStore } from './store';
import { exportXlsx, Sheet } from './office';
import type { Mini } from './team';

export type MenuItem = { label: string; run: () => void | Promise<unknown> };

export function MoreMenu({ items, label = 'Plus d’actions' }: { items: MenuItem[]; label?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h);
  }, [open]);
  return (
    <div className="more-m" ref={ref}>
      <button type="button" className="icon-btn more-m-b" aria-label={label} aria-expanded={open} title={label} onClick={e => { e.stopPropagation(); setOpen(!open); }}>⋯</button>
      {open && <div className="more-m-l" role="menu">{items.map(i => <button key={i.label} role="menuitem" onClick={e => { e.stopPropagation(); setOpen(false); i.run(); }}>{i.label}</button>)}</div>}
    </div>
  );
}

/** Menu avec un export Excel de la section. */
export function ExportMenu({ file, sheets, extra = [] }: { file: string; sheets: () => Sheet[]; extra?: MenuItem[] }) {
  const { act } = useStore();
  return <MoreMenu items={[{ label: '⤓ Exporter en Excel', run: async () => { const ok = await exportXlsx(file, sheets()); if (ok) act.toast(`${file}.xlsx exporté`); } }, ...extra]} />;
}

/** Filtres d'organisation : département, site, ligne managériale (N-n). */
export type OrgF = { dept: string; site: string; mgr: string };
export const NO_F: OrgF = { dept: '', site: '', mgr: '' };
export function applyOrgF(people: Mini[], all: Mini[], f: OrgF) {
  const under = (id: string, m: string) => { let p = all.find(x => x.id === id); for (let i = 0; p && i < 12; i++) { if (p.managerId === m) return true; p = all.find(x => x.id === p!.managerId); } return false; };
  return people.filter(p => (!f.dept || p.dept === f.dept) && (!f.site || p.location === f.site) && (!f.mgr || p.id === f.mgr || under(p.id, f.mgr)));
}
export function OrgFilters({ people, all, f, set }: { people: Mini[]; all: Mini[]; f: OrgF; set: (f: OrgF) => void }) {
  const depts = Array.from(new Set(people.map(p => p.dept))).sort();
  const sites = Array.from(new Set(people.map(p => p.location))).sort();
  const mgrs = all.filter(m => people.some(p => p.managerId === m.id)).sort((a, b) => a.name.localeCompare(b.name));
  const on = f.dept || f.site || f.mgr;
  return (
    <div className="org-f" role="group" aria-label="Filtres d’organisation">
      <select className="input sm" value={f.dept} onChange={e => set({ ...f, dept: e.target.value })} aria-label="Département"><option value="">Tous les départements</option>{depts.map(d => <option key={d} value={d}>{d}</option>)}</select>
      <select className="input sm" value={f.site} onChange={e => set({ ...f, site: e.target.value })} aria-label="Site"><option value="">Tous les sites</option>{sites.map(d => <option key={d} value={d}>{d}</option>)}</select>
      <select className="input sm" value={f.mgr} onChange={e => set({ ...f, mgr: e.target.value })} aria-label="Équipe de"><option value="">Toutes les équipes</option>{mgrs.map(m => <option key={m.id} value={m.id}>Équipe de {m.name} (N-n)</option>)}</select>
      {on && <button className="link sm" onClick={() => set(NO_F)}>Effacer les filtres</button>}
    </div>
  );
}
