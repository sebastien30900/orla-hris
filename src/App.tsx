import React, { useState } from 'react';
import { useStore, ROLE_LABEL, schedule } from './store';
import { Role } from './data';
import { fmtDate, addDays } from './util';
import { Assistant } from './assistant';
import { Home } from './pages/Home';
import { Positions } from './pages/Positions';
import { Recruiting } from './pages/Recruiting';
import { OnboardingPage } from './pages/Onboarding';
import { EmployeePage } from './pages/Employee';
import { MyTeam } from './pages/MyTeam';
import { Portal } from './pages/Portal';
import { Outbox } from './pages/Outbox';
import { Settings } from './pages/Settings';
import { Access } from './pages/Access';
import { Soon } from './pages/Soon';
import { Reporting } from './pages/Reporting';
import { Benchmark } from './pages/Benchmark';

type NavItem = { id: string; label: string; ico: string; soon?: boolean; count?: number };

function navFor(role: Role, counts: Record<string, number>): { sec?: string; items: NavItem[] }[] {
  const soon = (id: string, label: string, ico: string): NavItem => ({ id: 'soon-' + id, label, ico, soon: true });
  if (role === 'journeh') return [{ items: [{ id: 'accueil', label: 'Accueil', ico: '⌂' }, { id: 'portail', label: 'Mon arrivée', ico: '➜', count: counts.journeh }, { id: 'mails', label: 'Mes messages', ico: '✉' }] }];
  if (role === 'manager') return [
    { items: [{ id: 'accueil', label: 'Accueil', ico: '⌂' }, { id: 'equipe', label: 'Mon équipe', ico: '◎', count: counts.manager }, { id: 'recrutement', label: 'Recrutements', ico: '◇' }, { id: 'reporting', label: 'Reporting de ma ligne', ico: '▤' }, { id: 'mails', label: 'Mes messages', ico: '✉' }] },
  ];
  if (role === 'recruteur') return [{ items: [{ id: 'accueil', label: 'Accueil', ico: '⌂' }, { id: 'recrutement', label: 'Mes recrutements', ico: '◇' }, { id: 'benchmark', label: 'Benchmark rému', ico: '€' }, { id: 'mails', label: "Boîte d'envoi", ico: '✉' }] }];
  if (role === 'ceo') return [{ items: [{ id: 'accueil', label: 'Accueil', ico: '⌂' }, { id: 'reporting', label: 'People dashboard', ico: '▤' }, { id: 'positions', label: 'Positions et organigramme', ico: '▦', count: counts.ceo }] }];
  const base: { sec?: string; items: NavItem[] }[] = [
    { items: [{ id: 'accueil', label: 'Accueil', ico: '⌂' }] },
    { sec: 'Core HR', items: [{ id: 'positions', label: 'Positions et organigramme', ico: '▦', count: role === 'drh' ? counts.drh : undefined }, { id: 'salarie', label: 'Salariés', ico: '◉' }, { id: 'onboarding', label: 'Onboarding', ico: '➜' }, soon('absences', 'Absences', '◷')] },
    { sec: 'Talent', items: [{ id: 'recrutement', label: 'Recrutement', ico: '◇' }, soon('formation', 'Formation', '✎'), soon('performance', 'Performance', '◬'), { id: 'benchmark', label: 'Benchmark rému', ico: '€' }, soon('remuneration', 'Revue de rémunération', '€'), soon('engagement', 'Engagement', '♡')] },
    { sec: 'Pilotage', items: [{ id: 'reporting', label: 'People dashboard', ico: '▤' }, { id: 'mails', label: "Boîte d'envoi", ico: '✉' }] },
    { sec: 'Administration', items: [{ id: 'parametrage', label: 'Paramétrage', ico: '⚙' }, { id: 'acces', label: 'Rôles et accès', ico: '⛨' }] },
  ];
  return base;
}

