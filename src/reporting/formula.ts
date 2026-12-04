// Formules d'indicateurs éditables par l'Admin SIRH : petit langage façon tableur, évalué sur les données du reporting.
// Exemple : COMPTER(genre = "F" ET grade >= 10) / COMPTER(grade >= 10)
import { Row, active, K0, DEPTS, SITES, COUNTRIES, CONTRACTS, MIN_GROUP, PAY_MIN, BANDS, reviewOf, salAt, REVIEW_M } from './engine';

type Tok = { t: 'num' | 'str' | 'id' | 'op' | '(' | ')' | ';'; v: string; p: number };
type Node =
  | { k: 'num'; v: number } | { k: 'str'; v: string } | { k: 'field'; v: string }
  | { k: 'bin'; op: string; a: Node; b: Node } | { k: 'not'; a: Node } | { k: 'neg'; a: Node }
  | { k: 'call'; f: string; args: Node[] };

const strip = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Champs disponibles dans une formule, pour l'aide et la validation. */
export const FIELDS: [string, string, string][] = [
  ['salaire', 'Salaire de base annuel', 'Annual base salary'], ['salaire_avant', 'Salaire avant la revue de mars', 'Salary before the March review'],
  ['augmentation', 'Augmentation de la revue (0,03 = 3 %)', 'Review increase (0.03 = 3%)'], ['eligible', 'Éligible à la revue (1 ou 0)', 'Eligible for the review (1 or 0)'],
  ['promu', 'Promu à la revue (1 ou 0)', 'Promoted at the review (1 or 0)'], ['note_perf', 'Note de performance, 1 à 5', 'Performance rating, 1 to 5'],
  ['compa', 'Salaire divisé par le milieu de bande', 'Salary divided by the band midpoint'], ['min_bande', 'Minimum de la bande du grade', 'Grade band minimum'],
  ['milieu_bande', 'Milieu de la bande du grade', 'Grade band midpoint'], ['max_bande', 'Maximum de la bande du grade', 'Grade band maximum'],
  ['etp', 'Équivalent temps plein', 'Full-time equivalent'], ['grade', 'Grade, 6 à 12', 'Grade, 6 to 12'],
  ['genre', '"F" ou "H"', '"F" or "H"'], ['age', 'Âge en années', 'Age in years'], ['anciennete', 'Ancienneté en années', 'Years of service'],
  ['departement', 'Département', 'Department'], ['site', 'Site', 'Site'], ['pays', 'Pays', 'Country'], ['contrat', 'Type de contrat', 'Contract type'],
  ['motif', 'Motif de départ (sorties)', 'Leaving reason (leavers)'], ['jours_absence', 'Jours de maladie et d’accident depuis janvier', 'Sick and accident days since January'],
  ['jours_ouvres', 'Jours ouvrés théoriques depuis janvier', 'Theoretical working days since January'], ['heures_formation', 'Heures de formation depuis janvier', 'Training hours since January'],
  ['forme', 'Formé depuis janvier (1 ou 0)', 'Trained since January (1 or 0)'], ['cdi_ou_cdd', 'En CDI ou en CDD (1 ou 0)', 'On a permanent or fixed-term contract (1 or 0)'],
];
/** Fonctions : nom français, alias anglais, description. */
export const FUNCS: [string, string, string, string][] = [
  ['COMPTER', 'COUNT', 'COMPTER(condition) : effectif présent en fin de mois, filtré par la condition', 'COUNT(condition): headcount at month end, filtered by the condition'],
  ['SOMME', 'SUM', 'SOMME(expression; condition) : somme sur l’effectif présent en fin de mois, filtré par la condition', 'SUM(expression; condition): sum over the headcount at month end, filtered by the condition'],
  ['MOYENNE', 'AVG', 'MOYENNE(expression; condition) : moyenne sur l’effectif présent en fin de mois', 'AVG(expression; condition): average over the headcount at month end'],
  ['SOMME_PERIODE', 'PERIOD_SUM', 'SOMME_PERIODE(expression; condition) : somme sur toutes les personnes présentes depuis janvier, sorties comprises', 'PERIOD_SUM(expression; condition): sum over everyone present since January, leavers included'],
  ['MEDIANE', 'MEDIAN', 'MEDIANE(expression; condition) : valeur médiane', 'MEDIAN(expression; condition): median value'],
  ['MIN', 'MIN', 'MIN(expression; condition) : plus petite valeur', 'MIN(expression; condition): lowest value'],
  ['MAX', 'MAX', 'MAX(expression; condition) : plus grande valeur', 'MAX(expression; condition): highest value'],
  ['SORTIES', 'LEAVERS', 'SORTIES(condition) : départs depuis janvier', 'LEAVERS(condition): leavers since January'],
  ['ENTREES', 'HIRES', 'ENTREES(condition) : arrivées depuis janvier', 'HIRES(condition): hires since January'],
  ['EFFECTIF_DEBUT', 'START_HEADCOUNT', 'EFFECTIF_DEBUT(condition) : effectif au 31 décembre précédent', 'START_HEADCOUNT(condition): headcount on the previous 31 December'],
  ['MOIS_ECOULES', 'MONTHS_ELAPSED', 'MOIS_ECOULES() : mois écoulés depuis janvier', 'MONTHS_ELAPSED(): months since January'],
  ['ECART_FH', 'GENDER_GAP', 'ECART_FH(expression; champ; condition) : écart femmes hommes pondéré par groupe (5 femmes et 5 hommes au moins)', 'GENDER_GAP(expression; field; condition): weighted gender gap by group (at least 5 women and 5 men)'],
];
const ALIAS: Record<string, string> = Object.fromEntries(FUNCS.flatMap(([f, e]) => [[f, f], [e, f]]));
/** Noms anglais des champs : une formule s'écrit en français ou en anglais, elle est enregistrée en français. */
export const FIELD_EN: Record<string, string> = {
  salaire: 'salary', salaire_avant: 'salary_before', augmentation: 'increase', eligible: 'eligible', promu: 'promoted', note_perf: 'rating', compa: 'compa',
  min_bande: 'band_min', milieu_bande: 'band_mid', max_bande: 'band_max', etp: 'fte', grade: 'grade', genre: 'gender', age: 'age', anciennete: 'tenure',
  departement: 'department', site: 'site', pays: 'country', contrat: 'contract', motif: 'reason', jours_absence: 'absence_days', jours_ouvres: 'working_days',
  heures_formation: 'training_hours', forme: 'trained', cdi_ou_cdd: 'permanent',
};
const FIELD_ALIAS: Record<string, string> = Object.fromEntries(Object.entries(FIELD_EN).flatMap(([fr, en]) => [[fr, fr], [en, fr]]));
const KW: [string, string][] = [['ET', 'AND'], ['OU', 'OR'], ['NON', 'NOT']];
/** Réécrit une formule dans la langue voulue (fonctions, champs, mots clés, décimales). Les textes entre guillemets ne changent pas. */
export function toLang(src: string, lang: 'fr' | 'en'): string {
  let toks: Tok[]; try { toks = lex(src); } catch { return src; }
  let out = '', last = 0;
  for (const t of toks) {
    if (t.t === 'str') continue;
    let rep: string | null = null;
    if (t.t === 'num') rep = lang === 'en' ? t.v : t.v.replace('.', ',');
    else if (t.t === ';') rep = ';';
    else if (t.t === 'id') {
      const up = strip(t.v).toUpperCase(), low = strip(t.v);
      const f = ALIAS[up]; const kw = KW.find(k => k.includes(up)); const fd = FIELD_ALIAS[low];
      if (f) rep = lang === 'en' ? FUNCS.find(x => x[0] === f)![1] : f;
      else if (kw) rep = lang === 'en' ? kw[1] : kw[0];
      else if (fd) rep = lang === 'en' ? FIELD_EN[fd] : fd;
    }
    if (rep === null) continue;
    const len = t.t === 'num' ? src.slice(t.p).match(/^\d+([.,]\d+)?/)![0].length : t.t === ';' ? 1 : t.v.length;
    out += src.slice(last, t.p) + rep; last = t.p + len;
  }
  return out + src.slice(last);
}
const PAY_FIELDS = new Set(['salaire', 'salaire_avant', 'augmentation', 'compa', 'min_bande', 'milieu_bande', 'max_bande', 'promu']);
const MOTIFS = ['Autre', 'Démission', 'Fin de contrat ou licenciement', 'Retraite'];

