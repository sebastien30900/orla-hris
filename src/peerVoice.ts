// Benchmark entre entreprises à la voix.
// Tout rôle autorisé : « Comment se situe notre attrition par rapport au secteur ? », « Compare-nous aux entreprises de notre taille ».
// Admin HRIS et DRH : « Active le benchmark entre entreprises », « Désactive le benchmark pour les managers ».
import type { VCtx, VReply } from './v15Voice';
import { LANG, t as tx } from './i18n';
import { REP_ROLES, RepRole, fmtUnit } from './reporting/catalog';
import { PeerKey, PEER_META, MIN_CO, groupLabel, canPeer, better, posText, isPayKey, ownValues, isRawKey, CMP_KEYS, autoStat, fallbackText } from './reporting/peers';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
const ROLE_L: Record<RepRole, [string, string]> = { manager: ['les managers', 'managers'], hrbp: ['les HRBP', 'HRBPs'], drh: ['la DRH', 'the HR Director'], rh: ['l’Admin HRIS', 'the HRIS admin'], ceo: ['le CEO', 'the CEO'] };

const TOPIC = /(benchmark (entre |inter.?)?entreprises|(company|peer|companies) benchmark|autres entreprises|other companies|peer companies|\bsecteur\b|\bsector\b|\bindustry\b|notre taille|meme taille|same size|our size|entreprises (de|du) (notre|meme|ma)|companies (of|like) (our|us))/;

function keyOf(t: string): PeerKey | null {
  if (/(intention de rester|intent to stay)/.test(t)) return 'engIts';
  if (/inclusion/.test(t)) return 'engInc';
  if (/(bien.etre|well.?being)/.test(t)) return 'engWb';
  if (/engagement/.test(t)) return 'engE';
  if (/(ecart|egalite|gender pay|pay gap)/.test(t)) return 'gap';
  if (/(augmentation|raise|increase)/.test(t)) return /(femmes|women)/.test(t) ? 'incW' : 'incAvg';
  if (/(sous le minimum|below (the )?band)/.test(t)) return 'below';
  if (/(masse salariale|payroll)/.test(t)) return 'mass';
  if (/(compa.?ratio\b|\bcompa\b)/.test(t)) return 'compa';
  if (/(salaire|salary|pay\b|remuneration)/.test(t)) return 'median';
  if (/promotion/.test(t)) return 'promo';
  if (/(heures de formation|training hours|hours of training)/.test(t)) return 'hours';
  if (/(formation|formes|trained|training)/.test(t)) return 'trained';
  if (/(jours d.absence|days of absence|absence days)/.test(t)) return 'absDays';
  if (/(absenteisme|absenteeism|absence|sick)/.test(t)) return 'absRate';
  if (/(demission|volontaire|voluntary|resignation)/.test(t)) return 'vattr';
  if (/(moins d.un an|first.year|early)/.test(t)) return 'early';
  if (/(attrition|turnover|rotation|departs)/.test(t)) return 'attr';
  if (/(femmes en g10|women in g10|senior women)/.test(t)) return 'w10';
  if (/(part de femmes|share of women|women|femmes)/.test(t)) return 'women';
  if (/(anciennete|tenure|seniority)/.test(t)) return 'sen';
  if (/\b(age|ages)\b/.test(t)) return 'age';
  if (/(effectif|headcount)/.test(t)) return 'hc';
  return null;
}

