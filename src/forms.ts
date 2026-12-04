import { LANG } from './i18n';
// Formulaires RH fictifs : revue annuelle (auto-évaluation et manager), entretien de parcours professionnel, feedback ascendant.
import { ALL, hash, PROFILES } from './team';
import { cap } from './claude';

export type FormStatus = 'a_faire' | 'en_cours' | 'termine';
export type FormInst = {
  id: string; tpl: 'revue' | 'pro' | 'essai' | 'upward' | 'bienetre'; person: string; due: string;
  selfStatus: FormStatus; mgrStatus: FormStatus;
  selfPerf?: number; mgrPerf?: number; wellbeing?: number;
  strengths?: string; improve?: string; text?: string;
  selfStrengths?: string; selfImprove?: string;
  /** Réponses détaillées : notes par objectif et par compétence, notes retenues, réponses de l'entretien pro et du bien-être. */
  ans?: Record<string, string | number | boolean>;
  /** Bien-être 2026, note de 1 à 10, remplie par le collaborateur seul. */
  wb10?: number;
  /** Campagne passée (archivée) : année de la campagne, libellé et date de signature. */
  past?: string; label?: string; signed?: string;
};
/** Libellé d'une instance : celui de la campagne passée, sinon celui du modèle. */
export const formLabel = (f: FormInst) => f.label ?? TPL_L[f.tpl];
export const TPL_L: Record<FormInst['tpl'], string> = { revue: 'Revue annuelle 2026', pro: 'Entretien de parcours professionnel', essai: 'Bilan de fin de période d’essai', upward: 'Feedback à mon manager', bienetre: 'Bien-être 2026' };
/** Formulaires remplis par le collaborateur seul, sans partie manager. */
export const SOLO = (t: FormInst['tpl']) => t === 'bienetre';
/** Le formulaire est-il terminé pour toutes les parties prenantes ? */
export const isDone = (f: FormInst) => f.selfStatus === 'termine' && (SOLO(f.tpl) || f.mgrStatus === 'termine');
export const WB10_ALERT = 5; // à 5 ou moins, le HRBP recontacte le collaborateur

/** Compétences génériques évaluées dans la revue annuelle. */
export const COMPETENCIES: { id: string; label: string; desc: string }[] = [
  { id: 'comm', label: 'Communication', desc: 'Partage une information claire, écoute et adapte son message.' },
  { id: 'collab', label: 'Collaboration', desc: 'Travaille en confiance avec son équipe et les autres services.' },
  { id: 'client', label: 'Orientation client', desc: 'Comprend les besoins des clients internes et externes et y répond.' },
  { id: 'pb', label: 'Résolution de problèmes', desc: 'Analyse les situations et propose des solutions concrètes.' },
  { id: 'own', label: 'Autonomie et responsabilité', desc: 'Prend des initiatives et tient ses engagements.' },
  { id: 'adapt', label: 'Adaptabilité', desc: 'S’adapte au changement et apprend vite.' },
];
/** Pondération de la note globale suggérée. */
export const W_OBJ = 0.6, W_CMP = 0.4;

/** Étapes du workflow de chaque modèle, et étape courante d'une instance. */
export const FLOW: Record<FormInst['tpl'], string[]> = {
  revue: ['Auto-évaluation', 'Évaluation manager', 'Calibration RH', 'Entretien', 'Signatures'],
  pro: ['Préparation collaborateur', 'Entretien avec le manager', 'Compte rendu', 'Signatures'],
  essai: ['Avis du collaborateur', 'Décision du manager', 'Validation RH'],
  upward: ['Feedback du collaborateur'],
  bienetre: ['Réponse du collaborateur'],
};
export function flowStep(f: FormInst) {
  if (f.past || f.signed) return FLOW[f.tpl].length;
  if (f.tpl === 'bienetre' || f.tpl === 'upward') return f.selfStatus === 'termine' ? 1 : 0;
  // Le compte rendu du manager clôt l'entretien, même si la préparation n'a pas été envoyée.
  if (f.tpl === 'pro') return f.mgrStatus === 'termine' ? 3 : f.selfStatus === 'termine' ? 1 : 0;
  if (f.selfStatus !== 'termine') return 0;
  if (f.mgrStatus !== 'termine') return 1;
  return 2;
}
export const PERF_L = ['', 'Insuffisant', 'À améliorer', 'Conforme aux attentes', 'Au-dessus des attentes', 'Exceptionnel'];
/** Définitions des niveaux, pour aider le manager et le collaborateur à noter de la même façon. */
export const PERF_D = ['',
  'Les attentes du poste ne sont pas atteintes sur l’essentiel. Un plan d’accompagnement est nécessaire.',
  'Une partie des attentes est atteinte, avec des écarts réguliers sur des points importants. Des progrès sont attendus à court terme.',
  'Le travail attendu est fait, avec la qualité attendue et dans les délais. C’est le niveau d’une personne pleinement dans son poste : une bonne note.',
  'Les attentes sont dépassées de façon régulière sur plusieurs points importants. La personne apporte plus que ce que le poste demande.',
  'Les résultats et le comportement dépassent nettement les attentes toute l’année et servent d’exemple. Niveau rare, à justifier par des faits.'];
