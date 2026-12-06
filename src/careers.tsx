// Espace carrière (6 déc. 2026) : un site carrière public par marque, à intégrer en une ligne dans le site de l'entreprise,
// avec des contenus administrés (culture, valeurs, process), toutes les offres et leurs filtres, une carte optionnelle,
// la candidature classique ou avec Orla, et des pages réservées aux collaborateurs (mobilité interne).
// Aussi : partager une offre par mail ou en copiant le lien.
import React, { useEffect, useMemo, useState } from 'react';
import { useStore, State, ROLE_PERSON } from './store';
import type { Job } from './store';
import type { Candidate } from './data';
import { SEEDED_JOBS } from './data';
import { Modal } from './ui';
import { LANG } from './i18n';
import { addDays, fmtDate, norm } from './util';
import { isExternalNow, publishedJobs, visOf } from './candidates';
import { orgPeople } from './OrgChart';
import { groupOf } from './group';
import { ChatApplyModal } from './veille6';
import { CITIES, DEFAULT_CAREERS, SAMPLE_OFFERS, type CareersCfg, type CBlock, type COffer, type CPage, type CSite, type Remote, type T2 } from './careersData';
import './careers.css';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
const tx = (t: T2) => (LANG === 'en' ? t[1] : t[0]);
const en = () => LANG === 'en';

// ---------- Lecture ----------

export const careersCfg = (s: State): CareersCfg => s.config.careers ?? DEFAULT_CAREERS;
export const brandName = (s: State, id: string) => groupOf(s).brands.find(b => b.id === id)?.name ?? (id === 'tramo' ? 'Tramo' : 'Orféo');
export const siteOf = (s: State, brand: string): CSite => careersCfg(s).sites.find(x => x.brand === brand) ?? careersCfg(s).sites[0];

/** Marque d'une offre réelle : celle du département de la position, Orféo par défaut. */
function brandOfJob(s: State, j: Job) {
  const pos = s.positions.find(p => p.id === j.positionIds[0]);
  return groupOf(s).brands.find(b => b.depts.includes(pos?.dept ?? ''))?.id ?? 'orfeo';
}
/** Marque de la personne connectée (pages internes propres à la marque). */
export function myBrand(s: State) {
  const p = orgPeople(s).find(x => x.id === ROLE_PERSON[s.role]);
  return groupOf(s).brands.find(b => b.depts.includes(p?.dept ?? ''))?.id ?? 'orfeo';
}

const FAMILY_EN: Record<string, string> = { Ventes: 'Sales', Data: 'Data', 'Product Management': 'Product', Produit: 'Product', Tech: 'Engineering', Marketing: 'Marketing' };
/** Une offre publiée du recrutement, vue comme une offre du site carrière. */
function fromJob(s: State, j: Job): COffer {
  const pos = s.positions.find(p => p.id === j.positionIds[0]);
  const fam = pos?.jobFamily ?? 'Autres';
  return {
    id: j.id, title: [j.title, j.title], brand: brandOfJob(s, j), family: [fam === 'Product Management' ? 'Produit' : fam, FAMILY_EN[fam] ?? fam],
    cities: [j.location], remote: 'hybride', contract: j.contract, publishedAt: j.publishedAt ?? s.today,
    internal: !isExternalNow(s, j), mission: [j.body.mission, j.body.mission], profil: [j.body.profil, j.body.profil],
  };
}

/** Toutes les offres : publiées par le recrutement, puis les offres d'exemple si l'option de démo est active. Plus récentes d'abord. */
export function allOffers(s: State, opts: { publicOnly?: boolean; brand?: string } = {}): COffer[] {
  const c = careersCfg(s);
  const real = publishedJobs(s).map(j => fromJob(s, j));
  const smp = c.samples ? SAMPLE_OFFERS.filter(o => o.publishedAt <= s.today) : [];
  return [...real, ...smp]
    .filter(o => !opts.publicOnly || !o.internal)
    .filter(o => !opts.brand || o.brand === opts.brand)
    .sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : -1));
}
export const offerById = (s: State, id: string) => allOffers(s).find(o => o.id === id);

/** Offre d'exemple vue comme une offre du recrutement (fenêtre de l'offre, candidature avec Orla). */
export function sampleJob(id: string): Job | undefined {
  const o = SAMPLE_OFFERS.find(x => x.id === id); if (!o) return undefined;
  return {
    id: o.id, title: tx(o.title), positionIds: [], status: 'publiee', publishedAt: o.publishedAt, filled: 0, location: placeOf(o), contract: o.contract, grade: '', internalOnly: o.internal,
    channels: { linkedin: false, wttj: false, indeed: false }, body: { intro: '', mission: tx(o.mission), profil: tx(o.profil), perks: [], process: [] },
  };
}

export const cityL = (c: string) => (en() ? CITIES[c]?.en ?? c : c);
const COUNTRY_L: Record<string, T2> = { FR: ['France', 'France'], UK: ['Royaume-Uni', 'United Kingdom'] };
export const remoteL = (r: Remote) => (r === 'full' ? L('Full remote', 'Fully remote') : r === 'hybride' ? L('Hybride', 'Hybrid') : L('Sur site', 'On site'));
/** Lieux de l'offre en une ligne : « Lyon, Paris ou Nantes », « Full remote (France ou Royaume-Uni) ». */
export function placeOf(o: COffer) {
  if (o.remote === 'full') return `${L('Full remote', 'Fully remote')}${o.remoteIn?.length ? ` (${o.remoteIn.map(c => tx(COUNTRY_L[c])).join(L(' ou ', ' or '))})` : ''}`;
  const l = o.cities.map(cityL);
  return l.length > 1 ? `${l.slice(0, -1).join(', ')}${L(' ou ', ' or ')}${l[l.length - 1]}` : l[0] ?? '';
}
const countriesOf = (o: COffer): string[] => (o.remote === 'full' ? o.remoteIn ?? ['FR'] : o.cities.map(c => CITIES[c]?.country ?? 'FR'));
const regionsOf = (o: COffer): string[] => o.cities.map(c => (CITIES[c] ? tx(CITIES[c].region) : c));
export const offerUrl = (s: State, o: COffer) => `https://${siteOf(s, o.brand).domain}/${L('offres', 'jobs')}/${o.id}`;

