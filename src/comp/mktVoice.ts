// À la voix : « Combien de personnes sont sous 80 % du marché avant et après la revue ? ».
import { norm } from '../util';
import { LANG } from '../i18n';
import type { VCtx, VReply } from '../v15Voice';
import { getComp } from './store';
import { marketSplit, bandLabels } from './MarketPosition';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
export function mktVoice(text: string, c: VCtx): VReply | null {
  const { s, act } = c;
  if (!['drh', 'hrbp', 'rh', 'ceo'].includes(s.role)) return null;
  const t = norm(text);
  if (!/(marche|market)/.test(t) || !/(avant|apres|before|after|tranche|band|\d+ ?%)/.test(t) || !/(revue|review|combien|how many|tranche|band|positionnement)/.test(t)) return null;
  const b = s.config.marketBands; const m = marketSplit(s, getComp(), b); const lab = bandLabels(b);
  act.go('benchmark', 'revue');
  const lines = lab.map((l, i) => `${l} : ${m.before[i]} → ${m.after[i]}`);
  return { text: L(`Sur ${m.total} salariés, avant puis après la revue. ${lines.join(' ; ')}. Les tranches se règlent dans Administration, Compensation, Benchmark.`, `Out of ${m.total} employees, before then after the review. ${lines.map(x => x.replace(' : ', ': ')).join('; ')}. Bands are set in Administration, Compensation, Benchmark.`) };
}