export const OBJ_L = ['', 'Non atteint', 'Partiellement atteint', 'Atteint', 'Dépassé', 'Largement dépassé'];
export const OBJ_D = ['',
  'Moins de la moitié du résultat attendu, sans raison extérieure qui l’explique.',
  'Une partie du résultat est obtenue, l’essentiel reste à faire.',
  'Le résultat attendu est obtenu, dans les délais prévus.',
  'Le résultat dépasse la cible, ou il est obtenu bien avant l’échéance.',
  'Le résultat dépasse très nettement la cible, avec un impact visible au-delà de l’équipe.'];
export const CMP_L = ['', 'Non démontrée', 'En développement', 'Maîtrisée', 'Avancée', 'Référence'];
export const CMP_D = ['',
  'Le comportement attendu est rarement observé.',
  'Le comportement est observé par moments, avec besoin d’appui.',
  'Le comportement est observé de façon régulière, en autonomie.',
  'C’est un point fort reconnu : la personne aide les autres à progresser.',
  'La personne est une référence sur ce point pour toute l’entreprise.'];
export const WB_L = ['', 'Très difficile', 'Difficile', 'Correct', 'Bien', 'Très bien'];

// Valeurs choisies pour illustrer les répartitions, notes basses et écarts.
const FIX: Record<string, Partial<FormInst>> = {
  hugo: { selfPerf: 4, mgrPerf: 4, wellbeing: 2, selfStatus: 'termine', mgrStatus: 'a_faire' },
  sami: { selfPerf: 5, mgrPerf: 3, wellbeing: 4, selfStatus: 'termine', mgrStatus: 'a_faire' },
  lea: { selfPerf: 4, mgrPerf: 4, wellbeing: 4, selfStatus: 'termine', mgrStatus: 'termine' },
  elise: { selfPerf: 3, wellbeing: 3, selfStatus: 'termine', mgrStatus: 'en_cours', mgrPerf: 3 },
  paul: { selfStatus: 'a_faire', mgrStatus: 'a_faire' },
  yanis: { selfPerf: 2, mgrPerf: 4, wellbeing: 2, selfStatus: 'termine', mgrStatus: 'termine' },
  chloe: { selfPerf: 4, mgrPerf: 2, wellbeing: 3, selfStatus: 'termine', mgrStatus: 'termine' },
  ana: { selfStatus: 'en_cours', mgrStatus: 'a_faire' },
  theo: { selfPerf: 3, mgrPerf: 3, wellbeing: 1, selfStatus: 'termine', mgrStatus: 'termine' },
  oscar: { selfPerf: 5, mgrPerf: 5, wellbeing: 4, selfStatus: 'termine', mgrStatus: 'termine' },
  malik: { selfPerf: 4, mgrPerf: 5, wellbeing: 3, selfStatus: 'termine', mgrStatus: 'termine' },
  louis: { selfStatus: 'a_faire', mgrStatus: 'a_faire', selfPerf: undefined, mgrPerf: undefined, wellbeing: undefined },
};

/** Années des revues passées d'une personne, alignées sur son parcours (au plus les quatre dernières). */
export function pastReviewYears(pid: string, hireDate: string) {
  const tl = PROFILES[pid]?.timeline;
  if (tl) return tl.filter(x => x.kind === 'revue').map(x => Number(x.title.match(/(\d{4})/)?.[1])).filter(y => y >= 2022 && y <= 2025);
  const out: number[] = []; for (let y = Math.max(2022, Number(hireDate.slice(0, 4))); y <= 2025; y++) out.push(y); return out;
}
/** Note globale d'une revue passée : celle du parcours si elle existe, sinon dérivée de la personne. */
export function pastPerf(pid: string, y: number) {
  const d = PROFILES[pid]?.timeline.find(x => x.kind === 'revue' && x.title.includes(String(y)))?.detail ?? '';
  const i = PERF_L.findIndex((l, k) => k > 0 && d.toLowerCase().includes(l.toLowerCase()));
  return i > 0 ? i : hash(pid) > 0.6 ? 4 : 3;
}

