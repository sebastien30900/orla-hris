// Revue de salaire et bonus à la voix, en français ou en anglais.
// Admin HRIS et DRH : préparer, paramétrer (compensation managers, budget, guidelines, bonus, colonnes), lancer par pays, suivre, clôturer.
// Compensation manager : « mets 4 % à Hugo », « 2 000 euros pour Sami », « bonus de Léa à 120 % », « propose une répartition », « soumets ma revue ».
// Executive review : « qu'est-ce qui sort des guidelines ? », « corrige l'écart femmes hommes », « valide la revue de Marc ».
import type { VCtx, VReply } from '../v15Voice';
import { ROLE_PERSON } from '../store';
import { LANG } from '../i18n';
import { norm, fmtDate } from '../util';
import { parseDates } from '../selfservice';
import { byId } from '../team';
import { CTRY, Ctry, CTRIES, CAMP_DEFAULTS, campName, fmt, pct, COLS, ColId, cmOf, perfLabel } from './model';
import { getComp, rowsIn, lineOf, budgetOf, sheetOf, routeOf, setEntry, launch, submitSheet, approveSheet, closeCycle, campOf, patchCfg, patchCountry, patchBonus, logComp, Line, editApplied } from './store';
import { population } from './model';
import { execAlerts } from './CompReview';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
const TOPIC = /(revue (de |des )?(salaire|remuneration|bonus|augmentation)s?|salary review|pay review|comp(ensation)? review|merit review|campagne (de |des )?(remuneration|salaire|revue|augmentation|bonus)|compensation managers?|comp managers?|executive review|enveloppe|guidelines?|\bbudget\b|augmentations?|\braises?\b|\bbonus\b|\bpromo(tion)?\b|ma revue|my review|ma feuille|worksheet|colonnes?|columns?|(lance|launch|ouvre|open|demarre|start)\b.*\b(france|royaume|uk|united kingdom|britain)\b)/;
const EN_M: [RegExp, string][] = [[/january/g, 'janvier'], [/february/g, 'fevrier'], [/march/g, 'mars'], [/april/g, 'avril'], [/\bmay\b/g, 'mai'], [/june/g, 'juin'], [/july/g, 'juillet'], [/august/g, 'aout'], [/september/g, 'septembre'], [/october/g, 'octobre'], [/november/g, 'novembre'], [/december/g, 'decembre']];
const WORDS: Record<string, number> = { un: 1, une: 1, one: 1, deux: 2, two: 2, trois: 3, three: 3, quatre: 4, four: 4, cinq: 5, five: 5, six: 6, sept: 7, seven: 7, huit: 8, eight: 8, neuf: 9, nine: 9, dix: 10, ten: 10 };
const ctryOf = (t: string): Ctry | null => (/(royaume|\buk\b|angleterre|britain|united kingdom|londres|london|anglais)/.test(t) ? 'UK' : /(france|\bfr\b|francais|french)/.test(t) ? 'FR' : null);
const nameOf = (id: string) => byId(id)?.name ?? id;
const first = (n: string) => n.split(' ')[0];
const CL = (k: Ctry) => (LANG === 'en' ? (k === 'UK' ? 'UK' : 'France') : CTRY[k].label);
const dn = (n: number) => (LANG === 'en' ? String(n) : String(n).replace('.', ','));

/** Nombre en tête d'une portion de phrase : « 3,5 », « 2 000 », « 2k », « quatre ». */
function numIn(t: string): { n: number; unit: '%' | 'cur' | null; rest: string } | null {
  const m = /(\d{1,3}(?:[  ]\d{3})+|\d+(?:[.,]\d+)?)\s*(k\b)?\s*(%|pour ?cents?|percent|pct|€|euros?|eur\b|£|livres?|pounds?|gbp)?/.exec(t);
  if (m) { let n = parseFloat(m[1].replace(/[  ]/g, '').replace(',', '.')); if (m[2]) n *= 1000; const u = m[3] ? (/%|pour|percent|pct/.test(m[3]) ? '%' : 'cur') : null; return { n, unit: u, rest: t.replace(m[0], ' ') }; }
  const w = t.split(/\s+/).find(x => WORDS[x] !== undefined);
  if (w) { const unit = /(pour ?cent|percent|%)/.test(t) ? '%' : /(euro|livre|pound)/.test(t) ? 'cur' : null; return { n: WORDS[w] + (/(et demi|and a half)/.test(t) ? 0.5 : 0), unit, rest: t }; }
  return null;
}

const STRONG = /(revue (de |des )?(salaire|remuneration|bonus)s?|salary review|pay review|compensation review|campagne (de |des )?(remuneration|salaire)|compensation managers?|executive review|guidelines?|enveloppe|ma revue|my review|ma feuille)/;
/** Demandes à traiter d'abord par le moteur local, même quand l'IA est disponible. */
export const isCompIntent = (text: string) => STRONG.test(norm(text)) && !/leila/.test(norm(text));

