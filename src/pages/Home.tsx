import { mgrOnbTasks } from '../onboard';
import { useNarrow } from '../simplify';
import React, { useState } from 'react';
import { balances } from '../selfservice';
import { leilaOf, journeyTodos } from '../journey';
import { MobilityCard, openOffer } from './Skills';
import { ReferralHomeCard } from './CandAdd';
import { offersFor, toAdd } from '../skills';
import { compTodos } from '../comp/CompReview';
import { useComp } from '../comp/store';
import { useStore, ROLE_PERSON, needsCeo, State } from '../store';
import { personById, COMPANY, Role } from '../data';
import { Avatar, PosStatus, ApprovalSteps, Modal, Field } from '../ui';
import { fmtDate, addDays, diffDays, nextBusinessDay } from '../util';
import { Mini, ACTIVE as ALL, byId, hash } from '../team';
import { SelfFormFill } from './Forms';
import { AbsenceRequest } from './Absences';
import { entriesOf } from '../absences';
import { brandOf, bgCss } from '../brand';
import { TPL_L } from '../forms';
import { thinJobs, staleApprovals, StaleList } from '../proactive';
import { meOf as personOf } from '../gamification';
import { openMail } from '../mailTone';
import { nudgeVisible, nudgeHideable, nudgeLabel, nudgeById } from '../nudges';
import { openKudo } from './Recognition';
import { kudosNudge } from '../gamification';
import { Icon, IconName } from '../icons';
import { REQUESTS } from '../team';
import { courseOf, enrollOf, meId } from '../learning';
import { Player } from './Learning';
import { askVela } from '../askVela';
import { t } from '../i18n';
import { groupOfRole } from '../homeConfig';
import { openOneOnOne, oneActionsFor } from '../veille5';
import { mandatoryStatus } from '../learning';
import { isOptionalTodo, mustOnlyFor, MustToggle } from '../todoMust';

// ---------- Personnes et profil ----------
function meOf(role: Role, onbStart?: string, st?: State): Mini {
  if (role === 'journeh') { const L = st ? leilaOf(st) : null; return { id: 'journeh', name: 'Leïla Karimi', title: L?.title ?? 'Product project manager', dept: L?.dept ?? 'Produit', location: L?.location ?? 'Lyon', hue: 12, managerId: L?.managerId ?? 'marc', hireDate: onbStart }; }
  return byId(ROLE_PERSON[role])!;
}
/** Mon équipe : mes collaborateurs si je suis manager, sinon les collègues qui ont le même manager. */
function teamOf(me: Mini) {
  const reports = ALL.filter(p => p.managerId === me.id);
  if (reports.length >= 3) return { label: 'Mon équipe', people: reports };
  return { label: 'Mes collègues', people: ALL.filter(p => p.id !== me.id && (p.managerId === me.managerId || p.dept === me.dept)).slice(0, 10) };
}

// ---------- Fil d'actualité ----------
type Topic = 'comm' | 'formation' | 'kudos' | 'evenement' | 'sondage' | 'arrivee' | 'produit';
type Post = {
  id: string; topic: Topic; author: string; when: number; text: string; img?: string; cap?: string;
  aud?: { dept?: string; site?: string; managers?: boolean; roles?: Role[] }; boost?: number;
  likes: number; comments: { who: string; text: string }[];
  course?: { title: string; mins: number; kind: string; why: string; mandatory?: string };
  event?: { date: string; place: string; going: number };
  poll?: { q: string; options: string[]; votes: number[] };
  to?: string; value?: string;
};
const BASE_POSTS: Post[] = [
  { id: 'p-transalp', topic: 'comm', author: 'julien', when: 0.1, text: 'Signature de Transalp Logistique, notre plus gros contrat en Italie. Bravo à toute l’équipe Sales et au Customer Success, et merci au Produit pour la démo sur mesure.', img: 'linear-gradient(135deg,#1d3b58,#3f8fb0)', cap: '+ 1,2 M€ d’ARR', likes: 81, comments: [{ who: 'claire', text: 'Énorme, bravo à tous !' }, { who: 'marc', text: 'Fiers de l’équipe 👏' }] },
  { id: 'p-secu', topic: 'formation', author: 'kevin', when: 0.3, text: 'Nouveau module généré avec Orla à partir de notre politique de sécurité : reconnaître un phishing en 2026. Il est court et se termine par un quiz.', likes: 22, comments: [], boost: 1.5, course: { title: 'Phishing et fraude au président, édition 2026', mins: 10, kind: 'E-learning', why: 'Obligatoire pour tous', mandatory: 'Avant le 31 décembre' } },
  { id: 'p-feedback', topic: 'formation', author: 'helene', when: 0.6, text: 'Pour les managers : la session « Donner un feedback qui fait progresser » revient en janvier, à distance. Trois heures très concrètes, avec des mises en situation.', aud: { managers: true }, likes: 14, comments: [], course: { title: 'Donner un feedback qui fait progresser', mins: 180, kind: 'Classe virtuelle', why: 'Recommandé pour les managers' } },
  { id: 'p-kudos-lea', topic: 'kudos', author: 'marc', to: 'lea', when: 1.2, text: 'Kudos à Léa pour la refonte du module de planification : 30 % de temps de saisie en moins chez nos clients pilotes.', aud: { dept: 'Produit' }, likes: 36, comments: [{ who: 'sami', text: 'Bien mérité !' }] },
  { id: 'p-lyon', topic: 'comm', author: 'sonia', when: 1.5, text: 'Les nouveaux espaces du 3e étage à Lyon sont prêts. Salle de réunion « Rhône » réservable dès lundi, et le café de spécialité est arrivé.', img: 'linear-gradient(135deg,#3a7d74,#c9b48a)', cap: 'Lyon, 3e étage', aud: { site: 'Lyon' }, likes: 34, comments: [] },
  { id: 'p-data', topic: 'formation', author: 'ines', when: 2, text: 'Un parcours data pour les équipes Produit et Tech : lire un dashboard, poser une bonne question, éviter les pièges classiques. Quatre modules de 15 minutes.', aud: { dept: 'Produit' }, likes: 11, comments: [], course: { title: 'Data literacy pour les équipes produit', mins: 60, kind: 'Parcours', why: 'Recommandé pour ton équipe' } },
  { id: 'p-xmas', topic: 'evenement', author: 'sonia', when: 2.5, text: 'Soirée de fin d’année le 18 décembre. Lyon et Paris en présentiel, Nantes et Londres en visio avec un apéritif livré.', likes: 58, comments: [{ who: 'ethan', text: 'Looking forward to it from London!' }], event: { date: '2026-12-18', place: 'Lyon, La Sucrière et en visio', going: 142 } },
  { id: 'p-poll', topic: 'sondage', author: 'manon', when: 3, text: 'On prépare la newsletter de janvier.', likes: 9, comments: [], poll: { q: 'Quel sujet voulez-vous voir en premier ?', options: ['La roadmap 2027', 'Les coulisses du support', 'Portrait de l’équipe de Londres'], votes: [48, 21, 30] } },
  { id: 'p-hack', topic: 'produit', author: 'lea', when: 4, text: 'Retour du hackathon produit : 9 équipes, 3 prototypes qui partent dans la roadmap du premier trimestre. Merci à tous les participants.', aud: { dept: 'Produit' }, likes: 27, comments: [] },
  { id: 'p-uk', topic: 'comm', author: 'julien', when: 5, text: 'Notre bureau de Londres passe à 30 personnes. Welcome to the new joiners of November!', aud: { site: 'Londres' }, likes: 19, comments: [] },
];

