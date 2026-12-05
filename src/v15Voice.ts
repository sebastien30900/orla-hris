// Absences, formation et administration à la voix : chaque action engageante passe par une carte à valider.
// Les réponses sont rédigées dans la langue de l'interface (L(fr, en)), les données (titres, types, lieux) passent par le dictionnaire.
import { SEEDED_JOBS } from './data';
import type { State, useStore } from './store';
import { Mini, reportsOf } from './team';
import { orgPeople } from './OrgChart';
import { entriesOf, dayInfo, AbsEntry, ttWeekdays } from './absences';
import { meId, courseOf, enrollOf, findCourse, mandatoryStatus, scopePeople, ACTIVE, isLearningAdmin } from './learning';
import { Course, Format, FORMAT_L, VALID_L, AbsValid, THEMES, ATTACH_L, AbsAttach } from './catalog';
import { PALETTES, BACKGROUNDS, brandOf, EntityBrand } from './brand';
import { parseDates, selfServe } from './selfservice';
import { arrivalsOf, lateSteps, groupLate, reminderMail, onbScope } from './onboard';
import { personById, POOL_CANDIDATES } from './data';
import { allSuggestions, baseId, openCv, openLi } from './sourcing';
import { slotsFrom, phoneOf, telOf } from './pages/Recruiting';
import { ROLE_PERSON, candsOf } from './store';
import type { Campaign } from './store';
import { select, kpis, A as DATA, DEFAULT_FILTERS } from './reporting/engine';
import { policyGaps, polTitle, ruleText } from './policies';
import { reportAdmin } from './reportVoice';
import { peerVoice } from './peerVoice';
import { homeVoice, apiVoice } from './homeVoice';
import { envVoice } from './envVoice';
import { groupVoice } from './groupVoice';
import { objVoice } from './objVoice';
import { addDays } from './util';
import { fmtDate, norm, uid } from './util';
import { isFem } from './faces';
import type { AbsFile } from './catalog';
import type { ConfirmAttach } from './selfservice';
import { LANG, t as tx } from './i18n';
import { veilleVoice } from './veilleVoice';
import { gamifVoice } from './gamifVoice';
import { skillsVoice } from './skillsVoice';
import { talentReviewVoice } from './talentReviewVoice';

type Act = ReturnType<typeof useStore>['act'];
export type VCtx = { s: State; act: Act; confirm: (title: string, rows: [string, string][], run: (file?: AbsFile) => string, label?: string, attach?: ConfirmAttach) => void };
export type VReply = { text: string; links?: { label: string; run: () => void }[] };

const EN = () => LANG === 'en';
const L = (fr: string, en: string) => (EN() ? en : fr);
const first = (p?: Mini) => p?.name.split(' ')[0] ?? '';
/** Accord : « e » pour une personne, « es » ou « s » pour un groupe. */
const ag = (ps: (Mini | undefined)[]) => ps.length > 1 ? (ps.every(p => isFem(first(p))) ? 'es' : 's') : isFem(first(ps[0])) ? 'e' : '';
const andJ = (l: string[]) => l.length <= 1 ? l.join('') : `${l.slice(0, -1).join(', ')} ${L('et', 'and')} ${l[l.length - 1]}`;
/** Nombre et nom accordés dans les deux langues. */
const P = (n: number, fr: string, en: string, enPl = en + 's') => `${n} ${EN() ? (n === 1 ? en : enPl) : fr + (n > 1 ? 's' : '')}`;
const D = (iso: string, o: Parameters<typeof fmtDate>[1] = {}) => tx(fmtDate(iso, o));
const Q = (x: string) => (EN() ? `“${tx(x)}”` : `« ${x} »`);
const low = (x: string) => { const y = tx(x); return /^[A-Z]{2}/.test(y) ? y : y.charAt(0).toLowerCase() + y.slice(1); };
const present = (s: State) => orgPeople(s).filter(p => (!p.hireDate || p.hireDate <= s.today) && !(p.exitDate && p.exitDate < s.today));
const byId = (s: State, id?: string) => orgPeople(s).find(p => p.id === id);
const named = (t: string, pool: Mini[]) => pool.filter(p => new RegExp(`\\b${norm(first(p))}\\b`).test(t));
const isHr = (s: State) => ['hrbp', 'drh', 'rh'].includes(s.role);
const range = (a: string, b: string) => a === b ? L(`le ${D(a, { day: true })}`, `on ${D(a, { day: true })}`) : L(`du ${D(a, { day: true })} au ${D(b, { day: true })}`, `from ${D(a, { day: true })} to ${D(b, { day: true })}`);
const fmtL = (f: Format) => low(FORMAT_L[f]);
const validL = (v: Course['validation']) => v === 'aucune' ? L('inscription libre', 'open registration') : low(VALID_L[v === 'manager' ? 'manager' : 'manager_rh']);
const confirmL = () => L('Tu confirmes ?', 'Shall I go ahead?');

/** Personnes que l'utilisateur voit pour les absences et la formation. */
function teamOf(s: State): { pool: Mini[]; label: string; tab: string } {
  const me = meId(s);
  if (s.role === 'manager') return { pool: reportsOf(me, false).filter(p => !p.hireDate || p.hireDate <= s.today), label: L('dans ton équipe', 'in your team'), tab: 'equipe' };
  if (isHr(s)) return { pool: s.role === 'hrbp' ? scopePeople(s) : present(s), label: s.role === 'hrbp' ? L('sur ton périmètre', 'in your scope') : L('dans l’entreprise', 'across the company'), tab: 'perimetre' };
  const mine = byId(s, me);
  const peers = present(s).filter(p => mine?.managerId && p.managerId === mine.managerId && p.id !== me);
  if (peers.length >= 2) return { pool: peers, label: L('parmi tes collègues', 'among your colleagues'), tab: 'moi' };
  return { pool: present(s).filter(p => p.id !== me && (p.dept === mine?.dept || p.id === mine?.managerId)), label: L(`au ${mine?.dept ?? 'service'}`, `in ${tx(mine?.dept ?? 'your department')}`), tab: 'moi' };
}

// ---------- Absences ----------
function whoIsOut(t: string, text: string, c: VCtx): VReply | null {
  if (!/(qui (est|sont|sera|seront|n.est pas)|y a.t.il (quelqu|du monde)|absents?|au bureau|en teletravail).*(absent|conge|teletravail|bureau|off|present|aujourd|demain|lundi|mardi|mercredi|jeudi|vendredi)/.test(t)) return null;
  if (/(combien de jours|droit|politique|charte|taux|absenteisme)/.test(t) || /^(je |j.|pose|mets|declare)|\bje (suis|serai)\b/.test(t)) return null;
  const { s, act } = c;
  const d = parseDates(text, s.today)[0] ?? s.today;
  const { pool, label, tab } = teamOf(s);
  if (!pool.length) return { text: L('Je ne vois personne dans ton entourage direct.', 'I can’t see anyone around you.') };
  const when = d === s.today ? L('Aujourd’hui', 'Today') : L(`Le ${D(d, { day: true })}`, `On ${D(d, { day: true })}`);
  const infos = pool.map(p => ({ p, i: dayInfo(s, p, d) }));
  if (infos.every(x => x.i.k === 'we' || x.i.k === 'ferie')) return { text: L(`${when}, c’est un jour non travaillé.`, `${when} is a non-working day.`) };
  const abs = infos.filter(x => x.i.k === 'abs' || x.i.k === 'pending');
  const tt = infos.filter(x => x.i.k === 'tt');
  const office = infos.length - abs.length - tt.length;
  const cut = (l: string[]) => l.length > 6 ? [...l.slice(0, 6), L(`${l.length - 6} autres`, `${l.length - 6} others`)] : l;
  const who = andJ(cut(abs.map(x => `${first(x.p)} (${low(x.i.label ?? 'Absence')}${x.i.k === 'pending' ? L(', en attente de validation', ', awaiting approval') : ''})`)));
  const absTxt = abs.length ? L(`${abs.length > 1 ? 'absents' : 'absent'} : ${who}`, `off: ${who}`) : L('personne n’est absent', 'nobody is off');
  if (tab !== 'moi') act.go('absences', tab);
  const ttTxt = tt.length ? L(`En télétravail : ${andJ(cut(tt.map(x => first(x.p))))}. `, `Working from home: ${andJ(cut(tt.map(x => first(x.p))))}. `) : '';
  const off = office ? L(`${P(office, 'personne', 'person', 'people')} au bureau.`, `${P(office, 'personne', 'person', 'people')} in the office.`) : '';
  return { text: `${when}, ${label}, ${absTxt}. ${ttTxt}${off}`.trim() };
}

function decideAbsences(t: string, c: VCtx): VReply | null {
  const { s, act, confirm } = c;
  if (!(/(valide|approuve|accepte|refuse)/.test(t) && /(conge|absence|rtt|teletravail|vacances|demandes?)/.test(t)) || /formation|position|poste|augment|objectif/.test(t)) return null;
  if (s.role !== 'manager') return null;
  const { pool } = teamOf(s);
  const ids = pool.map(p => p.id);
  let pend = entriesOf(s).filter(e => e.status === 'en_attente' && ids.includes(e.who) && e.who !== 'journeh');
  const who = named(t, pool);
  if (who.length) pend = pend.filter(e => who.some(p => p.id === e.who));
  if (/rtt/.test(t)) pend = pend.filter(e => /rtt/i.test(e.type)); else if (/teletravail/.test(t)) pend = pend.filter(e => /t[ée]l[ée]travail/i.test(e.type));
  if (!pend.length) return { text: who.length ? L(`Aucune demande d’absence en attente pour ${andJ(who.map(first))}.`, `No pending time-off request for ${andJ(who.map(first))}.`) : L('Aucune demande d’absence en attente dans ton équipe.', 'No pending time-off request in your team.') };
  const ko = /refuse/.test(t);
  const overlap = (e: AbsEntry) => entriesOf(s).filter(x => x.id !== e.id && ids.includes(x.who) && x.status !== 'refusee' && x.status !== 'annulee' && x.from <= e.to && x.to >= e.from).map(x => first(byId(s, x.who)));
  const rows = pend.map(e => [first(byId(s, e.who)), `${tx(e.type)}, ${range(e.from, e.to)}, ${P(e.days, 'jour', 'day')}`] as [string, string]);
  const ov = [...new Set(pend.flatMap(overlap))];
  const title = ko ? L(`Refuser ${pend.length > 1 ? `${pend.length} demandes` : 'la demande'}`, `Decline ${pend.length > 1 ? `${pend.length} requests` : 'the request'}`) : L(`Valider ${pend.length > 1 ? `${pend.length} demandes` : 'la demande'}`, `Approve ${pend.length > 1 ? `${pend.length} requests` : 'the request'}`);
  confirm(title, [...rows, [L('Équipe sur la période', 'Team over the period'), ov.length ? L(`Aussi absents : ${andJ(ov)}`, `Also off: ${andJ(ov)}`) : L('Personne d’autre absent', 'Nobody else off')]], () => {
    const req = pend.filter(e => e.src === 'req').map(e => e.id);
    if (req.length) act.decideReq(req, ko ? 'ko' : 'ok');
    pend.filter(e => e.src === 'mine').forEach(e => act.setLeave(e.id, ko ? 'refusee' : 'validee'));
    const ps = [...new Set(pend.map(e => e.who))].map(id => byId(s, id));
    const n = andJ(ps.map(first));
    return ko ? L(`Refus envoyé à ${n}.`, `Decline sent to ${n}.`) : L(`C’est validé. ${n} ${ps.length > 1 ? 'sont' : 'est'} prévenu${ag(ps)} et le calendrier d’équipe est à jour.`, `Approved. ${n} ${ps.length > 1 ? 'have' : 'has'} been told and the team calendar is up to date.`);
  }, ko ? L('Refuser', 'Decline') : L('Valider', 'Approve'));
  act.go('absences', 'equipe');
  const e = pend[0];
  const lead = pend.length === 1
    ? L(`${first(byId(s, e.who))} demande ${P(e.days, 'jour', 'day')} de ${e.type.toLowerCase()} ${range(e.from, e.to)}${e.comment ? ` (${e.comment.toLowerCase()})` : ''}.`, `${first(byId(s, e.who))} is asking for ${P(e.days, 'jour', 'day')} of ${low(e.type)} ${range(e.from, e.to)}${e.comment ? ` (${low(e.comment)})` : ''}.`)
    : L(`${pend.length} demandes en attente : ${andJ(pend.map(x => `${first(byId(s, x.who))} (${x.type.toLowerCase()})`))}.`, `${pend.length} pending requests: ${andJ(pend.map(x => `${first(byId(s, x.who))} (${low(x.type)})`))}.`);
  const ovT = ov.length ? L(`Sur la période, ${andJ(ov)} ${ov.length > 1 ? 'sont' : 'est'} aussi absent${ov.length > 1 ? 's' : ''}.`, `Over that period, ${andJ(ov)} ${ov.length > 1 ? 'are' : 'is'} also off.`) : L('Personne d’autre n’est absent sur la période.', 'Nobody else is off over that period.');
  return { text: `${lead} ${ovT} ${ko ? L('J’ai préparé le refus, il te reste à confirmer.', 'I’ve prepared the decline, you just need to confirm.') : L('J’ai préparé la validation, il te reste à confirmer.', 'I’ve prepared the approval, you just need to confirm.')}` };
}

