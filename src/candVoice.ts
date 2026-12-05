// Ajout de candidats et cooptation en conversation avec Orla.
// Recruteur : « ajoute un candidat », profil LinkedIn ou CV collé, questions sur ce qui manque, rattachement à l'offre,
// demande d'accord RGPD envoyée au candidat. Collaborateur : « je connais quelqu'un pour l'offre… », même lecture du profil,
// lien avec la personne et avis, profil transmis au recrutement après l'accord du candidat.
// Aussi : visibilité d'une offre (interne uniquement, interne d'abord), accords en attente et relance, suivi des recommandations.
import type { VCtx, VReply } from './v15Voice';
import type { Job } from './store';
import { ROLE_PERSON } from './store';
import { personById } from './data';
import { norm, firstName, fmtDate, addDays } from './util';
import { LANG, t as tl } from './i18n';
import {
  Parsed, parseProfile, missingOf, bestJobs, jobIn, duplicateOf, buildCandidate, consentMail, isExternalNow, visOf, publishedJobs,
  consentOf, myReferrals, referralStatus, SAMPLE_LI, SAMPLE_CV, DEFAULT_INTERNAL_DAYS, externalFrom,
} from './candidates';
import { enNames, matchJob, JOB_SKILLS } from './skills';
import { orgPeople } from './OrgChart';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
const T = (x: string) => (LANG === 'en' ? tl(x) : x);
const ask = (text: string) => () => window.dispatchEvent(new CustomEvent('vela-ask', { detail: text }));
const RECRUITERS = ['recruteur', 'rh', 'drh', 'hrbp'];

type Step = 'profile' | 'name' | 'current' | 'email' | 'job' | 'relation' | 'why' | 'pickjob' | 'dup';
type Draft = { mode: 'add' | 'ref'; step: Step; p: Parsed; jobId?: string | null; relation?: string; why?: string; noMail?: boolean; dupId?: string };
let draft: Draft | null = null;
export const candActive = () => !!draft;
let lastRole = '';
/** Nouvelle persona : on repart sans brouillon (le panneau d'Orla peut se fermer et rouvrir sans perdre la saisie). */
export const candReset = (role: string) => { if (role !== lastRole) draft = null; lastRole = role; };

const ADD_RE = /\b(ajoute|ajouter|ajoutes|cree|creer|crees|enregistre|enregistrer|saisis|saisir|add|create|new)\b.{0,30}\b(candidats?|candidates?|profil candidat|candidate profile)\b|\bnouve(au|lle) candidat|\b(colle|voici|here is).{0,20}\b(son |le |her |his |the )?(profil|cv|resume|profile)\b/;
const REF_RE = /(je (connais|recommande|coopte|propose|voudrais recommander|veux recommander|souhaite recommander)\b.{0,40}(quelqu.un|une personne|un profil|un ami|une amie|un ancien|une ancienne|candidat|pour l.offre|pour le poste|pour ce poste)|\bcoopt|recommander quelqu|proposer (un profil|quelqu)|\b(i know someone|i.?d like to (recommend|refer)|recommend someone|refer (someone|a friend|a candidate))\b)/;
const VIS_RE = /(interne|internal|en interne|internally)/;
const ADD_NAME_RE = /\b([Aa]joute|[Aa]jouter|[Ee]nregistre|[Aa]dd)\s+(?:le |la |the )?[A-ZÀ-ÖØ-Ý][\p{L}'’-]+ [A-ZÀ-ÖØ-Ý][\p{L}'’-]+.{0,80}(\bchez\b|\bat\b|@)/u;
const isAdd = (text: string, t: string) => ADD_RE.test(t) || ADD_NAME_RE.test(text);
export const isCandIntent = (text: string) => {
  const t = norm(text);
  if (isAdd(text, t) || REF_RE.test(t)) return true;
  if (VIS_RE.test(t) && /(offre|annonce|job|poste|diffus|publi|post|ouvr|open)/.test(t) && /(uniquement|seulement|only|d.abord|first|reserv|pendant|for \d+)/.test(t) && !/(postuler|apply|candidature interne)/.test(t)) return true;
  if (/(accords?|consent|rgpd|gdpr)/.test(t) && /(attente|repondu|relance|pending|remind|answered|qui|who|combien|how many)/.test(t)) return true;
  if (/(ma|mes|my) (recommandation|cooptation|referral)|ou en est .{0,20}(recommand|coopt)|offres (ouvertes|a partager)|open (jobs|roles)( to share)?\b/.test(t)) return true;
  return looksPasted(text);
};
const looksPasted = (text: string) => text.length > 160 && /\n/.test(text) && /(exp[ée]rience|compétences|skills|relations|formation|education|curriculum)/i.test(text);

