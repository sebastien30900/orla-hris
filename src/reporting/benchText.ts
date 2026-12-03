import { JOB_FAMILIES } from './engine';
import { cells, BENCH_MIN } from './bench';

const k = (v: number) => Math.round(v / 1000) + ' k€';
const ALIASES: [RegExp, string][] = [[/product|produit/, 'Product Management'], [/design/, 'Design'], [/développ|dev|ingénieur|engineer/, 'Ingénierie logicielle'], [/data/, 'Data'], [/vente|sales|commercial/, 'Ventes'], [/marketing/, 'Marketing'], [/customer|success|support/, 'Customer Success'], [/finance|contrôle/, 'Finance'], [/rh|ressources humaines/, 'Ressources humaines'], [/opération|logistique/, 'Opérations']];

/** Réponse texte sur le benchmark de rémunération, adaptée au rôle. */
export function benchSummary(q: string, role: string): string {
  const t = q.toLowerCase();
  const country = /londres|uk|royaume/.test(t) ? 1 : 0;
  const all = cells(country);
  const jfName = ALIASES.find(([re]) => re.test(t))?.[1];
  const gr = Number((t.match(/\bg\s?(\d{1,2})\b/) || [])[1]) || null;
  const internal = role === 'rh' || role === 'drh' || role === 'ceo';
  if (jfName) {
    const c = all.filter(x => x.jf === JOB_FAMILIES.indexOf(jfName) && (!gr || x.gr === gr) && x.n >= BENCH_MIN);
    if (!c.length) return `Pas assez de points de marché pour ${jfName}${gr ? ' G' + gr : ''} sur 12 mois (minimum ${BENCH_MIN}).`;
    return c.map(x => `${jfName} G${x.gr} : marché de ${k(x.p25)} à ${k(x.p75)}, médiane ${k(x.p50)} sur ${x.n} points${internal && x.compa ? `, Orféo à ${k(x.own!)} soit un compa-ratio de ${x.compa.toFixed(2).replace('.', ',')}` : ''}`).join('. ') + '.' + (internal ? '' : ' Les salaires internes sont réservés à l’équipe C&B.');
  }
  if (!internal) return 'Dis-moi la job family et le grade, par exemple « product manager G9 », et je te donne la fourchette du marché.';
  const low = all.filter(x => x.compa !== null && x.compa < 0.95).sort((a, b) => a.compa! - b.compa!);
  if (!low.length) return 'Toutes les populations couvertes sont dans la fourchette du marché.';
  return `${low.length} populations sont sous la médiane du marché. Les plus exposées : ${low.slice(0, 3).map(x => `${JOB_FAMILIES[x.jf]} G${x.gr} (compa-ratio ${x.compa!.toFixed(2).replace('.', ',')}, ${x.below} salariés sous le premier quartile)`).join(', ')}. Je te conseille de les cibler dans la prochaine revue de rémunération.`;
}