// ---------- Formation ----------
const SELF: Format[] = ['elearning', 'linkedin', 'parcours'];
const mgrOf = (s: State, who: string) => byId(s, byId(s, who)?.managerId);
const nextSession = (c: Course, s: State, text: string) => {
  const want = parseDates(text, s.today)[0];
  const list = (c.sessions ?? []).filter(x => x.date >= s.today);
  return (want && list.find(x => x.date === want)) || list.find(x => x.taken < x.seats) || list[0];
};
const validTxt = (s: State, c: Course, who: string) => c.validation === 'aucune' ? L('Aucune, inscription directe', 'None, direct registration') : c.validation === 'manager_rh' ? L(`${mgrOf(s, who)?.name ?? 'Ton manager'}, puis les RH`, `${mgrOf(s, who)?.name ?? 'Your manager'}, then HR`) : `${mgrOf(s, who)?.name ?? L('Ton manager', 'Your manager')}`;
const seatsL = (n: number) => L(`${P(n, 'place', 'seat')} restante${n > 1 ? 's' : ''}`, `${P(n, 'place', 'seat')} left`);

function enrollMe(c: VCtx, course: Course, text: string): VReply {
  const { s, act, confirm } = c;
  const me = meId(s);
  const f = ag([byId(s, me)]);
  const T = Q(course.title);
  const cur = enrollOf(s, me).find(e => e.course === course.id && [...ACTIVE, 'termine'].includes(e.status));
  if (cur?.status === 'termine') return { text: L(`Tu as déjà terminé ${T}. Elle est dans ton historique.`, `You have already completed ${T}. It is in your history.`) };
  if (cur && cur.status !== 'a_faire') {
    const st = cur.status === 'en_attente' ? L('la demande attend la validation de ton manager', 'the request is waiting for your manager’s approval') : cur.status === 'liste' ? L('tu es en liste d’attente', 'you are on the waiting list') : cur.status === 'en_cours' ? L('elle est en cours', 'it is in progress') : L('ta place est réservée', 'your seat is booked');
    return { text: L(`Tu es déjà inscrit${f} à ${T} : ${st}.`, `You are already registered for ${T}: ${st}.`) };
  }
  const ses = nextSession(course, s, text);
  const full = !!ses && ses.taken >= ses.seats;
  const mgr = mgrOf(s, me);
  const rows: [string, string][] = [[L('Format', 'Format'), `${tx(FORMAT_L[course.format])}, ${tx(course.duration)}`]];
  if (ses) rows.push([L('Session', 'Session'), `${D(ses.date, { day: true })}, ${tx(ses.time)}`], [L('Lieu', 'Place'), tx(ses.place)], [L('Places', 'Seats'), full ? L('Complet, liste d’attente', 'Full, waiting list') : seatsL(ses.seats - ses.taken)]);
  rows.push([L('Validation', 'Approval'), validTxt(s, course, me)]);
  if (course.cost) rows.push([L('Coût', 'Cost'), tx(course.cost)]);
  confirm(L(`Inscription à ${T}`, `Register for ${T}`), rows, () => {
    const st = act.enroll(course.id, me, { session: ses?.id });
    return st === 'en_attente' ? L(`Demande envoyée à ${first(mgr) || 'ton manager'}. Tu seras prévenu${f} dès sa réponse.`, `Request sent to ${first(mgr) || 'your manager'}. You’ll be told as soon as they reply.`)
      : st === 'liste' ? L('La session est complète : tu es en liste d’attente, la première place libérée sera pour toi.', 'The session is full: you are on the waiting list and the first seat that frees up is yours.')
        : st === 'en_cours' ? L('C’est parti, la formation est dans tes formations en cours.', 'Done, the course is in your current courses.') : L('Inscription confirmée, l’invitation est dans ton agenda.', 'Registration confirmed, the invitation is in your calendar.');
  }, course.validation === 'aucune' ? L('M’inscrire', 'Register') : L('Envoyer la demande', 'Send the request'));
  act.go('formation', 'moi');
  const seatsT = ses ? (full ? L('complète, je peux te mettre en liste d’attente', 'full, I can put you on the waiting list') : seatsL(ses.seats - ses.taken)) : '';
  const when = ses ? L(` Prochaine session ${D(ses.date, { day: true })}, ${ses.place}, ${seatsT}.`, ` Next session ${D(ses.date, { day: true })}, ${tx(ses.place)}, ${seatsT}.`) : '';
  const val = course.validation === 'aucune' ? L(' Pas de validation nécessaire.', ' No approval needed.') : L(` Ta demande partira à ${first(mgr) || 'ton manager'} pour validation.`, ` Your request will go to ${first(mgr) || 'your manager'} for approval.`);
  return { text: `${T}: ${fmtL(course.format)}, ${tx(course.duration)}.${when}${val} ${confirmL()}`.replace(/^(« .+? ») ?:/, '$1 :') };
}

function launch(c: VCtx, course: Course): VReply {
  const { s, act } = c;
  const me = meId(s);
  if (!SELF.includes(course.format) || course.sessions?.length) return enrollMe(c, course, '');
  const e = enrollOf(s, me).find(x => x.course === course.id);
  if (course.validation !== 'aucune' && !(e && ['inscrit', 'en_cours', 'a_faire', 'termine'].includes(e.status))) return enrollMe(c, course, '');
  const T = Q(course.title);
  if (course.format === 'linkedin') { act.go('formation', 'c:' + course.id); return { text: L(`Je t’ouvre ${T}. Le cours se suit sur LinkedIn Learning et ta progression remonte dans Orla chaque nuit.`, `Opening ${T}. The course runs on LinkedIn Learning and your progress syncs back to Orla every night.`) }; }
  act.go('formation', 'play:' + course.id);
  const parts = course.modules ? P(course.modules.length, 'module', 'module') : [course.video && L(`une vidéo de ${course.video.length}`, `a ${tx(course.video.length)} video`), course.quiz?.length && L(`un quiz de ${course.quiz.length} questions`, `a ${course.quiz.length}-question quiz`)].filter(Boolean).join(L(' puis ', ' then '));
  const end = e?.status === 'en_cours' ? L(`Tu reprends là où tu t’étais arrêté${ag([byId(s, me)])}.`, 'You pick up where you left off.') : L('À la fin, elle passe dans ton historique.', 'Once done, it moves to your history.');
  return { text: L(`C’est parti pour ${T} : ${parts || course.duration}. ${end}`, `Here we go with ${T}: ${parts || tx(course.duration)}. ${end}`) };
}

function myLearning(t: string, c: VCtx): VReply | null {
  const { s, act } = c;
  const me = meId(s);
  if (/(formations?|modules?) (qui sont |sont )?obligatoires?|obligatoires?.{0,12}formations?|que (dois|doit).{0,20}(suivre|faire).{0,20}formation|formation.{0,20}(a faire|en retard)/.test(t) && !(isHr(s) && /(perimetre|equipe|qui|combien|taux)/.test(t))) {
    const list = s.learning.courses.filter(x => x.mandatory && x.status === 'publie');
    if (!list.length) return { text: L('Aucune formation obligatoire en ce moment.', 'No mandatory course right now.') };
    const st = list.map(x => ({ x, st: mandatoryStatus(s, me, x) }));
    const todo = st.filter(y => y.st !== 'termine');
    act.go('formation', 'moi');
    const parts = st.map(({ x, st: v }) => {
      const state = v === 'termine' ? L('terminée', 'completed') : v === 'en_cours' ? L('en cours', 'in progress') : L('pas encore commencée', 'not started yet');
      return L(`${Q(x.title)}, ${fmtL(x.format)} de ${x.duration}${x.due ? ` à faire avant le ${D(x.due)}` : ''} : ${state}`, `${Q(x.title)}, ${tx(x.duration)} ${fmtL(x.format)}${x.due ? ` due by ${D(x.due)}` : ''}: ${state}`);
    });
    const head = list.length > 1 ? L(`${list.length} formations obligatoires cette année.`, `${list.length} mandatory courses this year.`) : L('Une formation obligatoire cette année.', 'One mandatory course this year.');
    return { text: `${head} ${parts.join('. ')}.${todo.length ? L(' Je la lance ?', ' Shall I start it?') : L(' Tout est à jour, bravo.', ' All up to date, well done.')}`, links: todo.length ? [{ label: L(`Lancer ${Q(todo[0].x.title)}`, `Start ${Q(todo[0].x.title)}`), run: () => act.go('formation', 'play:' + todo[0].x.id) }] : undefined };
  }
  if (/(mes formations|ou j.en suis.{0,12}formation|ou en sont mes formations|recap.{0,10}formation|historique de formation)/.test(t)) {
    const l = enrollOf(s, me);
    const cur = l.filter(e => e.status === 'en_cours'), wait = l.filter(e => e.status === 'en_attente'), reg = l.filter(e => e.status === 'inscrit' || e.status === 'liste'), todo = l.filter(e => e.status === 'a_faire');
    const done = l.filter(e => e.status === 'termine' && (e.done ?? '') >= s.today.slice(0, 4) + '-01-01').length;
    const T = (e: typeof l[number]) => `${Q(courseOf(s, e.course)?.title ?? '')}${e.progress ? L(` à ${e.progress} %`, ` at ${e.progress}%`) : ''}`;
    act.go('formation', 'moi');
    const out = [
      cur.length && L(`En cours : ${andJ(cur.map(T))}`, `In progress: ${andJ(cur.map(T))}`),
      todo.length && L(`À faire : ${andJ(todo.map(T))}`, `To do: ${andJ(todo.map(T))}`),
      reg.length && L(`Inscriptions à venir : `, `Upcoming: `) + andJ(reg.map(e => `${Q(courseOf(s, e.course)?.title ?? '')}${e.status === 'liste' ? L(' (liste d’attente)', ' (waiting list)') : ''}`)),
      wait.length && L(`En attente de validation : ${andJ(wait.map(T))}`, `Awaiting approval: ${andJ(wait.map(T))}`),
    ].filter(Boolean);
    const doneT = done ? L(`Tu as terminé ${P(done, 'formation', 'course')} cette année.`, `You have completed ${P(done, 'formation', 'course')} this year.`) : '';
    return { text: `${out.length ? out.join('. ') + '.' : L('Rien en cours pour l’instant.', 'Nothing in progress for now.')} ${doneT}`.trim() };
  }
  return null;
}

function decideTraining(t: string, c: VCtx): VReply | null {
  const { s, act, confirm } = c;
  if (!(/(valide|approuve|accepte|refuse)/.test(t) && /(formation|inscription|atelier|session|prise de parole|ideation)/.test(t))) return null;
  if (s.role !== 'manager') return null;
  const { pool } = teamOf(s);
  let pend = s.learning.enroll.filter(e => e.status === 'en_attente' && pool.some(p => p.id === e.who));
  const who = named(t, pool);
  if (who.length) pend = pend.filter(e => who.some(p => p.id === e.who));
  const course = findCourse(s, t);
  if (course && pend.some(e => e.course === course.id)) pend = pend.filter(e => e.course === course.id);
  if (!pend.length) return { text: who.length ? L(`Aucune demande de formation en attente pour ${andJ(who.map(first))}.`, `No pending course request for ${andJ(who.map(first))}.`) : L('Aucune demande de formation en attente dans ton équipe.', 'No pending course request in your team.') };
  const ko = /refuse/.test(t);
  const info = (e: typeof pend[number]) => { const x = courseOf(s, e.course)!; const ses = x.sessions?.find(y => y.id === e.session); return { x, ses }; };
  const title = ko ? L(`Refuser ${pend.length > 1 ? `${pend.length} demandes de formation` : 'la demande de formation'}`, `Decline ${pend.length > 1 ? `${pend.length} course requests` : 'the course request'}`) : L(`Valider ${pend.length > 1 ? `${pend.length} demandes de formation` : 'la demande de formation'}`, `Approve ${pend.length > 1 ? `${pend.length} course requests` : 'the course request'}`);
  confirm(title, pend.map(e => { const { x, ses } = info(e); return [first(byId(s, e.who)), `${tx(x.title)}${ses ? `, ${D(ses.date, { day: true })}` : ''}${x.cost ? `, ${tx(x.cost)}` : ''}`] as [string, string]; }), () => {
    pend.forEach(e => act.decideEnroll(e.id, !ko));
    const ps = [...new Set(pend.map(e => e.who))].map(id => byId(s, id));
    const n = andJ(ps.map(first));
    return ko ? L(`Refus envoyé à ${n}.`, `Decline sent to ${n}.`) : L(`Validé. ${n} ${ps.length > 1 ? 'sont' : 'est'} inscrit${ag(ps)} et ${ps.length > 1 ? 'reçoivent' : 'reçoit'} la convocation.`, `Approved. ${n} ${ps.length > 1 ? 'are' : 'is'} registered and ${ps.length > 1 ? 'get' : 'gets'} the invitation.`);
  }, ko ? L('Refuser', 'Decline') : L('Valider', 'Approve'));
  act.go('formation', 'equipe');
  const { x, ses } = info(pend[0]);
  const lead = pend.length === 1
    ? L(`${first(byId(s, pend[0].who))} demande ${Q(x.title)}${ses ? `, le ${D(ses.date, { day: true })} à ${ses.place.split(',')[0]}` : ''}${x.cost ? `, ${x.cost}` : ''}.${ses ? ` Il reste ${P(Math.max(0, ses.seats - ses.taken), 'place', 'seat')}.` : ''}`,
      `${first(byId(s, pend[0].who))} is asking for ${Q(x.title)}${ses ? `, on ${D(ses.date, { day: true })} in ${ses.place.split(',')[0]}` : ''}${x.cost ? `, ${tx(x.cost)}` : ''}.${ses ? ` ${seatsL(Math.max(0, ses.seats - ses.taken))}.` : ''}`)
    : L(`${pend.length} demandes en attente : ${andJ(pend.map(e => `${first(byId(s, e.who))} pour ${Q(courseOf(s, e.course)?.title ?? '')}`))}.`, `${pend.length} pending requests: ${andJ(pend.map(e => `${first(byId(s, e.who))} for ${Q(courseOf(s, e.course)?.title ?? '')}`))}.`);
  return { text: `${lead} ${ko ? L('J’ai préparé le refus, il te reste à confirmer.', 'I’ve prepared the decline, you just need to confirm.') : L('J’ai préparé la validation, il te reste à confirmer.', 'I’ve prepared the approval, you just need to confirm.')}` };
}