const mine = (c: VCtx) => ROLE_PERSON[c.s.role];
const jobTitle = (j?: Job | null) => (j ? T(j.title) : '');
const herOrHim = (p: Parsed) => firstName(p.name ?? '');

export function candVoice(text: string, c: VCtx): VReply | null {
  const t = norm(text);
  if (draft && /^(annule|annuler|stop|laisse tomber|oublie|cancel|never mind|forget it)\b/.test(t)) { draft = null; return { text: L('D’accord, j’abandonne. Rien n’a été enregistré.', 'OK, dropped. Nothing was saved.') }; }
  if (draft && draft.step !== 'profile' && (isAdd(text, t) || REF_RE.test(t))) draft = null;
  if (draft) { const r = next(text, t, c); if (r) return post(r, c); draft = null; }
  const r = visibility(t, c) ?? consents(t, c) ?? referralsV(t, c) ?? start(text, t, c);
  return r ? post(r, c) : null;
}
const post = (r: VReply, c: VCtx): VReply => { if (LANG === 'en') r.text = enNames(r.text, c.s.jobs.map(j => j.title)); return r; };

// ---------- Démarrage ----------
function start(text: string, t: string, c: VCtx): VReply | null {
  const recruiter = RECRUITERS.includes(c.s.role);
  const isRef = REF_RE.test(t) || (!recruiter && looksPasted(text));
  const add = !isRef && (isAdd(text, t) || (recruiter && looksPasted(text)));
  if (!isRef && !add) return null;
  if (isRef && !c.s.config.referral.on) return { text: L('La cooptation n’est pas ouverte chez Orféo. Tu peux transmettre l’offre à la personne, elle postulera directement.', 'Referrals are not open at Orféo. You can share the job with the person so they apply directly.') };
  const p = profileFrom(text, c);
  const pageJob = c.s.page === 'recrutement' ? c.s.jobs.find(j => j.id === c.s.pageArg) : c.s.page === 'offres' && c.s.pageArg ? c.s.jobs.find(j => j.id === c.s.pageArg) : undefined;
  const headT = looksPasted(text) ? norm(text.split('\n')[0]) : t.replace(/\b(data analyst|business developer) (chez|at)\b/g, '');
  const named = /(offre|poste|job|role)/.test(headT) ? jobIn(c.s, headT) : undefined;
  // L'offre ouverte à l'écran n'est retenue que si elle va au profil : sinon Orla propose l'offre la plus proche.
  const pageOk = pageJob && p.current ? (() => { const b = bestJobs(c.s, p, { externalOnly: isRef }); const mine = b.find(x => x.job.id === pageJob.id); return !b.length || (mine && mine.score >= b[0].score - 10); })() : !!pageJob;
  const job = named ?? (pageOk ? pageJob : undefined);
  draft = { mode: isRef ? 'ref' : 'add', step: 'profile', p, jobId: job?.id };
  if (isRef && job && !isExternalNow(c.s, job)) {
    draft = null;
    return { text: visOf(job) === 'interne'
      ? L(`L’offre ${jobTitle(job)} est réservée aux collaborateurs d’Orféo : pas de cooptation de personnes extérieures. Si un collègue est intéressé, transmets-lui l’offre, il postulera en interne.`, `The ${jobTitle(job)} job is open to Orféo employees only: no external referrals. If a colleague is interested, share the job with them so they apply internally.`)
      : L(`L’offre ${jobTitle(job)} est ouverte en interne jusqu’au ${fmtDate(externalFrom(job)!, { day: true })}. Tu pourras recommander quelqu’un de l’extérieur à partir de cette date.`, `The ${jobTitle(job)} job is internal until ${fmtDate(externalFrom(job)!, { day: true })}. You can refer someone from outside from that date.`) };
  }
  return advance(c);
}