export function App() {
  const { s, act } = useStore();
  const [aiOpen, setAiOpen] = useState(() => typeof window !== 'undefined' && window.innerWidth > 1280);
  const [more, setMore] = useState(false);
  const pend = (st: string) => s.positions.filter(p => p.status === st).length;
  const counts = {
    drh: pend('validation_drh'), ceo: pend('validation_ceo'),
    manager: s.onboarding?.checklist.filter(c => !c.done).length || 0,
    journeh: s.onboarding ? [s.onboarding.sent.welcome && !s.onboarding.esigned, s.onboarding.sent.info && !s.onboarding.info].filter(Boolean).length : 0,
  };
  const nav = navFor(s.role, counts);
  const flat = nav.flatMap(g => g.items).filter(i => !i.soon);

  const moments: { d: string; label: string }[] = [{ d: '2026-12-03', label: '3 déc. : début de la démo' }, { d: '2026-12-10', label: '10 déc. : candidatures reçues' }];
  if (s.onboarding) for (const e of schedule(s)) moments.push({ d: e.date, label: `${fmtDate(e.date, { short: true })} : ${e.label.split(',')[0].split(':')[0]}` });
  const seen = new Set<string>();
  const uniq = moments.filter(m => (seen.has(m.d) ? false : (seen.add(m.d), true))).sort((a, b) => a.d.localeCompare(b.d));

  let page: React.ReactNode;
  switch (s.page) {
    case 'accueil': page = <Home />; break;
    case 'positions': page = <Positions />; break;
    case 'recrutement': page = <Recruiting />; break;
    case 'onboarding': page = <OnboardingPage />; break;
    case 'salarie': page = <EmployeePage />; break;
    case 'equipe': page = <MyTeam />; break;
    case 'portail': page = <Portal />; break;
    case 'mails': page = <Outbox />; break;
    case 'parametrage': page = <Settings />; break;
    case 'acces': page = <Access />; break;
    case 'reporting': page = <Reporting />; break;
    case 'benchmark': page = <Benchmark />; break;
    default: page = <Soon id={s.page} />;
  }

  return (
    <div className={'app' + (aiOpen ? ' with-ai' : '')}>
      <nav className="nav" aria-label="Navigation principale">
        <div className="brand"><span className="brand-mark">V</span><div><b>Vela</b><small>Espace Orféo · 340 salariés</small></div></div>
        {nav.map((g, i) => (
          <React.Fragment key={i}>
            {g.sec && <div className="nav-sec">{g.sec}</div>}
            {g.items.map(it => (
              <button key={it.id} className={'nav-item' + (s.page === it.id ? ' active' : '') + (it.soon ? ' soon' : '')} onClick={() => act.go(it.id)}>
                <span className="ico" aria-hidden="true">{it.ico}</span>{it.label}{!!it.count && <span className="count">{it.count}</span>}
              </button>
            ))}
          </React.Fragment>
        ))}
        <div style={{ flex: 1 }} />
        <button className="nav-item" onClick={() => { act.reset(); act.toast('Démo réinitialisée'); }}><span className="ico">↺</span>Réinitialiser la démo</button>
      </nav>

      <div className="main">
        <header className="topbar">
          <span className="m-brand"><span className="brand-mark" style={{ width: 26, height: 26 }}>V</span>Vela</span>
          <button className="search" onClick={() => setAiOpen(true)} style={{ textAlign: 'left' }}>
            <span>Demande à Vela : « crée deux positions de chef de produit »</span><span className="pill accent">Vela</span>
          </button>
          <div className="timebox" title="Simulateur de date pour jouer la démo">
            <span aria-hidden="true">◷</span><b className="num">{fmtDate(s.today, { day: true })}</b>
            <select className="input" style={{ padding: '2px 4px', width: 150, background: 'transparent', border: 0 }} value="" onChange={e => e.target.value && act.setDate(e.target.value)} aria-label="Aller à un moment clé">
              <option value="">Moments clés…</option>
              {uniq.map(m => <option key={m.d + m.label} value={m.d} disabled={m.d === s.today}>{m.label}</option>)}
            </select>
            <button className="btn sm" onClick={() => act.setDate(addDays(s.today, 1))}>+1 j</button>
            <button className="btn sm wk" onClick={() => act.setDate(addDays(s.today, 7))}>+7 j</button>
          </div>
          <label className="rolepick">
            <span className="avatar sm" style={{ background: 'var(--accent)' }}>{ROLE_LABEL[s.role][0]}</span>
            <select value={s.role} onChange={e => act.setRole(e.target.value as Role)} aria-label="Voir l'outil en tant que">
              {(Object.keys(ROLE_LABEL) as Role[]).map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </select>
          </label>
          {!aiOpen && <button className="btn open-ai" onClick={() => setAiOpen(true)}>Ouvrir Vela</button>}
        </header>
        <main className="content">{page}</main>
      </div>

      {aiOpen && <Assistant onClose={() => setAiOpen(false)} />}
      {!aiOpen && <button className="fab" onClick={() => setAiOpen(true)} aria-label="Parler à Vela"><span className="ai-orb" /><span className="lbl">Parler à Vela</span></button>}
      <nav className="bottom-nav" aria-label="Navigation">
        {flat.slice(0, 4).map(it => <button key={it.id} className={s.page === it.id ? 'active' : ''} onClick={() => act.go(it.id)}><span className="ico" aria-hidden="true">{it.ico}</span>{(it.label.startsWith('Mon ') || it.label.startsWith('Mes ') ? it.label.split(' ')[1] : it.label.split(' ')[0]).replace(/^./, c => c.toUpperCase())}{!!it.count && <span className="dotc">{it.count}</span>}</button>)}
        {flat.length > 4 && <button className={more ? 'active' : ''} onClick={() => setMore(true)}><span className="ico" aria-hidden="true">≡</span>Plus</button>}
      </nav>
      {more && (
        <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) setMore(false); }}>
          <div className="modal more-sheet"><div className="modal-b" style={{ gap: 2 }}>
            {nav.flatMap(g => g.items).filter(it => !flat.slice(0, 4).includes(it)).map(it => <button key={it.id} className={'nav-item' + (it.soon ? ' soon' : '')} onClick={() => { act.go(it.id); setMore(false); }}><span className="ico">{it.ico}</span>{it.label}</button>)}
            <button className="nav-item" onClick={() => { act.reset(); setMore(false); act.toast('Démo réinitialisée'); }}><span className="ico">↺</span>Réinitialiser la démo</button>
          </div></div>
        </div>
      )}
      <div className="toasts" aria-live="polite">{s.toasts.map(t => <div key={t.id} className="toast">{t.text}</div>)}</div>
    </div>
  );
}
