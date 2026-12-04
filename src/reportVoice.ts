// Reporting à la voix pour l'Admin HRIS : formule d'un indicateur, affichage par rôle, ajout d'un indicateur.
// « Masque l'âge moyen pour les managers », « Quelle est la formule de l'attrition ? », « Ajoute un indicateur part des moins de 30 ans ».
import type { VCtx, VReply } from './v15Voice';
import { LANG, t as tx } from './i18n';
import { norm } from './util';
import { Ind, RepRole, REP_ROLES, EXAMPLES, allInds, formulaOf, isPay, rolesOf, defaultRoles, fmtUnit, REP_SECS } from './reporting/catalog';
import { toLang, evalFormula, usesPay } from './reporting/formula';
import { select, A, DEFAULT_FILTERS } from './reporting/engine';

const EN = () => LANG === 'en';
const L = (fr: string, en: string) => (EN() ? en : fr);
const STOP = new Set(['des', 'les', 'par', 'une', 'and', 'the', 'for', 'per', 'aux', 'dont', 'plus', 'moins', 'egal', 'equal', 'with', 'avec']);
const words = (s: string) => norm(s).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length >= 3 && !STOP.has(w));
const lbl = (i: Ind) => tx(i.label);
const fx = (src: string) => toLang(src, EN() ? 'en' : 'fr');

/** Indicateur nommé dans la phrase, en français ou en anglais. */
function findInd(t: string, inds: Ind[]): { i: Ind; sc: number } | null {
  const tw = new Set(words(t));
  let best: { i: Ind; sc: number; k: number } | null = null;
  inds.forEach((i, k) => {
    for (const name of new Set([i.label, tx(i.label)])) {
      const w = words(name); if (!w.length) continue;
      const sc = w.filter(x => tw.has(x) || [...tw].some(y => y.length > 4 && (y.startsWith(x) || x.startsWith(y)))).length / w.length;
      const better = !best || sc > best.sc + 1e-9 || (Math.abs(sc - best.sc) < 1e-9 && i.kind === 'kpi' && best.i.kind !== 'kpi');
      if (sc >= 0.5 && better) best = { i, sc, k };
    }
  });
  return best ? { i: (best as { i: Ind }).i, sc: (best as { sc: number }).sc } : null;
}
function rolesIn(t: string): RepRole[] {
  if (/(tout le monde|tous les roles|everyone|all roles|everybody)/.test(t)) return REP_ROLES.map(r => r[0]);
  const out: RepRole[] = [];
  if (/\bmanagers?\b/.test(t)) out.push('manager');
  if (/\bhrbps?\b/.test(t)) out.push('hrbp');
  if (/\b(drh|hr director|hrd|directrice? des (rh|ressources humaines))\b/.test(t)) out.push('drh');
  if (/\b(admin|sirh|hris)\b/.test(t)) out.push('rh');
  if (/\b(ceo|pdg|directeur general|direction generale)\b/.test(t)) out.push('ceo');
  return out;
}
const roleNames = (l: RepRole[]) => l.map(r => tx(REP_ROLES.find(x => x[0] === r)![1])).join(', ');
const WHO: Record<RepRole, [string, string]> = { manager: ['les managers', 'managers'], hrbp: ['les HRBP', 'HRBPs'], drh: ['la DRH', 'the HR Director'], rh: ['l’Admin HRIS', 'the HRIS Admin'], ceo: ['le CEO', 'the CEO'] };
const andL = (l: string[]) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + L(' et ', ' and ') + l[l.length - 1]);
const whoText = (l: RepRole[]) => andL(l.map(r => L(WHO[r][0], WHO[r][1])));