function assign(t: string, text: string, c: VCtx): VReply | null {
  const { s, act, confirm } = c;
  if (!/(assigne|affecte|inscri[st]|propose|fais suivre)/.test(t) || !['hrbp', 'drh', 'manager'].includes(s.role)) return null;
  const { pool, tab } = teamOf(s);
  let who = named(t, pool).filter(p => p.id !== meId(s));
  const dept = /(equipe|departement|pole|service) (produit|tech|design|data|sales|vente|marketing|finance|rh|support|operations)/.exec(t);
  if (!who.length && dept) who = pool.filter(p => norm(p.dept).includes(dept[2].slice(0, 4)));
  if (!who.length && s.role === 'manager' && /(toute l.equipe|mon equipe|l.equipe|tout le monde)/.test(t)) who = pool;
  if (!who.length) return null;
  const course = findCourse(s, t);
  if (!course) return { text: L(`Quelle formation veux-tu assigner à ${andJ(who.map(first))} ? Par exemple phishing, feedback ou négociation.`, `Which course do you want to assign to ${andJ(who.map(first))}? For example phishing, feedback or negotiation.`) };
  const me = meId(s);
  const T = Q(course.title);
  const already = who.filter(p => s.learning.enroll.some(e => e.who === p.id && e.course === course.id && [...ACTIVE, 'termine'].includes(e.status)));
  const todo = who.filter(p => !already.includes(p));
  if (!todo.length) return { text: L(`${andJ(who.map(first))} ${who.length > 1 ? 'sont' : 'est'} déjà inscrit${ag(who)} à ${T}.`, `${andJ(who.map(first))} ${who.length > 1 ? 'are' : 'is'} already registered for ${T}.`) };
  const ses = nextSession(course, s, text);
  const sesRow: [string, string] = ses ? [L('Session', 'Session'), `${D(ses.date, { day: true })}, ${tx(ses.place)}, ${L(`${P(Math.max(0, ses.seats - ses.taken), 'place', 'seat')} libre${ses.seats - ses.taken > 1 ? 's' : ''}`, `${P(Math.max(0, ses.seats - ses.taken), 'place', 'seat')} free`)}`] : [L('Format', 'Format'), `${tx(FORMAT_L[course.format])}, ${tx(course.duration)}`];
  confirm(L(`Assigner ${T}`, `Assign ${T}`), [[L('Personnes', 'People'), andJ(todo.map(p => p.name))], sesRow, [L('Validation', 'Approval'), L('Aucune, assignée par toi', 'None, assigned by you')], [L('Prévenus', 'Notified'), L('Notification Orla et mail, avec le manager en copie', 'Orla notification and email, manager in copy')]], () => {
    const res = todo.map(p => ({ p, st: act.enroll(course.id, p.id, { session: ses?.id, by: me }) }));
    const wl = res.filter(r => r.st === 'liste').map(r => first(r.p));
    const wlT = wl.length ? L(` Session complète pour ${andJ(wl)}, en liste d’attente.`, ` Session full for ${andJ(wl)}, on the waiting list.`) : '';
    return L(`Formation assignée à ${andJ(todo.map(first))}.${wlT} Chacun est prévenu.`, `Course assigned to ${andJ(todo.map(first))}.${wlT} Everyone has been notified.`);
  }, L('Assigner', 'Assign'));
  act.go('formation', tab);
  const al = already.length ? L(` (${andJ(already.map(first))} y ${already.length > 1 ? 'sont' : 'est'} déjà)`, ` (${andJ(already.map(first))} already ${already.length > 1 ? 'are' : 'is'})`) : '';
  return { text: L(`Je prépare l’assignation de ${T} à ${andJ(todo.map(first))}${al}. Pas de validation à attendre puisque c’est toi qui l’assignes. ${confirmL()}`, `I’m preparing to assign ${T} to ${andJ(todo.map(first))}${al}. No approval needed since you are assigning it. ${confirmL()}`) };
}

function cancel(t: string, text: string, c: VCtx): VReply | null {
  const { s, act, confirm } = c;
  if (!/(annule|desinscri|retire)/.test(t) || !/(participation|inscription|formation|session|place)/.test(t)) return null;
  const me = meId(s);
  const self = /\b(mon|ma|me|moi)\b|m.inscription|je ne peux plus/.test(t);
  const { pool, tab } = teamOf(s);
  const who = self ? byId(s, me) : named(t, pool)[0];
  if (!who) return isHr(s) || s.role === 'manager' ? { text: L('Pour qui veux-tu annuler la participation ?', 'Whose place do you want to cancel?') } : null;
  if (!self && !['hrbp', 'drh', 'rh', 'manager'].includes(s.role)) return null;
  const course = findCourse(s, t.replace(/annule|participation|inscription/g, ''));
  let list = s.learning.enroll.filter(e => e.who === who.id && ['inscrit', 'liste', 'en_attente', 'a_faire', 'en_cours'].includes(e.status));
  if (course) list = list.filter(e => e.course === course.id);
  if (!list.length) return { text: L(`${self ? 'Tu n’as' : `${first(who)} n’a`} pas d’inscription en cours${course ? ` à ${Q(course.title)}` : ''}.`, `${self ? 'You have' : `${first(who)} has`} no current registration${course ? ` for ${Q(course.title)}` : ''}.`) };
  if (list.length > 1) { const ts = andJ(list.map(e => Q(courseOf(s, e.course)?.title ?? ''))); return { text: L(`${self ? 'Tu es' : `${first(who)} est`} inscrit${ag([who])} à ${list.length} formations : ${ts}. Laquelle j’annule ?`, `${self ? 'You are' : `${first(who)} is`} registered for ${list.length} courses: ${ts}. Which one should I cancel?`) }; }
  const e = list[0];
  const x = courseOf(s, e.course)!;
  const ses = x.sessions?.find(y => y.id === e.session);
  const why = /(arret|malad)/.test(t) ? 'Arrêt maladie' : /(maternite|paternite|parental)/.test(t) ? 'Congé parental' : /(conge|vacances)/.test(t) ? 'Congés' : /(depart|demission|quitte)/.test(t) ? 'Départ de l’entreprise' : /(client|mission|deplacement)/.test(t) ? 'Contrainte professionnelle' : (/(?:parce qu|car|pour cause de?|motif)\s*:?\s*(.+)$/i.exec(text)?.[1] ?? (self ? 'Annulée par le collaborateur' : 'Annulée par la RH'));
  const next = e.status === 'inscrit' && e.session ? s.learning.enroll.find(y => y.course === e.course && y.session === e.session && y.status === 'liste') : undefined;
  const T = Q(x.title);
  confirm(L(`Annuler la participation de ${first(who)}`, `Cancel ${first(who)}’s place`), [[L('Formation', 'Course'), tx(x.title)], ...(ses ? [[L('Session', 'Session'), `${D(ses.date, { day: true })}, ${tx(ses.place)}`] as [string, string]] : []), [L('Motif', 'Reason'), tx(why)], [L('Place libérée', 'Freed seat'), next ? L(`Proposée à ${byId(s, next.who)?.name}, en liste d’attente`, `Offered to ${byId(s, next.who)?.name}, from the waiting list`) : ses ? L('Remise au catalogue', 'Back in the catalogue') : L('Sans objet', 'Not applicable')], [L('Prévenus', 'Notified'), self ? L('Ton manager', 'Your manager') : L(`${first(who)} et son manager`, `${first(who)} and their manager`)]], () => {
    const promoted = act.cancelEnroll(e.id, why);
    const tail = promoted ? L(` ${byId(s, promoted)?.name} récupère la place depuis la liste d’attente.`, ` ${byId(s, promoted)?.name} gets the seat from the waiting list.`) : ses ? L(' La place est libérée.', ' The seat is freed.') : '';
    return L(`Participation annulée.${tail}`, `Place cancelled.${tail}`);
  }, L('Annuler la participation', 'Cancel the place'));
  if (!self) act.go('formation', tab);
  const nx = next ? L(` ${first(byId(s, next.who))} est en liste d’attente et récupérera la place.`, ` ${first(byId(s, next.who))} is on the waiting list and will get the seat.`) : '';
  return { text: L(`J’ai préparé l’annulation de ${self ? 'ton inscription' : `la participation de ${first(who)}`} à ${T}, motif : ${why.toLowerCase()}.${nx} ${confirmL()}`, `I’ve prepared the cancellation of ${self ? 'your registration' : `${first(who)}’s place`} for ${T}, reason: ${low(why)}.${nx} ${confirmL()}`) };
}

function scopeStats(t: string, c: VCtx): VReply | null {
  const { s, act, confirm } = c;
  if (!['hrbp', 'drh'].includes(s.role)) return null;
  const relance = /(relance|rappel)/.test(t);
  if (!(/(taux|combien|ou en est|ou en sont|qui n.a pas|pourcentage|avancement|retard|realis)/.test(t) || relance) || !/(formation|module|obligatoire|phishing|rgpd|e.?learning)/.test(t)) return null;
  const course = findCourse(s, t) ?? (/obligatoire/.test(t) || relance ? s.learning.courses.find(x => x.mandatory && x.status === 'publie' && x.due && x.due >= s.today) : undefined);
  if (!course) return null;
  const pool = scopePeople(s);
  const st = pool.map(p => ({ p, v: course.mandatory ? mandatoryStatus(s, p.id, course) : s.learning.enroll.find(e => e.who === p.id && e.course === course.id && e.status !== 'annule')?.status }));
  const done = st.filter(x => x.v === 'termine').length, cur = st.filter(x => x.v === 'en_cours').length;
  const late = st.filter(x => x.v !== 'termine' && x.v !== 'en_cours');
  const n = pool.length;
  const scope = s.role === 'hrbp' ? L('ton périmètre', 'your scope') : L('l’entreprise', 'the company');
  const T = Q(course.title);
  if (n < 5) return { text: L('Le périmètre compte moins de 5 personnes, je ne donne pas de taux.', 'The scope has fewer than 5 people, so I don’t give a rate.') };
  const depts = [...new Set(pool.map(p => p.dept))].map(d => { const l = st.filter(x => x.p.dept === d); return { d, n: l.length, r: Math.round((l.filter(x => x.v === 'termine').length / l.length) * 100) }; }).filter(x => x.n >= 5).sort((a, b) => a.r - b.r);
  const lateN = P(late.length, 'personne', 'person', 'people');
  const sent = L(`${P(late.length, 'relance', 'reminder')} envoyée${late.length > 1 ? 's' : ''}`, `${P(late.length, 'relance', 'reminder')} sent`);
  const run = () => { confirm(L(`Relancer ${lateN}`, `Remind ${lateN}`), [[L('Formation', 'Course'), tx(course.title)], [L('Personnes', 'People'), andJ(late.slice(0, 8).map(x => first(x.p))) + (late.length > 8 ? L(` et ${late.length - 8} autres`, ` and ${late.length - 8} others`) : '')], [L('Message', 'Message'), L(`Rappel avec le lien direct${course.due ? `, échéance le ${D(course.due)}` : ''}`, `Reminder with the direct link${course.due ? `, due ${D(course.due)}` : ''}`)], [L('Copie', 'Copy'), L('Leur manager', 'Their manager')]], () => { act.toast(sent); return L(`${sent}, les managers sont en copie.`, `${sent}, managers in copy.`); }, L('Envoyer les relances', 'Send the reminders')); };
  act.go('formation', 'perimetre');
  if (relance) {
    if (!late.length) return { text: L(`Tout ${scope} a terminé ${T}, personne à relancer.`, `All of ${scope} has completed ${T}, nobody to remind.`) };
    run();
    return { text: L(`${lateN} n’${late.length > 1 ? 'ont' : 'a'} pas encore commencé ${T}. J’ai préparé la relance, avec les managers en copie.`, `${lateN} ${late.length > 1 ? 'haven’t' : 'hasn’t'} started ${T} yet. I’ve prepared the reminder, with managers in copy.`) };
  }
  const rate = Math.round((done / n) * 100);
  const due = course.due ? L(`, échéance le ${D(course.due)}`, `, due ${D(course.due)}`) : '';
  const worst = depts.length > 1 ? L(` Le département ${depts[0].d} est le plus en retard, à ${depts[0].r} %.`, ` ${tx(depts[0].d)} is furthest behind, at ${depts[0].r}%.`) : '';
  return {
    text: L(`${T} : ${rate} % de ${scope} l’a terminée (${done} sur ${n}), ${cur} en cours et ${late.length} pas encore commencée${due}.${worst}${late.length ? ' Je relance ceux qui ne l’ont pas commencée ?' : ''}`,
      `${T}: ${rate}% of ${scope} has completed it (${done} of ${n}), ${cur} in progress and ${late.length} not started yet${due}.${worst}${late.length ? ' Shall I remind those who haven’t started?' : ''}`),
    links: late.length ? [{ label: L(`Relancer ${lateN}`, `Remind ${lateN}`), run }] : undefined,
  };
}