// Activité et interactions, gardées le temps de la session de démo
// Partagé entre tous (publications et commentaires), propre à chaque personne (réactions, votes, centres d'intérêt)
const SHARED = { extra: {} as Record<string, { who: string; text: string }[]>, posted: [] as Post[] };
const mkAct = () => ({ liked: new Set<string>(), votes: {} as Record<string, number>, started: new Set<string>(), going: new Set<string>(), seen: {} as Record<Topic, number> });
const ACTS: Record<string, ReturnType<typeof mkAct>> = {};
let ACT = mkAct();
const TOPIC_LABEL: Record<Topic, string> = { comm: 'Vie de l’entreprise', formation: 'Formation', kudos: 'Kudos', evenement: 'Événement', sondage: 'Sondage', arrivee: 'Arrivée', produit: 'Produit' };

function relevance(p: Post, me: Mini, role: Role, isMgr: boolean): { score: number; why?: string } {
  let score = 10 - p.when * 1.4 + (p.boost ?? 0);
  let why: string | undefined;
  if (p.aud?.managers) { if (!isMgr) return { score: -99 }; score += 3; why = 'Parce que tu es manager'; }
  if (p.aud?.dept) { if (p.aud.dept === me.dept) { score += 4; why = `Parce que tu es dans l’équipe ${me.dept}`; } else score -= 5; }
  if (p.aud?.site) { if (p.aud.site === me.location) { score += 3; why = `Parce que tu travailles à ${me.location}`; } else score -= 4; }
  if (p.to === me.id) score += 3;
  if (p.author === me.id && p.when < 0.05) score += 6;
  const aff = ACT.seen[p.topic] ?? 0;
  if (aff > 0) { score += aff * 2; why = why ?? `Tu as interagi avec ${aff > 1 ? aff + ' contenus' : 'un contenu'} ${TOPIC_LABEL[p.topic].toLowerCase()}`; }
  if (p.course?.mandatory) why = 'Obligatoire pour tous';
  if (role === 'journeh' && p.topic === 'arrivee') score += 6;
  return { score, why };
}

// ---------- Page ----------
export function Home() {
  const { s, act } = useStore();
  const [, rerender] = useState(0);
  const bump = () => rerender(n => n + 1);
  const me = meOf(s.role, s.onboarding?.startDate, s);
  ACT = ACTS[me.id] ||= mkAct();
  const isMgr = ALL.some(p => p.managerId === me.id);
  const team = teamOf(me);
  const [filter, setFilter] = useState<'pour' | 'entreprise' | 'formation' | 'equipe'>('pour');
  const [leave, setLeave] = useState(false);
  const narrow = useNarrow();

  // Posts dynamiques liés à l'histoire de la démo
  const dyn: Post[] = [];
  const o = s.onboarding;
  if (o?.employeeId) dyn.push({ id: 'p-journeh', topic: 'arrivee', author: 'marc', when: Math.max(0, diffDays(s.today, o.startDate) < 0 ? 0.2 : diffDays(s.today, o.startDate)), text: s.today < o.startDate ? `Leïla Karimi nous rejoint le ${fmtDate(o.startDate, { day: true })} comme product project manager dans l’équipe Produit, à Lyon. Elle arrive de chez Kardinal où elle a mené la refonte de la planification. Pensez à lui faire un petit mot de bienvenue !` : 'Leïla Karimi a rejoint l’équipe Produit aujourd’hui. Bienvenue Leïla !', img: 'linear-gradient(135deg,#c2553f,#e9b07a)', cap: 'Bienvenue Leïla', likes: 23, comments: [] });
  if (s.role === 'journeh') dyn.push({ id: 'p-welcome', topic: 'formation', author: 'helene', when: 0, text: 'Ton parcours d’intégration est prêt : une vidéo de présentation d’Orféo et deux e-learnings pour ton premier jour.', likes: 0, comments: [], boost: 4, course: { title: 'Bienvenue chez Orféo', mins: 15, kind: 'E-learning', why: 'Ton parcours d’arrivée' } });

  // Kudos publics des 30 derniers jours (ceux envoyés pendant la démo en tête).
  const kud: Post[] = s.config.gamif.kudos.on ? s.kudos.filter(k => k.pub && k.date <= s.today && diffDays(s.today, k.date) <= 30).map(k => ({ id: 'kd-' + k.id, topic: 'kudos' as Topic, author: k.from, to: k.to, value: k.value, when: k.id.startsWith('k-') ? 0.02 : Math.max(0.3, diffDays(s.today, k.date)), text: k.text, likes: k.id.startsWith('k-') ? 0 : 8 + Math.round(hash(k.id) * 20), comments: [] })) : [];
  const all = [...SHARED.posted, ...kud, ...dyn, ...BASE_POSTS];
  const ranked = all.map(p => ({ p, ...relevance(p, me, s.role, isMgr) })).filter(x => x.score > -50)
    .filter(x => filter === 'pour' ? true : filter === 'formation' ? x.p.topic === 'formation' : filter === 'equipe' ? (x.p.aud?.dept === me.dept || team.people.some(t => t.id === x.p.author || t.id === x.p.to)) : ['comm', 'evenement', 'sondage', 'arrivee'].includes(x.p.topic))
    .sort((a, b) => (filter === 'pour' ? b.score - a.score : a.p.when - b.p.when));

  const like = (p: Post) => { if (ACT.liked.has(p.id)) ACT.liked.delete(p.id); else { ACT.liked.add(p.id); ACT.seen[p.topic] = (ACT.seen[p.topic] ?? 0) + 1; } bump(); };
  const comment = (p: Post, text: string) => { (SHARED.extra[p.id] ||= []).push({ who: me.id, text }); ACT.seen[p.topic] = (ACT.seen[p.topic] ?? 0) + 1; bump(); };
  const hero = bgCss(brandOf(s));
  const publish = (kind: 'post' | 'kudos', text: string, to?: string) => { SHARED.posted.unshift({ id: 'u' + Date.now(), topic: kind === 'kudos' ? 'kudos' : 'comm', author: me.id, to, when: 0, text, likes: 0, comments: [] }); bump(); };

  return (
    <>
      <div className={'home-h' + (hero ? ' hero' : '')} style={hero ? { background: hero } : undefined}>
        <div><div className="eyebrow">{fmtDate(s.today, { day: true })}</div><h1>Bonjour {me.name.split(' ')[0]}</h1></div>
        {(s.role === 'rh' || s.role === 'drh') && <div className="row"><span className="pill">Effectif {COMPANY.headcount}</span><span className="pill info">{s.positions.filter(p => p.status === 'approuvee').length} positions à pourvoir</span></div>}
      </div>
      <div className="home">
        <div className="home-main">
          {s.role === 'manager' && <Insights />}
          <Todo me={me} />
          <MobilityCard />
          <ReferralHomeCard />
          <nav className="home-quick" aria-label="Accès rapides">
            <button className="chip" onClick={() => setLeave(true)}>🌴 Poser des congés</button>
            {([['h-leave', 'Mes compteurs'], ['h-cele', '🎂 Anniversaires'], ['h-team', 'Qui est où'], ['h-links', 'Liens utiles']] as const).filter(([id]) => !(narrow && (id === 'h-leave' || id === 'h-links'))).filter(([id]) => id !== 'h-cele' || s.config.home.perso[groupOfRole(s.role)] || s.config.home.pro[groupOfRole(s.role)]).map(([id, l]) => <button key={id} className="chip" onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>{l}</button>)}
          </nav>
          {/* Sur mobile, les congés et les liens utiles passent avant le fil (demande du 6 déc.). */}
          {narrow && <div className="home-pre" data-testid="home-pre"><div id="h-leave"><LeaveCard me={me} onAsk={() => setLeave(true)} /></div><div id="h-links"><Links /></div></div>}
          <Composer me={me} team={team.people} onPost={publish} />
          <div className="chips feed-f" role="tablist">
            {([['pour', 'Pour toi'], ['entreprise', 'Entreprise'], ['formation', 'Formation'], ['equipe', team.label]] as const).map(([k, l]) => <button key={k} className={'chip' + (filter === k ? ' on' : '')} onClick={() => setFilter(k)}>{l}</button>)}
          </div>
          {ranked.map(({ p, why }) => <PostCard key={p.id} p={p} why={filter === 'pour' ? why : undefined} me={me} onLike={() => like(p)} onComment={t => comment(p, t)} onRefresh={bump} />)}
        </div>
        <aside className="home-side">
          {!narrow && <div id="h-leave"><LeaveCard me={me} onAsk={() => setLeave(true)} /></div>}
          {(s.config.home.perso[groupOfRole(s.role)] || s.config.home.pro[groupOfRole(s.role)]) && <div id="h-cele"><Celebrations me={me} onWish={(name, what) => publish('kudos', `${what === 'perso' ? 'Joyeux anniversaire' : 'Joyeux anniversaire d’entreprise'} ${name.split(' ')[0]} ! 🎉`, ALL.find(x => x.name === name)?.id)} /></div>}
          <div id="h-team"><TeamStatus team={team} /></div>
          {!narrow && <div id="h-links"><Links /></div>}
          {s.role === 'rh' && (
            <div className="card">
              <h3 style={{ marginBottom: 10 }}>Essaie à la voix</h3>
              <div className="col faint"><span>« Crée deux positions de product project manager dans l’équipe de Marc »</span><span>« Passe Leïla en entretien »</span><span>« Où sommes-nous sous le marché ? »</span></div>
            </div>
          )}
        </aside>
      </div>
      {leave && <AbsenceRequest me={me} onClose={() => setLeave(false)} />}
    </>
  );
}

