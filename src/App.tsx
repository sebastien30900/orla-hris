import { KudoHost } from './pages/Recognition';
import { Bell, Settings as SettingsMenu, ProxyBanner } from './TopMenus';
import React, { useEffect, useState } from 'react';
import { useStore, ROLE_LABEL, schedule } from './store';
import { Role } from './data';
import { fmtDate, addDays, diffDays } from './util';
import { Assistant } from './assistant';
import { FormPage } from './pages/Forms';
import { ProfileLinks, CvHost } from './Hosts';
import { LiHost } from './sourcing';
import { ObjOrgTree } from './teamGoals';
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
import { Scope } from './pages/Scope';
import { ProfilePage } from './pages/Profile';
import { JourneyPage } from './pages/Journey';
import { CHAPTERS } from './journey';
import { Avatar } from './ui';
import { OrgChart, OrgLegend, ancestors } from './OrgChart';
import { byId } from './team';
import { ROLE_PERSON } from './store';
import { GlobalSearch } from './Search';
import { AbsencesPage } from './pages/Absences';
import { LearningPage } from './pages/Learning';
import { BrandHost } from './Hosts';

type NavItem = { id: string; label: string; ico: string; soon?: boolean; count?: number };

function navFor(role: Role, counts: Record<string, number>): { sec?: string; items: NavItem[] }[] {
  const n = navBase(role, counts);
  return n;
}

function navBase(role: Role, counts: Record<string, number>): { sec?: string; items: NavItem[] }[] {
  const soon = (id: string, label: string, ico: string): NavItem => ({ id: 'soon-' + id, label, ico, soon: true });
  // « Mon arrivée » n'existe que pour un nouvel arrivant, jusqu'à 6 mois après son arrivée.
  if (role === 'journeh') return [{ items: [{ id: 'accueil', label: 'Accueil', ico: '⌂' }, ...(counts.newbie ? [{ id: 'portail', label: 'Mon arrivée', ico: '➜', count: counts.journeh }] : []), { id: 'profil', label: 'Mon profil', ico: '◉' }, { id: 'absences', label: 'Absences', ico: '◷' }, { id: 'formation', label: 'Formation', ico: '✎' }, { id: 'orga', label: 'Organigramme', ico: '▦' }] }];
  if (role === 'collab') return [{ items: [{ id: 'accueil', label: 'Accueil', ico: '⌂', count: counts.collab }, { id: 'profil', label: 'Mon profil', ico: '◉' }, { id: 'absences', label: 'Absences', ico: '◷' }, { id: 'formation', label: 'Formation', ico: '✎' }, { id: 'orga', label: 'Organigramme', ico: '▦' }] }];
  if (role === 'manager') return [
    { items: [{ id: 'accueil', label: 'Accueil', ico: '⌂' }, { id: 'equipe', label: 'Mon équipe', ico: '◎', count: counts.manager }, { id: 'absences', label: 'Absences', ico: '◷' }, { id: 'formation', label: 'Formation', ico: '✎' }, { id: 'recrutement', label: 'Recrutements', ico: '◇' }, { id: 'reporting', label: 'Reporting', ico: '▤' }] },
  ];
  if (role === 'hrbp') return [
    { items: [{ id: 'accueil', label: 'Accueil', ico: '⌂' }, { id: 'scope', label: 'Mon périmètre', ico: '◎' }] },
    { sec: 'Talent', items: [{ id: 'formation', label: 'Formation', ico: '✎' }, { id: 'absences', label: 'Absences', ico: '◷' }] },
    { sec: 'Pilotage', items: [{ id: 'reporting', label: 'Reporting', ico: '▤' }, { id: 'benchmark', label: 'Compensation', ico: '€' }] },
    { sec: 'Core HR', items: [{ id: 'positions', label: 'Organigramme', ico: '▦' }, { id: 'recrutement', label: 'Recrutement', ico: '◇' }, { id: 'onboarding', label: 'Onboarding', ico: '➜' }, { id: 'mails', label: "Boîte d'envoi", ico: '✉' }] },
  ];
  if (role === 'recruteur') return [{ items: [{ id: 'accueil', label: 'Accueil', ico: '⌂' }, { id: 'recrutement', label: 'Recrutement', ico: '◇' }, { id: 'onboarding', label: 'Onboarding', ico: '➜' }, { id: 'orga', label: 'Organigramme', ico: '▦' }, { id: 'benchmark', label: 'Compensation', ico: '€' }, { id: 'absences', label: 'Absences', ico: '◷' }, { id: 'formation', label: 'Formation', ico: '✎' }, { id: 'mails', label: "Boîte d'envoi", ico: '✉' }] }];
  if (role === 'ceo') return [{ items: [{ id: 'accueil', label: 'Accueil', ico: '⌂' }, { id: 'reporting', label: 'Reporting', ico: '▤' }, { id: 'positions', label: 'Organigramme', ico: '▦', count: counts.ceo }, { id: 'absences', label: 'Absences', ico: '◷' }, { id: 'formation', label: 'Formation', ico: '✎' }] }];
  // Admin SIRH : d'abord ses propres rubriques (absences, formation, annuaire), l'administration en dernier.
  if (role === 'rh') return [{ items: [{ id: 'accueil', label: 'Accueil', ico: '⌂' }, { id: 'absences', label: 'Absences', ico: '◷' }, { id: 'formation', label: 'Formation', ico: '✎' }, { id: 'positions', label: 'Organigramme', ico: '▦' }, { id: 'reporting', label: 'Reporting', ico: '▤' }, { id: 'parametrage', label: 'Administration', ico: '⚙' }] }];
  const base: { sec?: string; items: NavItem[] }[] = [
    { items: [{ id: 'accueil', label: 'Accueil', ico: '⌂' }, ...(role === 'drh' ? [{ id: 'scope', label: 'Mon périmètre', ico: '◎' }] : [])] },
    { sec: 'Core HR', items: [ { id: 'positions', label: 'Organigramme', ico: '▦', count: role === 'drh' ? counts.drh : undefined }, { id: 'onboarding', label: 'Onboarding', ico: '➜' }, { id: 'absences', label: 'Absences', ico: '◷' }] },
    { sec: 'Talent', items: [{ id: 'recrutement', label: 'Recrutement', ico: '◇' }, { id: 'formation', label: 'Formation', ico: '✎' }, soon('performance', 'Performance', '◬'), { id: 'benchmark', label: 'Compensation', ico: '€' }, soon('remuneration', 'Revue de rémunération', '€'), soon('engagement', 'Engagement', '♡')] },
    { sec: 'Pilotage', items: [{ id: 'reporting', label: 'Reporting', ico: '▤' }, { id: 'mails', label: "Boîte d'envoi", ico: '✉' }] },
    { sec: 'Administration', items: [{ id: 'parametrage', label: 'Administration', ico: '⚙' }] },
  ];
  return base;
}