export function peerVoice(t0: string, raw: string, c: VCtx): VReply | null {
  const t = t0 === raw ? t0 : `${t0} ${raw}`;
  const { s, act } = c; const cfg = s.peer; const role = s.role;
  const adminAsk = (role === 'rh' || role === 'drh') && /(active|desactive|enable|disable|turn (on|off)|coupe|arrete|ouvre|ferme|retire|stop)/.test(t) && /benchmark/.test(t) && !/(remuneration|salaire|marche|salary|market|\bpay\b)/.test(t);
  if (!TOPIC.test(t) && !adminAsk) return null;

  // Administration : activer, désactiver, partage, rôles
  if (adminAsk) {
    const off = /(desactive|disable|turn off|coupe|arrete|ferme|retire|stop)/.test(t);
    if (/(partage|share|sharing)/.test(t)) {
      act.setPeer({ share: !off, on: !off });
      return { text: off ? L('Orféo ne partage plus ses indicateurs : ses agrégats seront retirés du benchmark sous 30 jours, et la comparaison n’est plus disponible.', 'Orféo no longer shares its indicators: its aggregates will be removed from the benchmark within 30 days, and the comparison is no longer available.') : L('Orféo partage de nouveau ses indicateurs agrégés, la comparaison est disponible.', 'Orféo shares its aggregated indicators again, the comparison is available.') };
    }
    const roles = REP_ROLES.map(r => r[0]).filter(r => (r === 'manager' && /\bmanagers?\b/.test(t)) || (r === 'hrbp' && /\bhrbps?\b/.test(t)) || (r === 'drh' && /\b(drh|hr director)\b/.test(t)) || (r === 'rh' && /\b(admin|hris|sirh)\b/.test(t)) || (r === 'ceo' && /\bceo\b/.test(t)));
    if (roles.length) {
      const next = off ? cfg.roles.filter(r => !roles.includes(r)) : REP_ROLES.map(r => r[0]).filter(r => cfg.roles.includes(r) || roles.includes(r));
      act.setPeer({ roles: next });
      const who = roles.map(r => L(ROLE_L[r][0], ROLE_L[r][1])).join(L(' et ', ' and '));
      return { text: off ? L(`C’est fait : ${who} ne voient plus le benchmark entre entreprises.`, `Done: ${who} no longer see the company benchmark.`) : L(`C’est fait : ${who} voient le benchmark entre entreprises.`, `Done: ${who} now see the company benchmark.`) };
    }
    act.setPeer({ on: !off, share: !off });
    return { text: off ? L('Le benchmark entre entreprises est désactivé dans le reporting.', 'The company benchmark is now off in Reporting.') : L('Le benchmark entre entreprises est activé dans le reporting, pour les rôles cochés dans l’administration.', 'The company benchmark is now on in Reporting, for the roles ticked in Administration.') };
  }

  // Comparaison : rôles du reporting seulement
  if (!['manager', 'hrbp', 'drh', 'rh', 'ceo'].includes(role)) return null;
  if (!cfg.on) return { text: L('Le benchmark entre entreprises n’est pas activé. L’Admin HRIS peut l’activer dans Administration, Reporting.', 'The company benchmark is not enabled. The HRIS admin can turn it on in Administration, Reporting.') };
  if (!canPeer(cfg, role)) return { text: L('Le benchmark entre entreprises n’est pas ouvert à ton rôle.', 'The company benchmark is not open to your role.') };
  const mgr = role === 'manager';
  const who = mgr ? L('ta ligne', 'your team') : 'Orféo'; const Who = mgr ? L('Ta ligne', 'Your team') : 'Orféo';
  const k = keyOf(t);
  if (k && isPayKey(k) && mgr) return { text: L('La rémunération n’est pas accessible aux managers, même en benchmark.', 'Pay data is not available to managers, even in the benchmark.') };
  const own = ownValues(mgr);
  act.go('reporting');
  const grp = tx(groupLabel('both'));
  const EN = LANG === 'en';
  if (k) {
    const m = PEER_META[k]; const lab = tx(m.label);
    if (isRawKey(k)) return { text: L(`Le benchmark ne compare que des ratios et des pourcentages : ${lab.toLowerCase()} est un nombre brut, qui dépend surtout de la taille de l’entreprise. Compare plutôt l’attrition, la part de femmes ou l’absentéisme.`, `The benchmark only compares ratios and percentages: ${lab.toLowerCase()} is a raw number that mostly depends on company size. Compare attrition, share of women or absence rate instead.`) };
    const st = autoStat(k); const v = own[k];
    if (!st.ok) return { text: L(`Pas de comparaison possible pour ${lab.toLowerCase()} : moins de ${MIN_CO} entreprises l’ont partagé, même en élargissant au secteur ou à la taille.`, `No comparison possible for ${lab.toLowerCase()}: fewer than ${MIN_CO} companies shared it, even widening to sector or size.`) };
    const grpK = tx(groupLabel(st.g)) + (st.fine ? '' : (EN ? ', ' : ', ') + fallbackText(st, EN));
    if (v === null || v === undefined) return { text: L(`Pas assez de personnes dans ${who} pour calculer cet indicateur.`, `Not enough people in ${who} to compute this indicator.`) };
    const f = (x: number) => fmtUnit(m.unit, x); const b = better(v, st, m.good);
    const pos = LANG === 'en' ? ({ 'dans le quart le plus bas': 'in the lowest quarter', 'sous la médiane': 'below the median', 'au-dessus de la médiane': 'above the median', 'dans le quart le plus haut': 'in the highest quarter' } as Record<string, string>)[posText(v, st)] : posText(v, st);
    const verdict = b === null ? '' : b ? L(', c’est mieux que la plupart', ', better than most') : L(', c’est un point d’attention', ', a point to watch');
    return { text: L(`${lab} : ${f(v)} pour ${who}, contre une médiane de ${f(st.med)} chez ${st.n} entreprises (${grpK}). ${Who} est ${pos}${verdict}. J’ai ouvert le reporting avec la comparaison.`,
      `${lab}: ${f(v)} for ${who}, against a median of ${f(st.med)} across ${st.n} companies (${grpK}). ${Who} is ${pos}${verdict}. I opened Reporting with the comparison.`) };
  }
  // Vue d'ensemble : meilleurs et moins bons indicateurs par rapport à la médiane
  const rows = CMP_KEYS.filter(x => PEER_META[x].good !== 'none' && !(mgr && isPayKey(x))).map(x => ({ x, st: autoStat(x), v: own[x] }))
    .filter(r => r.st.ok && r.v !== null && r.v !== undefined && r.st.med)
    .map(r => ({ ...r, d: ((r.v as number) - r.st.med) / Math.abs(r.st.med) * (PEER_META[r.x].good === 'up' ? 1 : -1) }))
    .sort((a, b) => b.d - a.d);
  const name = (x: PeerKey) => tx(PEER_META[x].label).toLowerCase();
  const top = rows.filter(r => r.d > 0.05).slice(0, 2).map(r => name(r.x)); const low = rows.filter(r => r.d < -0.05).slice(-2).reverse().map(r => name(r.x));
  return { text: L(`Je compare ${who} aux entreprises du groupe ${grp}. ${top.length ? `Mieux que la médiane : ${top.join(' et ')}.` : ''} ${low.length ? `Points d’attention : ${low.join(' et ')}.` : ''} Tous les indicateurs comparés sont dans le tableau en haut du reporting.`,
    `I’m comparing ${who} with companies in the group ${grp}. ${top.length ? `Better than the median: ${top.join(' and ')}.` : ''} ${low.length ? `Points to watch: ${low.join(' and ')}.` : ''} Every compared indicator is in the table at the top of Reporting.`).replace(/\s+/g, ' ') };
}
