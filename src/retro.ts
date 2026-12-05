// Dates d'effet rétroactives : un changement saisi aujourd'hui avec un effet passé. On ne touche pas aux bulletins déjà
// émis : Orla calcule le rappel (ou la reprise) mois par mois et le place dans le prochain export de paie.
import { LANG } from './i18n';
import { fmtDate } from './util';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
export type RetroCfg = { maxMonths: Record<'FR' | 'UK', number>; approver: 'drh' | 'hrbp' };
export const DEFAULT_RETRO: RetroCfg = { maxMonths: { FR: 3, UK: 3 }, approver: 'drh' };
const mStart = (d: string) => d.slice(0, 7) + '-01';
const nextM = (d: string) => { const [y, m] = d.split('-').map(Number); return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`; };

/**
 * Mois de paie déjà clôturés entre la date d'effet et aujourd'hui (la paie du mois en cours n'est pas encore partie),
 * et rappel brut total : (nouveau salaire annuel - salaire annuel payé) / 12 par mois, au prorata du premier mois.
 */
export function retroImpact(effect: string, today: string, annualPaid: number, annualNew: number) {
  const cur = mStart(today);
  if (effect >= cur) return null;
  const months: string[] = []; let amount = 0;
  for (let m = mStart(effect); m < cur; m = nextM(m)) {
    const days = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate();
    const from = m === mStart(effect) ? Number(effect.slice(8, 10)) : 1;
    amount += (annualNew - annualPaid) / 12 * ((days - from + 1) / days);
    months.push(m);
  }
  return { months, amount: Math.round(amount), payMonth: cur };
}
export const monthL = (m: string) => fmtDate(m, { short: true }).replace(/^1(er)? /, '');
export function retroText(r: NonNullable<ReturnType<typeof retroImpact>>, money: (n: number) => string) {
  const span = r.months.length > 1 ? L(`${monthL(r.months[0])} à ${monthL(r.months[r.months.length - 1])}`, `${monthL(r.months[0])} to ${monthL(r.months[r.months.length - 1])}`) : monthL(r.months[0]);
  return r.amount >= 0
    ? L(`Rappel de salaire de ${money(r.amount)} brut sur ${r.months.length} mois (${span}), versé avec la paie de ${monthL(r.payMonth)}. Les bulletins déjà émis ne sont pas modifiés.`, `Back pay of ${money(r.amount)} gross over ${r.months.length} month${r.months.length > 1 ? 's' : ''} (${span}), paid with the ${monthL(r.payMonth)} payroll. Payslips already issued are not changed.`)
    : L(`Trop-perçu de ${money(-r.amount)} brut sur ${r.months.length} mois (${span}), repris sur la paie de ${monthL(r.payMonth)}. Les bulletins déjà émis ne sont pas modifiés.`, `Overpayment of ${money(-r.amount)} gross over ${r.months.length} month${r.months.length > 1 ? 's' : ''} (${span}), recovered from the ${monthL(r.payMonth)} payroll. Payslips already issued are not changed.`);
}