/** Profil lu dans un texte collé, ou dans une phrase (« ajoute Nora Valette, data analyst chez Kerlog, nora@… »). */
function profileFrom(text: string, c: VCtx): Parsed {
  if (looksPasted(text)) {
    const body = text.replace(/^[^\n]*\b(ajoute|voici|colle|recommande|candidat|profil|cv)\b[^\n]*:\s*\n?/i, '');
    return parseProfile(body, c.s.today);
  }
  return inline(text, c);
}
function inline(text: string, c: VCtx): Parsed {
  const p: Parsed = { skills: [], exp: [], fromLinkedin: /linkedin/i.test(text), fromCv: /cv joint|cv attached/i.test(text) };
  const em = text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/); if (em) p.email = em[0].toLowerCase();
  const nm = text.match(/(?:[Aa]joute|[Aa]jouter|[Ee]nregistre|[Cc]r[ée]e|[Aa]dd|[Cc]reate|[Rr]ecommande|[Rr]ecommend|[Rr]efer|[Cc]onnais|[Kk]now|[Cc]oopte|[Pp]ropose|candidat[e]?|candidate)\s+(?:le |la |un |une |the |a )?(?:candidat[e]? |candidate )?([A-ZÀ-ÖØ-Ý][\p{L}'’-]+(?: [A-ZÀ-ÖØ-Ý][\p{L}'’-]+){1,2})/u);
  if (nm && !/^(Data|Business|Product|Lyon|Paris)\b/.test(nm[1])) p.name = nm[1];
  for (const seg of text.split(/[,;]| et | and /)) {
    const m = seg.trim().match(/^(?:qui est |actuellement |currently )?(.+?)\s+(?:chez|at)\s+(.+)$/i);
    if (m && !/@/.test(seg) && m[1].length < 50) { p.current = m[1].replace(/^(il est|elle est|he is|she is)\s+/i, '').trim(); p.company = m[2].trim(); p.headline = seg.trim(); break; }
  }
  void c;
  return p;
}