// ---------- À faire ----------
function Todo({ me }: { me: Mini }) {
  const { s, act } = useStore();
  useComp();
  const [open, setOpen] = useState<string | null>('approve');
  const [f, setF] = useState<'all' | 'v' | 'r' | 'm'>('all');
  const approvalStatus = s.role === 'drh' ? 'validation_drh' : s.role === 'ceo' ? 'validation_ceo' : null;
  const toApprove = approvalStatus ? s.positions.filter(p => p.status === approvalStatus) : [];
  const posGroups = Object.values(toApprove.reduce((acc, p) => { (acc[p.title + p.createdAt] ||= []).push(p); return acc; }, {} as Record<string, typeof toApprove>));
  const o = s.onboarding;
  type T = { id: string; label: string; n?: number; go?: () => void; tag?: string };
  const items: T[] = [];
  if (posGroups.length) items.push({ id: 'approve', label: 'Valider des créations de positions', n: toApprove.length, tag: 'Positions', go: () => setOpen(open === 'approve' ? null : 'approve') });
  if (s.role === 'manager') {
    if (o?.checklist.some(c => !c.done)) {
      // Les actions du plan d'onboarding qui arrivent à échéance remontent une par une, les autres restent groupées.
      const due = mgrOnbTasks(s).filter(k => k.late || k.soon);
      for (const k of due.slice(0, 3)) items.push({ id: 'onb-' + k.id, label: `${k.title} (arrivée de Leïla)`, n: 1, tag: k.late ? `Onboarding · en retard` : `Onboarding · avant le ${fmtDate(k.due, { short: true })}`, go: () => act.go('equipe') });
      const rest = o.checklist.filter(c => !c.done).length - Math.min(3, due.length);
      if (rest > 0) items.push({ id: 'chk', label: `Préparer l’arrivée de Leïla`, n: rest, tag: 'Onboarding', go: () => act.go('equipe') });
    }
  }
  if (s.role === 'rh' || s.role === 'recruteur') {
    const mineBd = s.role === 'recruteur';
    const toFill = s.candidates.filter(c => (mineBd ? !!c.jobId : !c.jobId) && c.stage === 'entretien' && !c.interview?.form && !c.notes?.some(n => n.stage === 'entretien') && !(c.interview?.slot && /déc\./.test(c.interview.slot) && c.jobId)).length;
    if (toFill) items.push({ id: 'fiche', label: 'Compléter des fiches d’entretien', n: toFill, tag: 'Recrutement', go: () => act.go('recrutement', mineBd ? 'job-bd' : undefined) });
    const offers = s.candidates.filter(c => (mineBd ? c.jobId === 'job-bd' : true) && c.stage === 'offre' && c.offer?.status === 'envoyee');
    if (offers.length) items.push({ id: 'offre', label: `Relancer ${offers.length > 1 ? 'des offres en attente de signature' : `l’offre de ${offers[0].name}, en attente de signature`}`, n: offers.length, tag: 'Recrutement', go: () => act.go('recrutement', offers[0].jobId ?? s.jobs.find(j => j.id !== 'job-bd')?.id) });
    for (const j of thinJobs(s, mineBd ? 'lucie' : undefined)) items.push({ id: 'vivier-' + j.id, label: `Vivier trop maigre : ${j.title}`, n: 1, tag: 'Recrutement · Orla propose des profils et un message', go: () => act.go('recrutement', j.id) });
    const pend = s.positions.filter(p => p.status === 'approuvee' && !p.jobId).length;
    if (pend && s.role === 'rh') items.push({ id: 'ad', label: 'Publier l’annonce des positions approuvées', n: pend, tag: 'Recrutement', go: () => act.go('positions') });
    if (o?.employeeId && !(o.hr?.salary && o.hr?.policy && o.hr?.subreason) && s.role === 'rh') items.push({ id: 'hr', label: 'Compléter le dossier de Leïla', n: 1, tag: 'Core HR', go: () => act.go('salarie', 'emp-journeh') });
  }
  const nudge = kudosNudge(s);
  if (nudge.length) items.push({ id: 'kudos', label: `Dire merci à ${nudge.map(n => n.name.split(' ')[0]).join(' et ')}`, n: nudge.length, tag: `Kudos · aucun retour positif depuis plus de ${s.config.gamif.kudos.nudgeDays} jours, visible par toi seul`, go: () => openKudo(nudge[0].id) });
  if (s.role === 'hrbp' || s.role === 'drh') {
    const st = staleApprovals(s);
    if (st.length) items.push({ id: 'stale', label: 'Relancer des validations bloquées', n: st.length, tag: 'Validations', go: () => setOpen(open === 'stale' ? null : 'stale') });
  }
  if (s.role === 'journeh' && o) {
    if (o.sent.welcome && !o.esigned) items.push({ id: 'sign', label: 'Signer ta promesse d’embauche', n: 1, tag: 'Arrivée', go: () => act.go('portail') });
    if (o.sent.info && !o.info) items.push({ id: 'info', label: 'Compléter tes informations personnelles', n: 1, tag: 'Arrivée', go: () => act.go('portail') });
    if (o.sent.day1 && (o.elearning.onboarding < 100 || o.elearning.securite < 100)) items.push({ id: 'el', label: 'Suivre tes e-learnings du premier jour', n: 2, tag: 'Formation', go: () => act.go('portail') });
    if (o.sent.survey && !o.survey) items.push({ id: 'survey', label: 'Répondre au questionnaire à 3 mois', n: 1, tag: 'Arrivée', go: () => act.go('portail') });
  }
  if (s.role === 'manager') { const n = s.forms.filter(f => f.mgrStatus !== 'termine' && (f.tpl === 'upward' ? f.person === 'marc' : ['lea', 'hugo', 'sami', 'elise'].includes(f.person))).length; if (n) items.push({ id: 'forms', label: 'Compléter des formulaires de ton équipe', n, tag: 'Formulaires', go: () => act.go('equipe', 'forms') }); }
  const [selfF, setSelfF] = useState<string | null>(null);
  if (s.role === 'collab') for (const f of s.forms.filter(f => f.person === 'louis' && f.selfStatus !== 'termine')) items.push({ id: 'sf-' + f.id, label: f.tpl === 'pro' ? 'Préparer ton entretien de parcours professionnel' : f.tpl === 'bienetre' ? 'Répondre au questionnaire Bien-être 2026' : `Remplir ton auto-évaluation (${TPL_L[f.tpl]})`, n: 1, tag: `Formulaire · avant le ${fmtDate(f.due, { short: true })}`, go: () => setSelfF(f.id) });
  if (s.role === 'collab' || s.role === 'journeh') {
    const mid = s.role === 'collab' ? 'louis' : 'journeh';
    const off = s.talent.asp[mid]?.open === false ? undefined : offersFor(s, mid).find(m => !m.applied);
    if (off) items.push({ id: 'mob-' + off.job.id, label: `Offre interne pour toi : ${off.job.title}`, n: 1, tag: `Mobilité · ${off.score} % de correspondance`, go: () => openOffer(off.job.id) });
    for (const x of toAdd(s, mid)) items.push({ id: 'skadd-' + x.skill, label: `Ajouter ${x.skill} à ton profil`, n: 1, tag: `Compétences · validée par ton test « ${x.title} »`, go: () => act.go('profil') });
  }
  for (const c of compTodos(s)) items.push({ id: c.id, label: c.label, n: c.n, tag: c.tag, go: () => act.go('remu', c.arg) });
  for (const j of journeyTodos(s)) items.push({ id: j.id, label: j.label, n: 1, tag: j.tag, go: () => act.go('parcours', j.arg) });
  // Formations obligatoires : chacune avec son échéance, réglée par l'admin learning dans la fiche de la formation.
  if (s.role !== 'journeh') for (const c of s.learning.courses.filter(c => c.mandatory && c.status === 'publie')) {
    const ph = c.id === 'phishing';
    if (ph ? ACT.started.has('p-secu') : mandatoryStatus(s, me.id, c) === 'termine') continue;
    if (c.due && diffDays(c.due, s.today) > (s.config.todoMust?.soonDays ?? 90)) continue;
    const late = !!c.due && c.due < s.today;
    items.push({ id: ph ? 'secu' : 'must-' + c.id, label: ph ? 'E-learning obligatoire : phishing 2026' : `Formation obligatoire : ${c.title}`, n: 1, tag: c.due ? (late ? `Formation obligatoire · en retard depuis le ${fmtDate(c.due, { short: true })}` : `Formation obligatoire · avant le ${fmtDate(c.due, { short: true })}`) : 'Formation obligatoire', go: ph ? () => { ACT.started.add('p-secu'); act.toast('Module ouvert, 10 minutes'); } : () => act.go('formation') });
  }
  if (s.role !== 'journeh') items.push({ id: 'check', label: s.role === 'manager' && s.config.oneOnOne?.on ? 'Ton 1:1 avec Léa Fontaine, préparé par Orla' : 'Ton point mensuel avec ton manager', tag: 'Performance', go: () => s.config.oneOnOne?.on ? openOneOnOne(s.role === 'manager' ? 'lea' : ROLE_PERSON[s.role]) : act.toast('Point préparé par Orla à partir de tes objectifs') });
  for (const a of oneActionsFor(s, ROLE_PERSON[s.role])) items.push({ id: 'oo-' + a.pid + a.id, label: a.text, n: 1, tag: `Action du 1:1 · avant le ${fmtDate(a.due, { short: true })}`, go: () => s.role === 'manager' ? act.go('equipe', a.pid) : openOneOnOne(a.pid) });
  // « Pour toi » : sans les suggestions facultatives si l'admin ou la personne le choisit ; l'obligatoire reste toujours.
  const mustOnly = mustOnlyFor(s);
  const hidden = mustOnly ? items.filter(t => isOptionalTodo(t.id)).length : 0;
  if (mustOnly) for (let i = items.length - 1; i >= 0; i--) if (isOptionalTodo(items[i].id)) items.splice(i, 1);
  const notifs = s.notifs.filter(n => n.role === s.role).slice(-3).reverse();
  actRef = act;
  const appr = s.role === 'manager' ? approvalsOf(s) : [];
  const grp = (id: string) => (['approve', 'stale', 'comp-v'].includes(id) ? 'v' : id === 'comp-r' ? 'r' : ['forms', 'fiche', 'hr', 'sign', 'info', 'survey', 'chk'].includes(id) || id.startsWith('sf-') ? 'r' : 'm');
  const total = items.length + appr.length;
  const nV = appr.length + items.filter(t => grp(t.id) === 'v').length;
  const groups: [string, string, T[]][] = [['v', 'À valider', items.filter(t => grp(t.id) === 'v')], ['r', 'À remplir', items.filter(t => grp(t.id) === 'r')], ['m', 'Pour toi', items.filter(t => grp(t.id) === 'm')]];
  const shown = groups.filter(([g, , l]) => (f === 'all' || f === g) && (l.length || (g === 'v' && appr.length)));
  const row = (t: T) => (
    <React.Fragment key={t.id}>
      <button className="todo-row" onClick={t.go}>
        <span className="todo-ico" aria-hidden="true"><Icon n={TODO_ICO(t.id)} s={17} /></span><span className="todo-l">{t.label}<small>{t.tag}</small></span>
        {t.n ? <span className="todo-n">{t.n}</span> : null}<span className="faint" aria-hidden="true">›</span>
      </button>
      {t.id === 'stale' && open === 'stale' && <StaleList />}
      {t.id === 'approve' && open === 'approve' && posGroups.map(g => {
        const p = g[0]; const m = personById(p.managerId)!;
        return (
          <div key={p.id} className="col todo-x">
            <div className="row" style={{ justifyContent: 'space-between' }}><div><b>{g.length > 1 ? `${g.length} positions · ` : ''}{p.title}</b><div className="faint">{p.dept} · {p.grade} · {p.location} · rattachement {m.name}</div></div><PosStatus s={p.status} /></div>
            <ApprovalSteps p={p} ceo={needsCeo(p.grade, s.config)} />
            <div className="row">
              <button className="btn primary sm" onClick={() => act.decide(g.map(x => x.id), 'ok')}>Valider {g.length > 1 ? `les ${g.length}` : ''}</button>
              <button className="btn sm danger" onClick={() => act.decide(g.map(x => x.id), 'ko', 'Budget non prévu')}>Refuser</button>
              <button className="btn ghost sm" onClick={() => act.go('positions', p.id)}>Voir le détail</button>
            </div>
          </div>
        );
      })}
    </React.Fragment>
  );
  return (
    <section className="card todo">
      <div className="card-h"><h3>À faire</h3><span className="faint">{total} action{total > 1 ? 's' : ''}</span></div>
      {total >= 6 && <div className="todo-f" role="tablist" aria-label="Filtrer">
        {([['all', 'Tout', total], ['v', 'À valider', nV], ['r', 'À remplir', groups[1][2].length], ['m', 'Pour toi', groups[2][2].length]] as [typeof f, string, number][]).filter(([k, , n]) => k === 'all' || n > 0).map(([k, l, n]) => <button key={k} role="tab" aria-selected={f === k} className={f === k ? 'on' : ''} onClick={() => setF(k)}>{l} <span className="num">{n}</span></button>)}
      </div>}
      <MustToggle hidden={hidden} />
      {!total && <p className="faint" style={{ padding: '6px 0' }}>Tout est à jour.</p>}
      {shown.map(([g, label, l]) => (
        <div key={g} className="todo-g">
          {shown.length > 1 || total >= 6 ? <div className="todo-gh">{label}</div> : null}
          {g === 'v' && appr.length > 0 && <Approvals list={appr} />}
          {l.map(row)}
        </div>
      ))}
      {selfF && <SelfFormFill f={s.forms.find(f => f.id === selfF)!} onClose={() => setSelfF(null)} />}
      {notifs.length > 0 && <div className="todo-notifs">{notifs.map(n => <button key={n.id} className="link" onClick={() => n.page && act.go(n.page)}>● {n.text}</button>)}</div>}
    </section>
  );
}