function lex(src: string): Tok[] {
  const out: Tok[] = []; let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '"' || c === '«' || c === '“') { const close = c === '"' ? '"' : c === '«' ? '»' : '”'; const j = src.indexOf(close, i + 1); if (j < 0) throw err('Guillemet non fermé', 'Unclosed quote', i); out.push({ t: 'str', v: src.slice(i + 1, j).trim(), p: i }); i = j + 1; continue; }
    const num = /^\d+([.,]\d+)?/.exec(src.slice(i));
    if (num) { out.push({ t: 'num', v: num[0].replace(',', '.'), p: i }); i += num[0].length; continue; }
    const id = /^[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ_0-9]*/.exec(src.slice(i));
    if (id) { out.push({ t: 'id', v: id[0], p: i }); i += id[0].length; continue; }
    const op = /^(<=|>=|<>|!=|[+\-*/<>=%])/.exec(src.slice(i));
    if (op) { out.push({ t: 'op', v: op[0], p: i }); i += op[0].length; continue; }
    if (c === '(' || c === ')' || c === ';') { out.push({ t: c, v: c, p: i }); i++; continue; }
    if (c === ',') { out.push({ t: ';', v: ';', p: i }); i++; continue; }
    throw err(`Caractère inattendu « ${c} »`, `Unexpected character “${c}”`, i);
  }
  return out;
}
export class FormulaError extends Error { constructor(public fr: string, public en: string, public pos: number) { super(fr); } }
const err = (fr: string, en: string, p: number) => new FormulaError(fr, en, p);