// ---------- Questions, une à la fois ----------
function advance(c: VCtx): VReply {
  const d = draft!; const p = d.p; const s = c.s;
  const ref = d.mode === 'ref';
  // Pas encore de profil : on demande de coller le profil ou le CV.
  if (!p.name && !p.current && d.step === 'profile') {
    d.step = 'profile';
    const job = s.jobs.find(j => j.id === d.jobId);
    return {
      text: ref
        ? L(`Super, merci${job ? ` pour l’offre ${jobTitle(job)}` : ''}. Colle son profil LinkedIn (tout le texte de la page) ou son CV, ou dis-moi simplement son nom et son poste actuel. Rien n’est gardé tant que la personne n’a pas donné son accord.`, `Great, thanks${job ? ` for the ${jobTitle(job)} job` : ''}. Paste their LinkedIn profile (all the text on the page) or their CV, or just tell me their name and current job. Nothing is kept until they agree.`)
        : L('Colle son profil LinkedIn (sélectionne tout le texte de la page de profil) ou son CV, ou dis-moi son nom et son poste actuel. Je remplis la fiche et je pose les questions qui manquent.', 'Paste their LinkedIn profile (select all the text on the profile page) or their CV, or tell me their name and current job. I fill in the record and ask whatever is missing.'),
      links: [{ label: L('Coller un profil d’exemple', 'Paste a sample profile'), run: ask(ref ? SAMPLE_CV : SAMPLE_LI) }],
    };
  }
  // Doublon : candidat déjà dans la base, ou collaborateur d'Orféo.
  if (!d.dupId) {
    const dup = duplicateOf(s, p);
    if (dup?.kind === 'emp') { draft = null; return { text: L(`${dup.name} travaille déjà chez Orféo. Pour une offre, propose-lui plutôt de postuler en interne : sa candidature arrivera avec ses compétences et leurs preuves.`, `${dup.name} already works at Orféo. For a job, suggest they apply internally: the application arrives with their skills and proof.`) }; }
    if (dup?.kind === 'cand') {
      const j = s.jobs.find(x => x.id === dup.c.jobId);
      draft = null;
      return { text: L(`${dup.c.name} est déjà dans la base${j ? `, dans le pipeline de l’offre ${jobTitle(j)}` : ''} depuis le ${fmtDate(dup.c.appliedAt, { short: true })}. Je ne crée pas de doublon.`, `${dup.c.name} is already in the database${j ? `, in the ${jobTitle(j)} pipeline` : ''} since ${fmtDate(dup.c.appliedAt, { short: true })}. I won’t create a duplicate.`) };
    }
    d.dupId = '-';
  }
  const miss = missingOf(p, !d.noMail);
  if (miss === 'name') { d.step = 'name'; return { text: L('Quel est son prénom et son nom ?', 'What is their first and last name?') }; }
  if (miss === 'current') { d.step = 'current'; return { text: L(`Quel est le poste actuel de ${herOrHim(p)}, et dans quelle entreprise ?`, `What is ${herOrHim(p)}’s current job, and at which company?`) }; }
  if (miss === 'email') {
    d.step = 'email';
    return {
      text: ref
        ? L(`Quel est le mail de ${herOrHim(p)} ? J’écris de ta part pour lui demander son accord avant de transmettre son profil.`, `What is ${herOrHim(p)}’s email? I write on your behalf to ask for their consent before passing on the profile.`)
        : L(`Je n’ai pas trouvé de mail. Donne-le-moi pour la demande d’accord RGPD${p.fromLinkedin ? ', ou dis « InMail » et je passe par LinkedIn' : ''}.`, `I found no email. Give it to me for the GDPR consent request${p.fromLinkedin ? ', or say "InMail" and I’ll go through LinkedIn' : ''}.`),
      links: p.fromLinkedin ? [{ label: L('Passer par un InMail', 'Use an InMail'), run: ask('InMail') }] : undefined,
    };
  }
  if (d.jobId === undefined) {
    const best = bestJobs(s, p, { externalOnly: ref });
    if (!best.length) { d.jobId = null; return advance(c); }
    d.step = 'job'; d.jobId = undefined;
    const b = best[0];
    return {
      text: ref
        ? L(`Pour quelle offre ? La plus proche de son profil : ${jobTitle(b.job)} (${b.score} %).`, `For which job? The closest to their profile: ${jobTitle(b.job)} (${b.score}%).`)
        : L(`Je rattache ${herOrHim(p)} à l’offre ${jobTitle(b.job)} ? Correspondance ${b.score} %${b.have.length ? `, avec ${b.have.slice(0, 3).join(', ')}` : ''}.`, `Shall I attach ${herOrHim(p)} to the ${jobTitle(b.job)} job? ${b.score}% match${b.have.length ? `, with ${b.have.slice(0, 3).join(', ')}` : ''}.`),
      links: [...best.slice(0, 3).map(x => ({ label: `${jobTitle(x.job)} (${x.score} %)`, run: ask(L(`L’offre ${x.job.title}`, `The ${x.job.title} job`)) })), ...(ref ? [] : [{ label: L('Aucune, seulement la base candidats', 'None, candidate database only'), run: ask(L('Aucune offre', 'No job')) }])],
    };
  }
  if (ref && !d.relation) { d.step = 'relation'; return { text: L(`Comment connais-tu ${herOrHim(p)} ?`, `How do you know ${herOrHim(p)}?`), links: [L('Ancien collègue', 'Former colleague'), L('Ami ou proche', 'Friend'), L('Rencontré en école', 'Met at school'), L('Réseau professionnel', 'Professional network')].map(x => ({ label: x, run: ask(x) })) }; }
  if (ref && d.why === undefined) { d.step = 'why'; return { text: L(`En une phrase, pourquoi ${herOrHim(p)} serait bien sur ce poste ? Lucie lira ton avis avant de l’appeler.`, `In one sentence, why would ${herOrHim(p)} be good in this role? Lucie reads your view before calling.`), links: [{ label: L('Passer', 'Skip'), run: ask(L('Passer', 'Skip')) }] }; }
  return card(c);
}

