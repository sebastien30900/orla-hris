// À la voix, pour l'Admin HRIS (et la DRH) : anonymiser un dossier candidat, régler et piloter la purge des anciens
// salariés (durée par pays, blocage d'une personne, qui sera purgé), régler les champs de la fiche d'entretien.
import { norm } from './util';
import { LANG, t as tx } from './i18n';
import { fmtDate } from './util';
import { personById, FOURCHETTE_FIELD } from './data';
import { ROLE_PERSON } from './store';
import type { VCtx, VReply } from './v15Voice';
import { CAND_ERASED, CAND_KEPT, COUNTRY_L, purgeDate, purgeDue, nextRun } from './privacy';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);

export function privacyVoice(text: string, c: VCtx): VReply | null {
  const { s, act, confirm } = c;
  if (s.role !== 'rh' && s.role !== 'drh') return null;
  const t = norm(text).replace(/[’']/g, ' ');
  const me = personById(ROLE_PERSON[s.role])?.name ?? 'Admin HRIS';

  // Fiche d'entretien : prétentions masquées ou remplacées par la fourchette.
  if (/(fiche d.? ?entretien|pretentions?|expectations|interview sheet)/.test(t) && /(masque|cache|retire|enleve|remplace|hide|remove|replace)/.test(t)) {
    const f = s.config.interviewFields;
    const target = /pretention|expectation/.test(t) ? 'pretentions' : /variable/.test(t) ? 'variable_actuel' : /remuneration actuelle|current pay/.test(t) ? 'remu_actuelle' : /employeur|employer/.test(t) ? 'employeur' : /objectif|goal/.test(t) ? 'objectif' : '';
    const fld = f.find(x => x.id === target);
    if (!fld) return { text: L('Quel champ de la fiche d’entretien ? Par exemple les prétentions ou le variable actuel.', 'Which field of the interview sheet? For example expectations or current variable pay.') };
    const swap = /(remplace|replace)/.test(t) && /(fourchette|range|aise)/.test(t) && target === 'pretentions';
    act.go('parametrage', 'recrutement/fiche');
    confirm(swap ? L('Remplacer les prétentions', 'Replace expectations') : L('Masquer un champ de la fiche d’entretien', 'Hide an interview sheet field'),
      [[L('Champ', 'Field'), fld.label], [L('Après', 'After'), swap ? L('« À l’aise avec la fourchette proposée » : oui, plutôt oui, non. La fourchette du grade est rappelée au recruteur.', '“Comfortable with the proposed range”: yes, rather yes, no. The grade range is shown to the recruiter.') : L('Le champ n’apparaît plus dans la fiche. Les réponses déjà saisies sont gardées.', 'The field no longer shows in the sheet. Answers already given are kept.')],
        [L('Benchmark', 'Benchmark'), target === 'pretentions' ? L('Il garde la rémunération actuelle et le variable.', 'It keeps current pay and variable.') : L('Inchangé', 'Unchanged')]],
      () => { act.setConfig({ interviewFields: swap ? f.flatMap(x => x.id === 'pretentions' ? [{ ...x, on: false }, ...(f.some(y => y.id === 'fourchette') ? [] : [FOURCHETTE_FIELD])] : [x]) : f.map(x => x.id === target ? { ...x, on: false } : x) }); return swap ? L('C’est fait : la fiche demande maintenant si le candidat est à l’aise avec la fourchette proposée.', 'Done: the sheet now asks whether the candidate is comfortable with the proposed range.') : L(`« ${fld.label} » est masqué dans la fiche d’entretien.`, `“${fld.label}” is hidden in the interview sheet.`); },
      L('Appliquer', 'Apply'));
    return { text: L('Voici le changement de la fiche d’entretien, tu confirmes ?', 'Here is the interview sheet change, confirm?') };
  }

  // Anonymiser un dossier candidat.
  if (/(anonymis|anonymiz|droit a l oubli|right to be forgotten)/.test(t) && !/(ancien|salarie|former|employee|purge)/.test(t)) {
    const hit = s.candidates.filter(x => !x.anon && x.name.split(' ').some(w => w.length > 2 && new RegExp(`\\b${norm(w)}\\b`).test(t)));
    const best = hit.filter(x => norm(x.name).split(' ').every(w => t.includes(w)));
    const list = best.length ? best : hit;
    if (!list.length) { act.go('parametrage', 'recrutement/anonymiser'); return { text: L('De quel candidat ? Donne-moi son nom, je retrouve son dossier.', 'Which candidate? Give me their name and I will find the file.') }; }
    if (list.length > 1) return { text: L(`J’ai trouvé ${list.length} dossiers : ${list.slice(0, 4).map(x => x.name).join(', ')}. Lequel ?`, `I found ${list.length} files: ${list.slice(0, 4).map(x => x.name).join(', ')}. Which one?`) };
    const cd = list[0];
    act.go('parametrage', 'recrutement/anonymiser');
    confirm(L(`Anonymiser le dossier de ${cd.name}`, `Anonymise ${cd.name}’s file`), [[L('Candidature', 'Application'), `${cd.current}, ${cd.source}, ${fmtDate(cd.appliedAt, { short: true })}`], [L('Effacé', 'Erased'), CAND_ERASED()], [L('Gardé', 'Kept'), CAND_KEPT()], [L('Attention', 'Warning'), L('Définitif : on ne pourra plus retrouver la personne.', 'Final: the person can no longer be identified.')]],
      () => { act.anonymizeCand(cd.id, me); return L(`Dossier anonymisé. ${cd.name} n’apparaît plus nulle part, sa candidature compte toujours dans les statistiques.`, `File anonymised. ${cd.name} no longer appears anywhere; the application still counts in statistics.`); }, L('Anonymiser', 'Anonymise'));
    return { text: L('Voici ce qui sera effacé et ce qui sera gardé. Tu confirmes ?', 'Here is what will be erased and what will be kept. Confirm?') };
  }

  // Purge des anciens salariés.
  if (/(purge|anciens? salaries|former employees?|conservation|retention)/.test(t)) {
    const cfg = s.config.purge;
    const country = /(royaume.uni|\buk\b|angleterre|united kingdom|britain)/.test(t) ? 'UK' as const : /(france|french)/.test(t) ? 'FR' as const : null;
    const yrs = t.match(/(\d{1,2})\s*(ans|years?)/);
    // Durée par pays
    if (yrs && country) {
      const n = Number(yrs[1]);
      act.go('parametrage', 'core/purge');
      const before = purgeDue(s.alumni, cfg, s.today).length; const after = purgeDue(s.alumni, { ...cfg, years: { ...cfg.years, [country]: n } }, s.today).length;
      confirm(L(`Conservation au ${country === 'UK' ? 'Royaume-Uni' : 'France'}`, `Retention in ${COUNTRY_L(country)}`), [[L('Avant', 'Before'), L(`${cfg.years[country]} ans après le départ`, `${cfg.years[country]} years after leaving`)], [L('Après', 'After'), L(`${n} ans après le départ`, `${n} years after leaving`)], [L('Prochain passage', 'Next run'), L(`${after} dossier${after > 1 ? 's' : ''} au lieu de ${before}`, `${after} file${after > 1 ? 's' : ''} instead of ${before}`)]],
        () => { act.setPurge({ years: { ...cfg.years, [country]: n } }); return L('Durée mise à jour.', 'Retention updated.'); }, L('Appliquer', 'Apply'));
      return { text: L('Voici l’effet sur la prochaine purge. Tu confirmes ?', 'Here is the effect on the next purge. Confirm?') };
    }
    // Bloquer ou débloquer une personne
    const who = s.alumni.find(a => !a.anon && a.name.split(' ').some(w => w.length > 2 && t.includes(norm(w))));
    if (who && /(bloque|suspend|empeche|block|hold)/.test(t) && !/(debloque|unblock|leve)/.test(t)) {
      const r0 = text.split(/[,:]/).slice(1).join(',').trim(); const reason = r0 ? r0.charAt(0).toUpperCase() + r0.slice(1) : L('Demande de l’Admin HRIS', 'Request from the HRIS admin');
      act.go('parametrage', 'core/purge');
      confirm(L(`Bloquer la purge de ${who.name}`, `Block the purge for ${who.name}`), [[L('Ancien salarié', 'Former employee'), `${who.uid} · ${who.job} · ${COUNTRY_L(who.country)}`], [L('Purge prévue', 'Planned purge'), fmtDate(purgeDate(who, cfg))], [L('Motif', 'Reason'), reason], [L('Effet', 'Effect'), L('Le dossier reste complet jusqu’au déblocage. Le blocage est tracé dans le journal d’audit.', 'The file stays complete until unblocked. The block is logged in the audit trail.')]],
        () => { act.blockPurge(who.id, reason, me); return L(`Purge bloquée pour ${who.name}.`, `Purge blocked for ${who.name}.`); }, L('Bloquer', 'Block'));
      return { text: L('Je prépare le blocage, tu confirmes ?', 'Block ready, confirm?') };
    }
    if (who && /(debloque|unblock|leve)/.test(t)) { act.blockPurge(who.id, null, me); act.go('parametrage', 'core/purge'); return { text: L(`Blocage levé : ${who.name} sera purgé à sa date normale.`, `Block lifted: ${who.name} will be purged on the normal date.`) }; }
    // Qui sera purgé ?
    const due = purgeDue(s.alumni, cfg, s.today);
    const blocked = s.alumni.filter(a => !a.anon && cfg.blocks[a.id]);
    act.go('parametrage', 'core/purge');
    return { text: L(`Au prochain passage, le ${fmtDate(nextRun(s.today))}, ${due.length ? `${due.length} dossier${due.length > 1 ? 's seront anonymisés' : ' sera anonymisé'} : ${due.map(a => `${a.name} (${COUNTRY_L(a.country)}, parti le ${fmtDate(a.left, { short: true })})`).join(', ')}` : 'aucun dossier ne sera anonymisé'}. Durées : ${cfg.years.FR} ans en France, ${cfg.years.UK} ans au Royaume-Uni.${blocked.length ? ` ${blocked.length} blocage${blocked.length > 1 ? 's' : ''} en cours : ${blocked.map(a => `${a.name}, ${cfg.blocks[a.id].reason.toLowerCase()}`).join(' ; ')}.` : ''}`,
      `At the next run on ${fmtDate(nextRun(s.today))}, ${due.length ? `${due.length} file${due.length > 1 ? 's' : ''} will be anonymised: ${due.map(a => `${a.name} (${COUNTRY_L(a.country)}, left on ${fmtDate(a.left, { short: true })})`).join(', ')}` : 'no file will be anonymised'}. Periods: ${cfg.years.FR} years in France, ${cfg.years.UK} years in the UK.${blocked.length ? ` ${blocked.length} block${blocked.length > 1 ? 's' : ''} in place: ${blocked.map(a => `${a.name}, ${tx(cfg.blocks[a.id].reason).toLowerCase()}`).join('; ')}.` : ''}`) };
  }
  return null;
}
