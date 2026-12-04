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

export function veilleVoice(t: string, c: VCtx): VReply | null {
  return calibration(t, c) ?? stale(t, c) ?? pool(t, c) ?? payroll(t, c) ?? priorities(t, c);
}
