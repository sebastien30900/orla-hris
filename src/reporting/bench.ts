// Benchmark de rémunération : points de marché collectés par les recruteurs en entretien
// et salaires publiés dans les offres d'emploi, collectés par Vela (transparence salariale).
import { A, DATA, JOB_FAMILIES, SITES, mLabel } from './engine';

export const BENCH_MIN = 5; // pas de statistique de marché sous 5 points
export const BENCH_GRADES = [7, 8, 9, 10, 11];
const BASE: Record<number, number> = { 7: 42000, 8: 49000, 9: 57000, 10: 67000, 11: 84000 };
// Prime de marché par job family, dans l'ordre de JOB_FAMILIES
const PREMIUM: Record<string, number> = {
  'Product Management': 1.07, 'Design': 0.98, 'Ingénierie logicielle': 1.1, 'Data': 1.13, 'Ventes': 1.02,
  'Marketing': 0.99, 'Customer Success': 0.95, 'Finance': 1.03, 'Ressources humaines': 1.04, 'Opérations': 0.98,
};
const CITY_F = [1, 1.09, 0.95, 1.18]; // Lyon, Paris, Nantes, Londres (converti en €)
export const TITLES: Record<string, string[]> = {
  'Product Management': ['Product Manager', 'Chef de produit', 'Product Owner', 'Senior Product Manager', 'Lead Product Manager'],
  'Design': ['Product Designer', 'UX Designer', 'Lead Designer'],
  'Ingénierie logicielle': ['Développeur back-end', 'Développeuse full stack', 'Ingénieur logiciel', 'Tech Lead', 'Staff Engineer'],
  'Data': ['Data Analyst', 'Data Engineer', 'Data Scientist', 'Analytics Engineer', 'Lead Data'],
  'Ventes': ['Account Executive', 'Business Developer', 'Key Account Manager', 'Head of Sales'],
  'Marketing': ['Chargée de marketing', 'Product Marketing Manager', 'Growth Marketer'],
  'Customer Success': ['Customer Success Manager', 'Responsable support', 'Onboarding Manager'],
  'Finance': ['Contrôleur de gestion', 'Comptable', 'Responsable financier'],
  'Ressources humaines': ['Chargée RH', 'HR Business Partner', 'Responsable paie'],
  'Opérations': ['Chargé d’exploitation', 'Responsable logistique', 'Coordinateur opérations'],
};
const COMPANIES = ['Shippeo', 'Kardinal', 'Upply', 'Hivency', 'Ouihelp', 'Sezane', 'Payfit', 'Alan', 'Qonto', 'Swile', 'Ledger', 'Mirakl', 'Lydia', 'BlaBlaCar', 'Doctolib', 'Back Market', 'Malt', 'Spendesk', 'Agicap', 'Pennylane', 'Libeo', 'Botify', 'Contentsquare', 'ManoMano', 'Vinted', 'Ankorstore', 'Indy', 'Brevo', 'Aircall', 'Dataiku'];
const EMPLOYER_TYPES = ['Éditeur SaaS de 200 à 500 salariés', 'Éditeur SaaS de plus de 500 salariés', 'Start-up de moins de 200 salariés', 'ESN ou cabinet de conseil', 'Grand groupe industriel', 'Transporteur ou logisticien'];
export const SITES_WEB = ['Welcome to the Jungle', 'LinkedIn', 'Indeed', 'APEC', 'Hellowork'];
export const RECRUITERS = ['Lucie Garnier', 'Camille Laurent', 'Vela (préqualification)'];

export interface Point {
  id: string; src: 'entretien' | 'offre'; m: number; jf: number; gr: number; s: number; fixe: number;
  variable?: number; employer?: string; recruiter?: string; site?: string; company?: string; title?: string; min?: number; max?: number; live?: boolean;
}

function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = (r: () => number) => (r() + r() + r() + r() - 2) / 1.15;

export const marketMid = (jf: number, gr: number, s: number) => 0.955 * BASE[gr] * PREMIUM[JOB_FAMILIES[jf]] * CITY_F[s];

function makeOffer(r: () => number, m: number, id: string, live = false): Point {
  const jf = Math.floor(r() * JOB_FAMILIES.length);
  const gr = BENCH_GRADES[Math.floor(r() * BENCH_GRADES.length)];
  const s = r() < 0.5 ? 1 : r() < 0.4 ? 0 : r() < 0.5 ? 2 : 3;
  const mid = marketMid(jf, gr, s) * (1 + gauss(r) * 0.09);
  const spread = 0.08 + r() * 0.1;
  const min = Math.round((mid * (1 - spread)) / 1000) * 1000, max = Math.round((mid * (1 + spread)) / 1000) * 1000;
  const titles = TITLES[JOB_FAMILIES[jf]];
  const title = titles[Math.min(titles.length - 1, Math.max(0, Math.round(((gr - 7) / 4) * (titles.length - 1) + (r() - 0.5))))];
  return { id, src: 'offre', m, jf, gr, s, fixe: (min + max) / 2, min, max, site: SITES_WEB[Math.floor(r() * r() * SITES_WEB.length)], company: COMPANIES[Math.floor(r() * COMPANIES.length)], title, live };
}