// Les tests automatisés ne voient pas la visite, sauf demande explicite.
const AUTOTEST = (() => { try { return navigator.webdriver && !localStorage.getItem('vela-tour'); } catch { return false; } })();

const TOUR = [
  { ico: '👋', t: 'Bienvenue sur Vela, Leïla', d: 'C’est l’espace RH d’Orféo. Tout ce qui concerne ton arrivée, puis ta vie chez Orféo, se passe ici, sur ordinateur comme sur mobile.' },
  { ico: '➜', t: 'Mon arrivée', d: 'Tes étapes avant et après le premier jour : signer ta promesse, compléter tes informations, suivre tes e-learnings, ton rapport d’étonnement et le questionnaire à 3 mois. Cet espace disparaît après 6 mois.' },
  { ico: '◉', t: 'Vela, ton assistant', d: 'Pose une question ou demande une action, à l’écrit ou à la voix : « il me reste combien de congés ? », « j’ai déménagé ». Vela prépare tout et tu valides.' },
  { ico: '🔔', t: 'La cloche', d: 'Les messages d’Orféo et les actions à faire arrivent en haut à droite, même ceux qui partent aussi par mail.' },
  { ico: '⚙', t: 'Tes réglages', d: 'La roue crantée permet de passer en anglais ou en français. Ton profil rassemble tes informations, à jour en permanence.' },
];

/** Visite guidée à la première connexion d'une nouvelle arrivante. */
function FirstTour() {
  const { set } = useStore();
  const [i, setI] = useState(0);
  const [never, setNever] = useState(false);
  const close = () => set(s => ({ ...s, tourSeen: true, tourDone: never || s.tourDone }));
  const st = TOUR[i];
  return (
    <div className="overlay" role="dialog" aria-label="Découvrir Vela">
      <div className="modal tour">
        <div className="tour-ico" aria-hidden="true">{st.ico}</div>
        <h2>{st.t}</h2>
        <p className="muted">{st.d}</p>
        <div className="tour-dots" aria-hidden="true">{TOUR.map((_, j) => <span key={j} className={j === i ? 'on' : ''} />)}</div>
        <label className="check" style={{ justifyContent: 'center' }}><input type="checkbox" checked={never} onChange={e => setNever(e.target.checked)} /><span>Ne plus afficher</span></label>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <button className="btn ghost" onClick={close}>Passer</button>
          <span className="row">{i > 0 && <button className="btn" onClick={() => setI(i - 1)}>Précédent</button>}{i < TOUR.length - 1 ? <button className="btn primary" onClick={() => setI(i + 1)}>Suivant</button> : <button className="btn primary" onClick={close}>C’est parti</button>}</span>
        </div>
      </div>
    </div>
  );
}