export function compVoice(text: string, c: VCtx): VReply | null {
  const { s, act, confirm } = c;
  if (s.today >= '2028-01-01' || s.role === 'journeh' || s.role === 'collab' || s.role === 'recruteur') return null;
  const t = norm(text).replace(/[’']/g, ' ');
  const cs = getComp();
  const me = ROLE_PERSON[s.role];
  const mine = rowsIn(s, cs, { cm: me, launchedOnly: true });
  // Pour un compensation manager, « mets 4 % à Hugo » ou « combien il me reste ? » suffisent.
  const mgrTopic = mine.length > 0 && !/(objectif|objective|progress|avancement|formation|conges|absence)/.test(t) && (
    (mine.some(r => new RegExp(`\\b${norm(first(r.name))}\\b`).test(t)) && (/\d|\b(un|une|deux|trois|quatre|cinq|six|one|two|three|four|five)\b/.test(t) || /(promo|promu|promouv|promote)/.test(t))) ||
    /(repartition|repartir|repartis|split|il me reste|me reste|left|enveloppe|ma revue|my review|soumets|submit)/.test(t));
  if ((!TOPIC.test(t) && !mgrTopic && s.page !== 'remu') || /leila/.test(t)) return null;
  if (/(revue annuelle|annual review|evaluation|entretien|formation|training|e.learning|absence|conges)/.test(t) && !/(revue de (salaire|remuneration)|salary review)/.test(t)) return null;
  const admin = s.role === 'rh' || s.role === 'drh';

  // ---------- Après la clôture : correction par les RH d'une entrée créée dans le dossier ----------
  if ((admin || s.role === 'hrbp') && Object.keys(cs.applied).length) {
    const who = population(s).filter(r => r.pid && cs.applied[r.id]).find(r => new RegExp(`\\b${norm(first(r.name))}\\b`).test(t));
    const nn = who ? numIn(t.replace(new RegExp(`\\b${norm(first(who.name))}\\b`), ' ')) : null;
    if (who && nn && /(augmentation|raise|salaire|salary|bonus|corrige|correct|passe|mets|change|set)/.test(t)) {
      const a = cs.applied[who.id];
      const isBonus = /bonus/.test(t) && a.bonus !== null;
      const to = isBonus ? a.to : nn.unit === '%' || nn.n < 30 ? Math.round(a.from * (1 + nn.n / 100)) : nn.n > a.from / 2 ? Math.round(nn.n) : Math.round(a.from + nn.n);
      const bonus = isBonus ? Math.round(nn.n < 300 && nn.unit === '%' ? (a.bonus ?? 0) * nn.n / 100 : nn.n) : a.bonus;
      const rows: [string, string][] = isBonus
        ? [[L(`Bonus ${a.bonusYear}`, `${a.bonusYear} bonus`), `${fmt(a.bonus ?? 0, a.cur)} → ${fmt(bonus ?? 0, a.cur)}`]]
        : [[L('Salaire', 'Salary'), `${fmt(a.from, a.cur)} → ${fmt(to, a.cur)} (${pct((to / a.from - 1) * 100)})`], [L('Avant correction', 'Before the change'), fmt(a.to, a.cur)], [L('Date d’effet', 'Effective date'), fmtDate(a.date)]];
      confirm(L(`Corriger la revue de salaire de ${first(who.name)}`, `Edit ${first(who.name)}’s salary review`), rows, () => {
        editApplied(who.id, isBonus ? { bonus } : { to }, nameOf(me), s.today, isBonus ? L(`bonus ${fmt(a.bonus ?? 0, a.cur)} vers ${fmt(bonus ?? 0, a.cur)}`, `bonus ${fmt(a.bonus ?? 0, a.cur)} to ${fmt(bonus ?? 0, a.cur)}`) : L(`salaire ${fmt(a.to, a.cur)} vers ${fmt(to, a.cur)}`, `salary ${fmt(a.to, a.cur)} to ${fmt(to, a.cur)}`));
        act.go('profil', who.id);
        return L(`Dossier de ${first(who.name)} mis à jour, la correction est tracée avec ton nom.`, `${first(who.name)}’s record is updated, the change is logged under your name.`);
      }, L('Corriger', 'Update'));
      return { text: L(`Je corrige l’entrée créée par la revue ${a.cycle} dans le dossier de ${first(who.name)}. Tu confirmes ?`, `I will update the entry the ${a.cycle} review created in ${first(who.name)}’s record. Confirm?`) };
    }
  }

  // ---------- Compensation manager ----------
  if (mine.length) {
    const lines = () => rowsIn(s, getComp(), { cm: me, launchedOnly: true }).map(r => lineOf(getComp(), r, s.today));
    const draft = sheetOf(cs, me, s.today).status === 'draft';
    const budgetTxt = () => { const ls = lines(); const b = budgetOf(getComp(), ls); const cur = ls[0].r.cur; return b.budgetOn ? L(`Il te reste ${fmt(b.merit - b.usedMerit, cur)} sur ${fmt(b.merit, cur)}, soit ${pct(b.base ? (b.merit - b.usedMerit) / b.base * 100 : 0)} de ta masse salariale.`, `You have ${fmt(b.merit - b.usedMerit, cur)} left out of ${fmt(b.merit, cur)}, ${pct(b.base ? (b.merit - b.usedMerit) / b.base * 100 : 0)} of your payroll.`) : L(`Pas de budget fixé : tu proposes ${fmt(b.usedMerit, cur)}, ${pct(b.avg)} en moyenne.`, `No budget set: you are proposing ${fmt(b.usedMerit, cur)}, ${pct(b.avg)} on average.`); };
    if (/(ouvre|montre|affiche|open|show|go to|va sur)/.test(t) && /(revue|feuille|review|worksheet)/.test(t) && !/executive/.test(t)) { act.go('remu', 'feuille'); return { text: L(`Voici ta revue : ${mine.length} personnes. `, `Here is your review: ${mine.length} people. `) + budgetTxt() }; }
    if (/(soumets|soumettre|envoie|transmets|submit|send)/.test(t) && /(revue|feuille|review|worksheet)/.test(t)) {
      if (!draft) return { text: L('Ta revue est déjà soumise.', 'Your review is already submitted.') };
      const ls = lines(); const b = budgetOf(getComp(), ls); const r = routeOf(getComp(), { key: me, name: nameOf(me) }, ls);
      const miss = ls.filter(l => l.out && getComp().cfg.country[l.r.ctry].guideMode === 'justif' && !l.e?.note);
      if (miss.length) return { text: L(`Avant de soumettre, il faut un commentaire pour ${miss.map(l => first(l.r.name)).join(' et ')}, hors guideline. Dicte-moi la raison.`, `Before submitting, ${miss.map(l => first(l.r.name)).join(' and ')} need${miss.length > 1 ? '' : 's'} a comment, outside the guideline. Tell me why.`) };
      confirm(L('Soumettre ta revue', 'Submit your review'), [[L('Augmentations', 'Raises'), `${fmt(b.used, ls[0].r.cur)}, ${pct(b.avg)}`], [L('Bonus', 'Bonus'), fmt(b.bonus, ls[0].r.cur)], [L('Circuit', 'Approval route'), r.map(x => x.who).join(L(', puis ', ', then ')) || 'Executive review']], () => { submitSheet(me, s.today); logComp(nameOf(me), 'Feuille soumise', s.today); return L('Revue soumise, le circuit de validation démarre.', 'Review submitted, the approval route starts.'); }, L('Soumettre', 'Submit'));
      return { text: L('Voici le récapitulatif, je soumets quand tu valides.', 'Here is the summary, I will submit when you confirm.') };
    }
    if (/(propose|repartis|repartir|remplis|pre.?remplis|suggest|fill|distribute|allocate)/.test(t)) {
      if (!draft) return { text: L('Ta revue est déjà soumise.', 'Your review is already submitted.') };
      const ls = lines(); const b = budgetOf(getComp(), ls);
      let prop = ls.map(l => ({ l, p: (l.guide[0] + l.guide[1]) / 2 + (l.r.hipo ? 0.5 : 0) + (l.r.compa < 0.9 ? 0.5 : 0) }));
      const cost = prop.reduce((a, x) => a + x.l.r.salary * x.l.r.fte * x.p / 100, 0);
      if (b.budgetOn && cost > b.merit) { const k = b.merit / cost; prop = prop.map(x => ({ ...x, p: Math.max(x.l.guide[0], x.p * k) })); }
      prop = prop.map(x => ({ ...x, p: Math.round(x.p * 10) / 10 }));
      const total = prop.reduce((a, x) => a + x.l.r.salary * x.l.r.fte * x.p / 100, 0);
      confirm(L('Proposition de répartition', 'Suggested split'), [...prop.map(x => [first(x.l.r.name), `${pct(x.p)}, ${fmt(x.l.r.salary * x.p / 100, x.l.r.cur)}`] as [string, string]), [L('Total', 'Total'), `${fmt(total, ls[0].r.cur)}${b.budgetOn ? L(` sur ${fmt(b.merit, ls[0].r.cur)}`, ` of ${fmt(b.merit, ls[0].r.cur)}`) : ''}`]],
        () => { for (const x of prop) setEntry(x.l.r.id, { pct: x.p }); return L('Proposition appliquée. Tu peux ajuster chaque ligne, à l’écran ou à la voix.', 'Suggestion applied. You can adjust each line, on screen or by voice.'); }, L('Appliquer', 'Apply'));
      return { text: L('Je pars du milieu de chaque guideline, un peu plus pour les high potentials et les personnes sous le marché, dans la limite de ton enveloppe.', 'I start from the middle of each guideline, a bit more for high potentials and people below market, within your budget.') };
    }
    // Saisies : une ou plusieurs clauses « 4 % à Hugo », « Sami 2 000 euros », « bonus de Léa à 120 % », « promotion pour Hugo ».
    const clauses = t.split(/,(?!\d)|;|\bet\b|\band\b|\bpuis\b|\bthen\b/).map(x => x.trim()).filter(Boolean);
    const done: string[] = []; const ls0 = lines();
    let pendingName = '';
    for (const cl of clauses) {
      const who = ls0.find(l => new RegExp(`\\b${norm(first(l.r.name))}\\b`).test(cl));
      if (!who) continue;
      if (!draft) return { text: L('Ta revue est déjà soumise, elle ne peut plus être modifiée.', 'Your review is already submitted and can no longer be changed.') };
      const fn = first(who.r.name);
      if (/(promo|promu|promouv|promote)/.test(cl)) { setEntry(who.r.id, { promo: !/(retire|annule|pas de|remove|no )/.test(cl) }); done.push(L(`${fn} en promotion (fourchette 5 à 12 %)`, `${fn} marked for promotion (5 to 12% range)`)); }
      const nm = numIn(cl.replace(new RegExp(`\\b${norm(fn)}\\b`), ' '));
      if (!nm) { if (!/(promo|promu|promouv|promote)/.test(cl)) pendingName = fn; continue; }
      if (/bonus/.test(cl)) {
        const b = who.bonus; if (!b.on) { done.push(L(`${fn} n’a pas de bonus`, `${fn} has no bonus`)); continue; }
        const amt = nm.unit === 'cur' || nm.n > 300 ? nm.n : b.target * nm.n / 100;
        const indivBase = b.indiv / (b.f / 100 || 1);
        const f = indivBase ? Math.max(0, Math.round((amt - b.collective) / indivBase * 100)) : b.f;
        setEntry(who.r.id, { bonusF: f });
        const nb = lineOf(getComp(), who.r, s.today).bonus;
        done.push(L(`bonus de ${fn} à ${fmt(nb.amount, who.r.cur)} (${Math.round(nb.pctOfTarget)} % de la cible)`, `${fn}’s bonus at ${fmt(nb.amount, who.r.cur)} (${Math.round(nb.pctOfTarget)}% of target)`));
        continue;
      }
      const p = nm.unit === 'cur' || nm.n > 30 ? nm.n / who.r.salary * 100 : nm.n;
      setEntry(who.r.id, { pct: Math.round(p * 100) / 100 });
      const nl = lineOf(getComp(), who.r, s.today);
      done.push(L(`${fn} : ${pct(nl.e!.pct!)}, soit ${fmt(nl.amount, who.r.cur)}${nl.out ? `, hors guideline (${dn(nl.guide[0])} à ${dn(nl.guide[1])} %)` : ''}`, `${fn}: ${pct(nl.e!.pct!)}, ${fmt(nl.amount, who.r.cur)}${nl.out ? `, outside the guideline (${nl.guide[0]} to ${nl.guide[1]}%)` : ''}`));
    }
    if (done.length) { if (s.page !== 'remu') act.go('remu', 'feuille'); return { text: ((j: string) => j.charAt(0).toUpperCase() + j.slice(1))(done.join(' ; ')) + '. ' + budgetTxt() }; }
    if (pendingName) { const l = ls0.find(x => first(x.r.name) === pendingName)!; return { text: L(`${pendingName} est à ${fmt(l.r.salary, l.r.cur)}, compa-ratio ${l.r.compa.toFixed(2).replace('.', ',')}, ${perfLabel(l.r.perf).toLowerCase()}. La guideline est de ${dn(l.guide[0])} à ${dn(l.guide[1])} %. Combien proposes-tu ?`, `${pendingName} is at ${fmt(l.r.salary, l.r.cur)}, compa-ratio ${l.r.compa.toFixed(2)}, ${perfLabel(l.r.perf).toLowerCase()}. The guideline is ${l.guide[0]} to ${l.guide[1]}%. How much do you propose?`) }; }
    if (/(reste|combien|enveloppe|budget|left|remaining|how much)/.test(t) && !admin) return { text: budgetTxt() };
  }

  // ---------- Executive review et validations ----------
  if (['drh', 'ceo', 'hrbp', 'rh'].includes(s.role)) {
    if (/(valide|approuve|approve)/.test(t) && /(revue|feuille|review)/.test(t)) {
      const all = rowsIn(s, cs, { launchedOnly: true }).map(r => lineOf(cs, r, s.today));
      const cmKeys = Array.from(new Set(all.map(l => l.cm.key)));
      const k = cmKeys.find(x => new RegExp(`\\b${norm(first(nameOf(x)))}\\b`).test(t) && cs.sheets[x]?.status === 'submitted') ?? cmKeys.find(x => cs.sheets[x]?.status === 'submitted');
      if (!k) return { text: L('Aucune revue soumise n’attend de validation.', 'No submitted review is waiting for approval.') };
      const ls = all.filter(l => l.cm.key === k); const sh = sheetOf(cs, k, s.today); const r = routeOf(cs, { key: k, name: nameOf(k) }, ls); const cur = r[sh.approvals.length];
      if (!cur || (cur.who !== nameOf(me) && s.role !== 'drh')) return { text: L(`La revue de ${nameOf(k)} attend ${cur?.who ?? 'l’executive review'}.`, `${nameOf(k)}’s review is waiting for ${cur?.who ?? 'the executive review'}.`) };
      const b = budgetOf(cs, ls);
      confirm(L(`Valider la revue de ${nameOf(k)}`, `Approve ${nameOf(k)}’s review`), [[L('Personnes', 'People'), String(ls.length)], [L('Augmentation moyenne', 'Average raise'), pct(b.avg)], [L('Hors guideline', 'Outside guideline'), String(ls.filter(l => l.out).length)], [L('Bonus', 'Bonus'), fmt(b.bonus, ls[0].r.cur)]], () => { const last = s.role === 'drh' || sh.approvals.length + 1 >= r.length; approveSheet(k, cur.id, nameOf(me), s.today, last); logComp(nameOf(me), `Revue de ${nameOf(k)} validée`, s.today); return last ? L('Validée, elle rejoint l’executive review.', 'Approved, it joins the executive review.') : L(`Validé, au tour de ${r[sh.approvals.length + 1].who}.`, `Approved, now with ${r[sh.approvals.length + 1].who}.`); }, L('Valider', 'Approve'));
      return { text: L('Voici le résumé de la feuille.', 'Here is the summary of the worksheet.') };
    }
    if (/(cloture|clos|ferme|close|finalise)/.test(t) && /(revue|campagne|review|cycle)/.test(t) && s.role === 'drh') {
      if (!cs.campaigns.length) return { text: L('Aucune campagne n’est lancée.', 'No campaign has been launched.') };
      const ls = rowsIn(s, cs, { launchedOnly: true }).map(r => lineOf(cs, r, s.today)); const b = budgetOf(cs, ls, true);
      confirm(L('Clôturer la revue 2027', 'Close the 2027 review'), [[L('Augmentations', 'Raises'), `${fmt(b.used)}, ${pct(b.avg)}`], [L('Bonus', 'Bonus'), fmt(b.bonus)], [L('Ensuite', 'Then'), L('Historique daté, lettres individuelles, export paie par entité', 'Effective-dated history, individual letters, payroll export per entity')]], () => { const n = closeCycle('2027', s); logComp(nameOf(me), 'Revue 2027 clôturée', s.today); return L(`Revue clôturée. ${n} dossiers ont leur nouveau salaire et leur bonus datés dans l’historique, modifiables ensuite par les RH.`, `Review closed. ${n} employee records now hold their new salary and bonus, effective-dated, and HR can still edit them.`); }, L('Clôturer', 'Close'));
      return { text: L('Je clôture dès que tu valides.', 'I will close it once you confirm.') };
    }
    const about = s.page === 'remu' || /(revue|review|campagne|campaign|propositions?|guideline|augmentations proposees)/.test(t);
    const alertAsk = /(hors guideline|sort des guidelines|outside the guideline)/.test(t) || (about && /(ecarts?|anomal|alerte|attention|stands? out|outliers?|equite|equity|egalite|gender)/.test(t));
    if (/(executive|consolid)/.test(t) || alertAsk || (about && /(corrige|aligne|fix)/.test(t))) {
      if (!cs.campaigns.length) return { text: L('Aucune campagne n’est lancée : l’executive review se remplit dès le premier lancement.', 'No campaign launched yet: the executive review fills up from the first launch.') };
      act.go('remu', 'executive');
      const al = execAlerts(s, cs);
      if (/(corrige|aligne|fix)/.test(t)) {
        const a = al.find(x => /(equite|femmes|egalite|equity|gender|ecart)/.test(t) ? x.id.startsWith('eq-') : x.id === 'forgot') ?? al.find(x => x.id.startsWith('eq-') || x.id === 'forgot');
        if (!a) return { text: L('Rien à corriger pour l’instant.', 'Nothing to fix right now.') };
        if (!cs.cfg.exec.edit.includes(s.role as 'drh')) return { text: L('Ton rôle voit l’executive review sans pouvoir la modifier.', 'Your role can view the executive review but not edit it.') };
        confirm(a.action, [[L('Constat', 'Finding'), a.text]], () => a.run(), L('Corriger', 'Fix'));
        return { text: L('Voici la correction proposée.', 'Here is the proposed fix.') };
      }
      const ls = rowsIn(s, cs, { launchedOnly: true }).map(r => lineOf(cs, r, s.today)); const b = budgetOf(cs, ls, true);
      const head = L(`Sur ${ls.length} personnes, ${fmt(b.used)} d’augmentations proposées, ${pct(b.avg)} de la masse salariale${b.budgetOn ? `, ${Math.round(b.used / Math.max(1, b.merit + b.promoB) * 100)} % du budget` : ''}, et ${fmt(b.bonus)} de bonus.`, `Across ${ls.length} people, ${fmt(b.used)} of raises proposed, ${pct(b.avg)} of payroll${b.budgetOn ? `, ${Math.round(b.used / Math.max(1, b.merit + b.promoB) * 100)}% of budget` : ''}, and ${fmt(b.bonus)} of bonus.`);
      return { text: head + ' ' + (al.length ? L('Points d’attention : ', 'Watch points: ') + al.map(a => a.text).join(' ') : L('Rien d’anormal.', 'Nothing unusual.')) };
    }
    if (/(ou en est|avancement|progress|status|statut|point sur|where are we|how is)/.test(t) && /(revue|review|campagne|campaign|salaire|salary)/.test(t)) {
      if (!cs.campaigns.length) return { text: L('Aucune campagne lancée. Je peux préparer la revue 2027 : dis « prépare la revue de salaire 2027 ».', 'No campaign launched yet. I can prepare the 2027 review: say “prepare the 2027 salary review”.') };
      const parts = cs.campaigns.map(c => { const ls = rowsIn(s, cs, { ctry: c.ctry }).map(r => lineOf(cs, r, s.today)); const keys = Array.from(new Set(ls.map(l => l.cm.key))); const sub = keys.filter(k => sheetOf(cs, k, s.today).status !== 'draft').length; const b = budgetOf(cs, ls); return L(`${CL(c.ctry)} : ${sub} feuilles soumises sur ${keys.length}, ${pct(b.avg)} proposés, saisie jusqu’au ${fmtDate(c.deadline)}.`, `${CL(c.ctry)}: ${sub} of ${keys.length} worksheets submitted, ${pct(b.avg)} proposed, input until ${fmtDate(c.deadline)}.`); });
      return { text: parts.join(' '), links: [{ label: 'Executive review', run: () => act.go('remu', 'executive') }] };
    }
  }

  if (!admin) return null;

  // ---------- Admin HRIS et DRH : paramétrage ----------
  const cfgCard = (title: string, rows: [string, string][], run: () => string) => { confirm(title, rows, () => { const r = run(); logComp(nameOf(me), title, s.today); return r; }, L('Appliquer', 'Apply')); };
  const ctry = ctryOf(t);
  if (/(compensation managers?|comp managers?|qui (propose|remplit))/.test(t) && !/(lance|launch)/.test(t)) {
    const g = /\bg\s?(\d{1,2})\b/.exec(t);
    const rule = /(n\s?\+?\s?2|n2|n plus 2|manager du manager|skip.level)/.test(t) ? 'n2' : /(n\s?\+?\s?1|n1|n plus 1|direct)/.test(t) ? 'n1' : g || /grade/.test(t) ? 'grade' : /position/.test(t) ? 'position' : null;
    if (!rule) return { text: L('Qui doit proposer : le N+1, le N+2, celui indiqué sur la position, ou le premier manager à partir d’un grade ?', 'Who should propose: the line manager, the manager’s manager, the one set on the position, or the first manager from a given grade?') };
    const next = { ...cs.cfg, cmRule: rule as 'n2', cmGrade: g ? 'G' + g[1] : cs.cfg.cmGrade };
    const rows = rowsIn(s, cs);
    const cms = new Set(rows.map(r => cmOf(r, next).key));
    const marc = rows.filter(r => cmOf(r, next).key === 'marc').map(r => first(r.name));
    const label = { n1: L('le N+1', 'the line manager'), n2: L('le N+2', 'the manager’s manager'), position: L('celui de la position', 'the one on the position'), grade: L(`le premier manager en ${next.cmGrade} ou plus`, `the first manager at ${next.cmGrade} or above`) }[rule];
    cfgCard(L('Compensation managers', 'Compensation managers'), [[L('Règle', 'Rule'), label], [L('Impact', 'Impact'), L(`${cms.size} compensation managers pour ${rows.length} personnes`, `${cms.size} compensation managers for ${rows.length} people`)], ['Marc Dubois', marc.join(', ') || L('personne', 'nobody')]], () => { patchCfg({ cmRule: next.cmRule, cmGrade: next.cmGrade }); return L('Règle appliquée.', 'Rule applied.'); });
    return { text: L(`Avec ${label}, voici l’impact.`, `With ${label}, here is the impact.`) };
  }
  if (/(colonnes?|columns?)/.test(t)) {
    const KEYS: [RegExp, ColId][] = [[/anciennete (orfeo|entreprise|totale)|company tenure|tenure at/, 'tenure'], [/anciennete|dans le poste|time in role|tenure/, 'roleTenure'], [/date/, 'lastRaiseDate'], [/(precedente|derniere) augmentation|last raise|previous raise/, 'lastRaise'], [/note|perf/, 'perf'], [/compa/, 'compa'], [/bande|band/, 'band'], [/high potential|hipo/, 'hipo'], [/leader/, 'leader'], [/objectif|objective|goal/, 'objectives'], [/temps de travail|fte|temps partiel/, 'fte'], [/bonus cible|target/, 'bonusTarget'], [/grade/, 'grade'], [/salaire|salary/, 'salary']];
    const hit = KEYS.find(([re]) => re.test(t))?.[1];
    if (!hit) return { text: L(`Colonnes affichées : ${COLS.filter(c => cs.cfg.cols.includes(c.id)).map(c => c.label.toLowerCase()).join(', ')}. Laquelle veux-tu ajouter ou retirer ?`, `Columns shown: ${COLS.filter(c => cs.cfg.cols.includes(c.id)).map(c => c.label).join(', ')}. Which one should I add or remove?`) };
    const off = /(retire|enleve|masque|supprime|remove|hide|drop)/.test(t);
    const col = COLS.find(c => c.id === hit)!;
    cfgCard(L(off ? 'Retirer une colonne' : 'Ajouter une colonne', off ? 'Remove a column' : 'Add a column'), [[L('Colonne', 'Column'), col.label], [L('Source', 'Source'), col.hint]], () => { patchCfg({ cols: off ? cs.cfg.cols.filter(x => x !== hit) : COLS.map(c => c.id).filter(x => cs.cfg.cols.includes(x) || x === hit) }); return L('Colonne mise à jour dans toutes les feuilles.', 'Column updated in every worksheet.'); });
    return { text: L(`${off ? 'Je retire' : 'J’ajoute'} « ${col.label} » à la feuille des compensation managers.`, `${off ? 'Removing' : 'Adding'} “${col.label}” in the compensation managers’ worksheet.`) };
  }
  if (/guideline/.test(t) && !/(lance|launch)/.test(t)) {
    const k = ctry ?? 'FR';
    if (/(bloquant|blocking|hard)/.test(t) || /(indicati|conseil|soft|advisory)/.test(t) || /(commentaire|justif|comment)/.test(t)) {
      const mode = /(bloquant|blocking|hard)/.test(t) ? 'bloquant' : /(commentaire|justif|comment)/.test(t) ? 'justif' : 'conseil';
      cfgCard(L(`Guidelines ${CL(k)}`, `Guidelines ${CL(k)}`), [[L('Hors fourchette', 'Outside range'), { bloquant: L('impossible de soumettre', 'cannot submit'), justif: L('commentaire obligatoire', 'comment required'), conseil: L('Orla signale l’écart', 'Orla flags the gap') }[mode]]], () => { patchCountry(k, { guideMode: mode }); return L('Guidelines mises à jour.', 'Guidelines updated.'); });
      return { text: L('Voici le changement.', 'Here is the change.') };
    }
    const m = /(\d+(?:[.,]\d)?)\s*(?:%\s*)?(?:a|to|-)\s*(\d+(?:[.,]\d)?)\s*%?/.exec(t);
    const perf = /exceptionnel|exceptional|outstanding/.test(t) ? 5 : /(au.dessus|exceeds|above)/.test(t) ? 4 : /(conforme|meets)/.test(t) ? 3 : /(ameliorer|partially|below)/.test(t) ? 2 : /insuffisant|unsatisf/.test(t) ? 1 : null;
    if (!m || !perf) return { text: L('Dis-moi la fourchette et la note, par exemple « guideline France : 3 à 5 % pour au-dessus des attentes ».', 'Tell me the range and the rating, for example “France guideline: 3 to 5% for exceeds expectations”.') };
    const lo = parseFloat(m[1].replace(',', '.')), hi = parseFloat(m[2].replace(',', '.'));
    const row: [number, number][] = [[lo + 1, hi + 1], [lo, hi], [Math.max(0, lo - 1), Math.max(0, hi - 1)]];
    cfgCard(L(`Guideline ${CL(k)}`, `Guideline ${CL(k)}`), [[L('Note', 'Rating'), perfLabel(perf)], [L('Compa-ratio sous 0,90', 'Compa-ratio below 0.90'), `${row[0][0]} à ${row[0][1]} %`], [L('Entre 0,90 et 1,10', 'Between 0.90 and 1.10'), `${lo} à ${hi} %`], [L('Au-dessus de 1,10', 'Above 1.10'), `${row[2][0]} à ${row[2][1]} %`]], () => { const g = JSON.parse(JSON.stringify(cs.cfg.country[k].guide)); g[perf] = row; patchCountry(k, { guide: g }); return L('Guideline mise à jour, les feuilles en tiennent compte tout de suite.', 'Guideline updated, worksheets use it right away.'); });
    return { text: L('J’applique ta fourchette au milieu de bande, un point de plus sous le marché, un point de moins au-dessus.', 'I apply your range at mid-band, one point more below market and one point less above.') };
  }
  if (/\bbudget\b|enveloppe/.test(t) && !/(lance|launch|prepare)/.test(t)) {
    const k = ctry ?? 'FR';
    if (/(pas de|sans|aucun|no|without|remove)\s*(de\s*)?(budget|enveloppe)/.test(t)) { cfgCard(L(`Budget ${CL(k)}`, `Budget ${CL(k)}`), [[L('Enveloppe', 'Budget'), L('aucune, les managers voient seulement ce qu’ils proposent', 'none, managers only see what they propose')]], () => { patchCountry(k, { budgetOn: false }); return L('Budget retiré.', 'Budget removed.'); }); return { text: L('Sans budget, Orla affichera la moyenne proposée et les guidelines.', 'Without a budget, Orla will show the average proposed and the guidelines.') }; }
    const nm = numIn(t); if (!nm) return { text: L('Quel pourcentage de la masse salariale ?', 'What percentage of payroll?') };
    const promo = /promo/.test(t);
    const base = rowsIn(s, cs, { ctry: k }).reduce((a, r) => a + r.salary * r.fte, 0);
    cfgCard(L(`Budget ${promo ? 'promotions' : 'mérite'} ${CL(k)}`, `${promo ? 'Promotion' : 'Merit'} budget ${CL(k)}`), [[L('Pourcentage', 'Percentage'), pct(nm.n)], [L('Montant', 'Amount'), fmt(base * nm.n / 100, CTRY[k].cur)]], () => { patchCountry(k, promo ? { promoOn: true, promoPct: nm.n } : { budgetOn: true, meritPct: nm.n }); return L('Budget mis à jour.', 'Budget updated.'); });
    return { text: L(`${pct(nm.n)} de la masse salariale éligible ${CL(k)}, réparti par compensation manager.`, `${pct(nm.n)} of eligible ${CL(k)} payroll, split by compensation manager.`) };
  }
  if (/bonus/.test(t) && /(individuel|collectif|individual|collective|departement|department|entreprise|company|prorata)/.test(t) && !/(lance|launch)/.test(t)) {
    const k = ctry ?? 'FR'; const p = cs.cfg.country[k].bonus;
    const mi = /(\d{1,3})\s*%?\s*(?:d.)?\s*(individuel|individual)/.exec(t) ?? /(individuel|individual)\s*(?:a|at)?\s*(\d{1,3})/.exec(t);
    const mc = /(\d{1,3})\s*%?\s*(collecti|collective)/.exec(t);
    const share = mi ? Number(mi[1].match(/\d/) ? mi[1] : mi[2]) : mc ? 100 - Number(mc[1]) : p.indivShare;
    const src = /(departement|department|equipe|team)/.test(t) ? 'departement' : /(entreprise|company|orfeo)/.test(t) ? 'entreprise' : p.collSource;
    cfgCard(L(`Bonus ${CL(k)}`, `Bonus ${CL(k)}`), [[L('Part individuelle', 'Individual share'), `${share} %`], [L('Part collective', 'Collective share'), `${100 - share} %, ${src === 'entreprise' ? L('résultats Orféo', 'Orféo results') : L('objectifs du département', 'department objectives')}`], [L('Calcul', 'Calculation'), L('cible du grade × salaire de référence de l’année (prorata des salaires et de la présence)', 'grade target × reference salary for the year (pro rata of salaries and presence)')]], () => { patchBonus(k, { indivShare: share, collSource: src }); return L('Plan de bonus mis à jour.', 'Bonus plan updated.'); });
    return { text: L('Voici le plan de bonus, les montants se recalculent pour tout le monde.', 'Here is the bonus plan, amounts are recalculated for everyone.') };
  }

  // ---------- Préparer et lancer ----------
  if (/(prepare|cree|creer|monte|nouvelle|new|set up|create|prepar)/.test(t) && /(revue|campagne|review|campaign)/.test(t)) {
    act.go('remu', 'campagnes');
    const c0 = cs.cfg;
    confirm(L('Revue 2027, proposée par Orla', '2027 review, suggested by Orla'), [
      [L('Population', 'Population'), L(`${rowsIn(s, cs).length} personnes arrivées avant le ${fmtDate(c0.elig.hiredBefore)}`, `${rowsIn(s, cs).length} people hired before ${fmtDate(c0.elig.hiredBefore)}`)],
      [L('Compensation managers', 'Compensation managers'), L('ceux des positions (le N+1 par défaut)', 'those on the positions (line manager by default)')],
      [L('Budget', 'Budget'), CTRIES.map(k => `${CL(k)} ${pct(c0.country[k].meritPct)}`).join(', ') + (c0.country.FR.promoOn ? L(`, plus ${pct(c0.country.FR.promoPct)} de promotions en France`, `, plus ${pct(c0.country.FR.promoPct)} for promotions in France`) : '')],
      [L('Guidelines', 'Guidelines'), L('matrice note × compa-ratio par pays, reprise de 2026', 'rating × compa-ratio matrix per country, carried over from 2026')],
      [L('Bonus 2026', '2026 bonus'), L(`France ${c0.country.FR.bonus.indivShare} % individuel et ${100 - c0.country.FR.bonus.indivShare} % résultats Orféo, Royaume-Uni ${c0.country.UK.bonus.indivShare} / ${100 - c0.country.UK.bonus.indivShare}, au prorata des salaires`, `France ${c0.country.FR.bonus.indivShare}% individual and ${100 - c0.country.FR.bonus.indivShare}% Orféo results, UK ${c0.country.UK.bonus.indivShare}/${100 - c0.country.UK.bonus.indivShare}, pro rata of salaries`)],
      [L('Calendrier', 'Timeline'), L(`France : saisie du ${fmtDate(CAMP_DEFAULTS.FR.open)} au ${fmtDate(CAMP_DEFAULTS.FR.deadline)}, effet au ${fmtDate(CAMP_DEFAULTS.FR.effective)}. Royaume-Uni : du ${fmtDate(CAMP_DEFAULTS.UK.open)} au ${fmtDate(CAMP_DEFAULTS.UK.deadline)}, effet au ${fmtDate(CAMP_DEFAULTS.UK.effective)}`, `France: input ${fmtDate(CAMP_DEFAULTS.FR.open)} to ${fmtDate(CAMP_DEFAULTS.FR.deadline)}, effective ${fmtDate(CAMP_DEFAULTS.FR.effective)}. UK: ${fmtDate(CAMP_DEFAULTS.UK.open)} to ${fmtDate(CAMP_DEFAULTS.UK.deadline)}, effective ${fmtDate(CAMP_DEFAULTS.UK.effective)}`)],
    ], () => { launch('FR', nameOf(me), s.today); launch('UK', nameOf(me), s.today); logComp(nameOf(me), 'Campagnes France et Royaume-Uni lancées', s.today); return L('Les deux campagnes sont lancées, chacune avec son calendrier. Les compensation managers ont leur feuille dans leurs actions à faire.', 'Both campaigns are launched, each with its own timeline. Compensation managers find their worksheet in their to-dos.'); }, L('Lancer les deux', 'Launch both'));
    return { text: L('Je repars de la revue 2026 et des bonnes pratiques. Tu peux tout changer à la voix avant de lancer : « les compensation managers sont les N+2 », « pas de budget pour le Royaume-Uni », « ajoute la colonne ancienneté Orféo ». Ou lance un seul pays : « lance la France ».', 'I start from the 2026 review and best practice. You can change anything by voice before launching: “compensation managers are the skip-level managers”, “no budget for the UK”, “add the company tenure column”. Or launch a single country: “launch France”.') };
  }
  if (/(lance|ouvre|demarre|launch|open|start)/.test(t) && (/(revue|campagne|review|campaign)/.test(t) || ctry)) {
    const ks: Ctry[] = ctry ? [ctry] : /(deux|both|tous|all)/.test(t) ? ['FR', 'UK'] : [];
    if (!ks.length) return { text: L('Pour quel pays : la France, le Royaume-Uni, ou les deux ?', 'For which country: France, the UK, or both?') };
    let src = t; for (const [re, fr] of EN_M) src = src.replace(re, fr);
    const ds = parseDates(src.replace(/(\d+)(st|nd|rd|th)\b/g, '$1'), s.today).map(d => (d < s.today ? `${Number(d.slice(0, 4)) + 1}${d.slice(4)}` : d));
    const k = ks[0];
    const base = { ...CAMP_DEFAULTS[k] };
    if (ds.length >= 2) { base.open = ds[0]; base.deadline = ds[1]; } else if (ds.length === 1) { if (/(ouvre|ouverture|a partir|from|opens?|starting)/.test(t) && !/(deadline|avant|jusqu|until|by|due|limite)/.test(t)) base.open = ds[0]; else base.deadline = ds[0]; }
    if (base.deadline <= base.open) base.open = s.today;
    const already = ks.filter(x => campOf(cs, x));
    if (already.length === ks.length) return { text: L(`La revue 2027 ${CL(k)} est déjà lancée.`, `The 2027 ${CL(k)} review is already launched.`) };
    const rows = rowsIn(s, cs, { ctry: k }); const cms = new Set(rows.map(r => cmOf(r, cs.cfg).key)).size;
    confirm(L(`Lancer la revue 2027 ${CL(k)}`, `Launch the 2027 ${CL(k)} review`), [
      [L('Entité', 'Entity'), `${CTRY[k].entity}, ${CTRY[k].cur === 'GBP' ? L('livres sterling', 'pounds sterling') : L('euros', 'euros')}`],
      [L('Population', 'Population'), L(`${rows.length} personnes, ${cms} compensation managers`, `${rows.length} people, ${cms} compensation managers`)],
      [L('Saisie', 'Input'), L(`du ${fmtDate(base.open)} au ${fmtDate(base.deadline)}`, `${fmtDate(base.open)} to ${fmtDate(base.deadline)}`)],
      [L('Effet', 'Effective'), fmtDate(base.effective)],
      [L('Budget', 'Budget'), cs.cfg.country[k].budgetOn ? pct(cs.cfg.country[k].meritPct) : L('sans budget', 'no budget')],
      ...(ks.length > 1 ? [[L('Royaume-Uni', 'UK'), L(`du ${fmtDate(CAMP_DEFAULTS.UK.open)} au ${fmtDate(CAMP_DEFAULTS.UK.deadline)}`, `${fmtDate(CAMP_DEFAULTS.UK.open)} to ${fmtDate(CAMP_DEFAULTS.UK.deadline)}`)] as [string, string]] : []),
    ], () => { launch(k, nameOf(me), s.today, { open: base.open, deadline: base.deadline }); if (ks[1]) launch(ks[1], nameOf(me), s.today); logComp(nameOf(me), `Campagne ${ks.map(x => CL(x)).join(' et ')} lancée`, s.today); act.go('remu', 'campagnes'); return L('Campagne lancée, chaque compensation manager a sa feuille dans ses actions à faire.', 'Campaign launched, each compensation manager has a worksheet in their to-dos.'); }, L('Lancer', 'Launch'));
    return { text: L(`Voici la campagne ${CL(k)}, avec son propre calendrier.`, `Here is the ${CL(k)} campaign, with its own timeline.`) };
  }
  return null;
}
export type { Line };
