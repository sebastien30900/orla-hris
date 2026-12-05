// Compétences et mobilité à la voix : ajouter ou noter une compétence, recommander un collègue, trouver qui maîtrise
// une compétence, dire ses envies, voir les offres internes, caler un point avec son manager, postuler,
// choisir les points forts en revue, et les réglages de l'Admin HRIS.
import type { VCtx, VReply } from './v15Voice';
import { ROLE_PERSON } from './store';
import { orgPeople } from './OrgChart';
import { norm, firstName, fmtDate } from './util';
import { LANG } from './i18n';
import {
  skillsOf, proofOf, levelL, suggestFor, toAdd, whoKnows, offersFor, matchJob, openJobs, slotsFor, meetingOf, draftMotivation, enNames, personOf, strengthCandidates, proofLine, weight, sameSkill, Level,
  reasonsOf, gapsOf,
} from './skills';
import { openOffer, targetsOf } from './pages/Skills';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
const andJ = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} ${L('et', 'and')} ${l[l.length - 1]}` : l[0] ?? '');

const LV: [RegExp, Level][] = [[/\b(expert|experte|expertise|maitrise parfaitement|reference)\b/, 3], [/\b(avance|avancee|advanced|intermediaire|intermediate|confirme|bon niveau|good)\b/, 2], [/\b(debutant|debutante|beginner|notions?|junior|basic)\b/, 1]];
const levelIn = (t: string): Level | undefined => LV.find(([re]) => re.test(t))?.[1];
const KNOWN = ['SQL', 'Figma', 'Discovery produit', 'Priorisation', 'Animation d’atelier', 'Optimisation de tournées', 'Rédaction de specs', 'Analyse de données', 'Tableaux de bord', 'Acquisition payante', 'Analyse de campagnes', 'Recherche utilisateur', 'Prototypage', 'Négociation', 'Prospection', 'TypeScript', 'Management d’équipe', 'Vulgarisation', 'Contenus B2B'];
const ALIAS: [RegExp, string][] = [[/\bdiscovery\b/, 'Discovery produit'], [/\batelier/, 'Animation d’atelier'], [/\btournees?\b|\broute optimi[sz]ation\b/, 'Optimisation de tournées'], [/\bspecs?\b/, 'Rédaction de specs'], [/\bdashboards?\b|tableaux? de bord/, 'Tableaux de bord'], [/\bdata analysis\b|analyse de donnees/, 'Analyse de données'], [/\bprioriti[sz]ation\b/, 'Priorisation'], [/\bworkshop/, 'Animation d’atelier'], [/\bnegociation|negotiation\b/, 'Négociation']];
/** Compétence citée dans la phrase : connue, alias, ou ce qui suit « en » / « in ». */
function skillIn(t: string, raw: string, list: string[] = []): string | undefined {
  for (const k of [...list, ...KNOWN]) if (new RegExp(`\\b${norm(k).replace(/[’']/g, '.')}\\b`).test(t)) return k;
  const a = ALIAS.find(([re]) => re.test(t)); if (a) return a[1];
  void raw;
  return undefined;
}
const personIn = (c: VCtx, t: string) => {
  const me = ROLE_PERSON[c.s.role];
  const l = orgPeople(c.s).filter(p => p.id !== me);
  return l.find(p => new RegExp(`\\b${norm(p.name)}\\b`).test(t)) ?? l.find(p => new RegExp(`\\b${norm(firstName(p.name))}\\b`).test(t));
};

export const isSkillIntent = (text: string) => /(competence|skill|recommande|endorse|points? forts?|strengths?|offres? internes?|internal (job|role|offer)|mobilite|mobility|postuler?|apply|candidat\w* interne|internal candidates?|envies? d.evolution|mon envie|aspiration|(j.aimerais|je voudrais|j.ai envie d.) ?(evoluer|devenir)|i.?d like to (become|move)|qui (est|sont) (expert|bon|forte?s?) en|qui (connait|maitrise)|who (knows|is (an )?expert))/.test(norm(text));

export function skillsVoice(text: string, c: VCtx): VReply | null {
  const t = norm(text);
  if (/(question|enquete|sondage|survey|questionnaire|formulaire)/.test(t) && !/(competence|skill)/.test(t)) return null;
  if (!isSkillIntent(text) && !/\b(je suis|i am|i'm) (an |a )?(expert|experte|avance|avancee|debutant|debutante|advanced|beginner)\b/.test(t) && !/(cale|planifie|book|schedule).{0,30}(point|rendez|meeting|1:1).{0,30}(manager|marc|claire)/.test(t)) return null;
  const r = admin(t, c) ?? meeting(t, c) ?? apply(t, c) ?? offers(t, c) ?? aspiration(text, t, c) ?? strengths(text, t, c) ?? whoKnowsV(t, text, c) ?? endorse(text, t, c) ?? mySkills(text, t, c);
  if (r && LANG === 'en') r.text = enNames(r.text, [...c.s.jobs.map(j => j.title), ...orgPeople(c.s).map(p => p.title)]);
  return r;
}

function admin(t: string, c: VCtx): VReply | null {
  const { s, act } = c;
  if (s.role !== 'rh' && s.role !== 'drh') return null;
  const cfg = s.talent.cfg;
  const mo = t.match(/(\d+)\s*(mois|months?)/);
  if (mo && /(offre|mobilite|pousse|push|offer|mobility)/.test(t)) { act.setSkillCfg({ minMonths: Number(mo[1]) }); act.go('parametrage', 'competences/mobilite'); return { text: L(`C’est réglé : Orla pousse les offres internes après ${mo[1]} mois dans le poste. La politique de mobilité dit 18 mois : pense à la mettre à jour si la règle change.`, `Done: Orla now pushes internal jobs after ${mo[1]} months in the role. The mobility policy says 18 months: remember to update it if the rule changes.`) }; }
  if (/(seul|uniquement|only).{0,25}manager.{0,30}(recommand|endorse)|(recommand|endorse).{0,40}(seul|uniquement|only).{0,10}manager/.test(t)) { act.setSkillCfg({ colleagues: false, endorse: true }); act.go('parametrage', 'competences/profil'); return { text: L('C’est fait : seul le manager peut recommander une compétence. Les recommandations déjà données restent visibles.', 'Done: only the manager can endorse a skill. Existing endorsements stay visible.') }; }
  if (/(desactive|coupe|retire|turn off|disable).{0,30}(recommand|endorse)/.test(t)) { act.setSkillCfg({ endorse: false }); return { text: L('Recommandations désactivées pour toute l’entreprise.', 'Endorsements turned off for the whole company.') }; }
  if (/(prevenir|previens|informer|notify|tell).{0,20}manager.{0,30}(des la candidature|candidature|application)/.test(t)) { act.setSkillCfg({ notifyMgr: 'candidature' }); return { text: L('Le manager sera prévenu dès la candidature interne.', 'The manager will be told as soon as the internal application is sent.') }; }
  const n = t.match(/(\d)\s*points? forts?|(\d)\s*strengths?/);
  if (n) { act.setSkillCfg({ review: true, nStrengths: Number(n[1] ?? n[2]) }); act.go('parametrage', 'competences/revue'); return { text: L(`La revue annuelle demandera ${n[1] ?? n[2]} points forts au manager, choisis parmi les compétences du profil.`, `The annual review will ask the manager for ${n[1] ?? n[2]} strengths, picked from the profile skills.`) }; }
  if (/(competence|skill|mobilite|mobility)/.test(t) && /(parametr|regl|settings|administration|ouvre|open)/.test(t)) { act.go('parametrage', 'competences/profil'); return { text: L(`Voici les réglages. Aujourd’hui : recommandations ${cfg.endorse ? (cfg.colleagues ? 'par tous les collègues' : 'par le manager seul') : 'désactivées'}, ${cfg.nStrengths} points forts en revue, offres internes poussées après ${cfg.minMonths} mois.`, `Here are the settings. Today: endorsements ${cfg.endorse ? (cfg.colleagues ? 'by all colleagues' : 'by the manager only') : 'off'}, ${cfg.nStrengths} strengths in reviews, internal jobs pushed after ${cfg.minMonths} months.`) }; }
  return null;
}

const meId = (c: VCtx) => ROLE_PERSON[c.s.role];
const mgrOf = (c: VCtx) => { const m = personOf(c.s, meId(c))?.managerId; return m ? personOf(c.s, m) : undefined; };

function meeting(t: string, c: VCtx): VReply | null {
  if (!/(cale|planifie|organise|prends?|book|schedule|set up).{0,30}(point|rendez|rdv|meeting|1:1|creneau|slot)/.test(t)) return null;
  if (!/(manager|marc|claire|offre|poste|evolution|mobilite|offer|job|role|career)/.test(t)) return null;
  const { s, act, confirm } = c;
  const me = meId(c); const mgr = mgrOf(c);
  if (!mgr) return null;
  const top = offersFor(s, me)[0];
  const slot = slotsFor(s)[0];
  const when = `${fmtDate(slot.iso.slice(0, 10), { day: true })}, ${slot.label}`;
  confirm(L('Point avec ton manager', 'Meeting with your manager'), [[L('Avec', 'With'), mgr.name], [L('Créneau', 'Slot'), when], [L('Durée', 'Length'), '30 min, Teams'], [L('Objet', 'Subject'), L('Point sur mon évolution', 'My career development')]], () => {
    act.bookMobMeeting(me, mgr.id, slot.iso, top?.job.id);
    return L(`Invitation envoyée à ${firstName(mgr.name)}.`, `Invitation sent to ${firstName(mgr.name)}.`);
  }, L('Envoyer l’invitation', 'Send the invitation'));
  return { text: L(`La politique de mobilité d’Orféo demande d’en parler d’abord avec ton manager. J’ai trouvé un créneau libre dans l’agenda de ${firstName(mgr.name)} : ${when}. L’objet reste neutre, « Point sur mon évolution ». Je l’envoie ?`, `Orféo’s mobility policy asks you to talk to your manager first. I found a free slot in ${firstName(mgr.name)}’s calendar: ${when}. The subject stays neutral, "My career development". Shall I send it?`) };
}

function apply(t: string, c: VCtx): VReply | null {
  if (!/(postule|candidate|apply|je veux (ce|le) poste)/.test(t) || /candidats? internes|internal candidates?/.test(t)) return null;
  const { s, act, confirm } = c;
  const me = meId(c);
  const list = offersFor(s, me);
  const job = openJobs(s).find(j => norm(j.title).split(/[ ,]+/).filter(w => w.length > 4).some(w => t.includes(w))) ?? list[0]?.job;
  if (!job) return { text: L('Aucune offre interne ne correspond pour l’instant. Je te préviens dès qu’une offre colle à ton profil.', 'No internal job matches right now. I’ll let you know as soon as one fits your profile.') };
  const m = matchJob(s, me, job);
  if (m.applied) return { text: L(`Ta candidature au poste ${job.title} est déjà partie le ${fmtDate(m.applied.date)}.`, `Your application for ${job.title} was already sent on ${fmtDate(m.applied.date)}.`) };
  const mgr = mgrOf(c);
  const met = meetingOf(s, me, job.id);
  const msg = draftMotivation(s, me, m);
  confirm(L('Candidature interne', 'Internal application'), [[L('Poste', 'Job'), job.title], [L('Correspondance', 'Match'), `${m.score} %`], [L('Message', 'Message'), msg], [L('Transmis', 'Shared'), L('Compétences et preuves, pas le dossier RH', 'Skills and proof, not your HR file')]], () => {
    act.applyInternal(me, job.id, msg, m.score, reasonsOf(m), gapsOf(m));
    return L('Candidature envoyée à Lucie, recrutement. Réponse sous 10 jours.', 'Application sent to Lucie in recruiting. You’ll hear back within 10 days.');
  }, L('Envoyer ma candidature', 'Send my application'));
  return { text: L(`J’ai préparé ta candidature au poste ${job.title} (${m.score} % de correspondance).${!met && mgr && s.talent.cfg.meetFirst ? ` Rappel de la politique : parles-en d’abord avec ${firstName(mgr.name)}, je peux te caler un point. Tu peux quand même envoyer maintenant.` : ''} Tu relis et tu confirmes ?`, `I drafted your application for ${job.title} (${m.score}% match).${!met && mgr && s.talent.cfg.meetFirst ? ` Policy reminder: talk to ${firstName(mgr.name)} first, I can book a slot. You can still send it now.` : ''} Review and confirm?`) };
}

function offers(t: string, c: VCtx): VReply | null {
  if (!/(offres?|postes?|jobs?|roles?|opportunit).{0,30}(internes?|pour moi|me correspond|for me|internal)|internal (jobs?|roles?|offers?)|mobilite interne.{0,20}(moi|pour)|candidats? internes|internal candidates?/.test(t)) return null;
  const { s, act } = c;
  if (/candidats? internes|internal candidates/.test(t)) {
    const l = s.candidates.filter(x => x.internal && x.stage !== 'refuse');
    if (!['recruteur', 'rh', 'drh', 'hrbp'].includes(s.role)) return null;
    if (l.length) act.go('recrutement', l[0].jobId);
    return { text: l.length ? L(`${l.length} candidature${l.length > 1 ? 's' : ''} interne${l.length > 1 ? 's' : ''} : ${l.map(x => `${x.name} pour ${s.jobs.find(j => j.id === x.jobId)?.title ?? 'un poste'} (${x.match} %)`).join(', ')}. Elles arrivent avec les compétences et leurs preuves, sans le dossier RH.`, `${l.length} internal application${l.length > 1 ? 's' : ''}: ${l.map(x => `${x.name} for ${s.jobs.find(j => j.id === x.jobId)?.title ?? 'a job'} (${x.match}%)`).join(', ')}. They come with skills and proof, not the HR file.`) : L('Aucune candidature interne en cours.', 'No internal application right now.') };
  }
  const me = meId(c);
  if (!s.talent.cfg.mobility) return null;
  const l = offersFor(s, me);
  if (!l.length) { const mo = s.talent.cfg.minMonths; return { text: L(`Aucune offre interne ne correspond à ton profil pour l’instant${mo ? ` (Orla pousse les offres après ${mo} mois dans le poste)` : ''}. Plus tes compétences sont à jour, plus les propositions sont justes.`, `No internal job matches your profile right now${mo ? ` (Orla suggests jobs after ${mo} months in the role)` : ''}. The more up to date your skills, the better the matches.`) }; }
  const m = l[0];
  return { text: L(`${l.length > 1 ? `${l.length} offres internes te correspondent. La meilleure` : 'Une offre interne te correspond'} : ${m.job.title}, ${m.score} %. Tu as ${m.have.length} des ${m.have.length + m.missing.length} compétences demandées${m.asp ? ' et le poste colle à tes envies' : ''}. Avant de postuler, la politique d’Orféo te demande d’en parler à ton manager : dis « cale un point avec mon manager ».`, `${l.length > 1 ? `${l.length} internal jobs match you. The best one` : 'One internal job matches you'}: ${m.job.title}, ${m.score}%. You have ${m.have.length} of the ${m.have.length + m.missing.length} skills required${m.asp ? ' and it fits your aspirations' : ''}. Before applying, Orféo’s policy asks you to talk to your manager: say "book a meeting with my manager".`), links: [{ label: L('Voir l’offre', 'See the job'), run: () => openOffer(m.job.id) }] };
}

function aspiration(text: string, t: string, c: VCtx): VReply | null {
  const m = text.match(/(?:j.aimerais|je voudrais|j.ai envie|mon envie(?: est)?\s*:?|mes envies\s*:?|i.?d like to|my aspiration(?: is)?\s*:?)\s*(?:d['’]\s*|de\s+|to\s+)?(.+)$/i);
  if (!m || /recommand|endorse|competence/.test(t)) return null;
  if (!/(evoluer|devenir|evolution|envie|aspiration|become|move|grow|prendre|manager|lead)/.test(t)) return null;
  const { act } = c;
  const me = meId(c);
  const raw = m[1].replace(/[.!]+$/, '').trim();
  act.setAspiration(me, { text: cap(raw), targets: targetsOf(raw), open: true });
  act.go('profil');
  return { text: L(`C’est noté : « ${cap(raw)} ». Ton manager et les RH le voient, pas le reste de l’entreprise. Je m’en sers pour te proposer des offres internes et des formations.`, `Noted: "${cap(raw)}". Your manager and HR can see it, not the rest of the company. I’ll use it to suggest internal jobs and courses.`) };
}

function strengths(text: string, t: string, c: VCtx): VReply | null {
  if (!/points? forts?|strengths?/.test(t)) return null;
  const { s, act } = c;
  const who = personIn(c, t);
  if (!who) return null;
  const fn = firstName(who.name);
  const cands = strengthCandidates(s, who.id);
  const n = s.talent.cfg.nStrengths;
  const said = cands.filter(x => new RegExp(`\\b${norm(x.name).split(' ')[0]}`).test(t.replace(norm(who.name), ''))).map(x => x.name);
  const pick = (said.length ? said : cands.map(x => x.name)).slice(0, n);
  const f = s.forms.find(x => x.person === who.id && x.tpl === 'revue' && !x.past);
  if (who.id === 'journeh') act.jdone({ strengths: pick });
  else if (f) act.updateForm(f.id, { ans: { ...(f.ans ?? {}), 'sk:top': pick.join('|') }, mgrStatus: f.mgrStatus === 'termine' ? 'termine' : 'en_cours' });
  void text;
  return { text: L(`${said.length ? 'Points forts enregistrés' : `Je propose les ${n} compétences les mieux étayées`} pour ${fn} : ${andJ(pick)}.${cands[0]?.ai ? ` ${fn} n’a pas encore de compétences sur son profil : ce sont des suggestions d’après son poste.` : ''} C’est dans sa revue annuelle, tu peux les changer avant d’envoyer.`, `${said.length ? 'Strengths saved' : `I suggest the ${n} best-supported skills`} for ${fn}: ${andJ(pick)}.${cands[0]?.ai ? ` ${fn} has no skills on the profile yet: these are suggestions based on the job.` : ''} It’s in the annual review, you can change them before sending.`) };
}

function whoKnowsV(t: string, raw: string, c: VCtx): VReply | null {
  if (!/qui (est|sont) (expert|bon|forte?s?|le plus fort)|qui (connait|maitrise|sait)|who (knows|is (an )?expert|is good)/.test(t)) return null;
  const sk = skillIn(t, raw);
  if (!sk) return { text: L('Sur quelle compétence ? Par exemple : « Qui est expert en SQL ? »', 'Which skill? For example: "Who is an expert in SQL?"') };
  const l = whoKnows(c.s, sk);
  if (!l.length) return { text: L(`Personne n’a encore déclaré ${sk} au niveau avancé ou expert.`, `Nobody has declared ${sk} at advanced or expert level yet.`) };
  return { text: L(`${sk} : ${l.slice(0, 4).map(x => `${x.p.name} (${levelL(x.k.level).toLowerCase()}, ${proofLine(x.proof).toLowerCase()})`).join(' ; ')}.`, `${sk}: ${l.slice(0, 4).map(x => `${x.p.name} (${levelL(x.k.level).toLowerCase()}, ${proofLine(x.proof).toLowerCase()})`).join('; ')}.`), links: l.slice(0, 3).map(x => ({ label: x.p.name, run: () => c.act.go('profil', x.p.id) })) };
}

function endorse(text: string, t: string, c: VCtx): VReply | null {
  if (!/(recommande|endorse)/.test(t)) return null;
  const { s, act, confirm } = c;
  const who = personIn(c, t);
  if (!who) return { text: L('Qui veux-tu recommander, et sur quelle compétence ? Par exemple : « Recommande Hugo en SQL : il a écrit seul les requêtes du tableau d’adoption ».', 'Who would you like to endorse, and for which skill? For example: "Endorse Hugo for SQL: he wrote the adoption dashboard queries on his own".') };
  if (!s.talent.cfg.endorse) return { text: L('Les recommandations sont désactivées chez Orféo.', 'Endorsements are turned off at Orféo.') };
  const me = meId(c);
  const isMgr = who.managerId === me;
  if (!s.talent.cfg.colleagues && !isMgr) return { text: L('Chez Orféo, seul le manager peut recommander une compétence.', 'At Orféo, only the manager can endorse a skill.') };
  const fn = firstName(who.name);
  const list = skillsOf(s, who.id).map(k => k.name);
  const sk = skillIn(t.replace(norm(who.name), '').replace(norm(fn), ''), text, list);
  const k = sk && list.find(x => sameSkill(x, sk));
  if (!k) return { text: L(`Sur quelle compétence de ${fn} ? Son profil affiche : ${list.join(', ') || 'aucune compétence pour l’instant'}.`, `Which of ${fn}’s skills? The profile shows: ${list.join(', ') || 'no skills yet'}.`) };
  const cm = text.match(/[:«"]\s*(.+?)\s*[»"]?\s*$/);
  const comment = cm ? cap(cm[1].replace(/[.!]+$/, '')) + '.' : undefined;
  confirm(L('Recommander une compétence', 'Endorse a skill'), [[L('Pour', 'For'), who.name], [L('Compétence', 'Skill'), k], ...(comment ? [[L('Commentaire', 'Comment'), comment]] as [string, string][] : []), [L('Visible', 'Visible'), L('Sur son profil public', 'On the public profile')]], () => {
    act.endorse({ who: who.id, skill: k, from: me, comment, mgr: isMgr });
    return L(`Recommandation publiée sur le profil de ${fn}, en ${k}.`, `${fn} is endorsed for ${k}.`);
  }, L('Recommander', 'Endorse'));
  return { text: L(`Je prépare ta recommandation de ${fn} en ${k}${isMgr ? ', en tant que manager' : ''}.${comment ? '' : ' Ajoute un exemple concret après deux-points, c’est ce qui la rend crédible.'} Tu confirmes ?`, `Here is your endorsement of ${fn} for ${k}${isMgr ? ', as their manager' : ''}.${comment ? '' : ' Add a concrete example after a colon: that is what makes it credible.'} Confirm?`) };
}

function mySkills(text: string, t: string, c: VCtx): VReply | null {
  const { s, act, confirm } = c;
  const me = meId(c);
  const mine = skillsOf(s, me);
  // Suggestions d'Orla
  if (/(suggere|propose|suggest|recommend|quelles competences (devrais|pourrais)|what skills should)/.test(t) && /(competence|skill)/.test(t)) {
    const sug = suggestFor(s, me);
    if (!sug.length) return { text: L('Ton profil couvre déjà les compétences attendues pour ton poste.', 'Your profile already covers the skills expected for your job.') };
    confirm(L('Ajouter des compétences', 'Add skills'), sug.map(x => [x.name, `${levelL(x.level)} · ${x.why}`] as [string, string]), () => { act.setSkills(me, [...mine, ...sug.map(x => ({ name: x.name, level: x.level, added: s.today, src: 'orla' as const }))]); act.go('profil'); return L(`${sug.length} compétences ajoutées. Tu peux ajuster les niveaux sur ton profil.`, `${sug.length} skills added. You can adjust the levels on your profile.`); }, L('Tout ajouter', 'Add all'));
    return { text: L(`D’après ton poste${me === 'journeh' ? ' et ton CV' : ''}, je te propose : ${andJ(sug.map(x => `${x.name} (${levelL(x.level).toLowerCase()})`))}. Je les ajoute ?`, `Based on your job${me === 'journeh' ? ' and your CV' : ''}, I suggest: ${andJ(sug.map(x => `${x.name} (${levelL(x.level).toLowerCase()})`))}. Shall I add them?`) };
  }
  // « Ajoute mes compétences à mon profil » (profil vide) : même proposition
  if (!mine.length && /(ajoute|complete|remplis|add|fill).{0,20}(mes|my) (competences|skills)/.test(t)) return mySkills('suggere des competences', 'suggere des competences', c);
  const lvl = levelIn(t);
  const remove = /(retire|enleve|supprime|remove|delete)/.test(t);
  const add = /(ajoute|rajoute|mets|add|je suis|i am|i'm|passe|niveau|level)/.test(t);
  if ((add || remove || lvl) && /(competence|skill|je suis|i am|i'm|niveau|level)/.test(t)) {
    let name = skillIn(t, text, mine.map(k => k.name));
    if (!name) {
      const m = text.match(/(?:ajoute|rajoute|mets|add|retire|enl[èe]ve|supprime|remove)\s+(?:la compétence\s+|the skill\s+)?(.+?)(?:\s+(?:niveau|level|en|au niveau|as)\s+\w+)?\s*(?:à|a|dans|de|to|from|on)\s+(?:mes|my|mon|ton)\s+(?:comp[ée]tences|skills|profil|profile)/i)
        ?? text.match(/(?:je suis|i am|i'?m)\s+(?:expert|experte|avancée?|débutante?|advanced|beginner)\s+(?:en|in|on)\s+(.+?)\s*\.?$/i)
        ?? text.match(/(?:ajoute|add)\s+(.+?)\s+(?:niveau|level)\s+\w+/i);
      name = m?.[1] ? cap(m[1].trim()) : undefined;
    }
    if (!name) return { text: L(`Quelle compétence ? Par exemple : « Ajoute SQL niveau avancé à mes compétences ». Ton profil affiche : ${mine.map(k => `${k.name} (${levelL(k.level).toLowerCase()})`).join(', ') || 'aucune compétence'}.`, `Which skill? For example: "Add SQL at advanced level to my skills". Your profile shows: ${mine.map(k => `${k.name} (${levelL(k.level).toLowerCase()})`).join(', ') || 'no skills'}.`) };
    const ex = mine.find(k => sameSkill(k.name, name!));
    if (remove) { if (!ex) return { text: L(`${name} n’est pas sur ton profil.`, `${name} is not on your profile.`) }; act.removeSkill(me, ex.name); act.go('profil'); return { text: L(`${ex.name} est retirée de ton profil, avec ses recommandations.`, `${ex.name} is removed from your profile, with its endorsements.`) }; }
    const level = lvl ?? ex?.level ?? 2;
    act.setSkill(me, ex?.name ?? name, level);
    act.go('profil');
    const test = toAdd(s, me).find(x => sameSkill(x.skill, name!));
    return { text: L(`${ex ? `${ex.name} passe au niveau ${levelL(level).toLowerCase()}` : `${name} ajoutée à ton profil, niveau ${levelL(level).toLowerCase()}`}${test ? `, validée par ton test « ${test.title} »` : ''}. ${lvl ? '' : 'Dis « niveau expert » ou « niveau débutant » pour changer. '}Tes collègues peuvent maintenant la recommander.`, `${ex ? `${ex.name} is now at ${levelL(level).toLowerCase()} level` : `${name} added to your profile at ${levelL(level).toLowerCase()} level`}${test ? `, backed by your "${test.title}" test` : ''}. ${lvl ? '' : 'Say "expert level" or "beginner level" to change it. '}Your colleagues can now endorse it.`) };
  }
  // « Quelles sont mes compétences ? » ou celles d'un collègue
  if (/(quelles?|mes|liste|what|my|show).{0,25}(competences|skills)/.test(t)) {
    const who = personIn(c, t);
    const id = who?.id ?? me;
    const l = skillsOf(s, id).map(k => ({ k, p: proofOf(s, id, k.name) })).sort((a, b) => weight(b.k, b.p) - weight(a.k, a.p));
    act.go('profil', who ? id : undefined);
    if (!l.length) return { text: who ? L(`${firstName(who.name)} n’a pas encore renseigné ses compétences.`, `${firstName(who.name)} hasn’t added skills yet.`) : L('Ton profil n’a pas encore de compétences. Dis « suggère-moi des compétences » et je te propose celles de ton poste.', 'Your profile has no skills yet. Say "suggest skills" and I’ll propose those of your job.') };
    return { text: `${who ? firstName(who.name) + L(' : ', ': ') : ''}${l.map(({ k, p }) => `${k.name} (${levelL(k.level).toLowerCase()}${p.endorse.length || p.test ? ', ' + proofLine(p).toLowerCase() : ''})`).join(' ; ')}.` };
  }
  return null;
}