function next(text: string, t: string, c: VCtx): VReply | null {
  const d = draft!; const p = d.p;
  switch (d.step) {
    case 'profile': {
      if (looksPasted(text)) { d.p = parseProfile(text, c.s.today); return advance(c); }
      const q = inline(/(ajoute|recommande|connais)/i.test(text) ? text : 'ajoute ' + text, c);
      if (!q.name && !q.current) return null;
      d.p = { ...p, ...Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined && !(Array.isArray(v) && !v.length))) } as Parsed;
      return advance(c);
    }
    case 'name': { const m = text.trim().match(/([A-ZÀ-ÖØ-Ýa-zà-ÿ][\p{L}'’-]+(?: [A-ZÀ-ÖØ-Ýa-zà-ÿ][\p{L}'’-]+){1,2})/u); if (!m) return null; p.name = m[1].split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '); return advance(c); }
    case 'current': {
      const m = text.trim().match(/^(?:il est |elle est |he is |she is )?(.+?)\s+(?:chez|at|@)\s+(.+?)\.?$/i);
      if (m) { p.current = m[1]; p.company = m[2]; } else p.current = text.trim().replace(/\.$/, '');
      return advance(c);
    }
    case 'email': {
      const em = text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/);
      if (em) p.email = em[0].toLowerCase();
      else if (/inmail|linkedin|pas de mail|sans mail|no email/.test(t)) { d.noMail = true; p.fromLinkedin = true; }
      else return { text: L('Je n’ai pas reconnu d’adresse mail. Peux-tu la redonner ?', 'I didn’t recognise an email address. Can you give it again?') };
      return advance(c);
    }
    case 'job': {
      if (/(aucune|aucun|vivier|base candidats|pas d.offre|none|no job|database only)/.test(t)) { d.jobId = null; return advance(c); }
      const j = jobIn(c.s, t);
      if (j) { if (d.mode === 'ref' && !isExternalNow(c.s, j)) return { text: L(`L’offre ${jobTitle(j)} n’est pas ouverte à la cooptation de personnes extérieures. Choisis une autre offre.`, `The ${jobTitle(j)} job isn’t open to external referrals. Pick another job.`) }; d.jobId = j.id; return advance(c); }
      if (/^(oui|ok|d.accord|vas.y|go|yes|yep|sure|parfait|c.est bon|exact)/.test(t)) { d.jobId = bestJobs(c.s, p, { externalOnly: d.mode === 'ref' })[0]?.job.id ?? null; return advance(c); }
      if (/^(non|no)\b/.test(t)) return { text: L('Pour quelle offre alors ? Ou dis « aucune » pour seulement l’enregistrer dans la base.', 'Which job then? Or say "none" to just save them in the database.') };
      return null;
    }
    case 'relation': d.relation = text.trim().replace(/\.$/, ''); return advance(c);
    case 'why': d.why = /^(passer|passe|skip|non|rien|no)\b/.test(t) ? '' : text.trim(); return advance(c);
    default: return null;
  }
}

