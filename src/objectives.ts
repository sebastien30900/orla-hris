// Objectifs fictifs des collaborateurs, modifiables pendant la démo.
import { ALL, hash } from './team';

export type Obj = {
  id: string; title: string; weight: number; progress: number; due: string; setAt: string; active: boolean; period?: string;
  /** Priorité de l'entreprise à laquelle l'objectif contribue (option « objectifs reliés »). */
  parent?: string;
  comments: { who: string; text: string; date: string }[];
  feedback: { who: string; status: 'demande' | 'recu'; text?: string; date: string }[];
};

const POOL: Record<string, string[]> = {
  Produit: ['Livrer la refonte du suivi des livraisons', 'Augmenter l’adoption du module de planification de 15 %', 'Mener 12 entretiens de discovery par trimestre', 'Réduire de 20 % les tickets support liés au produit', 'Publier la roadmap trimestrielle avec les Sales', 'Lancer l’API partenaires en bêta', 'Former l’équipe à la discovery continue', 'Documenter le design system v3', 'Mettre en place le tableau de bord d’usage'],
  Tech: ['Réduire le temps de déploiement sous 20 minutes', 'Atteindre 80 % de couverture de tests sur l’API', 'Former un binôme sur le périmètre', 'Migrer la base de données vers la nouvelle version', 'Réduire de moitié les incidents de production', 'Automatiser les tests de bout en bout', 'Mettre en place l’observabilité des services', 'Réduire la dette technique du module facturation', 'Animer la guilde front'],
  default: ['Atteindre les objectifs de l’équipe', 'Développer une compétence clé', 'Contribuer à un projet transverse', 'Améliorer la satisfaction des clients internes', 'Documenter les processus clés'],
};
/** Priorité d'entreprise la plus proche d'un intitulé d'objectif, suggérée par Vela. */
export function suggestGoal(title: string): string | undefined {
  const t = title.toLowerCase();
  if (/incident|déploiement|tests|observabilit|dette|base de données|migr|kubernetes|revue de code/.test(t)) return 'g-fiabilite';
  if (/planification|adoption|roadmap|discovery|usage|api|design|produit|suivi des livraisons/.test(t)) return 'g-produit';
  if (/client|vente|offre|commercial|pilote|chiffre|satisfaction|prospect/.test(t)) return 'g-croissance';
  if (/former|formation|binôme|guilde|compétence|documenter|transverse|certification|recrut|talent/.test(t)) return 'g-equipe';
  return undefined;
}

// Périodes d'évaluation : un objectif est rattaché à une période, le formulaire de revue de cette période l'appelle pour l'évaluer.
export type Period = { id: string; label: string; start: string; end: string; review: string };
export const PERIODS: Period[] = [
  { id: 'Y2025', label: 'Année 2025', start: '2025-01-01', end: '2025-12-31', review: 'Revue annuelle 2025' },
  { id: 'Y2026', label: 'Année 2026', start: '2026-01-01', end: '2026-12-31', review: 'Revue annuelle 2026' },
  { id: 'S1-2027', label: '1er semestre 2027', start: '2027-01-01', end: '2027-06-30', review: 'Revue de mi-année 2027' },
  { id: 'Y2027', label: 'Année 2027', start: '2027-01-01', end: '2027-12-31', review: 'Revue annuelle 2027' },
];
export const periodOf = (o: Pick<Obj, 'period' | 'due'>) => PERIODS.find(p => p.id === o.period) ?? PERIODS.find(p => o.due >= p.start && o.due <= p.end) ?? PERIODS[1];

// Nombre d'objectifs actifs choisis pour illustrer les indicateurs, le reste est tiré au hasard.
const COUNT: Record<string, number> = { lea: 4, hugo: 3, sami: 7, elise: 1, paul: 3, yanis: 0, malik: 3, chloe: 1, ana: 2, sarah: 2, oscar: 8, nora: 2, theo: 3, claire: 4, marc: 5 };
const OLD = new Set(['elise', 'nora', 'hugo']);

export function seedObjectives(): Record<string, Obj[]> {
  const out: Record<string, Obj[]> = {};
  for (const p of ALL) {
    if (p.exitDate && p.exitDate < '2026-12-03') continue;
    if (p.hireDate && p.hireDate > '2026-12-03') { out[p.id] = []; continue; }
    const r = hash(p.id + 'obj');
    const n = COUNT[p.id] ?? 2 + Math.floor(r * 4);
    const pool = POOL[p.dept] ?? POOL.default;
    out[p.id] = Array.from({ length: n }, (_, i) => {
      const old = OLD.has(p.id) && i === 0;
      return {
        id: p.id + '-o' + i, title: pool[(i + Math.floor(r * 5)) % pool.length], parent: i === 0 && r > 0.7 ? undefined : suggestGoal(pool[(i + Math.floor(r * 5)) % pool.length]), weight: Math.round(100 / Math.max(1, n)),
        progress: Math.min(95, Math.round(((r * 7 + i * 0.37) % 1) * 90) + 5), due: old ? '2025-06-30' : i % 2 ? '2027-06-30' : '2026-12-31',
        setAt: old ? '2024-06-15' : i % 3 === 0 ? '2026-01-26' : '2026-03-02', active: true, period: old ? 'Y2025' : i % 2 ? 'S1-2027' : 'Y2026',
        comments: i === 0 && r > 0.4 ? [{ who: p.managerId ?? 'thomas', text: 'Bon rythme, on fait le point au prochain 1:1.', date: '2026-11-18' }] : [],
        feedback: i === 0 && r > 0.6 ? [{ who: 'hugo', status: 'recu', text: 'Très bonne coordination avec les équipes, à continuer.', date: '2026-11-25' }] : [],
      };
    });
  }
  return out;
}