function parse(src: string): Node {
  const tk = lex(src); let i = 0;
  const peek = () => tk[i]; const next = () => tk[i++];
  const isKw = (w: string[]) => peek()?.t === 'id' && w.includes(strip(peek().v).toUpperCase());
  const or = (): Node => { let a = and(); while (isKw(['OU', 'OR'])) { next(); a = { k: 'bin', op: 'or', a, b: and() }; } return a; };
  const and = (): Node => { let a = not(); while (isKw(['ET', 'AND'])) { next(); a = { k: 'bin', op: 'and', a, b: not() }; } return a; };
  const not = (): Node => { if (isKw(['NON', 'NOT'])) { next(); return { k: 'not', a: not() }; } return cmp(); };
  const cmp = (): Node => { const a = add(); const p = peek(); if (p?.t === 'op' && ['=', '<>', '!=', '<', '>', '<=', '>='].includes(p.v)) { next(); return { k: 'bin', op: p.v === '!=' ? '<>' : p.v, a, b: add() }; } return a; };
  const add = (): Node => { let a = mul(); while (peek()?.t === 'op' && ['+', '-'].includes(peek().v)) { const op = next().v; a = { k: 'bin', op, a, b: mul() }; } return a; };
  const mul = (): Node => { let a = un(); while (peek()?.t === 'op' && ['*', '/'].includes(peek().v)) { const op = next().v; a = { k: 'bin', op, a, b: un() }; } return a; };
  const un = (): Node => { if (peek()?.t === 'op' && peek().v === '-') { next(); return { k: 'neg', a: un() }; } const a = atom(); if (peek()?.t === 'op' && peek().v === '%') { next(); return { k: 'bin', op: '/', a, b: { k: 'num', v: 100 } }; } return a; };
  const atom = (): Node => {
    const p = next();
    if (!p) throw err('Formule incomplète', 'Incomplete formula', src.length);
    if (p.t === 'num') return { k: 'num', v: Number(p.v) };
    if (p.t === 'str') return { k: 'str', v: p.v };
    if (p.t === '(') { const a = or(); if (next()?.t !== ')') throw err('Parenthèse fermante manquante', 'Missing closing bracket', p.p); return a; }
    if (p.t === 'id') {
      if (peek()?.t === '(') {
        const f = ALIAS[strip(p.v).toUpperCase()];
        if (!f) throw err(`Fonction inconnue : ${p.v}`, `Unknown function: ${p.v}`, p.p);
        next(); const args: Node[] = [];
        if (peek()?.t !== ')') { args.push(or()); while (peek()?.t === ';') { next(); args.push(or()); } }
        if (next()?.t !== ')') throw err(`Parenthèse fermante manquante après ${f}`, `Missing closing bracket after ${f}`, p.p);
        return { k: 'call', f, args };
      }
      const v = FIELD_ALIAS[strip(p.v)];
      if (!v) throw err(`Champ inconnu : ${p.v}`, `Unknown field: ${p.v}`, p.p);
      return { k: 'field', v };
    }
    throw err(`« ${p.v} » inattendu`, `Unexpected “${p.v}”`, p.p);
  };
  const n = or();
  if (i < tk.length) throw err(`« ${tk[i].v} » inattendu`, `Unexpected “${tk[i].v}”`, tk[i].p);
  return n;
}

