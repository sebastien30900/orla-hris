// Qualification des mouvements internes dans le core HR : une embauche interne ou un changement de poste devient
// automatiquement une promotion, une évolution ou une mobilité, selon une règle réglée par l'Admin HRIS. Le HRBP peut requalifier.
import { LANG } from './i18n';
import { norm } from './util';
import type { VCtx, VReply } from './v15Voice';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
export type MoveCfg = { gradeUp: boolean; pct: number; evoMin: number };
export const DEFAULT_MOVES: MoveCfg = { gradeUp: true, pct: 10, evoMin: 1 };
export type MoveKind = 'promotion' | 'evolution' | 'mobilite';
export const MOVE_L: Record<MoveKind, () => string> = { promotion: () => L('Promotion', 'Promotion'), evolution: () => L('Évolution', 'Progression'), mobilite: () => L('Mobilité', 'Lateral move') };
const gNum = (g: string) => Number(g.replace(/\D/g, '')) || 0;

/** Qualifie un mouvement à partir des grades et de l'augmentation (en %). */
export function qualifyMove(from: string, to: string, pct: number, cfg: MoveCfg): { kind: MoveKind; why: string } {
  if (cfg.gradeUp && gNum(to) > gNum(from)) return { kind: 'promotion', why: L(`grade ${from} vers ${to}`, `grade ${from} to ${to}`) };
  if (pct >= cfg.pct) return { kind: 'promotion', why: L(`augmentation de ${pct} %, au moins ${cfg.pct} %`, `${pct}% raise, at least ${cfg.pct}%`) };
  if (pct >= cfg.evoMin) return { kind: 'evolution', why: L(`même grade, augmentation de ${pct} %, sous le seuil de ${cfg.pct} %`, `same grade, ${pct}% raise, below the ${cfg.pct}% threshold`) };
  return { kind: 'mobilite', why: L('même grade, sans augmentation significative', 'same grade, no significant raise') };
}
export const ruleText = (c: MoveCfg) => L(`Promotion : ${c.gradeUp ? 'le grade monte, ou ' : ''}l’augmentation atteint ${c.pct} %. Évolution : même grade et augmentation de ${c.evoMin} à ${c.pct} %. Sinon, mobilité.`,
  `Promotion: ${c.gradeUp ? 'the grade goes up, or ' : ''}the raise reaches ${c.pct}%. Progression: same grade and a raise from ${c.evoMin} to ${c.pct}%. Otherwise, lateral move.`);

/** À la voix : « Une promotion, c'est un changement de grade ou au moins 8 % d'augmentation ». */
export function movesVoice(text: string, c: VCtx): VReply | null {
  const { s, act, confirm } = c;
  if (s.role !== 'rh' && s.role !== 'drh') return null;
  const t = norm(text);
  if (!/(promotion|evolution|progression)/.test(t) || !/(defini|regle|c est|seuil|parametr|rule|means|threshold|\d+ ?%)/.test(t)) return null;
  const cur: MoveCfg = s.config.moves;
  const m = t.match(/(\d{1,2}) ?%/);
  const next: MoveCfg = { ...cur, pct: m ? Number(m[1]) : cur.pct, gradeUp: /grade/.test(t) ? !/(sans|pas|without|not).{0,15}grade/.test(t) : cur.gradeUp };
  act.go('parametrage', 'core/mouvements');
  if (!m && next.gradeUp === cur.gradeUp) return { text: ruleText(cur) + L(' Dis-moi ce que tu veux changer, par exemple « une promotion, c’est au moins 8 % d’augmentation ».', ' Tell me what to change, for example “a promotion means at least an 8% raise”.') };
  const ex = qualifyMove('G9', 'G9', 9, next);
  confirm(L('Définition de la promotion', 'Promotion definition'), [[L('Avant', 'Before'), ruleText(cur)], [L('Après', 'After'), ruleText(next)], [L('Exemple', 'Example'), L(`Même grade et +9 % : ${MOVE_L[ex.kind]().toLowerCase()}`, `Same grade and +9%: ${MOVE_L[ex.kind]().toLowerCase()}`)], [L('Effet', 'Effect'), L('Pour les mouvements à venir ; les événements passés gardent leur qualification.', 'For future moves; past events keep their qualification.')]],
    () => { act.setConfig({ moves: next } as never); return L('Règle mise à jour.', 'Rule updated.'); }, L('Appliquer', 'Apply'));
  return { text: L('Voici la règle avant et après. Tu confirmes ?', 'Here is the rule before and after. Confirm?') };
}