// ---------- Carte de confirmation ----------
function card(c: VCtx): VReply {
  const d = draft!; const p = d.p; const s = c.s;
  const job = s.jobs.find(j => j.id === d.jobId);
  const me = mine(c); const meP = personById(me);
  const recName = job ? personById(s.positions.find(x => x.id === job.positionIds[0])?.recruiterId ?? 'lucie')?.name ?? 'Lucie Garnier' : 'Lucie Garnier';
  const ref = d.mode === 'ref';
  const days = s.config.cands.consentDays;
  const preview = buildCandidate(s, p, job, {});
  const to = p.email ?? (d.noMail ? L('InMail LinkedIn', 'LinkedIn InMail') : '');
  const rows: [string, string][] = [
    [L('Candidat', 'Candidate'), `${p.name}${p.location ? `, ${p.location}` : ''}`],
    [L('Poste actuel', 'Current job'), `${p.current}${p.company ? ` ${L('chez', 'at')} ${p.company}` : ''}${p.years ? `, ${p.years} ${L('ans d’expérience', 'years of experience')}` : ''}`],
    ...(p.skills.length ? [[L('Compétences', 'Skills'), p.skills.slice(0, 6).join(', ')] as [string, string]] : []),
    [L('Offre', 'Job'), job ? `${job.title}, ${L('correspondance', 'match')} ${preview.match} %` : L('Aucune, base candidats seulement', 'None, candidate database only')],
    ...(ref ? [[L('Ton lien', 'How you know them'), d.relation ?? ''], ...(d.why ? [[L('Ton avis', 'Your view'), d.why] as [string, string]] : [])] as [string, string][] : [[L('Source', 'Source'), p.fromLinkedin ? L('Profil LinkedIn collé', 'Pasted LinkedIn profile') : p.fromCv ? 'CV' : L('Saisie avec Orla', 'Entered with Orla')]] as [string, string][]),
    [L('Accord RGPD', 'GDPR consent'), ref
      ? L(`Orla écrit à ${firstName(p.name ?? '')} de ta part (${to}). Son profil part chez ${recName} dès qu’il ou elle accepte ; sans réponse sous ${days} jours, rien n’est gardé.`, `Orla writes to ${firstName(p.name ?? '')} on your behalf (${to}). The profile goes to ${recName} as soon as they agree; without an answer within ${days} days, nothing is kept.`)
      : L(`Demande envoyée à ${to}, réponse attendue avant le ${fmtDate(addDays(s.today, days), { short: true })}. Sans réponse, le profil est supprimé s’il n’a pas été rencontré.`, `Request sent to ${to}, answer expected by ${fmtDate(addDays(s.today, days), { short: true })}. Without an answer, the profile is deleted if they haven’t been met.`)],
    ...(ref && s.config.referral.bonus ? [[L('Prime de cooptation', 'Referral bonus'), L(`${s.config.referral.bonus.toLocaleString('fr-FR')} € bruts${s.config.referral.afterTrial ? ' si l’embauche passe la période d’essai' : ' à l’embauche'}`, `€${s.config.referral.bonus.toLocaleString('en-GB')} gross${s.config.referral.afterTrial ? ' if the hire passes the probation period' : ' on hire'}`)] as [string, string]] : []),
  ];
  const snapshot = { ...d, p: { ...p } };
  c.confirm(ref ? L(`Recommander ${p.name}`, `Refer ${p.name}`) : L(`Créer le profil de ${p.name}`, `Create ${p.name}’s profile`), rows, () => {
    const cand = buildCandidate(c.s, snapshot.p, job, ref
      ? { source: 'Cooptation', referral: { by: me, relation: snapshot.relation ?? '', why: snapshot.why ?? '', date: c.s.today } }
      : { addedBy: me });
    if (snapshot.noMail && !cand.email) cand.linkedin ||= norm(cand.name).replace(/[^a-z]+/g, '-');
    c.act.addCandidate(cand, consentMail(c.s, cand, job, { referrer: ref ? meP?.name : undefined, recruiter: ref ? recName : meP?.name ?? recName }));
    if (!ref && job) c.act.go('recrutement', job.id);
    return ref
      ? L(`Merci ! J’ai écrit à ${firstName(cand.name)}. Tu suivras sa candidature dans Offres ouvertes.`, `Thanks! I wrote to ${firstName(cand.name)}. You can follow the application in Open jobs.`)
      : L(`${cand.name} est dans le pipeline${job ? ` ${job.title}` : ''}, demande d’accord envoyée.`, `${cand.name} is in the${job ? ` ${T(job.title)}` : ''} pipeline, consent request sent.`);
  }, ref ? L('Recommander', 'Refer') : L('Créer et demander l’accord', 'Create and ask for consent'));
  draft = null;
  return {
    text: ref
      ? L(`Voici ta recommandation. Je ne transmets rien à ${recName} tant que ${firstName(p.name ?? '')} n’a pas accepté. Tu valides ?`, `Here is your referral. I pass nothing to ${recName} until ${firstName(p.name ?? '')} agrees. Confirm?`)
      : L(`J’ai préparé la fiche${job ? ` et le rattachement à ${job.title}` : ''}. À la création, ${firstName(p.name ?? '')} reçoit la demande d’accord pour rester dans la base. Tu valides ?`, `I prepared the record${job ? ` and attached it to ${T(job.title)}` : ''}. On creation, ${firstName(p.name ?? '')} receives the request to stay in the database. Confirm?`),
  };
}