export function reportAdmin(t0: string, c: VCtx): VReply | null {
  const { s, act, confirm } = c;
  if (s.role !== 'rh') return null;
  const t = norm(t0);
  const rep = s.report; const inds = allInds(rep);
  const kpiWord = /(indicateur|kpi|graphique|graph|chart|indicator|reporting|formule|formula)/.test(t);

  // 1. Ajouter un indicateur
  if (/\b(ajoute|cree|creer|add|create)\b/.test(t) && /(indicateur|kpi|graphique|chart|indicator)/.test(t)) {
    const age = /(moins|plus|under|over) de (\d{2}) ans|(under|over)[- ]?(\d{2})s?\b/.exec(t);
    let ex: typeof EXAMPLES[number] | undefined;
    if (age) {
      const n = Number(age[2] ?? age[4]); const under = /moins|under/.test(age[1] ?? age[3]);
      ex = { label: `Part des ${under ? 'moins' : 'plus'} de ${n} ans`, kind: 'kpi', unit: 'pct', good: 'none', sec: 'eff', formula: `COMPTER(age ${under ? '<' : '>='} ${n}) / COMPTER()` };
    } else ex = EXAMPLES.find(x => words(x.label).every(w => t.includes(w)) || words(tx(x.label)).every(w => t.includes(w)));
    act.go('parametrage', 'reporting/indicateurs');
    if (!ex) return { text: L('Dis-moi ce que tu veux suivre, par exemple « ajoute un indicateur part des moins de 30 ans », ou ouvre « Ajouter un indicateur ou un graphique » pour écrire la formule.', 'Tell me what to track, for example “add an indicator share of under-30s”, or open “Add an indicator or a chart” to write the formula.') };
    const x = ex; const label = EN() ? tx(x.label) : x.label;
    const roles = (usesPay(x.formula) ? defaultRoles({ pay: true } as Ind) : REP_ROLES.map(r => r[0])) as RepRole[];
    const v = evalFormula(x.formula, select(DEFAULT_FILTERS), A);
    const sec = REP_SECS.find(z => z[0] === x.sec)![1];
    confirm(L(`Ajouter « ${label} » au reporting`, `Add “${label}” to the reporting`), [
      [L('Formule', 'Formula'), fx(x.formula)],
      [L('Type', 'Type'), x.kind === 'kpi' ? L('Indicateur', 'Indicator') : x.kind === 'bars' ? L('Graphique en barres', 'Bar chart') : L('Courbe sur 12 mois', '12-month line')],
      [L('Section', 'Section'), tx(sec)],
      [L('Visible par', 'Visible to'), roleNames(roles)],
      [L('Valeur actuelle', 'Current value'), x.kind === 'kpi' ? L(`${fmtUnit(x.unit, v)} pour tout Orféo`, `${fmtUnit(x.unit, v)} for all of Orféo`) : L('Calculée par groupe', 'Calculated per group')],
    ], () => {
      act.saveRepInd({ id: 'x-' + Date.now().toString(36), label, sec: x.sec, kind: x.kind, unit: x.unit, good: x.good, dim: x.dim, formula: x.formula, custom: true, roles });
      return L(`« ${label} » ajouté au reporting, section ${tx(sec)}.`, `“${label}” added to the reporting, in ${tx(sec)}.`);
    }, L('Ajouter', 'Add'));
    return { text: L(`Je te propose « ${label} » : ${fx(x.formula)}. Je l’ajoute ?`, `Here is “${label}”: ${fx(x.formula)}. Shall I add it?`) };
  }

  const hit = findInd(t, inds);
  if (!hit) return null;
  const i = hit.i;

  // 2. Revenir à la formule d'origine
  if (/(formule d.origine|original formula|reset|retablis|remets|restore)/.test(t)) {
    if (!rep.formulas[i.id]) return { text: L(`« ${lbl(i)} » utilise déjà la formule d’origine.`, `“${lbl(i)}” already uses the original formula.`) };
    act.setRepFormula(i.id, null); act.go('parametrage', 'reporting/indicateurs');
    return { text: L(`C’est fait : « ${lbl(i)} » revient à ${fx(i.formula!)}.`, `Done: “${lbl(i)}” is back to ${fx(i.formula!)}.`) };
  }

  // 3. Masquer ou afficher pour des rôles
  const hide = /\b(masquer?|cacher?|retirer?|enlever?|hide|remove)\b|n.affiche plus|ne (plus )?montre plus|don.t show|stop showing/.test(t);
  const showIt = !hide && /\b(affiche|afficher|montre|montrer|show|display|rends visible|make visible)\b/.test(t) && rolesIn(t).length > 0;
  if ((hide || showIt) && (hit.sc >= 0.6 || kpiWord)) {
    const who = rolesIn(t);
    if (!who.length) return { text: L(`Pour quel rôle ? Manager, HRBP, DRH, Admin HRIS ou CEO.`, `For which role? Manager, HRBP, HR Director, HRIS Admin or CEO.`) };
    if (showIt && isPay(i, rep) && who.includes('manager')) return { text: L(`« ${lbl(i)} » est une donnée de rémunération : les managers n’ont pas ce droit, je ne peux pas la leur afficher. Les exceptions par personne se règlent dans Rôles et accès.`, `“${lbl(i)}” is pay data: managers do not have that access, so I cannot show it to them. Exceptions for individual people are set in Roles and access.`) };
    const cur = rep.vis[i.id] ?? defaultRoles(i);
    const next = hide ? cur.filter(r => !who.includes(r)) : Array.from(new Set([...cur, ...who]));
    const after = rolesOf({ ...i }, { ...rep, vis: { ...rep.vis, [i.id]: next } });
    act.go('parametrage', 'reporting/roles');
    confirm(hide ? L(`Masquer « ${lbl(i)} »`, `Hide “${lbl(i)}”`) : L(`Afficher « ${lbl(i)} »`, `Show “${lbl(i)}”`), [
      [hide ? L('Ne le voient plus', 'No longer shown to') : L('Le voient désormais', 'Now shown to'), roleNames(who)],
      [L('Visible par', 'Visible to'), after.length ? roleNames(after) : L('Personne', 'Nobody')],
    ], () => { act.setRepVis(i.id, next); return hide ? L(`« ${lbl(i)} » masqué pour ${whoText(who)}.`, `“${lbl(i)}” hidden from ${whoText(who)}.`) : L(`« ${lbl(i)} » affiché pour ${whoText(who)}.`, `“${lbl(i)}” shown to ${whoText(who)}.`); }, hide ? L('Masquer', 'Hide') : L('Afficher', 'Show'));
    return { text: hide ? L(`Je masque « ${lbl(i)} » pour ${whoText(who)} ? Les autres rôles le gardent.`, `Shall I hide “${lbl(i)}” from ${whoText(who)}? Other roles keep it.`) : L(`J’affiche « ${lbl(i)} » pour ${whoText(who)} ?`, `Shall I show “${lbl(i)}” to ${whoText(who)}?`) };
  }

  // 4. Formule d'un indicateur
  if (/(formule|formula|calcul|calculated|computed|definition)/.test(t)) {
    act.go('parametrage', 'reporting/indicateurs');
    const src = formulaOf(i, rep);
    if (!src || i.kind === 'fixed') return { text: L(`« ${lbl(i)} » est un calcul fixe : ${i.how}`, `“${lbl(i)}” is a fixed calculation: ${tx(i.how ?? '')}`) };
    const v = i.kind === 'kpi' ? evalFormula(src, select(DEFAULT_FILTERS), A) : null;
    return { text: L(
      `« ${lbl(i)} » se calcule ainsi : ${fx(src)}${rep.formulas[i.id] ? ' (formule modifiée)' : ''}.${v !== null ? ` Valeur actuelle pour tout Orféo : ${fmtUnit(i.unit, v)}.` : ''} Tu peux la modifier dans le catalogue des indicateurs.`,
      `“${lbl(i)}” is calculated as: ${fx(src)}${rep.formulas[i.id] ? ' (changed formula)' : ''}.${v !== null ? ` Current value for all of Orféo: ${fmtUnit(i.unit, v)}.` : ''} You can change it in the indicator catalogue.`) };
  }
  return null;
}