/** Outils de démo, rangés en bas de la navigation pour ne pas se mêler au produit. */
/** Simulateur de date de la démo : rangé dans le menu Démo pour libérer l'en-tête. */
function DemoTime({ moments }: { moments: { d: string; label: string }[] }) {
  const { s, act } = useStore();
  return (
    <div className="demo-time" title="Simulateur de date pour jouer la démo">
      <span className="faint">Date de la démo</span>
      <b className="num">{fmtDate(s.today, { day: true })}</b>
      <select className="input" value="" onChange={e => e.target.value && act.setDate(e.target.value)} aria-label="Aller à un moment clé">
        <option value="">Moments clés…</option>
        {moments.map(m => <option key={m.d + m.label} value={m.d} disabled={m.d === s.today}>{m.label}</option>)}
      </select>
      <span className="row" style={{ gap: 6 }}><button className="btn sm" onClick={() => act.setDate(addDays(s.today, 1))}>+1 j</button><button className="btn sm" onClick={() => act.setDate(addDays(s.today, 7))}>+7 j</button></span>
    </div>
  );
}

function DemoMenu({ moments }: { moments: { d: string; label: string }[] }) {
  const { s, act } = useStore();
  const [open, setOpen] = useState(false);
  return (
    <div className="demo-menu">
      <button className={'nav-item' + (open || s.page === 'parcours' ? ' active' : '')} onClick={() => setOpen(!open)} aria-expanded={open}><span className="ico">◇</span>Démo<span className="faint" style={{ marginLeft: 'auto' }}>{open ? '▾' : '▸'}</span></button>
      {open && <div className="demo-sub">
        <button className="nav-item" onClick={() => act.go('parcours')}><span className="ico">↝</span>Parcours de Leïla</button>
        <button className="nav-item" onClick={() => { act.reset(); act.toast('Démo réinitialisée'); }}><span className="ico">↺</span>Réinitialiser la démo</button>
        <DemoTime moments={moments} />
      </div>}
    </div>
  );
}

function OrgPage() {
  const { s, act } = useStore();
  const [all, setAll] = useState(false);
  const objOn = s.config.objCascade.on && s.config.objCascade.orgView;
  const [mode, setMode] = useState<'p' | 'o'>(s.pageArg === 'objectifs' && objOn ? 'o' : 'p');
  useEffect(() => { if (s.pageArg === 'objectifs' && objOn) setMode('o'); }, [s.pageArg]);
  return (
    <>
      <div className="page-h"><div><div className="eyebrow">Orféo</div><h1>Organigramme</h1><p className="muted">{mode === 'o' ? 'Organigramme des objectifs : les objectifs de chaque équipe et ce qu’ils servent.' : 'Postes vacants et arrivées à venir inclus. Touche une personne pour ouvrir sa fiche.'}</p></div>
        <div className="row" style={{ gap: 8 }}>
          {objOn && <div className="seg" role="group" aria-label="Vue"><button className={mode === 'p' ? 'on' : ''} onClick={() => setMode('p')}>Personnes</button><button className={mode === 'o' ? 'on' : ''} onClick={() => setMode('o')} data-testid="org-obj">Objectifs</button></div>}
          {mode === 'p' && <div className="seg" role="group" aria-label="Affichage"><button className={!all ? 'on' : ''} onClick={() => setAll(false)}>Niveaux principaux</button><button className={all ? 'on' : ''} onClick={() => setAll(true)}>Tout déplier</button></div>}
        </div></div>
      {mode === 'o' && objOn ? <section className="card"><ObjOrgTree /></section> : <section className="card"><OrgChart key={s.pageArg ?? ''} root="thomas" all={all} chain={false} defaultOpen={ancestors(s, s.pageArg)} highlight={s.pageArg} onOpen={id => act.go('profil', id)} onVacant={v => s.positions.some(p => p.id === v.id) ? act.go('recrutement') : act.toast('Position POS-0271, recrutement pas encore ouvert')} /><OrgLegend /></section>}
    </>
  );
}