type Ctx = { rows: Row[]; e: number; ss: number; uses: Set<string> };
type V = number | string | boolean | null;
const band = (x: Row) => { const b = BANDS[x.gr]; const f = x.co === 1 ? 1.12 : 1; return { min: b.min * f, mid: b.mid * f, max: b.max * f }; };
function fieldOf(x: Row, f: string, m: number, c: Ctx): V {
  c.uses.add(f);
  const from = Math.max(c.ss, K0, x.h), to = x.t !== -1 ? Math.min(c.e, x.t) : c.e;
  switch (f) {
    case 'salaire': return salAt(x, m);
    case 'salaire_avant': return reviewOf(x).prev;
    case 'augmentation': return m >= REVIEW_M ? reviewOf(x).inc : 0;
    case 'eligible': return m >= REVIEW_M && reviewOf(x).eligible ? 1 : 0;
    case 'promu': return m >= REVIEW_M && reviewOf(x).promo ? 1 : 0;
    case 'note_perf': return reviewOf(x).perf;
    case 'compa': return salAt(x, m) / band(x).mid;
    case 'min_bande': return band(x).min;
    case 'milieu_bande': return band(x).mid;
    case 'max_bande': return band(x).max;
    case 'etp': return x.fte;
    case 'grade': return x.gr;
    case 'genre': return x.g === 0 ? 'F' : 'H';
    case 'age': return (m - x.dob) / 12;
    case 'anciennete': return (m - x.h) / 12;
    case 'departement': return DEPTS[x.d];
    case 'site': return SITES[x.s];
    case 'pays': return COUNTRIES[x.co];
    case 'contrat': return CONTRACTS[x.ct];
    case 'motif': return MOTIFS[x.rt] ?? 'Autre';
    case 'jours_absence': { let d = 0; for (let k = from; k <= to; k++) d += x.abs[k - K0] ?? 0; return d; }
    case 'jours_ouvres': return Math.max(0, to - from + 1) * 21.7 * x.fte;
    case 'heures_formation': { let h = 0; for (let k = Math.max(c.ss, K0); k <= c.e; k++) h += (x.th[k - K0] ?? 0) / 2; return h; }
    case 'cdi_ou_cdd': return x.ct <= 1 ? 1 : 0;
    case 'forme': { for (let k = Math.max(c.ss, K0); k <= c.e; k++) if (x.tr[k - K0]) return 1; return 0; }
  }
  return null;
}
const numOf = (v: V) => (typeof v === 'boolean' ? (v ? 1 : 0) : typeof v === 'number' ? v : null);
const q = (a: number[], p: number) => { if (!a.length) return null; const s = [...a].sort((u, v) => u - v); const i = (s.length - 1) * p, lo = Math.floor(i); return s[lo] + (s[Math.min(s.length - 1, lo + 1)] - s[lo]) * (i - lo); };