// ---------- Filtres (site carrière et espace Offres ouvertes) ----------

export type Filters = { q: string; family: string; country: string; region: string; remote: string; city: string; brand: string };
const NOF: Filters = { q: '', family: '', country: '', region: '', remote: '', city: '', brand: '' };
export function applyFilters(l: COffer[], f: Filters) {
  const q = norm(f.q.trim());
  return l.filter(o => (!q || norm(`${tx(o.title)} ${tx(o.family)} ${placeOf(o)} ${regionsOf(o).join(' ')}`).includes(q))
    && (!f.family || tx(o.family) === f.family) && (!f.country || countriesOf(o).includes(f.country)) && (!f.region || regionsOf(o).includes(f.region))
    && (!f.remote || o.remote === f.remote) && (!f.city || o.cities.includes(f.city)) && (!f.brand || o.brand === f.brand));
}
const uniq = (l: string[]) => [...new Set(l)].sort((a, b) => a.localeCompare(b));

function FilterBar({ list, f, set, show, brands }: { list: COffer[]; f: Filters; set: (f: Filters) => void; show: CSite['filters']; brands?: { id: string; name: string }[] }) {
  const sel = (k: keyof Filters, label: string, opts: [string, string][], tid: string) => (
    <select className="input crs-sel" value={f[k]} onChange={e => set({ ...f, [k]: e.target.value, ...(k === 'country' ? { region: '' } : {}) })} aria-label={label} data-testid={tid}>
      <option value="">{label}</option>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
  const fams = uniq(list.map(o => tx(o.family)));
  const ctrs = uniq(list.flatMap(countriesOf));
  const regs = uniq(list.filter(o => !f.country || countriesOf(o).includes(f.country)).flatMap(regionsOf));
  const active = Object.values(f).some(Boolean);
  return (
    <div className="crs-filters" data-testid="cr-filters">
      <input className="input crs-q" value={f.q} onChange={e => set({ ...f, q: e.target.value })} placeholder={L('Métier, ville, mot-clé', 'Job, city, keyword')} aria-label={L('Rechercher', 'Search')} data-testid="cr-q" />
      {brands && brands.length > 1 && sel('brand', L('Toutes les marques', 'All brands'), brands.map(b => [b.id, b.name]), 'cr-f-brand')}
      {show.family && sel('family', L('Famille de métiers', 'Job family'), fams.map(x => [x, x]), 'cr-f-family')}
      {show.country && sel('country', L('Pays', 'Country'), ctrs.map(c => [c, tx(COUNTRY_L[c] ?? [c, c])]), 'cr-f-country')}
      {show.region && sel('region', L('Région', 'Region'), regs.map(x => [x, x]), 'cr-f-region')}
      {show.remote && sel('remote', L('Télétravail', 'Remote work'), [['full', L('Full remote', 'Fully remote')], ['hybride', L('Hybride', 'Hybrid')], ['site', L('Sur site', 'On site')]], 'cr-f-remote')}
      {active && <button className="link sm" onClick={() => set(NOF)}>{L('Effacer', 'Clear')}</button>}
    </div>
  );
}

// ---------- Carte (optionnelle) ----------

const FR_SHAPE = [[-4.7, 48.4], [-1.6, 49.6], [1.6, 50.9], [2.5, 51.1], [4.2, 49.9], [8.2, 49.0], [7.6, 47.6], [6.8, 46.4], [7.7, 44.1], [6.5, 43.1], [3.1, 43.1], [3.1, 42.4], [-1.8, 43.4], [-1.2, 46.2], [-2.5, 47.3], [-4.7, 48.4]];
const UK_SHAPE = [[-5.7, 50.0], [1.4, 51.2], [1.7, 52.7], [0.3, 53.5], [-1.6, 55.6], [-2.0, 57.6], [-3.5, 58.6], [-5.0, 58.6], [-6.2, 56.6], [-4.9, 55.0], [-3.0, 54.9], [-3.3, 53.4], [-4.6, 53.3], [-4.2, 51.7], [-5.7, 50.0]];
const px = (lon: number, lat: number) => [(lon + 7) * 18, (59 - lat) * 19.5];
const path = (l: number[][]) => 'M' + l.map(([a, b]) => px(a, b).map(n => n.toFixed(1)).join(' ')).join(' L') + ' Z';

function OffersMap({ list, city, onCity, color }: { list: COffer[]; city: string; onCity: (c: string) => void; color: string }) {
  const counts = new Map<string, number>();
  list.forEach(o => o.cities.forEach(c => counts.set(c, (counts.get(c) ?? 0) + 1)));
  const remote = list.filter(o => o.remote === 'full').length;
  return (
    <div className="crs-map" data-testid="cr-map">
      <svg viewBox="0 0 300 330" role="img" aria-label={L('Carte des offres', 'Jobs map')}>
        <path d={path(UK_SHAPE)} className="land" /><path d={path(FR_SHAPE)} className="land" />
        {[...counts].filter(([c]) => CITIES[c]).map(([c, n]) => {
          const [x, y] = px(CITIES[c].lon, CITIES[c].lat);
          return (
            <g key={c} className={'pin' + (city === c ? ' on' : '')} onClick={() => onCity(city === c ? '' : c)} role="button" aria-label={`${cityL(c)} : ${n}`} data-city={c}>
              <circle cx={x} cy={y} r={7 + Math.min(6, n * 1.5)} style={{ fill: color }} /><text x={x} y={y + 3.5} textAnchor="middle">{n}</text>
              <text x={x + 12 + Math.min(6, n * 1.5)} y={y + 4} className="lbl">{cityL(c)}</text>
            </g>
          );
        })}
      </svg>
      <div className="crs-map-side">
        <small className="faint">{L('Touche une ville pour filtrer.', 'Tap a city to filter.')}</small>
        {remote > 0 && <span className="pill">{L(`${remote} offre${remote > 1 ? 's' : ''} en full remote, listée${remote > 1 ? 's' : ''} à part`, `${remote} fully remote job${remote > 1 ? 's' : ''}, listed separately`)}</span>}
        {city && <button className="link sm" onClick={() => onCity('')}>{L(`Toutes les villes (filtre : ${cityL(city)})`, `All cities (filter: ${cityL(city)})`)}</button>}
      </div>
    </div>
  );
}

// ---------- Partager une offre : par mail ou en copiant le lien ----------

export const openShare = (id: string) => window.dispatchEvent(new CustomEvent('orla-share', { detail: id }));
export function ShareHost() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => { const h = (e: Event) => setId(String((e as CustomEvent).detail)); window.addEventListener('orla-share', h); return () => window.removeEventListener('orla-share', h); }, []);
  return id ? <ShareSheet id={id} onClose={() => setId(null)} /> : null;
}
async function copy(text: string) { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } }

function ShareSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, act } = useStore();
  const o = offerById(s, id);
  const url = o ? offerUrl(s, o) : '';
  const [to, setTo] = useState('');
  const [msg, setMsg] = useState(() => o ? L(`Bonjour,\n\n${brandName(s, o.brand)} recrute : ${tx(o.title)} (${placeOf(o)}). L’offre pourrait t’intéresser :\n${url}\n\nÀ bientôt`, `Hi,\n\n${brandName(s, o.brand)} is hiring: ${tx(o.title)} (${placeOf(o)}). You might like this job:\n${url}\n\nSpeak soon`) : '');
  if (!o) return null;
  const okMail = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(to.trim());
  const send = () => {
    act.addMail({ to: to.trim(), toLabel: to.trim(), audience: 'autre', kind: L('Offre partagée', 'Shared job'), subject: L(`Offre : ${tx(o.title)}`, `Job: ${tx(o.title)}`), body: msg });
    act.toast(L(`Offre envoyée à ${to.trim()}`, `Job sent to ${to.trim()}`));
    onClose();
  };
  return (
    <Modal title={L('Partager l’offre', 'Share this job')} sub={`${tx(o.title)} · ${placeOf(o)}`} onClose={onClose}>
      <div className="col" style={{ gap: 14 }} data-testid="share-sheet">
        <div className="col" style={{ gap: 6 }}>
          <b>{L('Copier le lien', 'Copy the link')}</b>
          <div className="row" style={{ gap: 6 }}>
            <input className="input" readOnly value={url} onFocus={e => e.currentTarget.select()} style={{ flex: 1 }} data-testid="share-url" data-noi18n />
            <button className="btn" data-testid="share-copy" onClick={async () => { await copy(url); act.toast(L('Lien copié', 'Link copied')); onClose(); }}>{L('Copier', 'Copy')}</button>
          </div>
          {o.internal && <small className="faint">{L('Offre réservée aux collaborateurs : le lien ne s’ouvre que pour une personne connectée à Orla.', 'Employees only job: the link only opens for someone signed in to Orla.')}</small>}
        </div>
        <div className="col" style={{ gap: 6 }}>
          <b>{L('Envoyer par mail', 'Send by email')}</b>
          <input className="input" type="email" value={to} onChange={e => setTo(e.target.value)} placeholder={L('Adresse mail de la personne', 'Their email address')} data-testid="share-to" data-noi18n />
          <textarea className="input" rows={6} value={msg} onChange={e => setMsg(e.target.value)} data-testid="share-msg" data-noi18n />
          <button className="btn primary" style={{ alignSelf: 'flex-end' }} disabled={!okMail} onClick={send} data-testid="share-send">{L('Envoyer', 'Send')}</button>
        </div>
      </div>
    </Modal>
  );
}

// ---------- Pages réservées aux collaborateurs ----------

export function internalPagesFor(s: State): CPage[] {
  const b = myBrand(s);
  return careersCfg(s).on ? careersCfg(s).pages.filter(p => p.scope === 'groupe' || p.scope === b) : [];
}
export function InternalPagesStrip() {
  const { s } = useStore();
  const [open, setOpen] = useState<CPage | null>(null);
  const l = internalPagesFor(s);
  if (!l.length) return null;
  return (
    <section className="card" data-testid="int-pages">
      <div className="card-h"><h3>{L('À lire avant de postuler', 'Read before you apply')}</h3><small className="faint">{L('Réservé aux collaborateurs', 'Employees only')}</small></div>
      <div className="crs-pages">{l.map(p => (
        <button key={p.id} className="crs-page" onClick={() => setOpen(p)} data-page={p.id}>
          <b>{en() ? p.titleEn || p.title : p.title}</b><small className="faint">{p.scope === 'groupe' ? L('Tout le groupe', 'Whole group') : brandName(s, p.scope)}</small>
        </button>
      ))}</div>
      {open && <Modal title={en() ? open.titleEn || open.title : open.title} onClose={() => setOpen(null)}>
        <div className="crs-text" data-testid="int-page">{(en() ? open.textEn || open.text : open.text).split('\n').map((x, i) => <p key={i}>{x}</p>)}</div>
      </Modal>}
    </section>
  );
}