export function App() {
  const { s, act } = useStore();
  const [aiOpen, setAiOpen] = useState(() => typeof window !== 'undefined' && window.innerWidth > 1280);
  const [more, setMore] = useState(false);
  const ask = (t: string) => { setAiOpen(true); setTimeout(() => window.dispatchEvent(new CustomEvent('vela-ask', { detail: t })), 200); };
  useEffect(() => { const h = (e: Event) => ask(String((e as CustomEvent).detail ?? '')); window.addEventListener('vela-open', h); return () => window.removeEventListener('vela-open', h); }, []);
  const pend = (st: string) => s.positions.filter(p => p.status === st).length;
  const counts = {
    drh: pend('validation_drh'), ceo: pend('validation_ceo'),
    manager: s.onboarding?.checklist.filter(c => !c.done).length || 0,
    newbie: s.onboarding && diffDays(s.today, s.onboarding.startDate) < 183 ? 1 : 0,
    collab: s.forms.filter(f => f.person === 'louis' && f.selfStatus !== 'termine').length,
    journeh: s.onboarding ? [s.onboarding.sent.welcome && !s.onboarding.esigned, s.onboarding.sent.info && !s.onboarding.info].filter(Boolean).length : 0,
  };
  const nav = navFor(s.role, counts);
  const flat = nav.flatMap(g => g.items).filter(i => !i.soon);

  const moments: { d: string; label: string }[] = [{ d: '2026-12-03', label: '3 déc. : début de la démo' }, { d: '2026-12-10', label: '10 déc. : candidatures reçues' }];
  if (s.onboarding?.employeeId) CHAPTERS.slice(3).forEach(c => moments.push({ d: c.date, label: `${fmtDate(c.date, { short: true })} : ${c.short}` }));
  if (s.onboarding) for (const e of schedule(s)) moments.push({ d: e.date, label: `${fmtDate(e.date, { short: true })} : ${e.label.split(',')[0].split(':')[0]}` });
  const seen = new Set<string>();
  const uniq = moments.filter(m => (seen.has(m.d) ? false : (seen.add(m.d), true))).sort((a, b) => a.d.localeCompare(b.d));

  let page: React.ReactNode;
  switch (s.page) {
    case 'accueil': page = <Home />; break;
    case 'parcours': page = <JourneyPage key={s.pageArg ?? ''} />; break;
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
    case 'scope': page = <Scope />; break;
    case 'orga': page = <OrgPage />; break;
    case 'profil': page = <ProfilePage />; break;
    case 'formulaire': page = <FormPage key={s.pageArg ?? ''} />; break;
    case 'absences': page = <AbsencesPage />; break;
    case 'formation': page = <LearningPage />; break;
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
        <DemoMenu moments={uniq} />
      </nav>

      <div className="main">
        <header className="topbar">
          <span className="m-brand"><span className="brand-mark" style={{ width: 26, height: 26 }}>V</span>Vela</span>
          <GlobalSearch onAsk={ask} />
          <label className="rolepick">
            {(() => { const me = s.role === 'journeh' ? { name: 'Leïla Karimi', hue: 12 } : byId(ROLE_PERSON[s.role]); return me ? <Avatar name={me.name} hue={me.hue} size="sm" /> : null; })()}
            <select value={s.role} onChange={e => act.setRole(e.target.value as Role)} aria-label="Voir l'outil en tant que">
              {(Object.keys(ROLE_LABEL) as Role[]).filter(r => r !== 'journeh' || s.onboarding || s.role === 'journeh').map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </select>
          </label>
          <span className="top-icons"><Bell /><SettingsMenu /></span>
          {!aiOpen && <button className="btn open-ai" onClick={() => setAiOpen(true)}>Ouvrir Vela</button>}
        </header>
        <ProxyBanner /><KudoHost />
        <main className="content">{page}</main>
      </div>

      <ProfileLinks /><CvHost /><LiHost /><BrandHost />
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
            <div className="nav-sec">Démo</div>
            <button className="nav-item" onClick={() => { act.go('parcours'); setMore(false); }}><span className="ico">↝</span>Parcours de Leïla</button>
            <button className="nav-item" onClick={() => { act.reset(); setMore(false); act.toast('Démo réinitialisée'); }}><span className="ico">↺</span>Réinitialiser la démo</button>
            <DemoTime moments={uniq} />
          </div></div>
        </div>
      )}
      {s.role === 'journeh' && !s.tourDone && !s.tourSeen && !AUTOTEST && <FirstTour />}
      <div className="toasts" aria-live="polite">{s.toasts.map(t => <div key={t.id} className="toast">{t.text}</div>)}</div>
    </div>
  );
}
