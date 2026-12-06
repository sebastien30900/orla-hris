import { EnvBanner } from './pages/SettingsEnv';
import { KudoHost } from './pages/Recognition';
import { OneOnOneHost, WorkforcePlanPage } from './veille5';
import { RehearsalHost, RecurringPage, RightToWorkPage } from './veille6';
import { OfferHost } from './pages/Skills';
import { CareersSitePage, ShareHost, isLeilaCandidate } from './careers';
import { FullscreenButton } from './fullscreen';
import { openJobs, matchJob } from './skills';
import { playTo, ix } from './journey';
import { useStore as useStoreT } from './store';
/** Accès pour les tests de bout en bout : navigation, état et lecture d'une étape du parcours. */
function TestHooks() {
  const { act, get, set } = useStoreT();
  const w = window as unknown as Record<string, unknown>;
  w.__velaGo = act.go; w.__velaState = get; w.__velaSetDate = act.setDate; w.__velaPatch = (f: (st: any) => any) => set(st => ({ ...st, ...f(st) }));
  w.__velaPlay = (id: string, lens: string) => { const i = ix(id); set(st => playTo(st, i)); setTimeout(() => act.go('parcours', `${i}:${lens}`), 0); };
  w.__orlaMatch = (who: string) => openJobs(get()).map(j => { const m = matchJob(get(), who, j); return [j.id, m.score, m.skillPct, m.desc, m.common.join('/')]; });
  return null;
}
import { Bell, Settings as SettingsMenu, ProxyBanner } from './TopMenus';
import React, { useEffect, useState } from 'react';
import { LANG } from './i18n';
import { useStore, ROLE_LABEL, schedule } from './store';
import { Role } from './data';
import { fmtDate, addDays, diffDays } from './util';
import { Assistant } from './assistant';
import { FormPage } from './pages/Forms';
import { ProfileLinks, CvHost } from './Hosts';
import { LiHost } from './sourcing';
import { OpenJobsPage } from './pages/CandAdd';
import { ObjOrgTree } from './teamGoals';
import { Home } from './pages/Home';
import { Positions } from './pages/Positions';
import { Recruiting } from './pages/Recruiting';
import { OnboardingPage } from './pages/Onboarding';
import { EmployeePage } from './pages/Employee';
import { MyTeam } from './pages/MyTeam';
import { Portal, PublicWelcome, isPre } from './pages/Portal';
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
import { TalentReviewPage } from './pages/TalentReview';
import { IdeasPage } from './pages/Ideas';
import { ProductOwnerPage } from './pages/ProductOwner';
import { BrandHost } from './Hosts';
import { Icon, IconName } from './icons';
import { TalentTabs, HelpHeaders, useNarrow, DemoPersona } from './simplify';
import './simplify.css';
import './envAudit.css';
import { CompReview, compTodos } from './comp/CompReview';
import { useComp } from './comp/store';
import { MailHost } from './pages/OrlaMails';

type NavItem = { id: string; label: string; ico: IconName; soon?: boolean; count?: number; bottom?: boolean; talent?: boolean; comp?: boolean };

/** Pages regroupées sous « Talent » pour l'HRBP et la DRH, présentées en onglets en tête de page. */
export const TALENT_PAGES = ['recrutement', 'onboarding', 'formation', 'talentreview'];
/** Revue de salaire et benchmark réunis sous « Compensation » pour l'HRBP et la DRH. */
export const COMP_PAGES = ['remu', 'benchmark'];

function navFor(role: Role, counts: Record<string, number>): { sec?: string; items: NavItem[] }[] {
  return navBase(role, counts);
}