// ---------- Visibilité d'une offre ----------
function visibility(t: string, c: VCtx): VReply | null {
  if (!(VIS_RE.test(t) && /(offre|annonce|job|poste|diffus|publi|post|ouvr|open)/.test(t) && /(uniquement|seulement|only|d.abord|first|reserv|pendant|for \d+)/.test(t))) return null;
  if (/(postuler|apply|candidature interne|offres internes qui)/.test(t)) return null;
  if (!RECRUITERS.includes(c.s.role)) return null;
  const s = c.s;
  const job = jobIn(s, t) ?? (s.page === 'recrutement' ? s.jobs.find(j => j.id === s.pageArg) : undefined) ?? [...s.jobs].reverse().find(j => j.status === 'brouillon');
  if (!job) return { text: L('Quelle offre ? Ouvre-la ou cite son intitulé.', 'Which job? Open it or name its title.') };
  const firstD = /(d.abord|first|pendant|for \d+)/.test(t);
  const days = Number(t.match(/(\d+)\s*(jours?|days?|semaines?|weeks?)/)?.[1] ?? 0) * (/(semaine|week)/.test(t) ? 7 : 1) || DEFAULT_INTERNAL_DAYS;
  const v = firstD ? 'interne_dabord' : 'interne';
  if (job.status === 'publiee' && visOf(job) === 'externe') return { text: L(`L’offre ${jobTitle(job)} est déjà sur les job boards : je ne peux pas la rendre interne sans la dépublier. Tu peux la clôturer et en créer une interne.`, `The ${jobTitle(job)} job is already on job boards: I can’t make it internal without unpublishing it. You can close it and create an internal one.`) };
  c.act.setJobVisibility(job.id, v, days);
  const publish = /(diffuse|publie|post|publish|lance)/.test(t) && job.status === 'brouillon';
  if (publish) c.act.publishJob(job.id);
  c.act.go('recrutement', job.id);
  const m = internalMatches(c, job);
  return {
    text: (v === 'interne'
      ? L(`C’est noté : l’offre ${jobTitle(job)} est réservée aux collaborateurs. Elle${publish ? ' est publiée' : ' sera publiée'} dans Offres ouvertes et poussée à ceux dont les compétences correspondent, sans job board ni cooptation externe.`, `Done: the ${jobTitle(job)} job is for employees only. It ${publish ? 'is now posted' : 'will be posted'} in Open jobs and pushed to people whose skills match, with no job boards or external referrals.`)
      : L(`C’est noté : ${days} jours en interne${publish ? ` à partir d’aujourd’hui, puis les job boards le ${fmtDate(addDays(s.today, days), { short: true })}` : ', puis les job boards cochés'}. La cooptation s’ouvre en même temps que l’externe.`, `Done: ${days} days internal${publish ? ` from today, then job boards on ${fmtDate(addDays(s.today, days), { short: true })}` : ', then the selected job boards'}. Referrals open with the external posting.`))
      + (m ? ' ' + m : ''),
  };
}
/** Collaborateurs dont les compétences correspondent à l'offre (mobilité interne déjà livrée). */
function internalMatches(c: VCtx, job: Job): string {
  if (!JOB_SKILLS[job.id]) return '';
  const l = orgPeople(c.s).map(p => ({ p, m: matchJob(c.s, p.id, job) })).filter(x => x.m.score >= 60).sort((a, b) => b.m.score - a.m.score).slice(0, 3);
  if (!l.length) return '';
  return L(`Déjà ${l.length} collaborateur${l.length > 1 ? 's' : ''} avec les compétences attendues : ${l.map(x => `${x.p.name} (${x.m.score} %)`).join(', ')}.`, `${l.length} employee${l.length > 1 ? 's' : ''} already have the expected skills: ${l.map(x => `${x.p.name} (${x.m.score}%)`).join(', ')}.`);
}