export function seedForms(): FormInst[] {
  const out: FormInst[] = [];
  for (const p of ALL) {
    if ((p.exitDate && p.exitDate < '2026-12-03') || (p.hireDate && p.hireDate > '2026-12-03') || p.id === 'thomas') continue;
    const r = hash(p.id + 'f');
    const done = r > 0.35;
    const base: FormInst = {
      id: 'f-' + p.id, tpl: 'revue', person: p.id, due: '2027-01-29',
      selfStatus: done ? 'termine' : r > 0.15 ? 'en_cours' : 'a_faire', mgrStatus: r > 0.55 ? 'termine' : r > 0.25 ? 'en_cours' : 'a_faire',
      selfPerf: done ? 3 + Math.floor(r * 2.4) : undefined, mgrPerf: r > 0.55 ? 3 + Math.floor(((r * 7) % 1) * 2.2) : undefined, wellbeing: done ? 2 + Math.floor(((r * 13) % 1) * 3.9) : undefined,
      ...FIX[p.id],
    };
    out.push(base);
    if (r < 0.3 || p.id === 'nora' || p.id === 'lea' || p.id === 'louis') out.push({ id: 'p-' + p.id, tpl: 'pro', person: p.id, due: '2027-03-31', selfStatus: 'a_faire', mgrStatus: p.id === 'lea' ? 'a_faire' : 'en_cours' });
  }
  // Bien-être 2026 : réponse sur 10, dérivée du bien-être de la revue pour garder des données cohérentes.
  for (const f of out.filter(x => x.tpl === 'revue')) {
    const r = hash(f.person + 'wb');
    const wb10 = f.wellbeing ? Math.max(1, Math.min(10, f.wellbeing * 2 - (r > 0.7 ? 1 : 0))) : undefined;
    const st: FormStatus = f.person === 'louis' ? 'a_faire' : wb10 ? 'termine' : r > 0.5 ? 'en_cours' : 'a_faire';
    out.push({ id: 'b-' + f.person, tpl: 'bienetre', person: f.person, due: '2026-12-18', selfStatus: st, mgrStatus: 'termine', wb10: st === 'termine' ? wb10 : undefined });
  }
  // Campagnes passées (2022 à 2025), consultables depuis le profil, le parcours et l'onglet Formulaires (filtre « Terminés »).
  for (const p of ALL) {
    if ((p.exitDate && p.exitDate < '2026-12-03') || p.id === 'thomas' || !p.hireDate) continue;
    const r = hash(p.id + 'past');
    for (const y of pastReviewYears(p.id, p.hireDate)) {
      const mgr = pastPerf(p.id, y), self = Math.max(2, Math.min(5, mgr + (r > 0.75 ? 1 : r < 0.2 ? -1 : 0)));
      out.push({ id: `h${y % 100}-${p.id}`, tpl: 'revue', person: p.id, due: `${y + 1}-01-30`, selfStatus: 'termine', mgrStatus: 'termine', selfPerf: self, mgrPerf: mgr, past: String(y), label: `Revue annuelle ${y}`, signed: `${y + 1}-02-${String(3 + Math.floor(r * 20)).padStart(2, '0')}` });
    }
    if (p.hireDate < '2022-09-01') out.push({ id: 'hp22-' + p.id, tpl: 'pro', person: p.id, due: '2022-11-30', selfStatus: 'termine', mgrStatus: 'termine', past: '2022', label: 'Entretien professionnel 2022', signed: '2022-11-' + String(8 + Math.floor(r * 18)).padStart(2, '0') });
  }
  out.push({ id: 'p-ana-essai', tpl: 'essai', person: 'ana', due: '2027-01-04', selfStatus: 'termine', mgrStatus: 'a_faire' });
  out.push({ id: 'u-marc', tpl: 'upward', person: 'marc', due: '2026-12-18', selfStatus: 'a_faire', mgrStatus: 'a_faire' });
  return out;
}

