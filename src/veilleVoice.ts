// Commandes vocales des fonctionnalités issues de la veille : calibration, relances, vivier, contrôle de paie, priorités.
import type { VCtx, VReply } from './v15Voice';
import { orgPeople } from './OrgChart';
import { calibrate } from './pages/Calibration';
import { staleApprovals, thinJobs, pipelineOf } from './proactive';
import { PAY_CHECKS } from './pages/SettingsMore';
import { suggestGoal, rootGoal } from './objectives';
import { personById } from './data';
import { norm } from './util';
import { LANG } from './i18n';
import { openOneOnOne, oneOnOnePrep, planRows } from './veille5';
import { modeFor } from './todoMust';
import { ROLE_PERSON } from './store';
import { toggleFullscreen } from './fullscreen';
import { allOffers, openShare, careersCfg, brandName } from './careers';
import { parseRecurring, addRecurring, recAnswer, recOf, openRehearsal, rtwRows, lawPending } from './veille6';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
const pl = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`;

function calibration(t: string, c: VCtx): VReply | null {
  if (!/calibr/.test(t)) return null;
  const { s, act, confirm } = c;
  if (!['hrbp', 'drh'].includes(s.role)) return null;
  const P = (id: string) => orgPeople(s).find(p => p.id === id);
  const { global, mgrs, props } = calibrate(s.forms, P, s.hipo);
  act.go('scope', 'forms');
  const mgr = mgrs.map(m => P(m.m)).find(p => p && new RegExp(`\\b${norm(p.name.split(' ')[0])}\\b`).test(t));
  const pick = mgr ? props.filter(p => P(p.f.person)?.managerId === mgr.id) : props;
  const severe = mgrs.filter(m => m.tone === 'severe').map(m => P(m.m)?.name).filter(Boolean);
  const generous = mgrs.filter(m => m.tone === 'genereux').map(m => P(m.m)?.name).filter(Boolean);
  if (/ajust|applique|corrige/.test(t) && pick.length) {
    confirm(L(`Ajuster ${pl(pick.length, 'note')}`, `Adjust ${pick.length} rating${pick.length > 1 ? 's' : ''}`), pick.map(p => [P(p.f.person)?.name ?? '', `${p.f.mgrPerf} → ${p.to}`] as [string, string]), () => {
      pick.forEach(p => act.updateForm(p.f.id, { mgrPerf: p.to }));
      return L(`${pl(pick.length, 'note')} ajustée${pick.length > 1 ? 's' : ''}, la note d’origine reste dans l’historique.`, `${pick.length} rating${pick.length > 1 ? 's' : ''} adjusted, the original stays in the history.`);
    }, L('Ajuster', 'Adjust'));
    return { text: L(`Voici les ${pl(pick.length, 'ajustement')} que je propose${mgr ? ` pour l’équipe de ${mgr.name}` : ''}. Tu confirmes ?`, `Here are the ${pick.length} adjustment${pick.length > 1 ? 's' : ''} I suggest${mgr ? ` for ${mgr.name}'s team` : ''}. Shall I go ahead?`) };
  }
  return { text: L(
    `Moyenne du périmètre : ${global.toFixed(1)}/5 sur ${pl(mgrs.length, 'manager')}.${severe.length ? ` Plus sévère${severe.length > 1 ? 's' : ''} : ${severe.join(', ')}.` : ''}${generous.length ? ` Plus généreux : ${generous.join(', ')}.` : ''} Je propose ${pl(props.length, 'ajustement')}, à valider dans la calibration ou en me disant « ajuste les notes de l’équipe de ${severe[0]?.split(' ')[0] ?? 'Marc'} ».`,
    `Scope average: ${global.toFixed(1)}/5 across ${mgrs.length} managers.${severe.length ? ` Stricter: ${severe.join(', ')}.` : ''}${generous.length ? ` More generous: ${generous.join(', ')}.` : ''} I suggest ${props.length} adjustments, to approve in the calibration or by saying "adjust the ratings of ${severe[0]?.split(' ')[0] ?? 'Marc'}'s team".`) };
}

function stale(t: string, c: VCtx): VReply | null {
  if (!/(validation|approbation)s?.{0,40}(bloque|attente|traine|retard|en souffrance)|relance.{0,25}(validation|approbat)/.test(t)) return null;
  const { s, act, confirm } = c;
  if (!['hrbp', 'drh', 'rh'].includes(s.role)) return null;
  const l = staleApprovals(s);
  if (!s.config.staleApprovals?.on) return { text: L('La relance des validations bloquées est désactivée. Tu peux l’activer dans Administration, Flux de validation.', 'Stuck approval reminders are off. You can turn them on in Admin, Approval flows.') };
  if (!l.length) return { text: L(`Aucune validation en attente depuis plus de ${s.config.staleApprovals.days} jours.`, `No approval pending for more than ${s.config.staleApprovals.days} days.`) };
  act.go('accueil');
  confirm(L(`Relancer ${pl(l.length, 'validation')}`, `Chase ${l.length} approval${l.length > 1 ? 's' : ''}`), l.map(x => [x.label, L(`${personById(x.approver)?.name ?? x.approver}, ${x.days} jours`, `${personById(x.approver)?.name ?? x.approver}, ${x.days} days`)] as [string, string]), () => {
    l.forEach(x => act.setGuard('relance-' + x.id, true));
    return L(`${pl(l.length, 'relance')} envoyée${l.length > 1 ? 's' : ''} par mail et dans Slack.`, `${l.length} reminder${l.length > 1 ? 's' : ''} sent by email and Slack.`);
  }, L('Relancer', 'Chase'));
  return { text: L(`${pl(l.length, 'validation')} attend${l.length > 1 ? 'ent' : ''} depuis plus de ${s.config.staleApprovals.days} jours, la plus ancienne depuis ${l[0].days} jours. Je relance les approbateurs ?`, `${l.length} approval${l.length > 1 ? 's have' : ' has'} been pending for more than ${s.config.staleApprovals.days} days, the oldest for ${l[0].days} days. Shall I chase the approvers?`) };
}

function pool(t: string, c: VCtx): VReply | null {
  if (!/vivier|pipeline.{0,25}(maigre|faible|vide)|manque de candidat|pas assez de candidat/.test(t)) return null;
  const { s, act } = c;
  if (!['recruteur', 'rh'].includes(s.role)) return null;
  const l = thinJobs(s, s.role === 'recruteur' ? 'lucie' : undefined);
  if (!l.length) return { text: L('Toutes tes offres ont un vivier suffisant.', 'All your jobs have a healthy pipeline.') };
  const j = l[0]; const h = pipelineOf(s, j);
  act.go('recrutement', j.id);
  return { text: L(`${j.title} : en ligne depuis ${h.days} jours avec ${pl(h.qualified.length, 'candidat qualifié')}. J’ai préparé 4 profils, dont une mobilité interne, et un message d’approche. Tu veux que je les envoie ?`, `${j.title}: live for ${h.days} days with ${h.qualified.length} qualified candidate${h.qualified.length > 1 ? 's' : ''}. I prepared 4 profiles, including an internal move, and an outreach message. Shall I send them?`) };
}

function payroll(t: string, c: VCtx): VReply | null {
  if (!/(controle|verifi|anomalie).{0,30}paie|paie.{0,30}(controle|anomalie|verifi)/.test(t)) return null;
  const { s, act } = c;
  if (!['rh', 'drh'].includes(s.role)) return null;
  act.go('parametrage', 'integrations/liste');
  if (!s.config.payrollExport.precheck?.on) return { text: L('Le contrôle avant envoi est désactivé sur l’export paie France. Tu peux l’activer dans l’étape Options du flux.', 'The pre-send check is off on the France payroll export. You can turn it on in the flow’s Options step.') };
  return { text: L(`Avant l’envoi du ${s.config.payrollExport.day}, j’ai relevé ${PAY_CHECKS.length} points : ${PAY_CHECKS.map(x => `${x.who}, ${x.what.charAt(0).toLowerCase() + x.what.slice(1)}`).join(' ; ')}. Ouvre le flux pour corriger en un clic.`, `Before the run on the ${s.config.payrollExport.day}th, I found ${PAY_CHECKS.length} issues: unconfirmed bank details for Leïla Karimi, Hugo Martin above his band, and Sami Benali’s bonus not prorated. Open the flow to fix them in one click.`) };
}

function priorities(t: string, c: VCtx): VReply | null {
  if (!/priorites? (de l.?annee|d.?orfeo|de l.?entreprise)|objectifs?.{0,20}(relie|aligne|rattache)/.test(t)) return null;
  const { s, act } = c;
  if (!s.config.objLink?.on) return null;
  const goals = s.config.objLink.goals;
  const all = Object.entries(s.objectives).flatMap(([pid, l]) => l.filter(o => o.active).map(o => ({ pid, o })));
  if (/relie|rattache|aligne/.test(t) && ['manager', 'hrbp', 'drh'].includes(s.role)) {
    const l = all.filter(x => !x.o.parent && suggestGoal(x.o.title));
    l.forEach(x => act.updateObj(x.pid, x.o.id, { parent: suggestGoal(x.o.title) }));
    return { text: L(`${pl(l.length, 'objectif')} relié${l.length > 1 ? 's' : ''} à une priorité d’Orféo d’après leur intitulé. Chaque manager peut corriger depuis l’objectif.`, `${l.length} goal${l.length > 1 ? 's' : ''} linked to an Orféo priority from their title. Each manager can correct it from the goal.`) };
  }
  if (s.role === 'ceo') act.go('reporting');
  const parts = goals.map(g => { const l = all.filter(x => rootGoal(x.o.parent, s.teamObjs) === g.id); const p = l.length ? Math.round(l.reduce((a, x) => a + x.o.progress, 0) / l.length) : 0; return `${g.title} : ${p} %`; });
  return { text: L(`Avancement moyen des objectifs reliés à chaque priorité : ${parts.join(' ; ')}.`, `Average progress of goals linked to each priority: ${parts.join('; ')}.`) };
}


// Idées du 5 décembre : 1:1, brouillon de revue, plan d'effectifs, MCP.
function oneOnOne(t: string, c: VCtx): VReply | null {
  if (!/(1 ?: ?1|one ?to ?one|one-on-one|tete a tete|point individuel)/.test(t)) return null;
  const { s } = c;
  if (!s.config.oneOnOne?.on) return { text: L('La préparation des 1:1 est désactivée. L’Admin HRIS peut l’activer dans Formulaires et performance.', '1:1 preparation is off. The HRIS admin can turn it on in Forms and performance.') };
  const team = orgPeople(s).filter(p => p.managerId === 'marc');
  const who = s.role === 'manager' ? team.find(p => new RegExp(`\\b${norm(p.name.split(' ')[0])}\\b`).test(t)) ?? team.find(p => p.id === 'lea') : undefined;
  if (s.role !== 'manager') { openOneOnOne(({ collab: 'louis' } as Record<string, string>)[s.role] ?? 'louis'); return { text: L('J’ouvre la préparation de ton point : note les sujets que tu veux aborder, ton manager les verra avant.', 'Opening your 1:1 prep: note the topics you want to raise, your manager will see them beforehand.') }; }
  if (!who) return null;
  const p = oneOnOnePrep(s, who.id);
  setTimeout(() => openOneOnOne(who.id), 50);
  return { text: L(`Voici ton 1:1 avec ${who.name.split(' ')[0]} : ${p.items.slice(0, 3).map(i => i.val ? `${i.text} (${i.val})` : i.text).join(' ; ')}. Je te propose de commencer par : ${p.questions[0]}`, `Here is your 1:1 with ${who.name.split(' ')[0]}: ${p.items.slice(0, 3).map(i => i.val ? `${i.text} (${i.val})` : i.text).join('; ')}. I suggest starting with: ${p.questions[0]}`) };
}

function workforce(t: string, c: VCtx): VReply | null {
  if (!/plan d.effectifs?|workforce plan|headcount plan|plan de recrutement 20|combien (de personnes|de recrutements).{0,30}(2027|annee prochaine)|scenarios? de (croissance|recrutement)/.test(t)) return null;
  const { s, act } = c;
  if (!['drh', 'ceo', 'hrbp', 'rh'].includes(s.role)) return null;
  if (!s.config.workforcePlan?.on) return { text: L('Le plan d’effectifs est désactivé dans l’administration.', 'Workforce planning is off in the admin.') };
  const g = /prudent/.test(t) ? 4 : /ambitieu/.test(t) ? 15 : 9;
  const rows = planRows(s, g, {}, s.role === 'hrbp' ? ['Produit', 'Tech'] : undefined);
  const hires = rows.reduce((a, r) => a + r.hires, 0), exits = rows.reduce((a, r) => a + r.exits, 0), full = rows.reduce((a, r) => a + r.full, 0);
  act.go('plan');
  const k = (n: number) => (n / 1e6).toFixed(1).replace('.', LANG === 'en' ? '.' : ',');
  return { text: L(`Avec une croissance de ${g} %, il faut ${hires} recrutements en 2027, dont ${exits} pour remplacer les départs attendus, soit ${k(full)} M€ de masse salariale en plus en année pleine. Je t’ouvre le plan pour comparer les scénarios.`, `With ${g}% growth, you need ${hires} hires in 2027, ${exits} of them to replace expected leavers, i.e. €${k(full)}M of extra payroll on a full-year basis. Opening the plan so you can compare scenarios.`) };
}

function mcp(t: string, c: VCtx): VReply | null {
  if (!/\bmcp\b|chatgpt|copilot|(orla|vela) dans claude|depuis claude/.test(t)) return null;
  const { s, act } = c;
  if (!['rh', 'drh'].includes(s.role)) return { text: L('Orla est disponible dans les assistants IA autorisés par ton entreprise, avec tes droits habituels. Demande à ton Admin HRIS si tu ne la vois pas.', 'Orla is available in the AI assistants your company allows, with your usual rights. Ask your HRIS admin if you cannot see it.') };
  act.go('parametrage', 'integrations/mcp');
  return { text: L(`Le serveur MCP est ${s.config.mcp?.on ? 'actif' : 'désactivé'}. Je t’ouvre la page pour choisir les assistants autorisés et tester une question.`, `The MCP server is ${s.config.mcp?.on ? 'on' : 'off'}. Opening the page so you can pick the allowed assistants and test a question.`) };
}


// ----- Veille du 6 décembre -----
function recurring(t: string, c: VCtx): VReply | null {
  const { s, act } = c;
  if (!s.config.recurring?.on) return null;
  if (/(mes )?questions? recurrentes?|recurring questions?/.test(t) && !/^(chaque|tous|toutes|every)/.test(t)) {
    act.go('rendezvous');
    const l = recOf(s).filter(x => x.active);
    return { text: L(`Tu as ${pl(l.length, 'question récurrente')} active${l.length > 1 ? 's' : ''}. Je t’ouvre la liste.`, `You have ${l.length} active recurring question${l.length > 1 ? 's' : ''}. Opening the list.`) };
  }
  const r = parseRecurring(t);
  if (!r || r.q.length < 6) return null;
  addRecurring(s, act, r.q, r.freq);
  const when = r.freq === 'vendredi' ? L('chaque vendredi à 16 h', 'every Friday at 4 pm') : r.freq === 'mois' ? L('le 1er de chaque mois', 'on the 1st of each month') : L('chaque lundi à 8 h', 'every Monday at 8 am');
  return { text: L(`C’est noté. Je te l’envoie ${when}, dans Orla et par mail. Aperçu : ${recAnswer(s, r.q)}`, `Noted. I will send it ${when}, in Orla and by email. Preview: ${recAnswer(s, r.q)}`), links: [{ label: L('Mes questions récurrentes', 'My recurring questions'), run: () => act.go('rendezvous') }] };
}

function rehearsal(t: string, c: VCtx): VReply | null {
  if (!/(entraine|entrainer|repete|repeter|repetition|rehearse|practi[cs]e).{0,60}(entretien|annonce|annoncer|refus|feedback|conversation|avec)/.test(t)) return null;
  const { s } = c;
  if (!s.config.rehearsal?.on || s.role !== 'manager') return null;
  const p = orgPeople(s).filter(x => x.managerId === 'marc').find(x => new RegExp(`\\b${norm(x.name.split(' ')[0])}\\b`).test(t)) ?? orgPeople(s).find(x => x.id === 'hugo');
  if (!p) return null;
  openRehearsal(p.id);
  return { text: L(`Je joue ${p.name.split(' ')[0]} à partir de son dossier. Choisis la situation, puis commence par annoncer le sujet.`, `I will play ${p.name.split(' ')[0]} from their file. Pick the situation, then start by stating the topic.`) };
}

function rightToWork(t: string, c: VCtx): VReply | null {
  if (!/titres? de sejour|right to work|droit au travail|residence permit|visa/.test(t)) return null;
  const { s, act } = c;
  if (!s.config.rightToWork?.on || !['rh', 'hrbp', 'drh'].includes(s.role)) return null;
  act.go('sejour');
  const due = rtwRows(s).filter(r => r.tone !== 'good');
  if (!due.length) return { text: L('Tous les titres de séjour et droits au travail sont en règle.', 'All residence permits and right to work checks are valid.') };
  return { text: L(`${pl(due.length, 'dossier')} à suivre : ${due.map(r => `${personById(r.pid)?.name ?? orgPeople(s).find(p => p.id === r.pid)?.name ?? r.pid}${r.exp ? `, expire dans ${r.left} jours` : ', pièce à déposer'}`).join(' ; ')}. Je peux relancer depuis la liste.`, `${due.length} file${due.length > 1 ? 's' : ''} to follow up: ${due.map(r => `${personById(r.pid)?.name ?? orgPeople(s).find(p => p.id === r.pid)?.name ?? r.pid}${r.exp ? `, expires in ${r.left} days` : ', document to upload'}`).join('; ')}. I can send reminders from the list.`) };
}

function legal(t: string, c: VCtx): VReply | null {
  if (!/(loi|legislation|legal|law).{0,40}(change|chang|nouveau|nouvelle|veille)|chang.{0,30}\b(loi|law|legislation)\b|veille legale|legal watch|changements? (de la )?loi/.test(t)) return null;
  const { s, act } = c;
  if (!s.config.legalWatch?.on || !['rh', 'drh'].includes(s.role)) return null;
  act.go('parametrage', 'politiques/veille');
  const l = lawPending(s);
  if (!l.length) return { text: L('Ton paramétrage est à jour des derniers changements de loi suivis.', 'Your setup is up to date with the latest tracked law changes.') };
  return { text: L(`${pl(l.length, 'changement')} de loi à régler : ${l.map(x => x.title).join(' ; ')}. Je t’ouvre la proposition d’alignement.`, `${l.length} law change${l.length > 1 ? 's' : ''} to adjust: ${l.map(x => x.title).join('; ')}. Opening the proposal.`) };
}

function mustOnly(t: string, c: VCtx): VReply | null {
  if (!/(n.affiche|affiche|montre|garde).{0,30}(que|seulement|uniquement).{0,25}obligatoire|(only|just).{0,20}mandatory|(masque|cache).{0,30}(suggestion|facultati)|(affiche|montre).{0,10}tout.{0,20}(a faire|pour toi)|show (me )?(all|everything)/.test(t)) return null;
  const { s, act } = c;
  const m = modeFor(s);
  if (m === 'tout') return { text: L('Ton entreprise affiche toutes les actions dans « Pour toi ». L’Admin HRIS peut changer ce réglage dans Actions RH.', 'Your company shows every action under “For you”. The HRIS admin can change this in HR actions.') };
  if (m === 'obligatoire') return { text: L('Seules les actions obligatoires sont affichées, selon le réglage de ton entreprise.', 'Only mandatory actions are shown, as set by your company.') };
  const on = !/(affiche|montre).{0,10}tout|show (me )?(all|everything)/.test(t);
  act.setPub('todo:' + ROLE_PERSON[s.role], { mustOnly: on });
  act.go('accueil');
  return { text: on ? L('C’est fait : dans « À faire », je n’affiche plus que l’obligatoire, comme les formations avec leur échéance. Les suggestions restent à un toucher.', 'Done: your to-do list now shows only mandatory items, such as training with its deadline. Suggestions are one tap away.') : L('C’est fait : toutes les actions sont de nouveau affichées.', 'Done: all actions are shown again.') };
}

export function veilleVoice(t: string, c: VCtx): VReply | null {
  return calibration(t, c) ?? stale(t, c) ?? pool(t, c) ?? payroll(t, c) ?? priorities(t, c) ?? oneOnOne(t, c) ?? workforce(t, c) ?? mcp(t, c) ?? recurring(t, c) ?? rehearsal(t, c) ?? rightToWork(t, c) ?? legal(t, c) ?? mustOnly(t, c) ?? fullscreen(t, c) ?? careers(t, c);
}

/** Espace carrière : ouvrir le site d'une marque, partager une offre (6 déc. 2026). */
function careers(t: string, c: VCtx): VReply | null {
  const { s, act } = c;
  if (/(partag|share|envoie).{0,30}(offre|job|poste)/.test(t)) {
    const hits = (x: string) => { const w = norm(x).split(/[^a-z]+/).filter(y => y.length > 3); return { n: w.filter(y => t.includes(y)).length, all: w.length }; };
    const o = allOffers(s).map(x => { const a = hits(x.title[0]), b = hits(x.title[1]); const h = a.n >= b.n ? a : b; return { x, n: h.n, ok: h.n >= Math.min(2, h.all) && h.n > 0 }; })
      .filter(y => y.ok).sort((a, b) => b.n - a.n)[0]?.x;
    if (!o) return null;
    openShare(o.id);
    return { text: L(`Voici l’offre ${o.title[0]} : copie le lien ou donne-moi l’adresse mail de la personne.`, `Here is the ${o.title[1]} job: copy the link or give me the person’s email address.`) };
  }
  if (!/(site|espace|page) (de )?carriere|careers? (site|page)/.test(t)) return null;
  if (!careersCfg(s).on) return { text: L('L’espace carrière est désactivé. Tu peux l’activer dans Administration, Recrutement, Espace carrière.', 'The careers space is off. You can turn it on in Admin, Recruiting, Careers space.') };
  const brand = /tramo/.test(t) ? 'tramo' : 'orfeo';
  if (/(modifi|parametr|regl|admin|edit|change|configur)/.test(t) && ['rh', 'drh', 'recruteur'].includes(s.role)) { act.go('parametrage', 'recrutement/carriere'); return { text: L('Voici le réglage de l’espace carrière : contenus, filtres, carte et code d’intégration, par marque.', 'Here are the careers space settings: content, filters, map and embed code, per brand.') }; }
  act.go('carriere', brand);
  const n = allOffers(s, { publicOnly: true, brand }).length;
  return { text: L(`Voici le site carrière ${brandName(s, brand)}, tel que le voit un candidat : ${n} offres, avec les filtres et la candidature.`, `Here is the ${brandName(s, brand)} careers site as a candidate sees it: ${n} jobs, with filters and applying.`) };
}

/** « Plein écran » : bascule la maquette en plein écran pour présenter. */
function fullscreen(t: string, c: VCtx): VReply | null {
  if (!/(plein ecran|full ?screen|mode presentation|presentation mode)/.test(t)) return null;
  const quit = /(quitt|sort|exit|leave|ferme)/.test(t);
  toggleFullscreen().then(r => { if (!r.ok && r.msg) c.act.toast(r.msg); });
  return { text: quit ? L('Je quitte le plein écran.', 'Leaving full screen.') : L('Je passe en plein écran. Échap ou le même bouton en haut pour en sortir.', 'Switching to full screen. Press Escape or the same button at the top to leave.') };
}