function ev(n: Node, c: Ctx, x?: Row, m?: number): V {
  switch (n.k) {
    case 'num': return n.v;
    case 'str': return n.v;
    case 'field': if (!x) throw err(`Le champ ${n.v} doit être dans une fonction, par exemple MOYENNE(${n.v})`, `Field ${n.v} must be inside a function, e.g. AVG(${n.v})`, 0); return fieldOf(x, n.v, m ?? c.e, c);
    case 'neg': { const v = numOf(ev(n.a, c, x, m)); return v === null ? null : -v; }
    case 'not': return !ev(n.a, c, x, m);
    case 'bin': {
      if (n.op === 'and') return !!ev(n.a, c, x, m) && !!ev(n.b, c, x, m);
      if (n.op === 'or') return !!ev(n.a, c, x, m) || !!ev(n.b, c, x, m);
      const a = ev(n.a, c, x, m), b = ev(n.b, c, x, m);
      if (['=', '<>'].includes(n.op)) { const eq = typeof a === 'string' || typeof b === 'string' ? strip(String(a)) === strip(String(b)) : numOf(a) === numOf(b); return n.op === '=' ? eq : !eq; }
      const u = numOf(a), v = numOf(b); if (u === null || v === null) return null;
      switch (n.op) { case '+': return u + v; case '-': return u - v; case '*': return u * v; case '/': return v === 0 ? null : u / v; case '<': return u < v; case '>': return u > v; case '<=': return u <= v; case '>=': return u >= v; }
      return null;
    }
    case 'call': {
      const cond = (arg?: Node) => (r: Row, mm: number) => !arg || !!ev(arg, c, r, mm);
      const pop = (mm: number) => c.rows.filter(r => active(r, mm));
      const vals = (l: Row[], mm: number) => { const [ex, cd] = n.args; if (!ex) throw err(`${n.f} attend une expression`, `${n.f} needs an expression`, 0); return l.filter(r => cond(cd)(r, mm)).map(r => numOf(ev(ex, c, r, mm))).filter((v): v is number => v !== null); };
      switch (n.f) {
        case 'COMPTER': return pop(c.e).filter(r => cond(n.args[0])(r, c.e)).length;
        case 'EFFECTIF_DEBUT': return pop(c.ss - 1).filter(r => cond(n.args[0])(r, c.ss - 1)).length;
        case 'SORTIES': return c.rows.filter(r => r.t >= c.ss && r.t <= c.e && cond(n.args[0])(r, r.t)).length;
        case 'ENTREES': return c.rows.filter(r => r.h >= c.ss && r.h <= c.e && cond(n.args[0])(r, r.h)).length;
        case 'MOIS_ECOULES': return c.e - c.ss + 1;
        case 'SOMME': return vals(pop(c.e), c.e).reduce((s, v) => s + v, 0);
        case 'SOMME_PERIODE': return vals(c.rows.filter(r => r.h <= c.e && (r.t === -1 || r.t >= c.ss)), c.e).reduce((s, v) => s + v, 0);
        case 'MOYENNE': { const l = vals(pop(c.e), c.e); return l.length ? l.reduce((s, v) => s + v, 0) / l.length : null; }
        case 'MEDIANE': return q(vals(pop(c.e), c.e), 0.5);
        case 'MIN': { const l = vals(pop(c.e), c.e); return l.length ? Math.min(...l) : null; }
        case 'MAX': { const l = vals(pop(c.e), c.e); return l.length ? Math.max(...l) : null; }
        case 'ECART_FH': {
          const [ex, g, cd] = n.args; if (!ex || !g || g.k !== 'field') throw err('ECART_FH(expression; champ), par exemple ECART_FH(salaire; grade)', 'GENDER_GAP(expression; field), e.g. GENDER_GAP(salaire; grade)', 0);
          const l = pop(c.e).filter(r => cond(cd)(r, c.e)); const groups = new Map<string, Row[]>();
          for (const r of l) { const k = String(fieldOf(r, g.v, c.e, c)); (groups.get(k) ?? groups.set(k, []).get(k)!).push(r); }
          let w = 0, s = 0;
          for (const rs of groups.values()) {
            const f = rs.filter(r => r.g === 0), h = rs.filter(r => r.g === 1);
            if (f.length < 5 || h.length < 5) continue;
            const av = (a: Row[]) => a.reduce((t, r) => t + (numOf(ev(ex, c, r, c.e)) ?? 0), 0) / a.length;
            s += (1 - av(f) / av(h)) * rs.length; w += rs.length;
          }
          return w ? s / w : null;
        }
      }
    }
  }
  return null;
}

/** Vérifie une formule. Renvoie null si elle est valide, sinon le message d'erreur. */
export function checkFormula(src: string): FormulaError | null {
  try { parse(src); return null; } catch (e) { return e instanceof FormulaError ? e : new FormulaError(String(e), String(e), 0); }
}

const cache = new Map<string, Node>();
const fieldsOf = (n: Node, out: Set<string>): Set<string> => {
  if (n.k === 'field') out.add(n.v);
  else if (n.k === 'bin') { fieldsOf(n.a, out); fieldsOf(n.b, out); }
  else if (n.k === 'not' || n.k === 'neg') fieldsOf(n.a, out);
  else if (n.k === 'call') n.args.forEach(a => fieldsOf(a, out));
  return out;
};
/** La formule utilise-t-elle une donnée de rémunération ? Elle n'est alors visible qu'avec le droit rémunération, et jamais sous 10 personnes. */
export function usesPay(src: string): boolean {
  try { return [...fieldsOf(parse(src), new Set())].some(f => PAY_FIELDS.has(f)); } catch { return false; }
}
/** Évalue une formule au mois e sur des lignes déjà filtrées (périmètre, contrats). null : non calculable ou sous le seuil de confidentialité. */
export function evalFormula(src: string, rows: Row[], e: number): number | null {
  let n = cache.get(src);
  if (!n) { try { n = parse(src); cache.set(src, n); } catch { return null; } }
  const span = (e % 12) + 1, ss = e - span + 1;
  const c: Ctx = { rows, e, ss, uses: new Set() };
  let v: V;
  try { v = ev(n, c); } catch { return null; }
  const out = numOf(v);
  if (out === null || !isFinite(out)) return null;
  const pop = rows.filter(r => active(r, e)).length;
  const pay = [...c.uses].some(f => PAY_FIELDS.has(f));
  if (pop < (pay ? PAY_MIN : MIN_GROUP)) return null;
  return out;
}