const SMART_KPI = /\d|%|kpi|taux|nombre|score|nps|€|k€/i;
const SMART_TIME = /(d['’]ici|avant|fin|janv|févr|mars|avr|mai|juin|juil|août|sept|oct|nov|déc|trimestre|semestre|T[1-4]\b|20\d\d|mois|semaine)/i;
/** Vérifie qu'un objectif est SMART : indicateur mesurable et échéance. */
export function smartCheck(t: string) {
  const miss: string[] = [];
  if (t.trim().length < 8) return { ok: true, miss, fix: '' };
  if (!SMART_KPI.test(t)) miss.push('un indicateur mesurable');
  if (!SMART_TIME.test(t)) miss.push('une échéance');
  const fix = miss.length ? `${t.trim().replace(/\.$/, '')}${!SMART_KPI.test(t) ? ', mesuré par un indicateur chiffré (ex. +15 %)' : ''}${!SMART_TIME.test(t) ? ' d’ici fin juin 2027' : ''}` : '';
  return { ok: !miss.length, miss, fix };
}

/** Reformulations et traduction : IA du viewer si disponible, sinon variantes préparées. */
export async function rephrase(text: string): Promise<string[]> {
  const sample = await cap('sample');
  if (sample && text.trim()) {
    try {
      const out = await sample.json(`Propose deux reformulations professionnelles, bienveillantes et factuelles de ce commentaire d'évaluation, en ${LANG === 'en' ? 'anglais' : 'français'}, sans tiret long ni astérisques. Réponds uniquement avec un tableau JSON de deux chaînes.\n\nTexte : """${text}"""`, { modelTier: 'quick' });
      if (Array.isArray(out) && out.length) return out.slice(0, 2).map(String);
    } catch { /* repli local */ }
  }
  const t = text.trim().replace(/\s+/g, ' ');
  const low = lowFirst(t), end = /[.!?]$/.test(t) ? '' : '.';
  return [
    `Sur la période, ${low}${end} Je te propose qu’on en fasse un point régulier lors de nos 1:1.`,
    `Ce que j’ai observé : ${low}${end} L’impact sur l’équipe est réel, et je compte sur toi pour continuer dans cette direction.`,
  ];
}

export async function translate(text: string, to: 'en' | 'fr'): Promise<string> {
  const sample = await cap('sample');
  if (sample && text.trim()) {
    try { const r = await sample(`Traduis ce texte en ${to === 'en' ? 'anglais' : 'français'} professionnel, sans tiret long ni astérisques. Réponds uniquement avec la traduction.\n\n${text}`, { modelTier: 'quick' }); return r.text.trim(); } catch { /* repli */ }
  }
  return to === 'en' ? localEn(text) : text;
}

const STARTERS = /^(Il|Elle|Le|La|Les|Un|Une|Je|J’|J'|Tu|On|Nous|Son|Sa|Ses|Ce|Cette|Être|Les)\b/;
/** Met une minuscule en tête sauf si le texte commence par un prénom. */
export function lowFirst(t: string) { return STARTERS.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t; }

// Traduction de repli pour la démo hors ligne : phrases types des formulaires.
const EN: [RegExp, string][] = [
  [/^Sur la période, /i, 'Over the period, '],
  [/^Ce que j’ai observé : /i, 'What I observed: '],
  [/Je te propose qu’on en fasse un point régulier lors de nos 1:1\./, 'I suggest we review this regularly in our 1:1s.'],
  [/L’impact sur l’équipe est réel, et je compte sur toi pour continuer dans cette direction\./, 'The impact on the team is real, and I count on you to keep going in this direction.'],
  [/(\p{Lu}[\p{L}-]+) a très bien piloté le lancement du module de suivi, il a su embarquer les Sales et le support\./u, '$1 led the launch of the tracking module very well and brought Sales and Support on board.'],
  [/il peut déléguer davantage et formaliser plus tôt les arbitrages avec la tech\./i, 'there is room to delegate more and to formalise trade-offs with Tech earlier.'],
  [/J’apprécie la clarté des priorités données en début de trimestre\./, 'I appreciate how clearly priorities are set at the start of each quarter.'],
  [/J’aimerais plus de visibilité sur les arbitrages budgétaires pour mieux préparer l’équipe\./, 'I would like more visibility on budget trade-offs so I can better prepare the team.'],
  [/^Lors de la préparation du budget 2027, j’ai observé que les arbitrages sont arrivés tard, sans explication\./, 'During the 2027 budget preparation, I noticed that decisions came late and without explanation.'],
  [/Concrètement, l’équipe a dû replanifier deux sprints dans l’urgence\./, 'In practice, the team had to replan two sprints at short notice.'],
  [/Pour la suite, ce qui m’aiderait : être associé plus tôt aux arbitrages, même provisoires\./, 'Going forward, it would help me to be involved earlier in decisions, even provisional ones.'],
  [/Merci pour ton écoute\./, 'Thank you for listening.'],
];
function localEn(text: string) {
  let out = text;
  for (const [re, en] of EN) out = out.replace(re, en);
  return out;
}