function generate(): Point[] {
  const r = rng(77031);
  const out: Point[] = [];
  for (let m = A - 23; m <= A; m++) {
    // Offres publiées : de plus en plus nombreuses avec la transparence salariale (juin 2026)
    const nOff = Math.round((m >= A - 5 ? 46 : m >= A - 11 ? 26 : 14) * (0.8 + r() * 0.4));
    for (let k = 0; k < nOff; k++) out.push(makeOffer(r, m, `o${out.length}`));
    // Entretiens : collecte structurée depuis janvier 2025, montée en charge en 2026
    const nInt = Math.round((m >= A - 10 ? 22 : 8) * (0.7 + r() * 0.6));
    for (let k = 0; k < nInt; k++) {
      const jf = Math.floor(r() * JOB_FAMILIES.length);
      const gr = BENCH_GRADES[Math.floor(r() * BENCH_GRADES.length)];
      const s = r() < 0.4 ? 0 : r() < 0.55 ? 1 : r() < 0.6 ? 2 : 3;
      const fixe = Math.round((marketMid(jf, gr, s) * (0.97 + gauss(r) * 0.1)) / 500) * 500;
      const v = JOB_FAMILIES[jf] === 'Ventes' ? 25 + Math.round(r() * 20) : r() < 0.6 ? Math.round(r() * 12) : 0;
      out.push({ id: `e${out.length}`, src: 'entretien', m, jf, gr, s, fixe, variable: v, employer: EMPLOYER_TYPES[Math.floor(r() * EMPLOYER_TYPES.length)], recruiter: RECRUITERS[r() < 0.48 ? 0 : r() < 0.75 ? 1 : 2] });
    }
  }
  return out;
}

export const POINTS: Point[] = generate();

/** Offres trouvées par une nouvelle passe de veille (simulée), ajoutées à la base. */
let scanSeed = 9001;
export function runScan(n = 9): Point[] {
  const r = rng(scanSeed++);
  const found = Array.from({ length: n }, (_, i) => makeOffer(r, A + 1, `live${scanSeed}-${i}`, true));
  POINTS.push(...found);
  return found;
}

const quant = (a: number[], q: number) => { const s = [...a].sort((x, y) => x - y); const p = (s.length - 1) * q; const lo = Math.floor(p); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (p - lo); };

export interface Cell { jf: number; gr: number; n: number; nE: number; nO: number; p25: number; p50: number; p75: number; own: number | null; ownN: number; below: number; compa: number | null }

/** Statistiques par job family et grade sur 12 mois glissants, avec la position d'Orféo. */
export function cells(country: 0 | 1, extra: Point[] = []): Cell[] {
  const pts = [...POINTS, ...extra].filter(p => p.m > A - 12 && (country === 1 ? p.s === 3 : p.s !== 3));
  const staff = DATA.rows.filter(x => x.t === -1 && x.ct <= 1 && x.co === country);
  const out: Cell[] = [];
  JOB_FAMILIES.forEach((_, jf) => BENCH_GRADES.forEach(gr => {
    const c = pts.filter(p => p.jf === jf && p.gr === gr);
    const own = staff.filter(x => x.jf === jf && x.gr === gr);
    if (!c.length && !own.length) return;
    const v = c.map(p => p.fixe);
    const ok = c.length >= BENCH_MIN;
    const p25 = ok ? quant(v, 0.25) : 0, p50 = ok ? quant(v, 0.5) : 0, p75 = ok ? quant(v, 0.75) : 0;
    const ownMed = own.length >= BENCH_MIN ? quant(own.map(x => x.sal), 0.5) : null;
    out.push({ jf, gr, n: c.length, nE: c.filter(p => p.src === 'entretien').length, nO: c.filter(p => p.src === 'offre').length, p25, p50, p75, own: ownMed, ownN: own.length, below: ok ? own.filter(x => x.sal < p25).length : 0, compa: ok && ownMed ? ownMed / p50 : null });
  }));
  return out;
}

/** Intitulé du job d'un point : celui de l'offre, sinon l'intitulé type du grade dans la job family. */
export const jobOf = (p: Point) => p.src === 'offre' && p.title ? p.title : TITLES[JOB_FAMILIES[p.jf]][Math.min(TITLES[JOB_FAMILIES[p.jf]].length - 1, p.gr - 7)];
export const pointLabel = (p: Point) => `${jobOf(p)}, ${SITES[p.s]}`;
export { quant };
export const monthOf = (p: Point) => (p.m > A ? 'aujourd’hui' : mLabel(p.m));