const TODO_ICO = (id: string): IconName => {
  if (id.startsWith('sf-') || ['forms', 'fiche', 'hr', 'sign'].includes(id)) return 'file';
  if (id.startsWith('vivier')) return 'people';
  if (id.startsWith('j-')) return 'spark';
  return ({ approve: 'org', stale: 'clock', chk: 'arrive', offre: 'send', ad: 'brief', kudos: 'heart', info: 'user', el: 'play', secu: 'play', survey: 'chat', check: 'chat' } as Record<string, IconName>)[id] ?? 'clock';
};

// ---------- Validations traitées sur place ----------
type Appr = { id: string; who: string; kind: string; detail: string; ico: IconName; note?: string; warn?: boolean; decide: (ok: boolean) => void };

/** Toutes les demandes qui attendent le manager, avec le contexte utile calculé par Orla. */
function approvalsOf(s: State): Appr[] {
  const team = ALL.filter(p => p.managerId === 'marc');
  const ids = new Set([...team.map(p => p.id), ...(s.onboarding?.employeeId ? ['journeh'] : [])]);
  const out: Appr[] = [];
  // Présence de l'équipe sur la période : Orla compte qui reste là.
  const presence = (who: string, from: string, to: string) => {
    const away = team.filter(p => p.id !== who && entriesOf(s, p.id).some(e => e.status !== 'refusee' && e.status !== 'annulee' && !/t[ée]l[ée]travail/i.test(e.type) && e.from <= to && e.to >= from)).length;
    const present = team.length - 1 - away;
    return { note: `${present} personne${present > 1 ? 's' : ''} sur ${team.length} reste${present > 1 ? 'nt' : ''} présente${present > 1 ? 's' : ''}`, warn: present < Math.ceil(team.length / 2) };
  };
  const span = (from: string, to?: string) => (to && to !== from ? `Du ${fmtDate(from, { short: true })} au ${fmtDate(to, { short: true })}` : fmtDate(from, { short: true }));
  for (const r of REQUESTS.filter(r => ids.has(r.who) && !s.decided[r.id] && r.cat !== 'Formation')) {
    const pr = r.cat === 'Absence' ? presence(r.who, r.from, r.to ?? r.from) : undefined;
    out.push({ id: r.id, who: r.who, kind: r.kind, detail: [span(r.from, r.to), r.days, r.detail].filter(Boolean).join(' · '), ico: r.cat === 'Note de frais' ? 'receipt' : r.cat === 'Télétravail' ? 'laptop' : 'cal', ...pr, decide: ok => actRef.decideReq([r.id], ok ? 'ok' : 'ko') });
  }
  for (const l of s.mine.leaves.filter(l => ids.has(l.who) && (l.status ?? 'en_attente') === 'en_attente')) {
    const pr = presence(l.who, l.from, l.to);
    out.push({ id: l.id, who: l.who, kind: l.type, detail: `${span(l.from, l.to)} · ${l.days} jour${l.days > 1 ? 's' : ''}`, ico: 'cal', ...pr, decide: ok => actRef.setLeave(l.id, ok ? 'validee' : 'refusee') });
  }
  for (const e of s.learning.enroll.filter(e => ids.has(e.who) && e.status === 'en_attente')) {
    const c = courseOf(s, e.course); const ses = c?.sessions?.find(x => x.id === e.session);
    out.push({ id: e.id, who: e.who, kind: `Formation « ${c?.title ?? e.course} »`, detail: [ses ? fmtDate(ses.date, { short: true }) : undefined, ses?.place, c?.cost].filter(Boolean).join(' · '), ico: 'grad', note: ses && ses.taken >= ses.seats ? 'Session complète : passera en liste d’attente' : undefined, decide: ok => actRef.decideEnroll(e.id, ok) });
  }
  return out;
}
// Actions du store, utilisées par les validations construites hors composant.
let actRef: ReturnType<typeof useStore>['act'];