// ---------- Accords en attente (recruteur) ----------
function consents(t: string, c: VCtx): VReply | null {
  if (!(/(accords?|consent|rgpd|gdpr)/.test(t) && /(attente|repondu|relance|pending|remind|answered|qui|who|combien|how many)/.test(t))) return null;
  if (!RECRUITERS.includes(c.s.role)) return null;
  const s = c.s;
  const pend = s.candidates.filter(x => consentOf(s, x) === 'attente');
  const ok = s.candidates.filter(x => consentOf(s, x) === 'accepte').length;
  if (/(relance|remind)/.test(t)) {
    if (!pend.length) return { text: L('Aucune demande d’accord en attente.', 'No consent request pending.') };
    c.confirm(L(`Relancer ${pend.length} candidat${pend.length > 1 ? 's' : ''}`, `Remind ${pend.length} candidate${pend.length > 1 ? 's' : ''}`), pend.map(x => [x.name, L(`demandé le ${fmtDate(x.consent!.sent, { short: true })}, sans réponse avant le ${fmtDate(x.consent!.deadline, { short: true })}`, `asked on ${fmtDate(x.consent!.sent, { short: true })}, no answer by ${fmtDate(x.consent!.deadline, { short: true })}`)] as [string, string]),
      () => { c.act.consentRemind(pend.map(x => x.id)); return L('Relances envoyées.', 'Reminders sent.'); }, L('Relancer', 'Send reminders'));
    return { text: L('J’ai préparé la relance, tu valides ?', 'Reminder ready, confirm?') };
  }
  if (!pend.length) return { text: L(`Aucune demande d’accord en attente. ${ok} candidat${ok > 1 ? 's ont' : ' a'} donné son accord.`, `No consent request pending. ${ok} candidate${ok > 1 ? 's have' : ' has'} agreed.`) };
  return { text: L(`${pend.length} en attente : ${pend.map(x => `${x.name} (avant le ${fmtDate(x.consent!.deadline, { short: true })})`).join(', ')}. ${ok} accord${ok > 1 ? 's' : ''} reçu${ok > 1 ? 's' : ''}. Je relance ?`, `${pend.length} pending: ${pend.map(x => `${x.name} (by ${fmtDate(x.consent!.deadline, { short: true })})`).join(', ')}. ${ok} consent${ok > 1 ? 's' : ''} received. Shall I send a reminder?`),
    links: [{ label: L('Relancer', 'Send reminders'), run: ask(L('Relance les accords en attente', 'Remind pending consents')) }] };
}

// ---------- Suivi des recommandations et offres ouvertes ----------
function referralsV(t: string, c: VCtx): VReply | null {
  if (/offres (ouvertes|a partager)|open (jobs|roles)( to share)?\b/.test(t) && !/(interne|internal)/.test(t)) {
    c.act.go('offres');
    const l = publishedJobs(c.s).filter(j => isExternalNow(c.s, j));
    return { text: L(`${l.length} offre${l.length > 1 ? 's' : ''} ouverte${l.length > 1 ? 's' : ''} à la cooptation : ${l.map(j => j.title).join(', ')}. Tu connais quelqu’un ? Dis-moi « je recommande quelqu’un pour l’offre… ».`, `${l.length} job${l.length > 1 ? 's' : ''} open to referrals: ${l.map(j => T(j.title)).join(', ')}. Know someone? Say "I’d like to recommend someone for the … job".`) };
  }
  if (!/(ma|mes|my) (recommandation|cooptation|referral)|ou en est .{0,20}(recommand|coopt)/.test(t)) return null;
  const l = myReferrals(c.s, mine(c));
  if (!l.length) return { text: L('Tu n’as recommandé personne pour l’instant.', 'You haven’t referred anyone yet.') };
  return { text: l.map(x => { const j = c.s.jobs.find(y => y.id === x.jobId); return `${x.name}${j ? ` (${T(j.title)})` : ''} : ${T(referralStatus(c.s, x).label).toLowerCase()}`; }).join('. ') + '.' };
}
