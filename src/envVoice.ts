// Environnements, journal d'audit et historique des champs, à la voix ou à l'écrit (FR et EN).
// « Rafraîchis la préprod », « Copie le paramétrage de préprod en prod », « Copie l'export paie en prod »,
// « Passe en préprod », « Qui a modifié la bande G9 ? », « Qu'a fait Orla cette semaine ? », « Montre les suppressions »,
// « Qu'est-ce qui a changé sur le profil de Sami ? ».
import type { VCtx, VReply } from './v15Voice';
import { LANG } from './i18n';
import { norm, fmtDate, addDays } from './util';
import { allEntries, tx, nameOf, fieldChanges, FIELD_L, ENV_L, EnvId } from './audit';
import { orgPeople } from './OrgChart';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);

function envOf(t: string): EnvId | null {
  if (/(pre.?prod|pre.?production|preproduction|staging)/.test(t)) return 'preprod';
  if (/(environnement de test|test environment|\bl.?env\w* de test|\ble test\b|\bthe test\b|\ben test\b|\bto test\b|\bsandbox\b|bac a sable|\brecette\b)/.test(t)) return 'test';
  if (/\b(prod|production)\b/.test(t)) return 'prod';
  return null;
}

export function envVoice(text: string, c: VCtx): VReply | null {
  const { s, act, confirm } = c;
  const t = norm(text);
  const admin = s.role === 'rh' || s.role === 'drh';
  // Changements de loi : traités par la veille légale (veille du 6 déc.).
  if (/\b(loi|lois|legislation|law|laws)\b/.test(t)) return null;

  // 1. Historique des champs d'un dossier
  if (/(profil|dossier|profile|\bfile\b|champ|field|fiche)/.test(t) && /(change|modifi|historique|history|ancienne valeur|previous value|valeur d.avant)/.test(t) && !/(parametr|setting|journal|audit)/.test(t)) {
    const p = orgPeople(s).find(x => new RegExp(`\\b${norm(x.name.split(' ')[0])}\\b`).test(t));
    if (p) {
      const rows = fieldChanges(s, p.id);
      act.go('profil', p.id);
      if (!rows.length) return { text: L(`Aucun champ du dossier de ${p.name} n’a changé récemment. J’ouvre son dossier.`, `No field in ${p.name}’s file has changed recently. I’m opening the file.`) };
      const top = rows.slice(0, 3).map(x => L(`${tx(FIELD_L[x.f])} le ${fmtDate(x.date)} (avant : ${tx(x.before)}, par ${nameOf(s, x.who)})`, `${tx(FIELD_L[x.f])} on ${fmtDate(x.date)} (before: ${tx(x.before)}, by ${nameOf(s, x.who)})`));
      return { text: L(`Sur le dossier de ${p.name} : ${top.join(' ; ')}. Dans le dossier ouvert, chaque champ modifié porte un repère, et le bouton Historique donne tout le détail.`, `On ${p.name}’s file: ${top.join('; ')}. In the open file, each changed field carries a marker, and the History button gives the full detail.`) };
    }
  }

  // 2. Journal d'audit
  const del = /(suppression|supprime|deletion|deleted|efface)/.test(t);
  const byOrla = /(qu.?a fait orla|what did orla|actions? d.?orla|orla.?s actions|fait par orla|done by orla|par l.?ia|by the ai)/.test(t);
  const who = text.match(/(?:qui a (?:modifié|modifie|changé|change|supprimé|supprime|créé|cree)|who (?:changed|modified|deleted|created|edited))\s+(?:le |la |les |l’|l'|the )?(.+?)\s*[?.!]*$/i);
  const isAudit = /\b(journal d.?audit|audit log|audit trail|journal des logs|logs?)\b/.test(t) || who || byOrla || (del && /(montre|affiche|show|liste|list)/.test(t));
  if (isAudit && !/(exporte toutes|export all)/.test(t)) {
    if (!admin) return { text: L('Le journal d’audit est réservé à l’Admin SIRH et à la DRH.', 'The audit log is for the HRIS admin and the HR director only.') };
    const q = who ? who[1].replace(/\b(salaire|salary|de|of|du)\b/gi, ' ').replace(/\s+/g, ' ').trim() : undefined;
    const f = { q: q && q.length > 1 ? q : undefined, kind: del ? 'delete' : undefined, via: byOrla ? 'orla' : undefined };
    act.auditFilter(f);
    act.go('parametrage', 'audit/journal');
    const week = addDays(s.today, -7);
    const qn = f.q ? norm(f.q) : '';
    const rows = allEntries(s).filter(e => (!f.kind || e.kind === f.kind) && (!byOrla || ((e.via === 'orla' || e.via === 'auto') && e.date >= week))
      && (!qn || qn.split(' ').every(w => norm(`${tx(e.object)} ${tx(e.module)} ${(e.changes ?? []).map(x => `${tx(x.field)} ${tx(x.before)} ${tx(x.after)}`).join(' ')}`).includes(w))));
    if (!rows.length) return { text: L('Rien dans le journal ne correspond. J’ai ouvert le journal pour que tu affines la recherche.', 'Nothing in the log matches. I opened the log so you can refine the search.') };
    const line = (e: typeof rows[number]) => L(`${tx(e.object)}, ${nameOf(s, e.who)}${e.via === 'orla' ? ' avec Orla' : ''}, le ${fmtDate(e.date)} à ${e.time}${e.changes?.[0] ? ` (avant : ${tx(e.changes[0].before)}, après : ${tx(e.changes[0].after)})` : ''}`, `${tx(e.object)}, ${nameOf(s, e.who)}${e.via === 'orla' ? ' with Orla' : ''}, on ${fmtDate(e.date)} at ${e.time}${e.changes?.[0] ? ` (before: ${tx(e.changes[0].before)}, after: ${tx(e.changes[0].after)})` : ''}`);
    if (who) return { text: L(`Dernière modification : ${line(rows[0])}.${rows.length > 1 ? ` ${rows.length - 1} autre${rows.length > 2 ? 's' : ''} ligne${rows.length > 2 ? 's' : ''} dans le journal.` : ''}`, `Last change: ${line(rows[0])}.${rows.length > 1 ? ` ${rows.length - 1} more entr${rows.length > 2 ? 'ies' : 'y'} in the log.` : ''}`) };
    const head = byOrla ? L(`Cette semaine, Orla a fait ${rows.length} action${rows.length > 1 ? 's' : ''}, toutes au journal :`, `This week Orla did ${rows.length} action${rows.length > 1 ? 's' : ''}, all logged:`) : del ? L(`${rows.length} suppression${rows.length > 1 ? 's' : ''} au journal, la plus récente d’abord :`, `${rows.length} deletion${rows.length > 1 ? 's' : ''} in the log, latest first:`) : L('Voici les dernières lignes du journal :', 'Here are the latest log entries:');
    return { text: `${head} ${rows.slice(0, 3).map(line).join(' ; ')}.` };
  }

  // 3. Environnements
  const env = envOf(t);
  const refresh = /(rafraichi|rafraichis|refresh|actualise|remets? a jour)/.test(t);
  const copy = /(copie|copier|copy|pousse|push|deploie|deploy|migre|migrate|mets? en prod|passe en prod|bascule en prod)/.test(t) && /\b(prod|production)\b/.test(t) && /(parametr|setting|config|preprod|pre.?prod|export|type|bande|band|circuit|flow|modele|template|champ|field|tout|all|changement|change)/.test(t);
  const sw = /(passe|bascule|ouvre|va |aller|switch|go to|go back|open|move to|travaille|reviens|retourne|back to)/.test(t) && (/(environnement|environment|\benv\b|preprod|pre.?prod)/.test(t) || (s.envs.current !== 'prod' && /\b(prod|production)\b/.test(t))) && !copy && !refresh;
  if (!refresh && !copy && !sw) return null;
  if (!env && !copy) return null;
  if (s.role !== 'rh') return { text: L('Seul l’Admin SIRH gère les environnements.', 'Only the HRIS admin manages environments.') };

  if (refresh && env && env !== 'prod') {
    const pend = s.envs.pending.length;
    act.go('parametrage', 'environnements/liste');
    confirm(L(`Rafraîchir ${env === 'preprod' ? 'la préproduction' : 'l’environnement de test'}`, `Refresh ${env === 'preprod' ? 'pre-production' : 'the test environment'}`), [
      [L('Source', 'Source'), env === 'preprod' ? L('Données et paramétrage de production du jour', 'Today’s production data and settings') : L('Paramétrage de production, 341 personnes fictives générées par Orla', 'Production settings, 341 fictitious people generated by Orla')],
      [L('Durée', 'Duration'), L('Environ 20 minutes, tu es prévenu à la fin', 'About 20 minutes, you are notified at the end')],
      ...(env === 'preprod' && pend ? [[L('Attention', 'Warning'), L(`${pend} changement${pend > 1 ? 's' : ''} pas encore copié${pend > 1 ? 's' : ''} en production sera${pend > 1 ? 'ont' : ''} perdu${pend > 1 ? 's' : ''}`, `${pend} change${pend > 1 ? 's' : ''} not yet copied to production will be lost`)] as [string, string]] : []),
    ], () => { act.envRefresh(env); return L('Rafraîchissement lancé. Je te préviens quand c’est prêt, et c’est inscrit au journal d’audit.', 'Refresh started. I’ll let you know when it is ready, and it is in the audit log.'); }, L('Rafraîchir', 'Refresh'));
    return { text: env === 'preprod' && pend ? L(`Avant de rafraîchir : ${pend} changement${pend > 1 ? 's' : ''} de préproduction n’${pend > 1 ? 'ont' : 'a'} pas été copié${pend > 1 ? 's' : ''} en production et ser${pend > 1 ? 'ont' : 'a'} perdu${pend > 1 ? 's' : ''}. Tu peux dire « Copie le paramétrage de préprod en prod » d’abord, ou valider.`, `Before refreshing: ${pend} pre-production change${pend > 1 ? 's have' : ' has'} not been copied to production and will be lost. You can say “Copy pre-production settings to production” first, or approve.`)
      : L('Je prépare le rafraîchissement. Il te reste à valider.', 'I’m preparing the refresh. You just need to approve.') };
  }

  if (copy) {
    const all = s.envs.pending;
    if (!all.length) { act.go('parametrage', 'environnements/copie'); return { text: L('Rien à copier : la préproduction et la production ont le même paramétrage.', 'Nothing to copy: pre-production and production have the same settings.') }; }
    const picked = all.filter(x => (x.keys ?? '').split(' ').some(k => k.length > 3 && new RegExp(`\\b${k}`).test(t)));
    const items = picked.length && !/(tout|all|everything|le parametrage de preprod|pre.?production settings|les changements|the changes)/.test(t) ? picked : all;
    act.go('parametrage', 'environnements/copie');
    const issues = items.filter(x => x.conflict);
    const rows: [string, string][] = items.map(x => { const o = x.conflict?.options.find(y => y.id === x.conflict!.dflt); return [tx(x.label), o ? tx(o.label) : L('Sans risque', 'No risk')]; });
    confirm(L(`Copier ${items.length} élément${items.length > 1 ? 's' : ''} de paramétrage en production`, `Copy ${items.length} setting${items.length > 1 ? 's' : ''} to production`), [...rows, [L('Sécurité', 'Safety'), L('Point de restauration avant la copie, tracé au journal', 'Restore point before the copy, logged')]], () => {
      act.envCopy(items.map(x => { const o = x.conflict?.options.find(y => y.id === x.conflict!.dflt); return { id: x.id, choice: x.conflict?.dflt, choiceL: o?.label }; }));
      const n = items.filter(x => x.conflict?.dflt !== 'skip' && x.conflict?.dflt !== 'prod').length;
      return L(`C’est fait : ${n} élément${n > 1 ? 's' : ''} copié${n > 1 ? 's' : ''} en production. Tu peux revenir en arrière depuis Administration, Environnements.`, `Done: ${n} setting${n > 1 ? 's' : ''} copied to production. You can roll back from Administration, Environments.`);
    }, L('Copier en production', 'Copy to production'));
    const det = issues.map(x => `${tx(x.label)} : ${tx(x.conflict!.text)} ${L('Je propose', 'I suggest')} « ${tx(x.conflict!.options.find(o => o.id === x.conflict!.dflt)!.label)} ».`);
    return { text: issues.length
      ? L(`J’ai analysé ${items.length} élément${items.length > 1 ? 's' : ''}. ${issues.length === items.length ? (items.length > 1 ? 'Tous sont à arbitrer.' : 'Il est à arbitrer.') : `${items.length - issues.length} sans risque, ${issues.length} à arbitrer.`} ${det.join(' ')} Pour un autre choix, ajuste-le dans l’écran ouvert ; sinon valide.`, `I checked ${items.length} setting${items.length > 1 ? 's' : ''}. ${issues.length === items.length ? (items.length > 1 ? 'All need a decision.' : 'It needs a decision.') : `${items.length - issues.length} with no risk, ${issues.length} to decide.`} ${det.join(' ')} For another choice, adjust it on the screen I opened; otherwise approve.`)
      : L(`J’ai analysé ${items.length} élément${items.length > 1 ? 's' : ''} : aucun conflit en production. Il te reste à valider.`, `I checked ${items.length} setting${items.length > 1 ? 's' : ''}: no conflict in production. You just need to approve.`) };
  }

  if (sw && env) {
    act.envOpen(env);
    return { text: env === 'prod' ? L('Tu es de retour en production.', 'You are back in production.') : L(`Tu travailles maintenant en ${tx(ENV_L[env]).toLowerCase()}. Le bandeau en haut le rappelle ; aucun mail réel ne part d’ici.`, `You are now working in ${tx(ENV_L[env]).toLowerCase()}. The banner at the top reminds you; no real email leaves from here.`) };
  }
  return null;
}