// Navigation courte et stable : 7 entrées métier au plus, l'administration en bas, rien d'inactif.
function navBase(role: Role, counts: Record<string, number>): { sec?: string; items: NavItem[] }[] {
  const H: NavItem = { id: 'accueil', label: 'Accueil', ico: 'home' };
  const ABS: NavItem = { id: 'absences', label: 'Absences', ico: 'cal' };
  const FOR: NavItem = { id: 'formation', label: 'Formation', ico: 'grad' };
  const REP: NavItem = { id: 'reporting', label: 'Reporting', ico: 'chart' };
  const ADM: NavItem = { id: 'parametrage', label: 'Administration', ico: 'gear', bottom: true };
  // « Mon arrivée » n'existe que pour un nouvel arrivant, jusqu'à 6 mois après son arrivée.
  // Avant le premier jour, seulement l'espace d'arrivée : le reste d'Orla s'ouvre à l'arrivée, avec le compte Orféo.
  // Avant son embauche, Leïla est candidate : seulement le site carrière public.
  if (role === 'journeh' && counts.cand) return [{ items: [{ id: 'carriere', label: 'Site carrière Orféo', ico: 'brief' }] }];
  if (role === 'journeh' && counts.pre) return [{ items: [{ id: 'portail', label: 'Mon arrivée', ico: 'arrive', count: counts.journeh }] }];
  if (role === 'journeh') return [{ items: [H, ...(counts.newbie ? [{ id: 'portail', label: 'Mon arrivée', ico: 'arrive' as IconName, count: counts.journeh }] : []), { id: 'profil', label: 'Mon profil', ico: 'user' }, ABS, FOR, { id: 'orga', label: 'Organigramme', ico: 'org' }] }];
  if (role === 'collab') return [{ items: [{ ...H, count: counts.collab }, { id: 'profil', label: 'Mon profil', ico: 'user' }, ABS, FOR, { id: 'orga', label: 'Organigramme', ico: 'org' }] }];
  if (role === 'manager') return [{ items: [H, { id: 'equipe', label: 'Mon équipe', ico: 'users', count: counts.manager }, ...(counts.compMine ? [{ id: 'remu', label: 'Revue de salaire', ico: 'euro' as IconName, count: counts.compMine }] : []), ABS, FOR, { id: 'recrutement', label: 'Recrutements', ico: 'brief' }, REP] }];
  if (role === 'hrbp' || role === 'drh') return [{ items: [
    H, { id: 'scope', label: 'Mon périmètre', ico: 'target' }, { id: 'positions', label: 'Organigramme', ico: 'org', count: role === 'drh' ? counts.drh : undefined },
    { id: 'recrutement', label: 'Talent', ico: 'star', talent: true }, { id: counts.compOpen ? 'remu' : 'benchmark', label: 'Compensation', ico: 'euro', comp: true, count: counts.compVal || undefined }, ABS, REP,
    ...(role === 'drh' ? [ADM] : []),
  ] }];
  if (role === 'recruteur') return [{ items: [H, { id: 'recrutement', label: 'Recrutement', ico: 'brief' }, { id: 'onboarding', label: 'Onboarding', ico: 'arrive' }, { id: 'orga', label: 'Organigramme', ico: 'org' }, { id: 'benchmark', label: 'Compensation', ico: 'euro' }, ABS, FOR] }];
  if (role === 'ceo') return [{ items: [H, REP, ...(counts.compOpen ? [{ id: 'remu', label: 'Revue de salaire', ico: 'euro' as IconName, count: counts.compVal || undefined }] : []), { id: 'positions', label: 'Organigramme', ico: 'org', count: counts.ceo }, ABS, FOR] }];
  // Admin SIRH : d'abord ses propres rubriques, l'administration en bas.
  return [{ items: [H, ABS, FOR, { id: 'positions', label: 'Organigramme', ico: 'org' }, { id: 'remu', label: 'Rémunération', ico: 'euro' }, REP, ADM] }];
}

// Les tests automatisés ne voient pas la visite, sauf demande explicite.
const AUTOTEST = (() => { try { return navigator.webdriver && !localStorage.getItem('vela-tour'); } catch { return false; } })();

/** Visite de l'espace d'arrivée, avant le premier jour. */
const TOUR_PRE = (start: string) => {
  const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
  return [
    { ico: '👋', t: L('Bienvenue chez Orféo, Leïla', 'Welcome to Orféo, Leïla'), d: L(`Avant ton premier jour, tu as accès à ton espace d’arrivée avec ton mail perso, sans mot de passe. Le reste d’Orla s’ouvre le ${fmtDate(start)}, avec ton compte Orféo.`, `Before your first day, you can use your arrival space with your personal email, no password. The rest of Orla opens on ${fmtDate(start)}, with your Orféo account.`) },
    { ico: '✍', t: L('Ton espace d’arrivée', 'Your arrival space'), d: L('Le message de bienvenue de l’équipe et sa vidéo, ta promesse d’embauche à signer et les informations nécessaires à ton contrat. Tout se fait aussi sur mobile.', 'The team’s welcome message and video, your offer letter to sign and the information needed for your contract. Everything works on mobile too.') },
    { ico: '◉', t: L('Orla répond déjà à tes questions', 'Orla already answers your questions'), d: L('Congés, télétravail, premier jour : Orla s’appuie sur les politiques d’Orféo. Avant ton arrivée, elle ne voit que ton dossier d’arrivée.', 'Leave, remote work, first day: Orla relies on Orféo policies. Before you start, it only sees your arrival file.') },
  ];
};