const THEME_K: [RegExp, string][] = [[/manag|leader|feedback|entretien/, 'Management'], [/securit|rgpd|phishing|conformit|cyber/, 'Sécurité et conformité'], [/data|sql|tech|code|ia\b|python|excel/, 'Tech et data'], [/produit|design|ux|discovery|ideation/, 'Produit et design'], [/anglais|langue|espagnol|english/, 'Langues'], [/vente|commercial|negoc|client/, 'Commercial']];
const PLACES: Record<string, string> = { lyon: 'Lyon, La Sucrière', paris: 'Paris, bureau du 11e', nantes: 'Nantes, bureau de l’île', londres: 'Londres, Shoreditch' };

function createCourse(t: string, text: string, c: VCtx): VReply | null {
  const { s, act } = c;
  if (!/(cree|creer|ajoute|monte|prepare)\b.{0,20}\b(nouvelle )?formation/.test(t) || /type d.absence|position/.test(t)) return null;
  if (!isLearningAdmin(s)) return { text: L('La création de formations est réservée au rôle Admin learning, donné à Inès Haddad. Tu peux lui en faire la demande.', 'Creating courses is reserved for the Learning admin role, held by Inès Haddad. You can ask her.') };
  const m = /formation\s+(?:sur\s+(?:la\s+|le\s+|les\s+)?|de\s+|d['’]\s*|intitulée\s+|appelée\s+|nommée\s+)?[«"“]?\s*(.+?)\s*[»"”]?(?=\s+en\s+(?:présentiel|presentiel|e-?learning|classe|distanciel|parcours|ligne)|\s+à\s+distance|\s+le\s+\d|\s+les?\s+\d|\s+à\s+(?:Lyon|Paris|Nantes|Londres)|\s*,|\s*\.|\s+pour\s|\s+avec\s|$)/i.exec(text);
  const raw = (m?.[1] ?? '').trim();
  const title = raw ? raw[0].toUpperCase() + raw.slice(1) : L('Nouvelle formation', 'New course');
  const format: Format = /e.?learning|en ligne/.test(t) ? 'elearning' : /classe virtuelle|a distance|distanciel|teams|visio/.test(t) ? 'distanciel' : /parcours/.test(t) ? 'parcours' : /linkedin/.test(t) ? 'linkedin' : 'presentiel';
  const date = parseDates(text.replace(/\d+\s*(places?|seats?)/i, ''), s.today)[0];
  const city = /\ba (lyon|paris|nantes|londres)\b/.exec(t)?.[1];
  const seats = Number(/(\d+)\s*places?/.exec(t)?.[1]) || 12;
  const validation: Course['validation'] = /(sans validation|inscription libre|libre)/.test(t) ? 'aucune' : /(manager puis (les )?rh|manager et (les )?rh|double validation)/.test(t) ? 'manager_rh' : /validation/.test(t) ? 'manager' : SELF.includes(format) ? 'aucune' : 'manager';
  const dur = /(\d+(?:[.,]\d)?)\s*(jours?|heures?|h\b|min(?:utes)?)/.exec(t);
  const duration = dur ? `${dur[1]} ${/^j/.test(dur[2]) ? (Number(dur[1]) > 1 ? 'jours' : 'jour') : /^h/.test(dur[2]) ? 'h' : 'min'}` : SELF.includes(format) ? '30 min' : '1 jour';
  const theme = THEME_K.find(([re]) => re.test(norm(title)))?.[1] ?? THEMES[4];
  const course: Course = {
    id: uid('c'), title, theme, format, duration, hue: Math.floor(Math.random() * 360), desc: '', skills: [], prereq: [], validation, status: 'brouillon', source: format === 'linkedin' ? 'linkedin' : 'vela', provider: 'Interne', trainers: [], learners: 0, surveyHot: true, surveyCold: ['collab'], isNew: true,
    sessions: !SELF.includes(format) && date ? [{ id: uid('s'), date, time: format === 'distanciel' ? '09:30 à 12:30' : '09:00 à 17:30', place: format === 'distanciel' ? 'Teams' : PLACES[city ?? 'lyon'], seats, taken: 0 }] : [],
  };
  act.saveCourse(course);
  act.go('formation', 'edit:' + course.id);
  const ses = course.sessions?.[0];
  const where = ses ? (ses.place === 'Teams' ? L('sur Teams', 'on Teams') : L(`à ${ses.place.split(',')[0]}`, `in ${tx(ses.place.split(',')[0])}`)) : '';
  const sesT = ses ? L(`, session le ${D(ses.date, { day: true })} ${where}, ${seats} places`, `, session on ${D(ses.date, { day: true })} ${where}, ${seats} seats`) : '';
  return { text: L(`Brouillon créé : ${Q(title)}, ${fmtL(format)}${sesT}, ${validL(validation)}. Je l’ai ouvert pour que tu ajoutes le descriptif, l’image et les compétences. Dis « publie la formation » quand c’est prêt.`, `Draft created: ${Q(title)}, ${fmtL(format)}${sesT}, ${validL(validation)}. I’ve opened it so you can add the description, image and skills. Say “publish the course” when it’s ready.`) };
}

function publishCourse(t: string, text: string, c: VCtx): VReply | null {
  const { s, act, confirm } = c;
  const unpub = /(depublie|retire du catalogue|masque)/.test(t);
  if (!(/(publie|mets? en ligne)/.test(t) || unpub) || !/(formation|catalogue|cours|module)/.test(t)) return null;
  if (!isLearningAdmin(s)) return { text: L('La publication au catalogue est réservée au rôle Admin learning.', 'Publishing to the catalogue is reserved for the Learning admin role.') };
  const course = findCourse(s, t) ?? s.learning.courses.find(x => norm(text).includes(norm(x.title).slice(0, 12))) ?? (unpub ? undefined : s.learning.courses.find(x => x.status !== 'publie'));
  if (!course) return { text: L('Quelle formation ? Dis-moi son titre.', 'Which course? Tell me its title.') };
  const T = Q(course.title);
  if (!unpub && course.status === 'publie') return { text: L(`${T} est déjà au catalogue.`, `${T} is already in the catalogue.`) };
  const rows: [string, string][] = [[L('Format', 'Format'), `${tx(FORMAT_L[course.format])}, ${tx(course.duration)}`], [L('Sessions', 'Sessions'), course.sessions?.length ? andJ(course.sessions.map(x => D(x.date, { short: true }))) : L('Accès libre', 'Open access')], [L('Inscription', 'Registration'), course.validation === 'aucune' ? L('Libre', 'Open') : tx(VALID_L[course.validation === 'manager' ? 'manager' : 'manager_rh'])], [L('Visible par', 'Visible to'), unpub ? L('Plus personne, les inscrits gardent leur place', 'Nobody, registered people keep their seat') : L('Tous les collaborateurs d’Orféo', 'All Orféo employees')]];
  confirm(unpub ? L(`Retirer du catalogue ${T}`, `Remove ${T} from the catalogue`) : L(`Publier au catalogue ${T}`, `Publish ${T} to the catalogue`), rows, () => {
    act.saveCourse({ ...course, status: unpub ? 'brouillon' : 'publie' });
    return unpub ? L(`${T} est retirée du catalogue.`, `${T} has been removed from the catalogue.`) : L(`${T} est publiée. Elle apparaît dans le catalogue de tout le monde avec le badge Nouveau.`, `${T} is published. It shows in everyone’s catalogue with the New badge.`);
  }, unpub ? L('Retirer', 'Remove') : L('Publier', 'Publish'));
  act.go('formation', 'catalogue');
  const warn = !unpub && !course.desc ? L(' Attention, le descriptif est encore vide.', ' Note that the description is still empty.') : '';
  return { text: unpub ? L(`Je prépare le retrait de ${T}.${warn} ${confirmL()}`, `I’m preparing to remove ${T}.${warn} ${confirmL()}`) : L(`Je prépare la publication de ${T}.${warn} ${confirmL()}`, `I’m preparing to publish ${T}.${warn} ${confirmL()}`) };
}

function contribute(t: string, text: string, c: VCtx): VReply | null {
  const { s, act } = c;
  if (!isLearningAdmin(s)) return null;
  const draft = () => findCourse(s, t) ?? s.learning.courses.find(x => x.status !== 'publie');
  if (/(demande|invite|propose).{0,30}(contribuer|completer|relire|enrichir|participer)/.test(t)) {
    const p = named(t, present(s)).find(x => x.id !== meId(s));
    const x = draft();
    if (!p || !x) return { text: L('À qui veux-tu demander de contribuer, et sur quelle formation ?', 'Who do you want to ask to contribute, and on which course?') };
    act.saveCourse({ ...x, status: 'relecture', contributor: p.id });
    act.go('formation', 'catalogue');
    const f = isFem(first(p));
    return { text: L(`${first(p)} est invité${ag([p])} à compléter ${Q(x.title)}. ${f ? 'Elle' : 'Il'} reçoit un lien vers le brouillon et la formation passe en relecture.`, `${first(p)} is invited to complete ${Q(x.title)}. ${f ? 'She' : 'He'} gets a link to the draft and the course moves to review.`) };
  }
  const tr = /ajoute\s+(.+?)\s+comme\s+(formateur|formatrice|intervenant|intervenante)(\s+externe)?/i.exec(text);
  if (tr) {
    const x = draft();
    if (!x) return { text: L('Sur quelle formation ?', 'For which course?') };
    act.saveCourse({ ...x, trainers: [...x.trainers, `${tr[1].trim()}${tr[3] ? ', externe' : ''}`] });
    act.go('formation', 'catalogue');
    const fem = /e$/.test(tr[2]);
    return { text: L(`${tr[1].trim()} est ajouté${fem ? 'e' : ''} comme ${tr[2].toLowerCase()}${tr[3] ? ' externe' : ''} de ${Q(x.title)}.${tr[3] ? ' Un accès invité lui est envoyé pour gérer ses sessions.' : ''}`, `${tr[1].trim()} is added as ${tr[3] ? 'an external trainer' : 'a trainer'} for ${Q(x.title)}.${tr[3] ? ' A guest access is sent to manage their sessions.' : ''}`) };
  }
  return null;
}

function learning(t: string, text: string, c: VCtx): VReply | null {
  const r = decideTraining(t, c) ?? cancel(t, text, c) ?? createCourse(t, text, c) ?? publishCourse(t, text, c) ?? contribute(t, text, c) ?? scopeStats(t, c) ?? assign(t, text, c) ?? myLearning(t, c);
  if (r) return r;
  const course = findCourse(c.s, t);
  if (/(inscri[st]|m.inscrire|inscription|je (veux|voudrais|souhaite) (suivre|faire|participer)|reserve.{0,10}place|participer a)/.test(t) && !/(combien|qui )/.test(t)) {
    if (!course) return { text: L('À quelle formation veux-tu t’inscrire ? Par exemple prise de parole, négociation, feedback ou anglais.', 'Which course do you want to sign up for? For example public speaking, negotiation, feedback or English.'), links: [{ label: L('Voir le catalogue', 'See the catalogue'), run: () => c.act.go('formation', 'moi') }] };
    return enrollMe(c, course, text);
  }
  if (course && (/\b(lance|commence|demarre|reprend|reprends|continue)\b/.test(t) || (/\bouvre\b/.test(t) && /(formation|e.?learning|module|cours\b)/.test(t))) && !/(cree|publie|assigne)/.test(t)) return launch(c, course);
  return null;
}

// ---------- Administration ----------
const TYPE_K: [RegExp, string, string][] = [[/teletravail|home office|working from home|wfh/, 'tt', 'wfh'], [/conges? payes|annual leave|\bcp\b/, 'cp', 'al'], [/\brtt\b/, 'rtt', ''], [/demenag|moving/, 'dem', 'move'], [/mariage|pacs/, 'mar', ''], [/naissance|adoption/, 'nais', ''], [/deces|compassion/, 'deces', 'comp'], [/enfant malade/, 'enf', ''], [/sans solde/, 'ss', ''], [/maladie|sick/, 'mal', 'sick']];

function admin(t: string, text: string, c: VCtx): VReply | null {
  const { s, act, confirm } = c;
  const can = ['rh', 'drh'].includes(s.role);
  const uk = /\b(uk|royaume.uni|londres|angleterre|ltd)\b/.test(t);
  // Palette et image d'accueil par entité
  const pal = PALETTES.find(p => new RegExp(`\\b${norm(p.label)}\\b`).test(t));
  const bg = /(fond|image d.accueil|bandeau|banniere)/.test(t) ? BACKGROUNDS.find(b => new RegExp(`\\b${norm(b.label)}\\b`).test(t)) : undefined;
  if ((pal && /(palette|couleur|theme|passe|mets)/.test(t)) || bg) {
    if (!can) return { text: L('Les couleurs et l’image d’accueil se règlent dans l’administration, par l’Admin SIRH.', 'Colours and the home image are set in Administration, by the HRIS admin.') };
    const ents = /toutes les entites|les deux entites|partout/.test(t) ? ['Orféo SAS', 'Orféo UK Ltd'] : [uk ? 'Orféo UK Ltd' : 'Orféo SAS'];
    const brand = { ...s.config.brand };
    ents.forEach(e => { const b = brandOf(s, e); brand[e] = { ...b, ...(pal ? { palette: pal.id } : {}), ...(bg ? { bg: bg.id, img: undefined } : {}) } as EntityBrand; });
    act.setConfig({ brand });
    act.go('parametrage', 'general/apparence');
    const what = [pal && L(`passe${ents.length > 1 ? 'nt' : ''} en palette ${pal.label}`, `${ents.length > 1 ? 'switch' : 'switches'} to the ${tx(pal.label)} palette`), bg && L(`avec le fond ${bg.label}`, `${pal ? 'with' : 'gets'} the ${tx(bg.label)} background`)].filter(Boolean).join(', ');
    const whoSee = ents.length > 1 ? L('des deux entités', 'in both entities') : uk ? L('de Londres', 'in London') : L('en France', 'in France');
    return { text: L(`C’est fait : ${andJ(ents)} ${what}. Les collaborateurs ${whoSee} le voient dès maintenant, sur ordinateur et sur mobile.`, `Done: ${andJ(ents)} ${what}. Employees ${whoSee} see it right away, on desktop and mobile.`) };
  }
  const k = TYPE_K.find(([re]) => re.test(t));
  const country = uk ? L('au Royaume-Uni', 'in the UK') : L('en France', 'in France');
  const ctry = uk ? L('Royaume-Uni', 'United Kingdom') : 'France';
  // Plafond hebdomadaire de télétravail
  if (/teletravail|home office/.test(t) && /(limite|plafon|maximum|\bmax\b|au plus|pas plus de)/.test(t) && !/^(je |j.|est.ce|combien|quel|c.est quoi)/.test(t)) {
    if (!can) return null;
    const W: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5 };
    const none = /(sans limite|supprime|plus de limite|leve|retire|enleve)/.test(t);
    const nm = /\b(\d|un|une|deux|trois|quatre|cinq)\s*(?:jours?|j\b)/.exec(t);
    const n = none ? 0 : nm ? (Number(nm[1]) || W[nm[1]]) : NaN;
    if (!none && !(n >= 1 && n <= 5)) return { text: L('Combien de jours de télétravail par semaine au maximum ? Par exemple « limite le télétravail à 2 jours par semaine ».', 'How many remote days a week at most? For example “limit remote work to 2 days a week”.') };
    const type = s.config.absTypes.find(x => x.cat === 'teletravail' && x.country === (uk ? 'UK' : 'FR'));
    if (!type) return null;
    // La politique RH en vigueur oriente le réglage : Orla signale un écart avant de l'appliquer.
    const pr = s.policies.filter(d => d.config && d.status === 'lu').flatMap(d => d.rules.map(r => ({ d, r }))).find(x => x.r.check?.kind === 'ttMax' && x.r.check.country === (uk ? 'UK' : 'FR'));
    const pv = pr?.r.check?.kind === 'ttMax' ? pr.r.check.value : undefined;
    const polRow: [string, string][] = pr && pv && n ? [[L('Politique RH', 'HR policy'), pv === n ? L(`Conforme à « ${polTitle(pr.d)} » (${pr.r.ref})`, `In line with the “${polTitle(pr.d)}” (${pr.r.ref})`) : L(`« ${polTitle(pr.d)} » (${pr.r.ref}) prévoit ${P(pv, 'jour', 'day')} au plus : ce réglage s’en écarte`, `The “${polTitle(pr.d)}” (${pr.r.ref}) allows up to ${P(pv, 'jour', 'day')}: this setting departs from it`)]] : [];
    const polTxt = pr && pv && n && pv !== n ? L(` Attention : « ${polTitle(pr.d)} » prévoit ${P(pv, 'jour', 'day')} au plus.`, ` Note: the “${polTitle(pr.d)}” allows up to ${P(pv, 'jour', 'day')}.`) : '';
    const capL = (x?: number) => x ? L(`Au plus ${P(x, 'jour', 'day')} par semaine`, `Up to ${P(x, 'jour', 'day')} a week`) : L('Sans limite', 'No limit');
    act.go('parametrage', 'absences/types');
    if ((type.maxPerWeek ?? 0) === n) return { text: L(`C’est déjà le réglage ${country} : ${capL(n).toLowerCase()}.`, `That’s already the setting ${country}: ${capL(n).toLowerCase()}.`) };
    const over = n ? present(s).filter(p => (p.location === 'Londres') === uk && ttWeekdays(p).length > n) : [];
    confirm(`${tx(type.label)}, ${ctry}`, [[L('Avant', 'Before'), capL(type.maxPerWeek)], [L('Après', 'After'), capL(n)],
      [L('Effet', 'Effect'), n ? L('Une déclaration qui dépasse le plafond est bloquée, Orla propose un autre jour', 'A declaration above the cap is blocked, Orla suggests another day') : L('Plus de plafond hebdomadaire', 'No weekly cap any more')],
      ...(over.length ? [[L('À revoir', 'To review'), L(`${P(over.length, 'personne', 'person', 'people')} ${over.length > 1 ? 'ont' : 'a'} plus de ${P(n, 'jour', 'day')} habituel${n > 1 ? 's' : ''}, leurs managers sont prévenus`, `${P(over.length, 'personne', 'person', 'people')} ${over.length > 1 ? 'have' : 'has'} more than ${P(n, 'jour', 'day')} usual, their managers are told`)] as [string, string]] : []),
      ...polRow,
      [L('Prévenus', 'Notified'), L(`Les collaborateurs ${uk ? 'de Londres' : 'en France'}, par une note dans Orla`, `Employees ${uk ? 'in London' : 'in France'}, through a note in Orla`)]], () => {
      act.setConfig({ absTypes: s.config.absTypes.map(x => x.id === type.id ? { ...x, maxPerWeek: n || undefined } : x) });
      return n ? L(`Le télétravail est limité à ${P(n, 'jour', 'day')} par semaine ${country}. Orla le vérifie à chaque déclaration.`, `Remote work is capped at ${P(n, 'jour', 'day')} a week ${country}. Orla checks it on every declaration.`) : L(`Le télétravail n’a plus de plafond hebdomadaire ${country}.`, `Remote work no longer has a weekly cap ${country}.`);
    }, L('Appliquer', 'Apply'));
    return { text: L(`Je passe le télétravail ${country} de « ${capL(type.maxPerWeek).toLowerCase()} » à « ${capL(n).toLowerCase()} ».${over.length ? ` ${P(over.length, 'personne', 'person', 'people')} ${over.length > 1 ? 'ont' : 'a'} aujourd’hui plus de jours habituels, je préviens leurs managers.` : ''}${polTxt} ${confirmL()}`, `I’m moving remote work ${country} from “${capL(type.maxPerWeek).toLowerCase()}” to “${capL(n).toLowerCase()}”.${over.length ? ` ${P(over.length, 'personne', 'person', 'people')} currently ${over.length > 1 ? 'have' : 'has'} more usual days, I’ll tell their managers.` : ''}${polTxt} ${confirmL()}`) };
  }
  // Pièce jointe d'un type d'absence : aucune, facultative ou obligatoire
  const att: AbsAttach | null = /(piece jointe|pieces jointes|justificatif|trombone)/.test(t) ? (/(obligatoire|exige|requis|imperati)/.test(t) ? 'oblig' : /(facultati|optionnel|possible|autorise)/.test(t) ? 'option' : /(pas de|plus de|aucune|sans|supprime|retire|enleve)/.test(t) ? 'non' : null) : null;
  if (att && can && !/^(je |j.)/.test(t)) {
    if (!k) return { text: L('Pour quel type d’absence ? Par exemple « rends la pièce jointe obligatoire pour l’arrêt maladie ».', 'For which leave type? For example “make the attachment mandatory for sick leave”.') };
    const id = uk ? k[2] : k[1];
    const type = s.config.absTypes.find(x => x.id === id && x.country === (uk ? 'UK' : 'FR'));
    if (!type) return { text: L(`Ce type n’existe pas ${country}.`, `This type doesn’t exist ${country}.`) };
    const Lb = tx(type.label);
    act.go('parametrage', 'absences/types');
    if (type.attach === att) return { text: L(`${type.label} : la pièce jointe est déjà ${ATTACH_L[att].toLowerCase()}.`, `${Lb}: the attachment is already ${low(ATTACH_L[att])}.`) };
    const eff = att === 'oblig' ? L('La demande ne part qu’avec la pièce jointe, en photo ou en PDF', 'The request can only be sent with the attachment, as a photo or PDF') : att === 'option' ? L('Le trombone apparaît dans la demande, la pièce jointe reste facultative', 'The paperclip shows in the request, the attachment stays optional') : L('Le trombone disparaît de la demande', 'The paperclip no longer shows in the request');
    confirm(`${Lb}, ${ctry}`, [[L('Pièce jointe avant', 'Attachment before'), tx(ATTACH_L[type.attach])], [L('Pièce jointe après', 'Attachment after'), tx(ATTACH_L[att])], [L('Effet', 'Effect'), eff], ...(type.cat === 'maladie' && att !== 'non' ? [[L('Visible par', 'Visible to'), L('Les RH uniquement', 'HR only')] as [string, string]] : [])], () => {
      act.setConfig({ absTypes: s.config.absTypes.map(x => x.id === type.id ? { ...x, attach: att } : x) });
      return L(`${type.label} : pièce jointe ${ATTACH_L[att].toLowerCase()}.`, `${Lb}: attachment ${low(ATTACH_L[att])}.`);
    }, L('Appliquer', 'Apply'));
    return { text: L(`${type.label} ${country} : la pièce jointe passe de « ${ATTACH_L[type.attach].toLowerCase()} » à « ${ATTACH_L[att].toLowerCase()} ». ${eff}. ${confirmL()}`, `${Lb} ${country}: the attachment goes from “${low(ATTACH_L[type.attach])}” to “${low(ATTACH_L[att])}”. ${eff}. ${confirmL()}`) };
  }
  // Circuit de validation d'un type d'absence
  const v: AbsValid | null = /(sans validation|informati|simple information|juste informe|declaratif|pas de validation|plus de validation)/.test(t) ? 'info' : /(manager puis (les )?rh|manager et (les )?rh|double validation|puis (les )?rh)/.test(t) ? 'manager_rh' : /(soumis a validation|valide par|validation (du |par le )?manager|doit etre valide|approbation)/.test(t) ? 'manager' : null;
  if (k && v && !/(qui|demande de|les conges de|absences? de)/.test(t)) {
    if (!can) return null;
    const id = uk ? k[2] : k[1];
    const type = s.config.absTypes.find(x => x.id === id && x.country === (uk ? 'UK' : 'FR'));
    if (!type) return { text: L(`Ce type n’existe pas ${country}. Je peux le créer si tu veux.`, `This type doesn’t exist ${country}. I can create it if you like.`) };
    const Lb = tx(type.label);
    if (type.validation === v) return { text: L(`${type.label} est déjà en « ${VALID_L[v].toLowerCase()} ».`, `${Lb} is already set to “${low(VALID_L[v])}”.`) };
    confirm(`${Lb}, ${uk ? L('Royaume-Uni', 'United Kingdom') : 'France'}`, [[L('Avant', 'Before'), tx(VALID_L[type.validation])], [L('Après', 'After'), tx(VALID_L[v])], [L('Effet', 'Effect'), L('Les nouvelles demandes suivent ce circuit, celles en cours ne changent pas', 'New requests follow this flow, current ones don’t change')], [L('Prévenus', 'Notified'), L('Les managers, par une note dans Orla', 'Managers, through a note in Orla')]], () => {
      act.setConfig({ absTypes: s.config.absTypes.map(x => x.id === type.id ? { ...x, validation: v } : x) });
      return L(`${type.label} est maintenant en « ${VALID_L[v].toLowerCase()} ».`, `${Lb} is now set to “${low(VALID_L[v])}”.`);
    }, L('Appliquer', 'Apply'));
    act.go('parametrage', 'absences/types');
    return { text: L(`${type.label} passe de « ${VALID_L[type.validation].toLowerCase()} » à « ${VALID_L[v].toLowerCase()} »${uk ? ' pour le Royaume-Uni' : ' pour la France'}. ${confirmL()}`, `${Lb} goes from “${low(VALID_L[type.validation])}” to “${low(VALID_L[v])}”${uk ? ' for the UK' : ' for France'}. ${confirmL()}`) };
  }
  // Nouveau type d'absence
  const nt = /(?:ajoute|cree)\s+(?:un\s+)?(?:nouveau\s+)?type d['’]absence\s+[«"]?\s*(.+?)\s*[»"]?(?=\s*,|\s+de\s+\d|\s+d['’]\s*\d|\s+pour\s|\s+avec\s|\s+sans\s|\s+\d|\.|$)/i.exec(text);
  if (nt && can) {
    const label = nt[1][0].toUpperCase() + nt[1].slice(1);
    const days = Number(/(\d+)\s*jours?/.exec(t)?.[1]) || 1;
    const val: AbsValid = v ?? 'manager';
    const perEv = L(`${P(days, 'jour', 'day')} par événement`, `${P(days, 'jour', 'day')} per event`);
    confirm(L(`Nouveau type d’absence : ${label}`, `New leave type: ${label}`), [[L('Pays', 'Country'), uk ? L('Royaume-Uni', 'United Kingdom') : 'France'], [L('Droit', 'Entitlement'), perEv], [L('Circuit', 'Flow'), tx(VALID_L[val])]], () => {
      act.setConfig({ absTypes: [...s.config.absTypes, { id: 'x' + Date.now(), country: uk ? 'UK' : 'FR', label, cat: 'evenement', perEvent: days, validation: val, half: false, attach: 'non' }] });
      return L(`${Q(label)} est ajouté. Les collaborateurs ${uk ? 'de Londres' : 'en France'} peuvent le demander dès maintenant.`, `${Q(label)} is added. Employees ${uk ? 'in London' : 'in France'} can request it right away.`);
    }, L('Ajouter', 'Add'));
    act.go('parametrage', 'absences/types');
    return { text: L(`Je prépare le type ${Q(label)}, ${perEv}, ${VALID_L[val].toLowerCase()}. ${confirmL()}`, `I’m preparing the ${Q(label)} type, ${perEv}, ${low(VALID_L[val])}. ${confirmL()}`) };
  }
  // Enquêtes de satisfaction
  if (/enquete/.test(t) && can) {
    const cold = /(\d+)\s*mois/.exec(t), hot = /a chaud.{0,30}?(\d+)\s*jours?|(\d+)\s*jours?.{0,30}a chaud/.exec(t);
    const q = /question\s+[«"“]?\s*(.+?)\s*[»"”]?\s+(?:à|a|dans)\s+l['’]enqu[êe]te\s+(?:à|a)\s+(chaud|froid)(\s+(?:au|du|pour le|des)\s+managers?)?/i.exec(text);
    if (q) {
      const key = q[2].toLowerCase() === 'chaud' ? 'surveyHot' : q[3] ? 'surveyColdMgr' : 'surveyCold';
      const qq = q[1][0].toUpperCase() + q[1].slice(1);
      act.setConfig({ [key]: [...s.config[key], qq] } as never);
      act.go('parametrage', 'formation/enquetes');
      const which = q[2].toLowerCase() === 'chaud' ? L('à chaud', 'immediate') : L('à froid', 'follow-up');
      return { text: L(`Question ajoutée à l’enquête ${which}${q[3] ? ' du manager' : ''}. Elle part avec les prochaines formations.`, `Question added to the ${which} survey${q[3] ? ' for managers' : ''}. It goes out with the next courses.`) };
    }
    if (cold && /froid/.test(t)) { act.setConfig({ surveyColdMonths: Number(cold[1]) }); act.go('parametrage', 'formation/enquetes'); return { text: L(`L’enquête à froid part désormais ${cold[1]} mois après la formation, au collaborateur et au manager selon le réglage de chaque formation.`, `The follow-up survey now goes out ${P(Number(cold[1]), 'mois', 'month')} after the course, to the employee and the manager depending on each course’s setting.`.replace(/(\d+) moiss/, '$1 mois')) }; }
    if (hot) { const n = Number(hot[1] ?? hot[2]); act.setConfig({ surveyHotDays: n }); act.go('parametrage', 'formation/enquetes'); return { text: L(`L’enquête à chaud part désormais ${P(n, 'jour', 'day')} après la formation.`, `The immediate survey now goes out ${P(n, 'jour', 'day')} after the course.`) }; }
  }
  return null;
}

// ---------- Onboarding : étapes en retard ----------
function onbLate(t: string, c: VCtx): VReply | null {
  if (!/(onboarding|arrivees?|integration|preboarding|checklist).{0,50}(retard|bloque)|(retard|bloque).{0,40}(onboarding|arrivee|integration|checklist)/.test(t)) return null;
  const { s, act, confirm } = c;
  if (!['hrbp', 'drh', 'rh', 'recruteur'].includes(s.role)) return null;
  const arr = arrivalsOf(s).filter(a => onbScope(s.role, a) && a.start >= addDays(s.today, -14) && a.start <= addDays(s.today, 92));
  const steps = lateSteps(s.today, arr, id => personById(id)?.name ?? byId(s, id)?.name);
  act.go('onboarding');
  if (!steps.length) return { text: L('Aucune étape de checklist en retard sur les arrivées en cours. Tout est dans les temps.', 'No checklist step is late for the current arrivals. Everything is on time.') };
  const groups = groupLate(steps);
  const who = (g: typeof groups[number]) => g.owner === 'manager' || g.owner === 'arrivant' ? g.who.split(' ')[0] : tx(g.who);
  const top = steps.slice(0, 3).map(x => L(`${low(x.step)} de ${x.a.name.split(' ')[0]} (${who(groups.find(g => g.key === x.key)!)}, ${P(x.late, 'jour', 'day')})`, `${x.a.name.split(' ')[0]}’s ${low(x.step)} (${who(groups.find(g => g.key === x.key)!)}, ${P(x.late, 'jour', 'day')})`));
  const nArr = new Set(steps.map(x => x.a.id)).size;
  const run = () => { groups.forEach(g => { const m = reminderMail(g); act.sendMailTo([m.to], m.subject, m.body, 'Relance onboarding'); }); return L(`${P(groups.length, 'relance envoyée', 'reminder sent', 'reminders sent').replace('relance envoyées', 'relances envoyées')}, visibles dans la boîte d’envoi.`, `${P(groups.length, 'relance envoyée', 'reminder sent', 'reminders sent')}, visible in the outbox.`); };
  confirm(L(`Relancer ${P(groups.length, 'responsable', 'owner')}`, `Remind ${P(groups.length, 'responsable', 'owner')}`), groups.map(g => [who(g), g.items.map(x => `${tx(x.step)}, ${x.a.name.split(' ')[0]}`).join('\n')] as [string, string]), run, L('Envoyer les relances', 'Send the reminders'));
  return { text: L(`${P(steps.length, 'étape', 'step')} en retard sur ${P(nArr, 'arrivée', 'arrival')}. Les plus urgentes : ${andJ(top)}. Je relance les ${P(groups.length, 'responsable', 'owner')} ?`, `${P(steps.length, 'étape', 'step')} late across ${P(nArr, 'arrivée', 'arrival')}. Most urgent: ${andJ(top)}. Shall I remind the ${P(groups.length, 'responsable', 'owner')}?`) };
}

// ---------- Politiques RH : vérifier et aligner le paramétrage ----------
function policyAdmin(t: string, c: VCtx): VReply | null {
  const { s, act, confirm } = c;
  if (!['rh', 'drh'].includes(s.role)) return null;
  const pol = /(politique|charte|accord|handbook)s?\b/.test(t);
  if (pol && /(ajoute|depose|importe|charge|televerse|nouvelle?)\b.{0,30}(document|politique|charte|accord|pdf)/.test(t)) {
    act.go('parametrage', 'politiques/docs');
    return { text: L('Dépose le document avec « Ajouter un document » : je le lis, je repère les règles, et je m’en sers aussitôt pour répondre aux collaborateurs et vérifier le paramétrage.', 'Drop the document with “Add a document”: I read it, pick out the rules, and use them right away to answer employees and check the settings.') };
  }
  if (!(pol && /(verifie|controle|compare|aligne|conforme|conformite|ecarts?|respecte|coherent)/.test(t)) && !(/(ecarts?|conformite)/.test(t) && /parametrage/.test(t))) return null;
  const all = policyGaps(s), bad = all.filter(g => !g.ok);
  const nDocs = new Set(all.map(g => g.doc.id)).size;
  act.go('parametrage', 'politiques/ecarts');
  if (!bad.length) return { text: L(`J’ai vérifié ${P(all.length, 'règle', 'rule')} dans ${P(nDocs, 'document', 'document')} : le paramétrage les respecte toutes.`, `I checked ${P(all.length, 'règle', 'rule')} across ${P(nDocs, 'document', 'document')}: the settings meet all of them.`) };
  confirm(L('Aligner le paramétrage sur les politiques RH', 'Align the settings with the HR policies'), bad.map(g => [polTitle(g.doc), L(`${ruleText(g.rule)}. Paramétré : ${g.current}, passe à ${g.expected}.`, `${ruleText(g.rule)}. Set to ${g.current}, moves to ${g.expected}.`)] as [string, string]), () => {
    const patch = bad.reduce((p, g) => ({ ...p, ...(g.patch?.({ ...s.config, ...p }) ?? {}) }), {} as Partial<State['config']>);
    act.setConfig(patch);
    return L(`Paramétrage aligné : ${P(bad.length, 'règle', 'rule')} mise${bad.length > 1 ? 's' : ''} en conformité. Les collaborateurs reçoivent dès maintenant les réponses des politiques.`, `Settings aligned: ${P(bad.length, 'règle', 'rule')} brought in line. Employees now get the answers from the policies.`);
  }, L('Aligner', 'Align'));
  const list = bad.map(g => L(`${ruleText(g.rule).charAt(0).toLowerCase() + ruleText(g.rule).slice(1)} selon « ${polTitle(g.doc)} », paramétré à ${g.current}`, `${ruleText(g.rule).charAt(0).toLowerCase() + ruleText(g.rule).slice(1)} per the “${polTitle(g.doc)}”, set to ${g.current}`));
  return { text: L(`J’ai vérifié ${P(all.length, 'règle', 'rule')} dans ${P(nDocs, 'document', 'document')}. ${P(bad.length, 'écart', 'gap')} : ${andJ(list)}. Je les aligne ?`, `I checked ${P(all.length, 'règle', 'rule')} across ${P(nDocs, 'document', 'document')}. ${P(bad.length, 'écart', 'gap')}: ${andJ(list)}. Shall I align them?`) };
}

// ---------- Campagne d'évaluation lancée par l'HRBP ou la DRH sur son périmètre ----------
let campDraft: { upward?: boolean } | null = null;
const CAMP = { open: '2027-06-01', selfDue: '2027-06-18', mgrDue: '2027-07-02', calib: '2027-07-09' };
function campaignFacts(s: State) {
  const hrbp = s.role !== 'drh';
  const rows = select({ ...DEFAULT_FILTERS, d: hrbp ? [0, 1] : [] }).filter(x => x.h <= DATA && (x.t === -1 || x.t > DATA));
  const inScope = orgPeople(s).filter(p => (!hrbp || ['Produit', 'Tech'].includes(p.dept)) && p.id !== 'journeh');
  // Arrivées prévues d'ici l'ouverture moins 3 mois : elles entrent dans la campagne.
  const joiners = inScope.filter(p => p.hireDate && p.hireDate > s.today && p.hireDate <= addDays(CAMP.open, -90)).length;
  const managers = new Set(rows.map(x => x.mgr)).size;
  return { scope: hrbp ? 'Produit et Tech' : 'Orféo', people: rows.length + joiners, joiners, managers };
}
const dd = (d: string) => tx(fmtDate(d, { year: false }));
function campaignCard(c: VCtx, upward: boolean): VReply {
  const { s, act, confirm } = c;
  const f = campaignFacts(s);
  const label = L('Revue de mi-année 2027', '2027 mid-year review');
  confirm(L(`Lancer la ${label.toLowerCase()}`, `Launch the ${label}`), [
    [L('Population', 'Population'), L(`${tx(f.scope)}, ${f.people} collaborateurs${f.joiners ? ` dont ${f.joiners} arrivées prévues d’ici mars` : ''}, et leurs ${f.managers} managers. Les arrivées de moins de 3 mois à l’ouverture sont exclues.`, `${tx(f.scope)}, ${f.people} employees${f.joiners ? ` including ${f.joiners} joiners due by March` : ''}, and their ${f.managers} managers. Anyone with under 3 months at opening is left out.`)],
    [L('Formulaires', 'Forms'), L(`Objectifs, compétences, note de performance, bien-être${upward ? ', feedback à son manager' : ''}`, `Goals, skills, performance rating, wellbeing${upward ? ', feedback to one’s manager' : ''}`)],
    [L('Calendrier', 'Schedule'), L(`Ouverture le ${dd(CAMP.open)}\nAuto-évaluation jusqu’au ${dd(CAMP.selfDue)}\nEntretiens managers jusqu’au ${dd(CAMP.mgrDue)}\nCalibration le ${dd(CAMP.calib)}`, `Opens ${dd(CAMP.open)}\nSelf-assessment by ${dd(CAMP.selfDue)}\nManager reviews by ${dd(CAMP.mgrDue)}\nCalibration on ${dd(CAMP.calib)}`)],
    [L('Relances', 'Reminders'), L('Automatiques, 3 jours avant chaque échéance', 'Automatic, 3 days before each deadline')],
  ], () => {
    const k: Campaign = { id: 'camp-my27-' + s.role, label: 'Revue de mi-année 2027', scope: f.scope, by: s.role, launchedAt: s.today, ...CAMP, people: f.people, managers: f.managers, joiners: f.joiners, upward };
    act.launchCampaign(k); act.go('scope', 'forms');
    return L(`Campagne programmée : ${f.people} formulaires s’ouvriront le ${dd(CAMP.open)}, collaborateurs et managers seront prévenus. Je te signale les retards chaque lundi.`, `Campaign scheduled: ${f.people} forms will open on ${dd(CAMP.open)}, employees and managers will be notified. I’ll flag delays every Monday.`);
  }, L('Lancer la campagne', 'Launch the campaign'));
  return { text: L('C’est prêt. Vérifie la population et le calendrier, puis lance la campagne.', 'It’s ready. Check the population and the schedule, then launch the campaign.') };
}
function campaign(t: string, c: VCtx): VReply | null {
  const { s } = c;
  if (!['hrbp', 'drh'].includes(s.role)) { campDraft = null; return null; }
  if (campDraft) {
    const yes = /^(oui|ok|d accord|vas y|go|ajoute|mets le|avec)\b|\bajoute/.test(t), no = /^(non|sans|pas besoin|inutile)\b/.test(t);
    campDraft = null;
    if (yes || no) return campaignCard(c, yes);
  }
  if (!/(lance|ouvre|demarre|prepare|programme|cree)\b.{0,40}(campagne|revue|evaluation|entretiens?)/.test(t) || !/(evaluation|performance|revue|entretiens? annuels?|mi annee|mi-annee|semestre)/.test(t)) return null;
  if (/(remuneration|augmentation|salaire|bonus|engagement|enquete)/.test(t)) return null;
  const f = campaignFacts(s);
  if (s.page !== 'scope') c.act.go('scope', 'forms');
  if (/feedback|ascendant/.test(t)) return campaignCard(c, !/sans/.test(t));
  campDraft = {};
  return { text: L(`Je pars sur la revue de mi-année pour ${tx(f.scope)} : ${f.people} collaborateurs${f.joiners ? `, dont ${f.joiners} arrivées prévues d’ici mars,` : ''} et leurs ${f.managers} managers. Ouverture le ${dd(CAMP.open)}, entretiens jusqu’au ${dd(CAMP.mgrDue)}, calibration le ${dd(CAMP.calib)}. J’ajoute le feedback à son manager ?`, `I’ll go with the mid-year review for ${tx(f.scope)}: ${f.people} employees${f.joiners ? `, including ${f.joiners} joiners due by March,` : ''} and their ${f.managers} managers. Opens ${dd(CAMP.open)}, reviews by ${dd(CAMP.mgrDue)}, calibration on ${dd(CAMP.calib)}. Shall I add upward feedback to the manager?`) };
}

// ---------- Recrutement : étapes, appel, échange, point au hiring manager ----------
const RECRUITERS = ['recruteur', 'drh', 'hrbp', 'rh'];
type Cand = State['candidates'][number];
/** Candidat cité : nom complet d'abord, sinon prénom seul. */
const candIn = (s: State, t: string): Cand | undefined =>
  s.candidates.find(x => t.includes(norm(x.name))) ?? s.candidates.find(x => new RegExp(`\\b${norm(x.name.split(' ')[0])}\\b`).test(t) && x.stage !== 'embauche');
/** Annonce d'un candidat (ceux du scénario n'ont pas de jobId). */
const jobOf = (s: State, x: Cand) => x.jobId ?? s.jobs.find(j => candsOf(s, j).some(z => z.id === x.id))?.id;
const candMail = (x: Cand) => norm(x.name).replace(/[^a-z ]/g, '').trim().replace(/ +/g, '.') + '@gmail.com';
/** Appel simulé : sur mobile le téléphone compose le numéro, sur PC le softphone sonne. */
export function callCand(x: Cand, act: Act) {
  try { if (window.matchMedia('(pointer: coarse)').matches) { const a = document.createElement('a'); a.href = telOf(x); a.click(); } } catch (e) { /* démo */ }
  act.markSeen(x.id);
  act.toast(L(`Appel vers ${x.name}, ${phoneOf(x)}. Ton téléphone compose le numéro.`, `Calling ${x.name}, ${phoneOf(x)}. Your phone is dialling.`));
}
function proposeCall(x: Cand, c: VCtx) {
  const { s, act, confirm } = c;
  const job = s.jobs.find(j => j.id === jobOf(s, x));
  const me = personById(ROLE_PERSON[s.role] ?? 'camille')?.name ?? 'Camille Laurent';
  const slots = slotsFrom(s.today);
  const fn = x.name.split(' ')[0];
  const body = `Bonjour ${fn},\n\nMerci pour votre candidature${job ? ` au poste de ${job.title.toLowerCase()}` : ''} chez Orféo. Je vous propose un premier échange téléphonique de 20 minutes pour faire connaissance.\n\nVoici trois créneaux :\n${slots.map(x => '  ' + x).join('\n')}\n\nCliquez sur celui qui vous convient, l’invitation partira automatiquement.\n\nÀ bientôt,\n${me}, recrutement Orféo`;
  confirm(L(`Proposer un échange à ${x.name}`, `Offer a call to ${x.name}`), [
    [L('Créneaux', 'Slots'), slots.map(z => tx(z)).join('\n')],
    [L('Format', 'Format'), L('20 minutes au téléphone', '20 minute phone call')],
    [L('Agenda', 'Calendar'), L(`Outlook de ${me.split(' ')[0]}`, `${me.split(' ')[0]}’s Outlook`)],
    [L('Mail', 'Email'), L('Le candidat choisit son créneau', 'The applicant picks a slot')],
  ], () => { act.sendMailTo([{ email: candMail(x), name: x.name }], L('Échange téléphonique avec Orféo', 'Phone call with Orféo'), body, 'Recrutement'); act.markSeen(x.id); return L(`Proposition envoyée à ${fn}. Le rendez-vous s’ajoutera à ton agenda dès que le créneau sera choisi.`, `Invitation sent to ${fn}. The meeting will be added to your calendar once a slot is picked.`); }, L('Envoyer la proposition', 'Send the invitation'));
}
/** Ouvre la fenêtre du point au hiring manager, pré-remplie par Orla. */
export function openUpdate(s: State, act: Act, t = ''): string | null {
  const mgrOf = (j: State['jobs'][number]) => s.positions.find(p => p.id === j.positionIds[0])?.managerId;
  const named = s.jobs.find(j => j.status === 'publiee' && t && (() => { const m = personById(mgrOf(j) ?? ''); return !!m && new RegExp(`\\b${norm(m.name.split(' ')[0])}\\b`).test(t); })());
  const here = s.page === 'recrutement' ? s.jobs.find(j => j.id === s.pageArg) : undefined;
  const job = named ?? here ?? s.jobs.find(j => !SEEDED_JOBS.includes(j.id) && j.status === 'publiee') ?? s.jobs.find(j => j.status === 'publiee');
  if (!job) return null;
  act.go('recrutement', job.id);
  window.setTimeout(() => window.dispatchEvent(new CustomEvent('vela:modal', { detail: { kind: 'update' } })), 120);
  return personById(mgrOf(job) ?? '')?.name ?? null;
}
/** Origine des profils suggérés, CV d'un candidat de la base, fiche LinkedIn d'un profil sourcé. */
function sourcingVoice(t: string, c: VCtx): VReply | null {
  const { s, act } = c;
  if (/(d.ou viennent|d.ou vient|origine|provenance|where do|where does|come from|comes from|source of)/.test(t) && /(profils?|candidats?|suggestions?|suggere|proposes?|profiles?|candidates?|suggested)/.test(t))
    return { text: L('Les profils suggérés viennent de trois sources. D’abord le vivier Orféo : d’anciens candidats qui ont accepté d’être recontactés, leur nom ouvre leur CV. Ensuite les collaborateurs qui souhaitent une mobilité interne. Enfin LinkedIn, par l’intégration officielle LinkedIn Recruiter, qui demande une licence Recruiter : ces profils ont un lien vers leur fiche LinkedIn, jusqu’à ce que tu les ajoutes au pipeline.', 'Suggested profiles come from three sources. First the Orféo talent pool: past applicants who agreed to be contacted again, and their name opens their CV. Then employees who want an internal move. Last, LinkedIn, through the official LinkedIn Recruiter integration, which needs a Recruiter licence: these profiles link to their LinkedIn page until you add them to the pipeline.') };
  const wantsLi = /linkedin/.test(t), wantsCv = /\b(cv|resume|curriculum)\b/.test(t);
  if (!(wantsLi || wantsCv) || !/\b(ouvre|ouvrir|affiche|afficher|montre|montrer|voir|vois|open|show|see|display|pull up)\b/.test(t)) return null;
  const sug = allSuggestions().find(p => t.includes(norm(p.name)));
  const cand = s.candidates.find(x => t.includes(norm(x.name))) ?? POOL_CANDIDATES.find(x => t.includes(norm(x.name)));
  const inBase = cand?.id ?? (sug ? baseId(s, sug) : undefined);
  const who = cand?.name ?? sug?.name;
  if (!who) return null;
  const job = s.page === 'recrutement' ? s.pageArg : undefined;
  if (inBase) {
    window.setTimeout(() => openCv(inBase), 60);
    return { text: wantsLi ? L(`${who} est déjà dans la base Orféo : pas de lien LinkedIn, j’ouvre son CV.`, `${who} is already in the Orféo database: no LinkedIn link, I’m opening the CV.`) : L(`Voici le CV de ${who}.`, `Here is ${who}’s CV.`) };
  }
  window.setTimeout(() => openLi(sug!.id, job), 60);
  return { text: wantsCv ? L(`${who} n’est pas encore dans la base : pas de CV chez Orféo, j’ouvre son profil LinkedIn. Tu peux l’ajouter au pipeline depuis la fiche.`, `${who} is not in the database yet: no CV at Orféo, I’m opening the LinkedIn profile. You can add them to the pipeline from there.`) : L(`Voici le profil LinkedIn de ${who}, tel que LinkedIn Recruiter le partage.`, `Here is ${who}’s LinkedIn profile, as LinkedIn Recruiter shares it.`) };
}
function recruit(t: string, c: VCtx): VReply | null {
  const { s, act } = c;
  if (!RECRUITERS.includes(s.role)) return null;
  // Point au hiring manager : la fenêtre s'ouvre avec la proposition d’Orla.
  if ((/(point|mail|resume|update|nouvelles).{0,30}hiring manager/.test(t) || ((s.role === 'recruteur' || s.page === 'recrutement') && /(point|resume|update).{0,30}(manager|marc|julien)/.test(t))) && !/(equipe|absence|onboarding)/.test(t)) {
    const who = openUpdate(s, act, t);
    if (!who) return { text: L('Aucune annonce en ligne pour le moment.', 'No job ad is live right now.') };
    return { text: L(`Voici ce que je te propose pour ${who.split(' ')[0]} : les candidats rencontrés avec leurs points forts, ceux à voir ensuite et la prochaine étape. Tu peux modifier le texte avant de l’envoyer.`, `Here is what I suggest for ${who.split(' ')[0]}: the applicants you met with their strengths, who to see next and the next step. You can edit the text before sending it.`) };
  }
  const src = sourcingVoice(t, c);
  if (src) return src;
  const x = candIn(s, t);
  if (!x) return null;
  const fn = x.name.split(' ')[0];
  const links = [{ label: L('Proposer un échange', 'Offer a call'), run: () => proposeCall(x, c) }, { label: L(`Appeler ${fn}`, `Call ${fn}`), run: () => callCand(x, act) }];
  // Appeler le candidat
  if (/\b(appelle|appeler|telephone a|telephoner a|passe un coup de fil a)\b/.test(t) && !/(passe .* en|presel)/.test(t)) { callCand(x, act); act.go('recrutement', jobOf(s, x)); return { text: L(`J’appelle ${fn} au ${phoneOf(x)}. Après l’appel, dicte-moi ton compte rendu et je le range dans sa fiche.`, `Calling ${fn} on ${phoneOf(x)}. After the call, dictate your notes and I’ll file them on the profile.`) }; }
  // Caler un échange
  if (/\b(cale|caler|planifie|organise|propose|fixe)\b.{0,30}\b(rendez.vous|rdv|echange|appel|call|visio|creneau)/.test(t)) { proposeCall(x, c); act.go('recrutement', jobOf(s, x)); return { text: L(`J’ai trouvé trois créneaux libres pour un échange de 20 minutes avec ${fn}. Tu confirmes l’envoi ?`, `I found three free slots for a 20 minute call with ${fn}. Shall I send it?`) }; }
  // Changer d'étape
  if (!/\b(passe|passer|bascule|deplace|mets?|avance|remets?)\b/.test(t)) return null;
  const st = /presel|shortlist/.test(t) ? 'preselection'
    : /(entretien (2|deux|manager)|(second|deuxieme|2e) entretien)/.test(t) ? 'entretien2'
    : /\b(candidats?|non traite)\b/.test(t) && !/presel/.test(t) ? 'nouveau' : null;
  if (!st) return null;
  const lab = s.config.recruitStages.find(z => z.id === st)?.label ?? st;
  if (x.stage === st) return { text: L(`${x.name} est déjà à l’étape ${tx(lab).toLowerCase()}.`, `${x.name} is already at the ${tx(lab).toLowerCase()} stage.`), links: st === 'preselection' ? links : undefined };
  act.moveStage(x.id, st); act.markSeen(x.id); act.go('recrutement', jobOf(s, x));
  if (st === 'preselection') return { text: L(`${x.name} passe en présélection. Je lui propose un échange de 20 minutes, ou tu l’appelles tout de suite ?`, `${x.name} moves to the shortlist. Shall I offer a 20 minute call, or do you want to call now?`), links };
  return { text: L(`${x.name} passe à l’étape ${tx(lab).toLowerCase()}.`, `${x.name} moves to ${tx(lab).toLowerCase()}.`) };
}

// ---------- Navigation ----------
function nav(t: string, c: VCtx): VReply | null {
  const { s, act } = c;
  if (!/(ouvre|affiche|montre|va sur|va a|emmene)/.test(t)) return null;
  if (/(absences?|calendrier|planning)/.test(t) && !/formation/.test(t)) {
    const team = /equipe/.test(t) && s.role === 'manager' ? 'equipe' : /perimetre/.test(t) && isHr(s) ? 'perimetre' : 'moi';
    act.go('absences', team);
    return { text: team === 'moi' ? L('Voici tes compteurs et ton calendrier. Touche un jour pour poser une absence, ou dis-le moi.', 'Here are your balances and your calendar. Tap a day to request time off, or just tell me.') : L('Voici le calendrier de l’équipe, avec les demandes à traiter.', 'Here is the team calendar, with the requests to handle.') };
  }
  if (/(catalogue|formations?)/.test(t) && !/(cree|publie)/.test(t)) {
    const tab = /gestion|admin/.test(t) && isLearningAdmin(s) ? 'catalogue' : /equipe/.test(t) && s.role === 'manager' ? 'equipe' : /perimetre/.test(t) && isHr(s) ? 'perimetre' : 'moi';
    act.go('formation', tab);
    return { text: tab === 'moi' ? L('Voici ton espace formation : tes formations en cours, le catalogue et ton historique.', 'Here is your learning space: your current courses, the catalogue and your history.') : L('C’est ouvert.', 'It’s open.') };
  }
  if (/(apparence|couleurs|palette)/.test(t) && ['rh', 'drh'].includes(s.role)) { act.go('parametrage', 'general/apparence'); return { text: L('Voici l’apparence par entité : palette de couleurs et image d’accueil.', 'Here is the appearance per entity: colour palette and home image.') }; }
  if (/types? d.absence/.test(t) && ['rh', 'drh'].includes(s.role)) { act.go('parametrage', 'absences/types'); return { text: L('Voici les types d’absence, par pays.', 'Here are the leave types, by country.') }; }
  return null;
}

// ---------- Commandes dites en anglais ----------
const EN_FR: [RegExp, string][] = [
  [/\b(?:launch|start|open|set up|schedule)\b.{0,20}\b(?:mid-?year|performance|appraisal)? ?(?:review|appraisal|evaluation) campaign\b/g, 'lance la campagne d evaluation de la performance'], [/\b(?:launch|start|open|set up|schedule)\b.{0,12}\b(?:mid-?year|annual|year-end)(?: performance)? (?:reviews?|appraisals?)\b/g, 'lance la campagne d evaluation de mi annee'], [/\b(?:for|on|across) my scope\b/g, 'sur mon perimetre'], [/\b(?:check|compare|audit)\b.{0,30}\b(?:settings|configuration|setup)\b.{0,30}\b(?:hr )?polic(?:y|ies)\b/g, 'verifie le parametrage avec les politiques'], [/\balign\b.{0,30}\b(?:settings|configuration|setup)\b.{0,30}\b(?:hr )?polic(?:y|ies)\b/g, 'aligne le parametrage sur les politiques'], [/\b(?:add|upload)\b.{0,12}\b(?:an? )?(?:hr )?polic(?:y|ies)(?: document)?\b/g, 'ajoute un document de politique'], [/\bmid-?year\b/g, 'mi annee'],
  [/^(?:yes|yeah|sure|ok)\b,?/g, 'oui'], [/^no\b,?/g, 'non'], [/\badd it\b/g, 'ajoute le'],
  [/\bhow many (?:days off|days of leave|holidays?|leave days?|vacation days?)(?: do i have)?(?: left)?\b/g, 'il me reste combien de conges'],
  [/\b(?:keep an eye on|watch out for|look out for|worry about)\b/g, 'surveiller'], [/\bsalary\b|\bpay\b/g, 'salaire'],
  [/\b(?:send|write|prepare) (?:an? )?(?:update|recap|summary) (?:to|for) (?:the )?hiring manager\b/g, 'envoie un point au hiring manager'],
  [/\b(?:schedule|book|set up|arrange|organise|organize) (?:a |an )?(?:call|meeting|chat|slot)s? with\b/g, 'cale un rendez-vous avec'],
  [/\b(?:give) (.+?) a (?:call|ring)\b/g, 'appelle $1'], [/\b(?:call|phone|ring)\b/g, 'appelle'],
  [/\b(?:move|put|send|add) (.+?) (?:to|into|in|on) (?:the )?(?:shortlist|screening)(?: stage)?\b/g, 'passe $1 en preselection'], [/\bshortlist (.+)$/g, 'passe $1 en preselection'],
  [/\b(?:move|put|send) (.+?) (?:to|into) (?:the )?(?:second|manager) interview\b/g, 'passe $1 en entretien 2'], [/\b(?:move|put|send) (.+?) back to (?:the )?applicants\b/g, 'remets $1 en candidats'],
  [/\bwho(?:'s| is| are)? (?:off|out|absent|away)\b/g, 'qui est absent'], [/\bwho(?:'s| is| are)? (?:working from home|remote|wfh)\b/g, 'qui est en teletravail'], [/\bwho(?:'s| is| are)? in the office\b/g, 'qui est au bureau'],
  [/\btoday\b/g, 'aujourd hui'], [/\btomorrow\b/g, 'demain'], [/\bmonday\b/g, 'lundi'], [/\btuesday\b/g, 'mardi'], [/\bwednesday\b/g, 'mercredi'], [/\bthursday\b/g, 'jeudi'], [/\bfriday\b/g, 'vendredi'], [/\bnext week\b/g, 'semaine prochaine'],
  [/\b(?:i'?m|i am|i'?ll be|i will be|i'?ll|i will|i)\s+(?:(?:be )?working|work|be)?\s*(?:from home|remote|wfh)\b/g, 'je suis en teletravail'], [/\bworking from home\b|\bwfh\b/g, 'teletravail'],
  [/\bmy (son|daughter|child|kid) is (?:sick|ill)\b/g, 'mon enfant est malade'], [/\bi(?:'m| am) (?:sick|ill)\b/g, 'je suis malade'], [/\bsick leave\b/g, 'arret maladie'],
  [/\b(?:book|take|request) (?:me )?/g, 'pose '], [/\bpaid leave|holidays?|vacation|time off|annual leave\b/g, 'conges'], [/\bas rtt\b|\brtt\b/g, 'rtt'],
  [/\bapprove\b/g, 'valide'], [/\b(?:decline|reject|refuse)\b/g, 'refuse'], [/\b(?:leave|absence) requests?\b/g, 'demandes d absence'], [/\b(\w+)'s (leave|time off|holiday)\b/g, 'les conges de $1'], [/\b(\w+)'s (course|training)\b/g, 'la formation de $1'],
  [/\bmandatory|compulsory|required\b/g, 'obligatoires'], [/\b(?:courses?|trainings?)\b/g, 'formation'], [/\bmy formation\b/g, 'mes formations'], [/\bwhere am i with\b/g, 'ou en sont'],
  [/\b(?:sign me up|enrol me|enroll me|register me)\b(?: for| to| on)?/g, 'inscris-moi a'], [/\b(?:start|launch|resume|continue)\b/g, 'lance'], [/\bopen\b/g, 'ouvre'], [/\bshow\b/g, 'montre'],
  [/\bassign\b/g, 'assigne'], [/\bcancel\b/g, 'annule'], [/\bplace\b/g, 'participation'], [/\bbecause (?:she|he|they)(?:'s| is| are) (?:on )?sick(?: leave)?\b/g, 'arret maladie'],
  [/\bcreate\b/g, 'cree'], [/\bin person\b/g, 'en presentiel'], [/\bonline\b/g, 'en ligne'], [/\bseats?\b/g, 'places'], [/\bmanager approval\b/g, 'validation manager'], [/\bin (lyon|paris|nantes|london)\b/g, 'a $1'], [/\blondon\b/g, 'londres'],
  [/\bpublish\b/g, 'publie'], [/\bunpublish\b/g, 'depublie'], [/\bremind\b/g, 'relance'], [/\bhow far along is|what's the completion of|completion rate of\b/g, 'ou en est'],
  [/\b(?:switch|set|move) (.+?) to (?:the )?(\w+) palette\b/g, 'passe $1 en palette $2'], [/\bforest\b/g, 'foret'], [/\bteal\b/g, 'sarcelle'], [/\bplum\b/g, 'prune'], [/\bdawn\b/g, 'aube'], [/\bwaves\b/g, 'vagues'], [/\bstudio\b/g, 'atelier'], [/\bbackground\b/g, 'fond'],
  [/\bmust be approved by the manager|needs manager approval\b/g, 'doit etre valide par le manager'], [/\binformation only|no approval\b/g, 'sans validation'], [/\bremote work\b/g, 'teletravail'],
  [/\bjanuary\b/g, 'janvier'], [/\bfebruary\b/g, 'fevrier'], [/\bmarch\b/g, 'mars'], [/\bapril\b/g, 'avril'], [/\bmay\b/g, 'mai'], [/\bjune\b/g, 'juin'], [/\bjuly\b/g, 'juillet'], [/\baugust\b/g, 'aout'], [/\bseptember\b/g, 'septembre'], [/\boctober\b/g, 'octobre'], [/\bnovember\b/g, 'novembre'], [/\bdecember\b/g, 'decembre'],
  [/\b(?:late|overdue|behind)\b/g, 'en retard'], [/\b(?:limit|cap)\b/g, 'limite'], [/\b(\d) days? (?:a|per) week\b/g, '$1 jours par semaine'], [/\bremove the (?:weekly )?(?:limit|cap)\b/g, 'supprime la limite'], [/\bmake\b/g, 'rends'], [/\b(?:attachments?|supporting documents?|proof)\b/g, 'piece jointe'], [/\boptional\b/g, 'facultative'], [/\bno piece jointe\b/g, 'pas de piece jointe'],
  [/\b(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre) (\d{1,2})(?:st|nd|rd|th)?\b/g, '$2 $1'],
];
const looksEnglish = (t: string) => /\b(the|who|is|my|me|for|to|of|and|what|which|please|course|training|leave|off|today|approve|i'?m|working|work|from|home|sick|week|days?|steps|late|limit|make|attachment|move|call|give|schedule|send|update|shortlist|screening|hiring|with|back|launch|campaign|review|scope|yes|yeah|add|it|no|check|align|settings|policies|policy|upload|monday|tuesday|wednesday|thursday|friday|tomorrow)\b/.test(t) && !/\b(le|la|les|du|des|est|qui|mon|ma|pour|une|un)\b/.test(t);
/** Phrase anglaise ramenée au français des règles locales (les noms propres restent intacts). */
export const frOf = (text: string) => { const t0 = norm(text); return looksEnglish(t0) ? toFr(t0) : text; };
const toFr = (t: string) => EN_FR.reduce((x, [re, to]) => x.replace(re, to), t.replace(/[’]/g, "'"));

/** Point d'entrée : absences, formation, administration. Renvoie null si la demande n'est pas de ce domaine. */
export function v15Voice(text: string, c: VCtx): VReply | null {
  const g = gamifVoice(text, c); if (g) return g;
  const k = skillsVoice(text, c); if (k) return k;
  if (c.s.role === 'journeh') return null;
  const tv = talentReviewVoice(text, c); if (tv) return tv;
  const gv = groupVoice(text, c); if (gv) return gv;
  const ev = envVoice(text, c); if (ev) return ev;
  const hv = homeVoice(text, c) ?? apiVoice(text, c); if (hv) return hv;
  const t0 = norm(text);
  const eng = looksEnglish(t0);
  const t = eng ? norm(toFr(t0)) : t0;
  const src = eng ? toFr(text.toLowerCase()) : text;
  const r = objVoice(t, text, c) ?? peerVoice(t, t0, c) ?? veilleVoice(t, c) ?? campaign(t, c) ?? policyAdmin(t, c) ?? reportAdmin(text, c) ?? recruit(t, c) ?? admin(t, src, c) ?? onbLate(t, c) ?? decideTraining(t, c) ?? decideAbsences(t, c) ?? whoIsOut(t, src, c) ?? learning(t, src, c) ?? nav(t, c);
  if (r || !eng) return r;
  // Absence dite en anglais : on passe la phrase traduite au libre-service (télétravail, arrêt, congés).
  const self = selfServe(src, { s: c.s, confirm: c.confirm, act: c.act });
  return self ? { text: self.text } : null;
}