function Approvals({ list }: { list: Appr[] }) {
  const { act } = useStore();
  const ok = list.filter(a => !a.warn);
  const all = (l: Appr[]) => { l.forEach(a => a.decide(true)); act.toast(`${l.length} demande${l.length > 1 ? 's' : ''} approuvée${l.length > 1 ? 's' : ''}, les collaborateurs sont prévenus`); };
  return (
    <>
      {list.map(a => { const p = byId(a.who) ?? (a.who === 'journeh' ? { name: 'Leïla Karimi', hue: 12 } : undefined); return (
        <div key={a.id} className="appr-row">
          {p && <Avatar name={p.name} hue={p.hue} />}
          <div className="appr-t"><b>{p?.name}</b> · {a.kind}<small>{a.detail.split(' · ').map((x, i) => <React.Fragment key={i}>{i ? ' · ' : ''}<span>{x}</span></React.Fragment>)}</small>{a.note && <span className={'appr-v' + (a.warn ? ' warn' : '')}><Icon n="spark" s={13} />{a.note}</span>}</div>
          <div className="appr-a">
            <button className="appr-no" onClick={() => { a.decide(false); act.toast('Demande refusée, un message est demandé au collaborateur'); }} aria-label={`Refuser la demande de ${p?.name}`}><Icon n="x" s={15} /></button>
            <button className="appr-ok" onClick={() => { a.decide(true); act.toast('Demande approuvée, le collaborateur est prévenu'); }} aria-label={`Approuver la demande de ${p?.name}`}><Icon n="check" s={15} w={2} /></button>
          </div>
        </div>
      ); })}
      {ok.length > 1 && <div className="appr-bulk"><Icon n="spark" />
        <p>{ok.length === list.length ? `Les ${list.length} demandes respectent les règles et ne créent aucun conflit de planning.` : `${ok.length} demandes sur ${list.length} ne posent aucun problème.`}</p>
        <button className="btn sm primary" onClick={() => all(ok)}>{ok.length === list.length ? 'Tout valider' : `Valider les ${ok.length}`}</button></div>}
    </>
  );
}