const TOUR = [
  { ico: '👋', t: 'Bienvenue sur Orla, Leïla', d: 'C’est l’espace RH d’Orféo. Tout ce qui concerne ton arrivée, puis ta vie chez Orféo, se passe ici, sur ordinateur comme sur mobile.' },
  { ico: '➜', t: 'Mon arrivée', d: 'Tes étapes avant et après le premier jour : signer ta promesse, compléter tes informations, suivre tes e-learnings, ton rapport d’étonnement et le questionnaire à 3 mois. Cet espace disparaît après 6 mois.' },
  { ico: '◉', t: 'Orla, ton assistante', d: 'Pose une question ou demande une action, à l’écrit ou à la voix : « il me reste combien de congés ? », « j’ai déménagé ». Orla prépare tout et tu valides.' },
  { ico: '🔔', t: 'La cloche', d: 'Les messages d’Orféo et les actions à faire arrivent en haut à droite, même ceux qui partent aussi par mail.' },
  { ico: '⚙', t: 'Ton menu', d: 'Ta photo, en haut à droite, ouvre ton profil et tes réglages : langue, devise, notifications.' },
];

/** Visite guidée à la première connexion d'une nouvelle arrivante. */
function FirstTour() {
  const { set } = useStore();
  const [i, setI] = useState(0);
  const [never, setNever] = useState(false);
  const { s } = useStore();
  const close = () => set(s => ({ ...s, tourSeen: true, tourDone: never || s.tourDone }));
  const T = isPre(s) ? TOUR_PRE(s.onboarding!.startDate) : TOUR;
  const st = T[i];
  return (
    <div className="overlay" role="dialog" aria-label="Découvrir Orla">
      <div className="modal tour">
        <div className="tour-ico" aria-hidden="true">{st.ico}</div>
        <h2>{st.t}</h2>
        <p className="muted">{st.d}</p>
        <div className="tour-dots" aria-hidden="true">{T.map((_, j) => <span key={j} className={j === i ? 'on' : ''} />)}</div>
        <label className="check" style={{ justifyContent: 'center' }}><input type="checkbox" checked={never} onChange={e => setNever(e.target.checked)} /><span>Ne plus afficher</span></label>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <button className="btn ghost" onClick={close}>Passer</button>
          <span className="row">{i > 0 && <button className="btn" onClick={() => setI(i - 1)}>Précédent</button>}{i < T.length - 1 ? <button className="btn primary" onClick={() => setI(i + 1)}>Suivant</button> : <button className="btn primary" onClick={close}>C’est parti</button>}</span>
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
    <div className="demo-menu demo-block">
      <div className="demo-h"><span>Mode démo</span><span className="row" style={{ gap: 4 }}><FullscreenButton compact /><button className={'demo-more' + (open || s.page === 'parcours' ? ' on' : '')} onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Outils de démo">{open ? '▾' : '▸'} Outils</button></span></div>
      <DemoPersona />
      {open && <div className="demo-sub">
        <button className="nav-item" onClick={() => act.go('parcours')}><span className="ico">↝</span>Parcours de Leïla</button>
        <button className="nav-item" onClick={() => act.go('produit')} data-testid="demo-po"><span className="ico">⚑</span>Vue éditeur : backlog produit</button>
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
  // Orla reste fermée tant qu'on ne lui demande rien : la barre du haut, la voix ou un bouton l'ouvrent.
  const [aiOpen, setAiOpenRaw] = useState(() => {
    if (typeof window === 'undefined') return false;
    try { const v = localStorage.getItem('vela-ai'); if (v) return v === '1' && window.innerWidth > 1280; } catch { /* stockage indisponible */ }
    return !!navigator.webdriver && window.innerWidth > 1280;
  });
  const setAiOpen = (v: boolean) => { setAiOpenRaw(v); try { localStorage.setItem('vela-ai', v ? '1' : '0'); } catch { /* ignore */ } };
  const narrow = useNarrow();
  const [more, setMore] = useState(false);
  const ask = (t: string) => { setAiOpen(true); setTimeout(() => window.dispatchEvent(new CustomEvent('vela-ask', { detail: t })), 200); };
  useEffect(() => { const h = (e: Event) => ask(String((e as CustomEvent).detail ?? '')); window.addEventListener('vela-open', h); return () => window.removeEventListener('vela-open', h); }, []);
  const cs = useComp();
  const ctodo = compTodos(s);
  const pend = (st: string) => s.positions.filter(p => p.status === st).length;
  const counts = {
    drh: pend('validation_drh'), ceo: pend('validation_ceo'),
    manager: s.onboarding?.checklist.filter(c => !c.done).length || 0,
    pre: isPre(s) ? 1 : 0,
    cand: isLeilaCandidate(s) ? 1 : 0,
    newbie: s.onboarding && diffDays(s.today, s.onboarding.startDate) < 183 ? 1 : 0,
    collab: s.forms.filter(f => f.person === 'louis' && f.selfStatus !== 'termine').length,
    compOpen: cs.campaigns.length ? 1 : 0, compMine: ctodo.find(c => c.id === 'comp-r')?.n ?? 0, compVal: ctodo.find(c => c.id === 'comp-v')?.n ?? 0,
    journeh: s.onboarding ? [s.onboarding.sent.welcome && !s.onboarding.esigned, s.onboarding.sent.welcome && !s.onboarding.info].filter(Boolean).length : 0,
  };
  const nav = navFor(s.role, counts);
  const flat = nav.flatMap(g => g.items).filter(i => !i.soon);
  const isOn = (it: NavItem) => s.page === it.id || (it.id === 'positions' && s.page === 'plan') || (!!it.talent && TALENT_PAGES.includes(s.page)) || (!!it.comp && COMP_PAGES.includes(s.page));
  // Mobile : cinq onglets fixes, Orla au centre, le reste dans Menu.
  const second = flat[1];
  const fourth = flat.find(i => i !== second && i.id === 'absences') ?? flat[2];
  const short = (l: string) => (l.startsWith('Mon ') || l.startsWith('Mes ') ? l.split(' ')[1] : l.split(' ')[0]).replace(/^./, c => c.toUpperCase());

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
    case 'remu': page = <CompReview />; break;
    case 'scope': page = <Scope />; break;
    case 'orga': page = <OrgPage />; break;
    case 'profil': page = <ProfilePage />; break;
    case 'formulaire': page = <FormPage key={s.pageArg ?? ''} />; break;
    case 'absences': page = <AbsencesPage />; break;
    case 'formation': page = <LearningPage />; break;
    case 'talentreview': page = <TalentReviewPage key={s.pageArg ?? ''} />; break;
    case 'idees': page = <IdeasPage key={s.role} />; break;
    case 'produit': page = <ProductOwnerPage />; break;
    case 'offres': page = <OpenJobsPage />; break;
    case 'plan': page = <WorkforcePlanPage />; break;
    case 'rendezvous': page = <RecurringPage />; break;
    case 'sejour': page = <RightToWorkPage />; break;
    case 'carriere': page = <CareersSitePage />; break;
    default: page = <Soon id={s.page} />;
  }
  // Espace d'arrivée : toute autre page ramène à « Mon arrivée ».
  if (isPre(s) && !['portail', 'mails', 'parcours', 'produit'].includes(s.page)) page = <Portal />;
  if (isLeilaCandidate(s) && !['carriere', 'mails', 'parcours', 'produit'].includes(s.page)) page = <CareersSitePage />;
  // Message de bienvenue public : sans navigation ni connexion.
  if (s.page === 'bienvenue') return <><PublicWelcome /><div className="toasts" aria-live="polite">{s.toasts.map(t => <div key={t.id} className="toast">{t.text}</div>)}</div></>;

  return (
    <div className={'app' + (aiOpen ? ' with-ai' : '')}>
      <nav className="nav" aria-label="Navigation principale">
        <div className="brand"><span className="brand-mark">O</span><div><b>Orla</b><small>{isLeilaCandidate(s) ? (LANG === 'en' ? 'Careers site · candidate' : 'Site carrière · candidate') : isPre(s) ? (LANG === 'en' ? 'Arrival space · limited access' : 'Espace d’arrivée · accès limité') : 'Espace Orféo · 340 salariés'}</small></div></div>
        <div style={{ height: 6 }} />
        {flat.filter(it => !it.bottom).map(it => (
          <button key={it.id} className={'nav-item' + (isOn(it) ? ' active' : '')} onClick={() => act.go(it.id)}>
            <span className="ico" aria-hidden="true"><Icon n={it.ico} /></span>{it.label}{!!it.count && <span className="count">{it.count}</span>}
          </button>
        ))}
        <div style={{ flex: 1 }} />
        {flat.filter(it => it.bottom).map(it => (
          <button key={it.id} className={'nav-item' + (isOn(it) ? ' active' : '')} onClick={() => act.go(it.id)}>
            <span className="ico" aria-hidden="true"><Icon n={it.ico} /></span>{it.label}
          </button>
        ))}
        {!narrow && <DemoMenu moments={uniq} />}
      </nav>

      <div className="main">
        <header className="topbar">
          <span className="m-brand"><span className="brand-mark" style={{ width: 26, height: 26 }}>O</span>Orla</span>
          <GlobalSearch onAsk={ask} onOpen={() => setAiOpen(true)} />
          {narrow && <DemoPersona compact />}
          <span className="top-icons"><Bell /><SettingsMenu /></span>
        </header>
        <ProxyBanner /><EnvBanner /><KudoHost /><OneOnOneHost /><RehearsalHost /><OfferHost /><ShareHost /><TestHooks />
        <main className="content">{(s.role === 'hrbp' || s.role === 'drh') && TALENT_PAGES.includes(s.page) && <TalentTabs />}{(s.role === 'hrbp' || s.role === 'drh') && COMP_PAGES.includes(s.page) && <div className="talent-tabs" role="tablist" aria-label="Compensation">{([['remu', 'Revue de salaire et bonus'], ['benchmark', 'Benchmark marché']] as const).map(([id, l]) => <button key={id} role="tab" aria-selected={s.page === id} className={s.page === id ? 'on' : ''} onClick={() => act.go(id)}>{l}</button>)}</div>}{page}</main><HelpHeaders />
      </div>

      <ProfileLinks /><MailHost /><CvHost /><LiHost /><BrandHost />
      {aiOpen && <Assistant onClose={() => setAiOpen(false)} />}
      <nav className="bottom-nav" aria-label="Navigation">
        {[flat[0], second].filter(Boolean).map(it => <button key={it.id} className={isOn(it) ? 'active' : ''} onClick={() => act.go(it.id)}><span className="ico" aria-hidden="true"><Icon n={it.ico} s={20} /></span>{short(it.label)}{!!it.count && <span className="dotc">{it.count}</span>}</button>)}
        <button className={'vela-tab fab' + (aiOpen ? ' active' : '')} onClick={() => setAiOpen(true)} aria-label="Parler à Orla"><span className="vela-orb" aria-hidden="true"><Icon n="mic" s={24} w={2} /></span>Orla</button>
        {fourth && <button className={isOn(fourth) ? 'active' : ''} onClick={() => act.go(fourth.id)}><span className="ico" aria-hidden="true"><Icon n={fourth.ico} s={20} /></span>{short(fourth.label)}{!!fourth.count && <span className="dotc">{fourth.count}</span>}</button>}
        <button className={more ? 'active' : ''} onClick={() => setMore(true)}><span className="ico" aria-hidden="true"><Icon n="menu" s={20} /></span>Menu</button>
      </nav>
      {more && (
        <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) setMore(false); }}>
          <div className="modal more-sheet"><div className="modal-b" style={{ gap: 2 }}>
            {flat.map(it => <button key={it.id} className={'nav-item' + (isOn(it) ? ' active' : '')} onClick={() => { act.go(it.id); setMore(false); }}><span className="ico"><Icon n={it.ico} /></span>{it.label}{!!it.count && <span className="count">{it.count}</span>}</button>)}
            <div className="nav-sec">Démo</div>
            <FullscreenButton onDone={() => setMore(false)} />
            <button className="nav-item" onClick={() => { act.go('parcours'); setMore(false); }}><span className="ico">↝</span>Parcours de Leïla</button>
            <button className="nav-item" onClick={() => { act.go('produit'); setMore(false); }}><span className="ico">⚑</span>Vue éditeur : backlog produit</button>
            <button className="nav-item" onClick={() => { act.reset(); setMore(false); act.toast('Démo réinitialisée'); }}><span className="ico">↺</span>Réinitialiser la démo</button>
            <DemoTime moments={uniq} />
          </div></div>
        </div>
      )}
      {s.role === 'journeh' && !isLeilaCandidate(s) && !s.tourDone && !s.tourSeen && !AUTOTEST && <FirstTour />}
      <div className="toasts" aria-live="polite">{s.toasts.map(t => <div key={t.id} className="toast">{t.text}</div>)}</div>
    </div>
  );
}
