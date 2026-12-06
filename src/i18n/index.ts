// Langue de l'interface. Le code source reste en français ; en anglais, un observateur du DOM
// remplace les textes affichés grâce au dictionnaire en.json (chaînes exactes et modèles avec {0}).
import EN0 from './en.json';
import UX from './en-ux.json';
import SK from './en-skills.json';
import COMP from './en-comp.json';
import TR from './en-talent.json';
import ENV from './en-env.json';
import CAND from './en-cand.json';
import V5 from './en-v5.json';
import V6 from './en-v6.json';
import ORLA from './en-orla.json';
import GRP from './en-group.json';
const EN = { ...EN0, ...UX, ...SK, ...TR, ...COMP, ...ENV, ...CAND, ...V5, ...V6, ...ORLA, ...GRP } as Record<string, string>;

export type Lang = 'en' | 'fr';
const KEY = 'vela-lang';
let saved: string | null = null;
try { saved = localStorage.getItem(KEY); } catch { /* stockage indisponible */ }
export let LANG: Lang = saved === 'fr' ? 'fr' : 'en';
const subs = new Set<(l: Lang) => void>();
export function onLang(f: (l: Lang) => void) { subs.add(f); return () => { subs.delete(f); }; }
export function setLang(l: Lang) { LANG = l; try { localStorage.setItem(KEY, l); } catch { /* ignore */ } document.documentElement.lang = l; cache.clear(); subs.forEach(f => f(l)); }

const exact = new Map<string, string>();
type Tpl = { re: RegExp; en: string; lit: number };
const byPrefix = new Map<string, Tpl[]>();
const loose: Tpl[] = [];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PFX = 5;
for (const [fr, en] of Object.entries(EN as Record<string, string>)) {
  if (!/\{\d\}/.test(fr)) { exact.set(fr, en); continue; }
  const parts = fr.split(/\{\d\}/);
  const order = [...fr.matchAll(/\{(\d)\}/g)].map(m => Number(m[1]));
  const re = new RegExp('^' + parts.map(esc).join('(.*?)') + '$', 's');
  let k = 0; const en2 = en.replace(/\{(\d)\}/g, (_, d) => '{' + order.indexOf(Number(d)) + '}'); void k;
  const t = { re, en: en2, lit: parts.join('').length };
  if (parts[0].length >= PFX) { const p = parts[0].slice(0, PFX); (byPrefix.get(p) ?? byPrefix.set(p, []).get(p)!).push(t); } else loose.push(t);
}
// Les modèles les plus spécifiques d'abord
for (const l of byPrefix.values()) l.sort((a, b) => b.re.source.length - a.re.source.length);
loose.sort((a, b) => b.re.source.length - a.re.source.length);

const cache = new Map<string, string | null>();
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOIS_C = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DATE_RE = new RegExp(`\\b(?:(${JOURS.join('|')}) )?(\\d{1,2}|1er) (${[...MOIS, ...MOIS_C].map(esc).join('|')})(?: (\\d{4}))?`, 'g');

const MY_RE = new RegExp(`(?<![\\p{L}])(${MOIS.join('|')}) (\\d{4})`, 'gu');
/** Petites conversions génériques : dates en toutes lettres, euros, décimales. */
function generic(s: string) {
  return s
    .replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2')
    .replace(DATE_RE, (_m, j, d, mo, y) => { const full = MOIS.indexOf(mo); const i = full >= 0 ? full : MOIS_C.indexOf(mo); const m = full >= 0 ? MONTHS[i] : MONTHS[i].slice(0, 3); return `${j ? DAYS[JOURS.indexOf(j)] + ' ' : ''}${d === '1er' ? 1 : d} ${m}${y ? ' ' + y : ''}`; })
    .replace(MY_RE, (_m, mo, y) => MONTHS[MOIS.indexOf(mo)] + ' ' + y)
    .replace(/(\d[\d\u202f\u00a0 ]*\d|\d)(\.\d+)?[\u202f\u00a0 ]?(k?)€/g, (_m, a, dec, k) => '€' + a.replace(/[\u202f\u00a0 ]/g, ',') + (dec ?? '') + k)
    .replace(/(\d)[\u202f\u00a0 ]?%/g, '$1%');
}

/** Valeur insérée dans un modèle : traduite telle quelle, ou avec une majuscule (« dépassé » comme « Dépassé »). */
function trPart(v: string): string {
  const k = v.replace(/\s+/g, ' ').trim();
  const c = k.charAt(0).toUpperCase() + k.slice(1);
  const low = (x: string) => x.charAt(0).toLowerCase() + x.slice(1);
  const e1 = exact.get(k); if (e1 !== undefined) return e1;
  if (c !== k) { const e2 = exact.get(c); if (e2 !== undefined) return low(e2); }
  const r = tr(k); if (r !== null) return r;
  if (c !== k) { const r2 = tr(c); if (r2 !== null) return low(r2); }
  return v;
}