// ---------- Site carrière public (aperçu) ----------

function Block({ b, color }: { b: CBlock; color: string }) {
  const t = en() ? b.titleEn || b.title : b.title; const x = en() ? b.textEn || b.text : b.text;
  const tone = ['', 'linear-gradient(135deg,#f6d8b8,#9fd3cf)', 'linear-gradient(135deg,#1b3a42,#3fb5ad)', 'linear-gradient(135deg,#e98a5f,#f8e9e1)'][b.tone ?? 1] || 'linear-gradient(135deg,#dfe7ea,#b9c9cf)';
  return (
    <article className={'crs-block k-' + b.kind} data-kind={b.kind}>
      {b.kind === 'image' && <div className="crs-media" style={{ background: b.img ? `url("${b.img}") center/cover` : tone }} role="img" aria-label={t} />}
      {b.kind === 'video' && <div className="crs-media vid" style={{ background: tone }}><span className="play" style={{ color }} aria-hidden="true">▶</span><small>{b.url}</small></div>}
      <h3>{t}</h3>
      {x.split('\n').map((p, i) => <p key={i}>{p}</p>)}
    </article>
  );
}

/** Aperçu du site carrière d'une marque, tel que le voit un candidat (ou intégré dans le site de l'entreprise). */
export function CareersSitePage() {
  const { s, act } = useStore();
  const c = careersCfg(s);
  const sites = c.sites.filter(x => x.on);
  const [brand, setBrand] = useState(s.pageArg && sites.some(x => x.brand === s.pageArg) ? s.pageArg : sites[0]?.brand ?? 'orfeo');
  const site = siteOf(s, brand);
  const list = allOffers(s, { publicOnly: true, brand });
  const [f, setF] = useState<Filters>(NOF);
  const [n, setN] = useState(8);
  const [open, setOpen] = useState<COffer | null>(null);
  useEffect(() => { setF(NOF); setN(8); }, [brand]);
  useEffect(() => { if (s.pageArg && sites.some(x => x.brand === s.pageArg)) setBrand(s.pageArg); }, [s.pageArg]);
  const shown = applyFilters(list, f);
  if (!c.on || !sites.length) return <section className="card"><p>{L('L’espace carrière est désactivé (Administration > Recrutement > Espace carrière).', 'The careers space is off (Administration > Recruiting > Careers space).')}</p></section>;
  return (
    <div className="crs-site" style={{ ['--cr' as string]: site.color }} data-testid="careers-site" data-brand={brand}>
      <div className="crs-bar">
        <span className="crs-url" data-noi18n>{`https://${site.domain}`}</span>
        <span className="faint">{L('Aperçu du site carrière public', 'Public careers site preview')}</span>
        {sites.length > 1 && <div className="seg" role="tablist">{sites.map(x => <button key={x.brand} className={x.brand === brand ? 'on' : ''} onClick={() => setBrand(x.brand)} data-testid={'cr-brand-' + x.brand}>{brandName(s, x.brand)}</button>)}</div>}
        {['rh', 'recruteur', 'drh'].includes(s.role) && <button className="link sm" onClick={() => act.go('parametrage', 'recrutement/carriere')}>{L('Modifier le site', 'Edit the site')}</button>}
      </div>
      {isLeilaCandidate(s) && <div className="callout" data-testid="cr-leila">
        <span className="ico">✦</span>
        <span>{leilaApplied(s) ? L('Tu es Leïla Karimi, candidate. Ta candidature est envoyée : la suite se joue côté Lucie, recruteuse.', 'You are Leïla Karimi, a candidate. Your application is sent: the next step is on Lucie’s side, the recruiter.')
          : journeyOfferOpen(s) ? L('Tu es Leïla Karimi, Product owner chez Kardinal. Tu découvres Orféo sur son site carrière : ouvre l’offre Product project manager et postule.', 'You are Leïla Karimi, Product owner at Kardinal. You discover Orféo on its careers site: open the Product project manager job and apply.')
          : L('Tu es Leïla Karimi, candidate. L’offre de Marc n’est pas encore publiée : crée-la d’abord en Marc puis Lucie (actes 1 et 2.1).', 'You are Leïla Karimi, a candidate. Marc’s job is not published yet: create it first as Marc then Lucie (acts 1 and 2.1).')}</span>
      </div>}
      <header className="crs-hero">
        <div className="crs-logo">{brandName(s, brand)}</div>
        <h1>{en() ? site.taglineEn || site.tagline : site.tagline}</h1>
        <button className="btn" onClick={() => document.getElementById('cr-offers')?.scrollIntoView({ behavior: 'smooth' })}>{L(`Voir les ${list.length} offres`, `See the ${list.length} jobs`)}</button>
      </header>
      <div className="crs-blocks">{site.blocks.map(b => <Block key={b.id} b={b} color={site.color} />)}</div>
      <section className="crs-offers" id="cr-offers">
        <h2>{L('Nos offres', 'Our jobs')} <small className="faint num">{shown.length}</small></h2>
        <FilterBar list={list} f={f} set={x => { setF(x); setN(8); }} show={site.filters} />
        {site.map && <OffersMap list={applyFilters(list, { ...f, city: '' })} city={f.city} onCity={city => setF({ ...f, city })} color={site.color} />}
        <div className="crs-list" data-testid="cr-list">
          {shown.slice(0, n).map(o => (
            <button key={o.id} className="crs-offer" onClick={() => setOpen(o)} data-offer={o.id}>
              <b>{tx(o.title)}</b>
              <span className="faint">{`${placeOf(o)} · ${o.contract}`}</span>
              <span className="row" style={{ gap: 6, flexWrap: 'wrap' }}><span className="pill">{tx(o.family)}</span><span className={'pill' + (o.remote === 'full' ? ' accent' : '')}>{remoteL(o.remote)}</span>{o.cities.length > 1 && <span className="pill">{L(`${o.cities.length} lieux`, `${o.cities.length} locations`)}</span>}</span>
            </button>
          ))}
          {!shown.length && <p className="faint">{L('Aucune offre ne correspond à ces filtres.', 'No job matches these filters.')}</p>}
        </div>
        {shown.length > n && <button className="btn ghost" onClick={() => setN(n + 8)} data-testid="cr-more">{L(`Afficher plus (${shown.length - n})`, `Show more (${shown.length - n})`)}</button>}
      </section>
      <footer className="crs-foot faint">{L(`${brandName(s, brand)} · Site carrière propulsé par Orla`, `${brandName(s, brand)} · Careers site powered by Orla`)}</footer>
      {open && <CareerOfferModal o={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

const CAND_DEMO = { name: 'Hugo Lambert', email: 'hugo.lambert@exemple.fr', current: 'Data analyst', company: 'Transvia', location: 'Lyon', years: 3 };
/** L'offre du parcours (créée pendant la démo par Marc et Lucie) : c'est Leïla qui y postule. */
export const isJourneyJob = (o: { id: string; sample?: boolean }) => !o.sample && !SEEDED_JOBS.includes(o.id) && !SAMPLE_OFFERS.some(x => x.id === o.id);
/** Leïla avant son embauche : candidate, elle ne voit que le site carrière public. */
export const isLeilaCandidate = (s: State) => s.role === 'journeh' && (!s.onboarding || s.onboarding.candidateId !== 'cand-journeh');
/** L'offre du parcours est publiée : Leïla peut y postuler. */
export const journeyOfferOpen = (s: State) => publishedJobs(s).some(j => isJourneyJob(j));
export const leilaApplied = (s: State) => !!s.candidates.find(c => c.id === 'cand-journeh')?.siteApplied;
/** Détail d'une offre sur le site carrière, avec la candidature classique ou avec Orla. */
function CareerOfferModal({ o, onClose }: { o: COffer; onClose: () => void }) {
  const { s, act } = useStore();
  const [step, setStep] = useState<'offer' | 'form' | 'done'>('offer');
  const [chat, setChat] = useState(false);
  const [v, setV] = useState({ name: '', email: '', cv: '', msg: '', ok: false });
  const job = s.jobs.find(j => j.id === o.id) ?? sampleJob(o.id)!;
  const full = s.jobs.find(j => j.id === o.id);
  const process = full?.body.process?.length ? full.body.process : [];
  const valid = v.name.trim().length > 2 && /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v.email.trim()) && !!v.cv && v.ok;
  const leila = isJourneyJob(o);
  const submit = () => {
    if (leila) {
      act.leilaApplies(L(`Candidature déposée sur le site carrière (${v.cv}).${v.msg ? ' Message : ' + v.msg : ''}`, `Application submitted on the careers site (${v.cv}).${v.msg ? ' Message: ' + v.msg : ''}`), 'form');
      setStep('done'); return;
    }
    const c: Candidate = {
      id: 'c-site-' + Date.now().toString(36), name: v.name.trim(), email: v.email.trim(), current: v.name.trim() === CAND_DEMO.name ? CAND_DEMO.current : L('À compléter', 'To be completed'),
      company: v.name.trim() === CAND_DEMO.name ? CAND_DEMO.company : '', location: o.cities[0] ?? '', years: v.name.trim() === CAND_DEMO.name ? CAND_DEMO.years : 0,
      source: 'Site carrière', stars: 0, match: 74, reasons: [L('CV lu par Orla : SQL et tableaux de bord', 'CV read by Orla: SQL and dashboards')], gaps: [], stage: 'nouveau', hue: 210, jobId: o.id, appliedAt: s.today,
      notes: [{ stage: 'nouveau', by: 'orla', date: s.today, text: L(`Candidature déposée sur le site carrière (${v.cv}).${v.msg ? ' Message : ' + v.msg : ''}`, `Application submitted on the careers site (${v.cv}).${v.msg ? ' Message: ' + v.msg : ''}`) }],
      consent: { status: 'accepte', sent: s.today, deadline: s.today, answered: s.today, until: addDays(s.today, 730) },
    } as Candidate;
    act.applyCandidate(c, 'form');
    setStep('done');
  };
  const demoFill = () => leila ? setV({ name: 'Leïla Karimi', email: 'leila.karimi@gmail.com', cv: 'leila_karimi_cv.pdf', msg: L('Six ans de produit chez Kardinal, sur l’optimisation de tournées : votre mission me parle beaucoup.', 'Six years of product at Kardinal, on route optimisation: your mission really speaks to me.'), ok: true }) : setV({ name: CAND_DEMO.name, email: CAND_DEMO.email, cv: 'hugo_lambert_cv.pdf', msg: L('Votre produit me parle, je travaille déjà avec des transporteurs.', 'Your product speaks to me, I already work with carriers.'), ok: true });
  if (chat) return <ChatApplyModal job={job} leila={leila} onClose={() => { setChat(false); onClose(); }} />;
  return (
    <Modal wide title={tx(o.title)} sub={`${brandName(s, o.brand)} · ${placeOf(o)} · ${o.contract}`} onClose={onClose}
      footer={step === 'offer' ? <>
        <button className="btn ghost" onClick={() => openShare(o.id)}>{L('Partager', 'Share')}</button>
        {s.config.chatApply?.on && !(leila && leilaApplied(s)) && <button className="btn" onClick={() => setChat(true)} data-testid="cr-apply-orla">{L('Postuler avec Orla', 'Apply with Orla')}</button>}
        <button className="btn primary" disabled={leila && leilaApplied(s)} onClick={() => setStep('form')} data-testid="cr-apply">{L('Postuler', 'Apply')}</button>
      </> : step === 'form' ? <>
        <button className="btn ghost" onClick={() => setStep('offer')}>{L('Retour', 'Back')}</button>
        <button className="btn primary" disabled={!valid} onClick={submit} data-testid="cr-send">{L('Envoyer ma candidature', 'Send my application')}</button>
      </> : <button className="btn primary" onClick={onClose}>{L('Fermer', 'Close')}</button>}>
      {step === 'offer' && leila && leilaApplied(s) && <div className="callout" style={{ marginBottom: 10 }}><span className="ico">✓</span><span>{L('Leïla a déjà postulé sur cette offre.', 'Leïla has already applied for this job.')}</span></div>}
      {step === 'offer' && <div className="col" style={{ gap: 10 }} data-testid="cr-detail">
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}><span className="pill">{tx(o.family)}</span><span className={'pill' + (o.remote === 'full' ? ' accent' : '')}>{remoteL(o.remote)}</span>{o.cities.map(c => <span key={c} className="pill">{cityL(c)}</span>)}</div>
        <h4 style={{ margin: '6px 0 0' }}>{L('Ta mission', 'Your role')}</h4><p style={{ margin: 0 }}>{tx(o.mission)}</p>
        <h4 style={{ margin: '6px 0 0' }}>{L('Ton profil', 'About you')}</h4><p style={{ margin: 0 }}>{tx(o.profil)}</p>
        {process.length > 0 && <><h4 style={{ margin: '6px 0 0' }}>{L('Le process', 'The process')}</h4><ol style={{ margin: 0, paddingLeft: 18 }}>{process.map(x => <li key={x}>{x}</li>)}</ol></>}
      </div>}
      {step === 'form' && <div className="col" style={{ gap: 10 }} data-testid="cr-form">
        <button className="btn ghost sm demo-sim" style={{ alignSelf: 'flex-start' }} onClick={demoFill} data-testid="cr-demo">{leila ? L('Démo : remplir comme Leïla Karimi', 'Demo: fill in as Leïla Karimi') : L('Démo : remplir comme Hugo Lambert', 'Demo: fill in as Hugo Lambert')}</button>
        <div className="field"><label>{L('Prénom et nom', 'Full name')}</label><input className="input" value={v.name} onChange={e => setV({ ...v, name: e.target.value })} data-testid="cr-name" data-noi18n /></div>
        <div className="field"><label>{L('Adresse mail', 'Email')}</label><input className="input" type="email" value={v.email} onChange={e => setV({ ...v, email: e.target.value })} data-testid="cr-email" data-noi18n /></div>
        <div className="field"><label>{L('CV', 'CV')}</label>
          {v.cv ? <span className="row" style={{ gap: 8 }}><span className="pill">{v.cv}</span><button className="link sm" onClick={() => setV({ ...v, cv: '' })}>{L('Changer', 'Change')}</button></span>
            : <input className="input" type="file" accept=".pdf,.doc,.docx" onChange={e => setV({ ...v, cv: e.target.files?.[0]?.name ?? '' })} data-testid="cr-cv" />}
          <small className="faint">{L('Orla lit ton CV pour le recruteur : pas de formulaire à recopier.', 'Orla reads your CV for the recruiter: no form to copy it into.')}</small></div>
        <div className="field"><label>{L('Un mot pour le recruteur (facultatif)', 'A note for the recruiter (optional)')}</label><textarea className="input" rows={3} value={v.msg} onChange={e => setV({ ...v, msg: e.target.value })} data-noi18n /></div>
        <label className="check"><input type="checkbox" checked={v.ok} onChange={e => setV({ ...v, ok: e.target.checked })} data-testid="cr-ok" /><span>{L(`J’accepte que ${brandName(s, o.brand)} conserve ma candidature 2 ans pour d’autres offres`, `I agree that ${brandName(s, o.brand)} keeps my application for 2 years for other jobs`)}</span></label>
      </div>}
      {step === 'done' && <div className="callout" data-testid="cr-done"><span className="ico">✓</span><span>{L(`Merci ${v.name.split(' ')[0]} ! Ta candidature est bien arrivée. Tu recevras une réponse sous 10 jours ouvrés, à chaque étape.`, `Thanks ${v.name.split(' ')[0]}! Your application has arrived. You will hear back within 10 working days, at every step.`)}</span></div>}
    </Modal>
  );
}

// ---------- Administration > Recrutement > Espace carrière ----------

const uid = () => Math.random().toString(36).slice(2, 8);
export function CareersSettings() {
  const { s, act } = useStore();
  const c = careersCfg(s);
  const [brand, setBrand] = useState(c.sites[0]?.brand ?? 'orfeo');
  const [embed, setEmbed] = useState<'script' | 'iframe'>('script');
  const site = siteOf(s, brand);
  const save = (p: Partial<CareersCfg>) => act.setConfig({ careers: { ...c, ...p } });
  const setSite = (p: Partial<CSite>) => save({ sites: c.sites.map(x => (x.brand === brand ? { ...x, ...p } : x)) });
  const fld = (k: 'title' | 'text') => (en() ? (k + 'En') as 'titleEn' | 'textEn' : k);
  const setBlock = (id: string, p: Partial<CBlock>) => setSite({ blocks: site.blocks.map(b => (b.id === id ? { ...b, ...p } : b)) });
  const move = (i: number, d: number) => { const l = [...site.blocks]; const [b] = l.splice(i, 1); l.splice(i + d, 0, b); setSite({ blocks: l }); };
  const add = (kind: CBlock['kind']) => setSite({ blocks: [...site.blocks, { id: 'b-' + uid(), kind, title: kind === 'video' ? L('Nouvelle vidéo', 'New video') : kind === 'image' ? L('Nouvelle image', 'New image') : L('Nouveau texte', 'New text'), text: '', tone: 1 }] });
  const addProcess = () => {
    const steps = s.config.recruitStages.filter(x => !['nouveau', 'embauche', 'refuse'].includes(x.id)).map((x, i) => `${i + 1}. ${x.label}`);
    setSite({ blocks: [...site.blocks, { id: 'b-' + uid(), kind: 'texte', title: L('Notre process de recrutement', 'Our hiring process'), text: [...steps, L(`${steps.length + 1}. Une réponse sous 10 jours ouvrés, à chaque étape.`, `${steps.length + 1}. An answer within 10 working days, at every step.`)].join('\n') }] });
    act.toast(L('Orla a rédigé le process à partir des étapes de ton pipeline', 'Orla wrote the process from your pipeline stages'));
  };
  const code = embed === 'script'
    ? `<div id="orla-careers"></div>\n<script src="https://${site.domain}/embed.js" data-brand="${brand}" data-lang="${LANG}" async></script>`
    : `<iframe src="https://${site.domain}/?embed=1" title="${L('Offres', 'Jobs')} ${brandName(s, brand)}" style="width:100%;min-height:900px;border:0"></iframe>`;
  const setPage = (id: string, p: Partial<CPage>) => save({ pages: c.pages.map(x => (x.id === id ? { ...x, ...p } : x)) });
  const brands = groupOf(s).brands;
  return (
    <div className="col" style={{ gap: 12 }} data-testid="adm-careers">
      <div className="card col">
        <h3>{L('Espace carrière', 'Careers space')}</h3>
        <p className="faint" style={{ margin: 0 }}>{L('Un site carrière par marque, prêt à intégrer en une ligne dans ton site institutionnel. Les offres publiées dans le recrutement y apparaissent seules ; tu gères les contenus et les filtres.', 'One careers site per brand, ready to embed in one line in your corporate website. Jobs published in recruiting appear there on their own; you manage the content and the filters.')}</p>
        <label className="check"><input type="checkbox" checked={c.on} onChange={e => { save({ on: e.target.checked }); act.toast(e.target.checked ? L('Espace carrière activé', 'Careers space on') : L('Espace carrière désactivé', 'Careers space off')); }} /><span>{L('Activer l’espace carrière', 'Turn on the careers space')}</span></label>
        <label className="check"><input type="checkbox" checked={c.samples} onChange={e => save({ samples: e.target.checked })} data-testid="cr-samples" /><span>{L(`Démo : ajouter ${SAMPLE_OFFERS.length} offres d’exemple pour voir le site à l’échelle`, `Demo: add ${SAMPLE_OFFERS.length} sample jobs to see the site at scale`)}</span></label>
      </div>
      {c.on && <>
        <div className="seg" role="tablist" aria-label={L('Marque', 'Brand')}>{c.sites.map(x => <button key={x.brand} className={x.brand === brand ? 'on' : ''} onClick={() => setBrand(x.brand)} data-testid={'adm-cr-' + x.brand}>{L('Site ', 'Site ')}{brandName(s, x.brand)}</button>)}</div>
        <div className="card col" data-testid="adm-cr-site">
          <div className="card-h"><h3>{L(`Site carrière ${brandName(s, brand)}`, `${brandName(s, brand)} careers site`)}</h3><button className="btn sm" onClick={() => act.go('carriere', brand)} data-testid="adm-cr-view">{L('Voir le site', 'View the site')}</button></div>
          <label className="check"><input type="checkbox" checked={site.on} onChange={e => setSite({ on: e.target.checked })} /><span>{L('Site en ligne', 'Site online')}</span></label>
          <div className="field"><label>{L('Adresse', 'Address')}</label><input className="input" value={site.domain} onChange={e => setSite({ domain: e.target.value })} data-noi18n /></div>
          <div className="field"><label>{L('Accroche', 'Tagline')}</label><input className="input" value={en() ? site.taglineEn || site.tagline : site.tagline} onChange={e => setSite(en() ? { taglineEn: e.target.value } : { tagline: e.target.value })} data-noi18n /></div>
          <div className="row" style={{ gap: 8 }}><span>{L('Couleur de la marque', 'Brand colour')}</span><input type="color" value={site.color} onChange={e => setSite({ color: e.target.value })} aria-label={L('Couleur', 'Colour')} /></div>
          <b style={{ marginTop: 6 }}>{L('Filtres proposés aux candidats', 'Filters offered to candidates')}</b>
          <div className="row" style={{ gap: 14, flexWrap: 'wrap' }}>{([['family', L('Famille de métiers', 'Job family')], ['country', L('Pays', 'Country')], ['region', L('Région', 'Region')], ['remote', L('Télétravail', 'Remote work')]] as const).map(([k, l]) => <label key={k} className="check"><input type="checkbox" checked={site.filters[k]} onChange={e => setSite({ filters: { ...site.filters, [k]: e.target.checked } })} /><span>{l}</span></label>)}</div>
          <label className="check"><input type="checkbox" checked={site.map} onChange={e => setSite({ map: e.target.checked })} data-testid="adm-cr-map" /><span>{L('Afficher une carte des offres', 'Show a jobs map')}<small className="faint">{L('Utile quand les postes sont sur des sites ; les offres en full remote restent listées à part.', 'Useful when jobs are on sites; fully remote jobs stay listed separately.')}</small></span></label>
          <b style={{ marginTop: 6 }}>{L('Intégrer dans ton site', 'Embed in your website')}</b>
          <div className="seg sm">{(['script', 'iframe'] as const).map(k => <button key={k} className={embed === k ? 'on' : ''} onClick={() => setEmbed(k)}>{k === 'script' ? L('Widget (recommandé)', 'Widget (recommended)') : 'iframe'}</button>)}</div>
          <pre className="crs-code" data-testid="cr-embed" data-noi18n>{code}</pre>
          <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={async () => { await copy(code); act.toast(L('Code d’intégration copié', 'Embed code copied')); }}>{L('Copier le code', 'Copy the code')}</button>
          <small className="faint">{L('Le widget reprend les polices de ton site et se met à jour seul à chaque offre publiée.', 'The widget uses your website fonts and updates itself with every published job.')}</small>
        </div>
        <div className="card col" data-testid="adm-cr-blocks">
          <h3>{L('Contenus : culture, valeurs, process', 'Content: culture, values, process')}</h3>
          {site.blocks.map((b, i) => (
            <div key={b.id} className="crs-edit" data-block={b.id}>
              <div className="row" style={{ justifyContent: 'space-between', gap: 6 }}>
                <span className="pill">{b.kind === 'texte' ? L('Texte', 'Text') : b.kind === 'image' ? 'Image' : L('Vidéo', 'Video')}</span>
                <span className="row" style={{ gap: 4 }}>
                  <button className="btn ghost sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label={L('Monter', 'Move up')}>↑</button>
                  <button className="btn ghost sm" disabled={i === site.blocks.length - 1} onClick={() => move(i, 1)} aria-label={L('Descendre', 'Move down')}>↓</button>
                  <button className="btn ghost sm" onClick={() => setSite({ blocks: site.blocks.filter(x => x.id !== b.id) })}>{L('Retirer', 'Remove')}</button>
                </span>
              </div>
              <input className="input" value={(b[fld('title')] as string) || b.title} onChange={e => setBlock(b.id, { [fld('title')]: e.target.value })} aria-label={L('Titre', 'Title')} data-noi18n />
              <textarea className="input" rows={3} value={(b[fld('text')] as string) ?? b.text} onChange={e => setBlock(b.id, { [fld('text')]: e.target.value })} aria-label={L('Texte', 'Text')} data-noi18n />
              {b.kind === 'image' && <input className="input" type="file" accept="image/*" onChange={e => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => setBlock(b.id, { img: String(r.result) }); r.readAsDataURL(f); }} aria-label={L('Image', 'Image')} />}
              {b.kind === 'video' && <input className="input" value={b.url ?? ''} onChange={e => setBlock(b.id, { url: e.target.value })} placeholder={L('Lien YouTube, Vimeo ou fichier', 'YouTube, Vimeo or file link')} aria-label={L('Lien de la vidéo', 'Video link')} data-noi18n />}
            </div>
          ))}
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <button className="btn sm" onClick={() => add('texte')} data-testid="cr-add-text">{L('+ Texte', '+ Text')}</button>
            <button className="btn sm" onClick={() => add('image')}>{L('+ Image', '+ Image')}</button>
            <button className="btn sm" onClick={() => add('video')}>{L('+ Vidéo', '+ Video')}</button>
            <button className="btn sm" onClick={addProcess} data-testid="cr-add-process"><span className="ai-chip">IA</span>{L('Process depuis le pipeline', 'Process from the pipeline')}</button>
          </div>
        </div>
        <div className="card col" data-testid="adm-cr-pages">
          <h3>{L('Pages réservées aux collaborateurs', 'Employees only pages')}</h3>
          <p className="faint" style={{ margin: 0 }}>{L('Visibles dans Offres ouvertes, jamais sur le site public. Une page vaut pour tout le groupe ou pour une seule marque.', 'Shown in Open jobs, never on the public site. A page applies to the whole group or to one brand.')}</p>
          {c.pages.map(p => (
            <div key={p.id} className="crs-edit" data-ipage={p.id}>
              <div className="row" style={{ gap: 6, justifyContent: 'space-between' }}>
                <select className="input" style={{ width: 'auto' }} value={p.scope} onChange={e => setPage(p.id, { scope: e.target.value })} aria-label={L('Pour qui', 'For whom')}>
                  <option value="groupe">{L('Toutes les marques', 'All brands')}</option>{brands.map(b => <option key={b.id} value={b.id}>{L('Seulement ', 'Only ')}{b.name}</option>)}
                </select>
                <button className="btn ghost sm" onClick={() => save({ pages: c.pages.filter(x => x.id !== p.id) })}>{L('Retirer', 'Remove')}</button>
              </div>
              <input className="input" value={(en() ? p.titleEn : p.title) ?? p.title} onChange={e => setPage(p.id, en() ? { titleEn: e.target.value } : { title: e.target.value })} aria-label={L('Titre', 'Title')} data-noi18n />
              <textarea className="input" rows={3} value={(en() ? p.textEn : p.text) ?? p.text} onChange={e => setPage(p.id, en() ? { textEn: e.target.value } : { text: e.target.value })} aria-label={L('Texte', 'Text')} data-noi18n />
            </div>
          ))}
          <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => save({ pages: [...c.pages, { id: 'p-' + uid(), scope: 'groupe', title: L('Nouvelle page', 'New page'), text: '' }] })} data-testid="cr-add-page">{L('+ Page interne', '+ Internal page')}</button>
        </div>
      </>}
    </div>
  );
}

// ---------- Accueil et espace Offres ouvertes ----------

/** Les trois offres les plus récentes pour la carte d'accueil, et le total. */
export function latestOffers(s: State, n = 3) { const l = allOffers(s); return { top: l.slice(0, n), total: l.length }; }
export { NOF, FilterBar, visOf };
export const useOfferList = () => {
  const { s } = useStore();
  return useMemo(() => allOffers(s), [s.jobs, s.today, s.config.careers]);
};