// ---------- Publication ----------
function Composer({ me, team, onPost }: { me: Mini; team: Mini[]; onPost: (k: 'post' | 'kudos', t: string, to?: string) => void }) {
  const { s } = useStore();
  const kudosOn = s.config.gamif.kudos.on;
  const [mode, setMode] = useState<'post' | 'kudos'>('post');
  const [txt, setTxt] = useState('');
  const [to, setTo] = useState(team[0]?.id ?? '');
  const [exp, setExp] = useState(false);
  const send = () => { if (!txt.trim()) return; onPost(mode, mode === 'kudos' ? `Kudos à ${byId(to)?.name.split(' ')[0]} : ${txt.trim()}` : txt.trim(), mode === 'kudos' ? to : undefined); setTxt(''); setExp(false); };
  // Repliée sur une ligne tant qu'on n'écrit pas.
  if (!exp && !txt) return (
    <div className="card composer mini">
      <Avatar name={me.name} hue={me.hue} />
      <button className="cmp-f" onClick={() => setExp(true)}>Partager une nouvelle, un kudos, un sondage…</button>
      {kudosOn && <button className="cmp-i" onClick={() => openKudo(team[0]?.id)} aria-label="Envoyer un kudos" title="Kudos"><Icon n="heart" s={17} /></button>}
    </div>
  );
  return (
    <div className="card composer">
      <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
        <Avatar name={me.name} hue={me.hue} />
        <div className="col" style={{ flex: 1, gap: 8, minWidth: 0 }}>
          <textarea className="input" autoFocus rows={txt ? 3 : 2} value={txt} onChange={e => setTxt(e.target.value)} placeholder={mode === 'kudos' ? 'Dis merci, raconte ce qui a fait la différence…' : 'Partager une nouvelle, une photo, un sondage…'} />
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div className="seg"><button className={mode === 'post' ? 'on' : ''} onClick={() => setMode('post')}>Publication</button>{kudosOn && <button className={mode === 'kudos' ? 'on' : ''} onClick={() => openKudo(team[0]?.id)}>Kudos</button>}</div>
            {mode === 'kudos' && <select className="input" style={{ width: 'auto' }} value={to} onChange={e => setTo(e.target.value)} aria-label="Destinataire">{ALL.filter(p => p.id !== me.id).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}
            <button className="btn primary sm" disabled={!txt.trim()} onClick={send}>Publier</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Formation poussée dans le fil : sans validation et à suivre seul, elle se lance ici même. Sinon, inscription ou demande en un clic. */
function FeedCourseBtn({ p, onRefresh }: { p: Post; onRefresh: () => void }) {
  const { s, act } = useStore();
  const [play, setPlay] = useState<string | null>(null);
  const c = s.learning.courses.find(x => x.title === p.course?.title);
  if (!p.course) return null;
  if (!c) return <button className={'btn sm' + (ACT.started.has(p.id) ? '' : ' primary')} onClick={() => { ACT.started.add(p.id); onRefresh(); act.toast('Module ajouté à tes formations'); }}>{ACT.started.has(p.id) ? 'En cours' : 'Commencer'}</button>;
  const me = meId(s);
  const e = enrollOf(s, me).find(x => x.course === c.id && !['annule', 'refuse'].includes(x.status));
  const selfPaced = ['elearning', 'parcours'].includes(c.format) && !c.sessions?.length;
  const markSeen = () => { ACT.started.add(p.id); ACT.seen.formation = (ACT.seen.formation ?? 0) + 1; onRefresh(); };
  if (selfPaced && (c.validation === 'aucune' || (e && ['a_faire', 'en_cours', 'termine'].includes(e.status)))) {
    const label = !e || e.status === 'a_faire' ? 'Commencer' : e.status === 'termine' ? 'Revoir' : 'Continuer';
    return <>
      <button className={'btn sm' + (e?.status === 'termine' ? '' : ' primary')} data-testid="feed-start" onClick={() => { markSeen(); setPlay(c.id); }}>{label}</button>
      {play && <Player id={play} onClose={() => { setPlay(null); onRefresh(); }} />}
    </>;
  }
  if (e) return <button className="btn sm" disabled>{e.status === 'en_attente' ? 'En attente' : e.status === 'liste' ? 'Liste d’attente' : e.status === 'termine' ? 'Terminé' : 'Inscrit'}</button>;
  const ses = c.sessions?.find(x => x.date >= s.today && x.taken < x.seats) ?? c.sessions?.find(x => x.date >= s.today);
  return <button className="btn sm primary" data-testid="feed-enroll" onClick={() => {
    const st = act.enroll(c.id, me, { session: ses?.id }); markSeen();
    act.toast(st === 'en_attente' ? 'Demande envoyée à ton manager' : st === 'liste' ? 'Session complète : tu es en liste d’attente' : ses ? `Inscription confirmée, session du ${fmtDate(ses.date, { day: true })}` : 'Inscription confirmée');
  }}>{c.validation !== 'aucune' ? 'Demander l’inscription' : 'S’inscrire'}</button>;
}

function PostCard({ p, why, me, onLike, onComment, onRefresh }: { p: Post; why?: string; me: Mini; onLike: () => void; onComment: (t: string) => void; onRefresh: () => void }) {
  const { act } = useStore();
  const a = byId(p.author) ?? (p.author === 'journeh' ? meOf('journeh') : undefined);
  const [c, setC] = useState('');
  const [showC, setShowC] = useState(false);
  const liked = ACT.liked.has(p.id);
  const comments = [...p.comments, ...(SHARED.extra[p.id] ?? [])];
  const voted = ACT.votes[p.id];
  const ago = p.when < 0.05 ? 'à l’instant' : p.when < 1 ? `il y a ${Math.max(1, Math.round(p.when * 24))} h` : p.when < 2 ? 'hier' : `il y a ${Math.round(p.when)} jours`;
  return (
    <article className={'card post' + (p.topic === 'formation' ? ' learn' : '')}>
      {why && <div className="why"><span className="ai-chip">Pour toi</span>{why}</div>}
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div className="row">{a && <Avatar name={a.name} hue={a.hue} />}<div><b>{a?.name ?? 'Orféo'}</b>{p.to && <span className="faint"> pour {byId(p.to)?.name ?? 'Leïla'}</span>}<div className="faint">{a?.title} · {ago}</div></div></div>
        <span className="pill">{TOPIC_LABEL[p.topic]}</span>
      </div>
      {p.value && <div className="kudo-v"><span className="pill accent">◆ {p.value}</span></div>}
      <p>{p.text}</p>
      {p.img && <div className="post-img" style={{ background: p.img }}>{p.cap}</div>}
      {p.course && (
        <div className="course">
          <div className="course-ico" aria-hidden="true">✎</div>
          <div style={{ minWidth: 0 }}><b>{p.course.title}</b><div className="faint">{p.course.kind} · {p.course.mins >= 60 ? `${p.course.mins / 60} h` : `${p.course.mins} min`}{p.course.mandatory ? ` · ${p.course.mandatory}` : ''}</div></div>
          <FeedCourseBtn p={p} onRefresh={onRefresh} />
        </div>
      )}
      {p.event && (
        <div className="course">
          <div className="course-ico" aria-hidden="true">◆</div>
          <div style={{ minWidth: 0 }}><b>{fmtDate(p.event.date, { day: true })}</b><div className="faint">{p.event.place} · {p.event.going + (ACT.going.has(p.id) ? 1 : 0)} participants</div></div>
          <button className={'btn sm' + (ACT.going.has(p.id) ? '' : ' primary')} onClick={() => { ACT.going.has(p.id) ? ACT.going.delete(p.id) : ACT.going.add(p.id); onRefresh(); }}>{ACT.going.has(p.id) ? 'Je participe ✓' : 'Je participe'}</button>
        </div>
      )}
      {p.poll && (
        <div className="poll"><b>{p.poll.q}</b>
          {p.poll.options.map((op, i) => {
            const votes = p.poll!.votes.map((v, j) => v + (voted === j ? 1 : 0)); const tot = votes.reduce((x, y) => x + y, 0);
            return <button key={op} className={'poll-o' + (voted === i ? ' on' : '')} onClick={() => { ACT.votes[p.id] = i; ACT.seen.sondage = (ACT.seen.sondage ?? 0) + 1; onRefresh(); }}>
              {voted !== undefined && <span className="poll-bar" style={{ width: `${(votes[i] / tot) * 100}%` }} />}<span className="poll-t">{op}</span>{voted !== undefined && <span className="num">{Math.round((votes[i] / tot) * 100)} %</span>}
            </button>;
          })}
        </div>
      )}
      <div className="post-a">
        <button className={'react' + (liked ? ' on' : '')} onClick={onLike} aria-pressed={liked}>{liked ? '♥' : '♡'} {p.likes + (liked ? 1 : 0)}</button>
        <button className="react" onClick={() => setShowC(!showC)}>Commenter{comments.length ? ` (${comments.length})` : ''}</button>
      </div>
      {(showC || comments.length > 0) && (
        <div className="comments">
          {comments.slice(showC ? 0 : -1).map((x, i) => { const w = byId(x.who) ?? (x.who === 'journeh' ? meOf('journeh') : undefined); return <div key={i} className="cmt">{w && <Avatar name={w.name} hue={w.hue} size="sm" />}<div><b>{w?.name}</b> {x.text}</div></div>; })}
          {showC && <div className="row" style={{ gap: 8 }}><Avatar name={me.name} hue={me.hue} size="sm" /><input className="input" value={c} onChange={e => setC(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && c.trim()) { onComment(c.trim()); setC(''); } }} placeholder="Écrire un commentaire…" /><button className="btn sm" disabled={!c.trim()} onClick={() => { onComment(c.trim()); setC(''); }}>Envoyer</button></div>}
        </div>
      )}
    </article>
  );
}

// ---------- Colonne de droite ----------
function leaveOf(me: Mini, s: State) { return balances(s, me); }

function LeaveCard({ me, onAsk }: { me: Mini; onAsk: () => void }) {
  const { s } = useStore();
  const L = leaveOf(me, s);
  const uk = me.location === 'Londres';
  const rows: [string, number, number][] = uk ? [['Annual leave', L.cp[0], L.cp[1]]] : [['Congés payés', L.cp[0], L.cp[1]], ['RTT', L.rtt[0], L.rtt[1]]];
  return (
    <div className="card">
      <div className="card-h"><h3>Mes congés</h3>{!L.pre && <button className="btn sm primary" onClick={onAsk}>Poser des congés</button>}</div>
      {L.pre && <p className="faint" style={{ marginBottom: 8 }}>Tes compteurs s’ouvrent à ton arrivée, au prorata de ta date d’entrée.</p>}
      <div className="leave">
        {rows.map(([l, acq, taken]) => (
          <div key={l} className="leave-r">
            <div className="leave-n num">{acq - taken}<small>j</small></div>
            <div style={{ minWidth: 0 }}><b>{l}</b><div className="progress"><i style={{ width: `${(taken / acq) * 100}%` }} /></div><div className="faint">{taken} pris sur {acq}{L.pre ? ' prévus en 2027' : ''}</div></div>
          </div>
        ))}
      </div>
      {!L.pre && !uk && <p className="faint" style={{ marginTop: 8 }}>{L.cp[0] - L.cp[1] > 8 ? `${L.cp[0] - L.cp[1] - 5} jours à poser avant le 31 mai pour ne pas les perdre.` : 'Prochain jour férié : 25 décembre.'}</p>}
    </div>
  );
}


function Links() {
  const { s, act } = useStore();
  const mine: [string, () => void][] = [
    ['Mon profil', () => act.go('profil', ROLE_PERSON[s.role] === 'journeh' ? 'journeh' : ROLE_PERSON[s.role])],
    ['Mes absences', () => act.go('absences')],
    ['Mes bulletins', () => act.toast('Coffre-fort de bulletins')],
    ['Mes formations', () => act.go('formation', 'moi')],
    ['Organigramme', () => act.go(s.role === 'journeh' || s.role === 'collab' ? 'orga' : 'positions')],
  ];
  if (s.role !== 'journeh' && s.role !== 'collab' && s.role !== 'recruteur') mine.splice(1, 0, ['Reporting', () => act.go('reporting')]);
  const apps = s.config.home.links;
  return (
    <div className="card">
      <h3 style={{ marginBottom: 10 }}>Liens utiles</h3>
      <div className="chips">{mine.map(([l, f]) => <button key={l} className="chip link-chip" onClick={f}>{l}</button>)}</div>
      {apps.length > 0 && <div className="apps" data-testid="home-apps">{apps.map(a => <button key={a.id} className="app-ic" onClick={() => act.toast(`Ouverture de ${a.label}`)} title={a.url}><span style={{ background: a.color }}>{a.label[0]?.toUpperCase()}</span><small>{a.label}</small></button>)}</div>}
    </div>
  );
}

const STATUSES = [['Au bureau', 'good'], ['Télétravail', 'info'], ['En congé', 'warn'], ['En déplacement', '']] as const;
function TeamStatus({ team }: { team: { label: string; people: Mini[] } }) {
  const { s } = useStore();
  const [open, setOpen] = useState<number | null>(null);
  const st = (p: Mini) => { const h = hash(p.id + s.today); return h < 0.45 ? 0 : h < 0.78 ? 1 : h < 0.92 ? 2 : 3; };
  return (
    <div className="card">
      <div className="card-h"><h3>Qui est où aujourd’hui</h3><span className="faint">{team.label}</span></div>
      {STATUSES.map(([l, tone], i) => {
        const ps = team.people.filter(p => st(p) === i);
        if (!ps.length) return null;
        return (
          <div key={l} className="status-r">
            <button className="status-b" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}>
              <span className={'pill ' + tone}>{l}</span>
              <span className="faces">{ps.slice(0, 5).map(p => <Avatar key={p.id} name={p.name} hue={p.hue} size="sm" />)}<span className="face-n">{ps.length}</span></span>
            </button>
            {open === i && <div className="faint status-names">{ps.map(p => p.name + (i === 2 ? `, retour le ${fmtDate(nextBusinessDay(s.today, 1 + Math.round(hash(p.id) * 5)), { short: true, year: false })}` : '')).join(' · ')}</div>}
          </div>
        );
      })}
    </div>
  );
}

function Celebrations({ me, onWish }: { me: Mini; onWish: (name: string, what: 'perso' | 'pro') => void }) {
  const { s } = useStore();
  const [sent, setSent] = useState<Set<string>>(new Set());
  const items: { p: Mini; kind: 'perso' | 'pro'; what: string; date: string }[] = [];
  const g = groupOfRole(s.role); const showPerso = s.config.home.perso[g]; const showPro = s.config.home.pro[g];
  for (const p of ALL) {
    if (p.id === me.id) continue;
    for (let k = 0; k <= 14; k++) {
      const d = addDays(s.today, k);
      if (showPerso && p.birth && d.slice(5) === p.birth) items.push({ p, kind: 'perso', what: 'Anniversaire', date: d });
      if (showPro && p.hireDate && d.slice(5) === p.hireDate.slice(5) && d.slice(0, 4) !== p.hireDate.slice(0, 4)) { const n = Number(d.slice(0, 4)) - Number(p.hireDate.slice(0, 4)); items.push({ p, kind: 'pro', what: `${n} an${n > 1 ? 's' : ''} chez ${COMPANY.name}`, date: d }); }
    }
  }
  items.sort((a, b) => a.date.localeCompare(b.date));
  const [all, setAll] = useState(false);
  const soon = items.filter(it => diffDays(it.date, s.today) <= 1 && !sent.has(it.p.id + it.kind));
  const when = (d: string) => { const dd = diffDays(d, s.today); return dd === 0 ? 'aujourd’hui' : dd === 1 ? 'demain' : fmtDate(d, { short: true, year: false }); };
  const fn = (n: string) => n.split(' ')[0];
  const sentence = soon.length ? `${when(soon[0].date).replace(/^./, c => c.toUpperCase())} : ${soon.map(it => `${fn(it.p.name)} (${it.kind === 'perso' ? t('anniversaire') : it.what})`).join(', ')}.` : '';
  return (
    <div className="card cele">
      <div className="card-h"><h3>Anniversaires</h3><span className="faint">{`${items.length} dans les 14 prochains jours`}</span></div>
      {!items.length && <p className="faint">Aucun dans les 14 prochains jours.</p>}
      {items.length > 0 && !all && <>
        <button className="cel-faces" onClick={() => setAll(true)} aria-label="Voir tous les anniversaires">{items.slice(0, 7).map(it => <Avatar key={it.p.id + it.kind} name={it.p.name} hue={it.p.hue} />)}{items.length > 7 && <span className="cel-more">+{items.length - 7}</span>}</button>
        {sentence && <p className="cel-s">{sentence}</p>}
        <div className="row" style={{ gap: 8, marginTop: 10 }}>
          {soon.length > 0 && <button className="btn sm primary" onClick={() => { soon.forEach(it => onWish(it.p.name, it.kind)); const n = new Set(sent); soon.forEach(it => n.add(it.p.id + it.kind)); setSent(n); }}>Souhaiter</button>}
          <button className="btn sm ghost" onClick={() => setAll(true)}>{`Voir les ${items.length}`}</button>
        </div>
      </>}
      {all && <div className="col">
        {items.map(it => {
          const dd = diffDays(it.date, s.today); const key = it.p.id + it.kind;
          return (
            <div key={key} className="cel">
              <Avatar name={it.p.name} hue={it.p.hue} size="sm" />
              <div style={{ minWidth: 0 }}><b>{it.p.name}</b><div className="faint">{it.kind === 'perso' ? '🎂 ' : '🎉 '}{it.what} · {when(it.date)}</div></div>
              {dd <= 1 && <button className="btn sm" disabled={sent.has(key)} onClick={() => { onWish(it.p.name, it.kind); setSent(new Set(sent).add(key)); }}>{sent.has(key) ? 'Envoyé' : 'Souhaiter'}</button>}
            </div>
          );
        })}
        <button className="btn sm ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setAll(false)}>Réduire</button>
      </div>}
    </div>
  );
}


/** Ce qu’Orla a repéré : les alertes proactives sont dans la page, le panneau reste fermé.
 *  Chaque ligne est un type de suggestion réglé par l'Admin HRIS ; le manager peut ne plus voir un type quand c'est autorisé. */
function Insights() {
  const { s, act } = useStore();
  const [hide, setHide] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const me = personOf(s);
  if (hide) return null;
  const all: { id: string; tone: string; n: string; t: string; cta: string; run: () => void }[] = [
    { id: 'conges', tone: '', n: '16 jours de congés', t: ' à solder avant le 31 mai pour Léa et Hugo', cta: 'Envoyer un rappel', run: () => openMail({ tpl: 'conges', title: 'Rappel de congés à solder', sender: { name: 'Marc Dubois' }, to: [{ name: 'Léa Fontaine', vars: { prenom: 'Léa', nom: 'Fontaine', jours: '9' } }, { name: 'Hugo Martin', vars: { prenom: 'Hugo', nom: 'Martin', jours: '7' } }] }) },
    { id: 'salaire', tone: 'i', n: 'Hugo Martin', t: ' est sous la médiane de son grade (compa-ratio 0,91)', cta: 'Voir le détail', run: () => askVela('Où se situe le salaire de Hugo ?') },
    { id: 'egalite', tone: 'g', n: 'Écart de 6 %', t: ' entre femmes et hommes à poste comparable', cta: 'Voir le détail', run: () => askVela('Quel est l’écart femmes hommes dans mon équipe ?') },
    { id: 'oneone', tone: 'i', n: 'Sami Benali', t: ' : pas de point en tête-à-tête depuis le 14 octobre', cta: 'Proposer un créneau', run: () => askVela('Cale un point individuel avec Sami') },
    { id: 'repos', tone: '', n: 'Sami Benali', t: ' n’a posé aucun jour de congé depuis juin', cta: 'Lui en parler', run: () => askVela('Cale un point individuel avec Sami') },
    { id: 'obligatoire', tone: 'g', n: '2 personnes', t: ' de ton équipe sont en retard sur le module phishing 2026', cta: 'Les relancer', run: () => openMail({ tpl: 'formation', title: 'Relance du module phishing', sender: { name: 'Marc Dubois' }, to: [{ name: 'Sami Benali', vars: { prenom: 'Sami', nom: 'Benali', formation: 'Reconnaître un phishing' } }, { name: 'Tom Becker', vars: { prenom: 'Tom', nom: 'Becker', formation: 'Reconnaître un phishing' } }] }) },
  ];
  const rows = all.filter(r => nudgeVisible(s, r.id, me));
  if (!rows.length) return null;
  const off = (id: string) => {
    act.setPrefs(me, { nudgeOff: [...(s.prefs[me]?.nudgeOff ?? []), id] }); setMenu(null);
    act.toast(`Tu ne verras plus « ${nudgeLabel(nudgeById(id)!)} ». Tu peux le réactiver dans Mes notifications.`);
  };
  const nb = rows.length;
  return (
    <section className="card insight" data-testid="insights">
      <div className="ins-h"><Icon n="spark" s={20} /><b>{nb === 1 ? 'Orla a repéré 1 point dans ton équipe' : `Orla a repéré ${nb} points dans ton équipe`}</b><span className="faint">ce matin</span><button className="btn ghost sm ins-x" aria-label="Masquer pour aujourd’hui" title="Masquer pour aujourd’hui" onClick={() => setHide(true)}><Icon n="x" s={15} /></button></div>
      {rows.map(r => (
        <div key={r.id} className="ins-r" data-nudge={r.id}><span className={'ins-dot ' + r.tone} /><p><b>{r.n}</b>{r.t}</p>
          <span className="ins-act"><button className="btn sm" onClick={r.run}>{r.cta}</button>
            <button className="btn ghost sm ins-more" aria-label="Options de cette alerte" aria-expanded={menu === r.id} onClick={() => setMenu(menu === r.id ? null : r.id)}>⋯</button>
            {menu === r.id && <span className="ins-menu" role="menu">
              {nudgeHideable(s, r.id)
                ? <button role="menuitem" onClick={() => off(r.id)} data-testid="nudge-off">Ne plus me proposer ce type d’alerte</button>
                : <span className="faint">Alerte rendue obligatoire par les RH, elle ne peut pas être masquée.</span>}
              <button role="menuitem" onClick={() => { setMenu(null); askVela('Pourquoi tu me montres cette alerte ?'); }}>Pourquoi je vois ça ?</button>
            </span>}
          </span></div>
      ))}
    </section>
  );
}