/** Traduit un texte affiché (renvoie null si rien à faire). */
export function tr(raw: string): string | null {
  const key = raw.replace(/\s+/g, ' ').trim();
  if (!key || !/[A-Za-zÀ-ÿ€]/.test(key)) return null;
  if (cache.has(key)) return cache.get(key)!;
  let out: string | null = exact.get(key) ?? null;
  if (out === null) {
    const cands = [...(byPrefix.get(key.slice(0, PFX)) ?? []), ...loose];
    for (const t of cands) {
      const m = t.re.exec(key);
      if (m) { out = t.en.replace(/\{(\d)\}/g, (_, d) => { const v = m[Number(d) + 1] ?? ''; return v ? trPart(v) : ''; }); break; }
    }
  }
  if (out === null) { const g = generic(key); out = g !== key ? g : null; }
  cache.set(key, out);
  return out;
}

/** Message composé de plusieurs phrases (réponses locales d’Orla) : traduit en entier si possible, sinon phrase par phrase. */
/** Comme tr, mais un modèle « lâche » (sans préfixe) ne s'applique que s'il couvre une bonne part de la phrase. */
function trPiece(raw: string): string | null {
  const key = raw.replace(/\s+/g, ' ').trim();
  const ex = exact.get(key);
  if (ex !== undefined) return ex;
  const cands = [...(byPrefix.get(key.slice(0, PFX)) ?? []), ...loose.filter(t => t.lit / Math.max(1, key.length) >= 0.2)];
  for (const t of cands) {
    const m = t.re.exec(key);
    if (m) return t.en.replace(/\{(\d)\}/g, (_, d) => { const v = m[Number(d) + 1] ?? ''; return v ? trPart(v) : ''; });
  }
  return null;
}

export function trText(s: string): string {
  if (LANG !== 'en') return s;
  // Phrase par phrase, en essayant d'abord les groupes de phrases les plus longs (définitions, intros sur plusieurs phrases).
  const ps = s.split(/(?<=[.?!»])\s+(?=[A-ZÀ-ÖØ-Ý«0-9])/);
  const out: string[] = [];
  for (let i = 0; i < ps.length;) {
    let done = false;
    for (let n = Math.min(5, ps.length - i); n >= 1 && !done; n--) { const k = ps.slice(i, i + n).join(' '); const r = n > 1 ? exact.get(k) ?? null : trPiece(k); if (r !== null) { out.push(r); i += n; done = true; } }
    if (!done) out.push(ps[i++]);
  }
  return out.join(' ').replace(/(\d),(\d)(?!\d)/g, '$1.$2').replace(/(\d) %/g, '$1%');
}

/** Traduction pour le code (toasts, voix, prompts) : renvoie le texte d'origine si inconnu. */
export const t = (s: string) => (LANG === 'en' ? tr(s) ?? s : s);

const ATTRS = ['placeholder', 'title', 'aria-label'];
function fixText(n: Text) {
  const p = n.parentElement;
  if (!p || p.closest('script,style,textarea,[data-noi18n]')) return;
  const v = n.data; const r = tr(v);
  if (r !== null && r !== v.trim()) { const lead = v.match(/^\s*/)![0], tail = v.match(/\s*$/)![0]; n.data = lead + r + (v.trim() ? tail : ''); }
}
function fixEl(e: Element) {
  for (const a of ATTRS) { const v = e.getAttribute(a); if (v) { const r = tr(v); if (r !== null && r !== v) e.setAttribute(a, r); } }
}
function walk(root: Node) {
  if (root.nodeType === 3) return fixText(root as Text);
  if (root.nodeType !== 1) return;
  const el = root as Element;
  if (el.closest('script,style,[data-noi18n]')) return;
  fixEl(el);
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n: Node | null;
  while ((n = w.nextNode())) n.nodeType === 3 ? fixText(n as Text) : fixEl(n as Element);
}

let obs: MutationObserver | null = null;
export function startI18n(root: HTMLElement) {
  document.documentElement.lang = LANG;
  obs?.disconnect(); obs = null;
  if (LANG !== 'en') return;
  walk(root);
  obs = new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'characterData') fixText(m.target as Text);
      else if (m.type === 'attributes') fixEl(m.target as Element);
      else m.addedNodes.forEach(walk);
    }
  });
  obs.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
