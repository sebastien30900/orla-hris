// Dossier salarié complet (fictif), dérivé des données de démo et complété de façon déterministe.
import { GRADES } from './data';
import { PROFILES, Profile, Mini, hash, Step } from './team';
import type { State } from './store';
import { addDays } from './util';
import { leilaOf, JOURNEY_STEPS } from './journey';
import { balances } from './selfservice';
import { pastReviewYears, pastPerf, PERF_L } from './forms';

export type Full = Profile & {
  birthDate: string; nationality: string; city: string; phone: string; emergency: string; languages: string; familyStatus: string;
  fte: string; costCenter: string; probationEnd?: string;
  history: { date: string; base: number; reason: string }[];
  forms: { name: string; status: 'done' | 'todo' | 'late' | 'open'; date?: string; note?: string }[];
  objectives: { title: string; weight: number; progress: number; due: string; status: 'ok' | 'risk' | 'done' }[];
};

const GRADE_OF_TITLE: [RegExp, string][] = [[/CEO|CTO|DRH|VP|Head|Tech lead/i, 'G11'], [/lead|senior|responsable/i, 'G10'], [/chef de produit|manager|ingénieur|HRBP/i, 'G9'], [/./, 'G8']];
const OBJ: Record<string, string[]> = {
  Produit: ['Livrer la refonte du suivi des livraisons', 'Augmenter l’adoption du module de planification de 15 %', 'Mener 12 entretiens de discovery par trimestre'],
  Tech: ['Réduire le temps moyen de déploiement sous 20 minutes', 'Atteindre 80 % de couverture de tests sur l’API', 'Former un binôme sur le périmètre'],
  Marketing: ['Générer 400 leads qualifiés par trimestre', 'Lancer la nouvelle identité de marque', 'Publier 2 études de cas clients par mois'],
  default: ['Atteindre les objectifs de l’équipe', 'Développer une compétence clé', 'Contribuer à un projet transverse'],
};

export function fullProfile(p: Mini, s: State): Full {
  const r = hash(p.id);
  const L = p.id === 'journeh' ? leilaOf(s) : null;
  const base: Profile = L ? {
    grade: L.grade, family: 'Product Management', contract: L.entity === 'Orféo UK Ltd' ? 'Permanent (UK)' : 'CDI', contractSince: L.start, salary: L.salary, bonus: L.grade >= 'G10' ? 10 : 5,
    degree: 'Master Management de la supply chain, emlyon business school', coc: 'Signé le 1er février 2027', work: `${L.location}, 2 jours de télétravail`, roleSince: s.journey.done.promoOk ? '2028-11-02' : L.start,
    position: 'POS-0290', perf: s.journey.done.mgrReview ? 'Au-dessus des attentes (2027)' : 'Première revue en 2028', cp: [balances(s, p).cp[0], balances(s, p).cp[1]], rtt: [balances(s, p).rtt[0], balances(s, p).rtt[1]], rollover: 0,
    trainedLastYear: !!s.journey.done.secu, reviewed: !!s.journey.done.mgrReview, timeline: JOURNEY_STEPS(s),
  } : PROFILES[p.id] ?? (() => {
    const grade = GRADE_OF_TITLE.find(([re]) => re.test(p.title))![1];
    const g = GRADES.find(x => x.code === grade)!;
    const hire = p.hireDate ?? '2021-01-04';
    const tl: Step[] = [{ date: hire, kind: 'entree', title: 'Arrivée chez Orféo', detail: `${p.title}, ${p.location}` }];
    for (const y of pastReviewYears(p.id, hire)) tl.push({ date: `${y + 1}-01-26`, kind: 'revue', title: `Revue annuelle ${y}`, detail: PERF_L[pastPerf(p.id, y)] });
    return {
      grade, family: p.dept === 'Tech' ? 'Ingénierie logicielle' : p.dept === 'Marketing' ? 'Marketing' : p.dept === 'Produit' ? 'Product Management' : 'Fonctions support',
      contract: 'CDI', contractSince: hire, salary: Math.round((g.mid * (0.9 + r * 0.2)) / 500) * 500, bonus: grade >= 'G10' ? 10 : 5, degree: ['Diplôme d’ingénieur', 'Master', 'Master, école de commerce', 'Licence professionnelle'][Math.floor(r * 4)],
      coc: 'Signé le 4 mars 2026', work: `${p.location}, 2 jours de télétravail`, roleSince: hire, position: 'POS-0' + (100 + Math.floor(r * 180)), perf: r > 0.6 ? 'Au-dessus des attentes (2025)' : 'Conforme aux attentes (2025)',
      cp: [25, Math.floor(r * 18)], rtt: [10, Math.floor(r * 8)], rollover: Math.floor(r * 4), trainedLastYear: r > 0.3, reviewed: true, timeline: tl,
    };
  })();
  const hire = p.hireDate ?? base.contractSince;
  const year = 1972 + Math.floor(r * 26);
  const sal = base.salary;
  const objs = OBJ[p.dept] ?? OBJ.default;
  const probationEnd = addDays(hire, 90);
  return {
    ...base,
    birthDate: `${year}-${p.birth ?? '06-15'}`,
    nationality: p.location === 'Londres' ? 'Britannique' : p.id === 'ana' ? 'Portugaise' : 'Française',
    city: p.location === 'Londres' ? 'Londres (Islington)' : `${p.location} (${['centre', 'Croix-Rousse', 'Villeurbanne', 'Bellecour'][Math.floor(r * 4)]})`.replace('Paris (Croix-Rousse)', 'Paris (11e)').replace('Nantes (Croix-Rousse)', 'Nantes (Île de Nantes)'),
    phone: `+33 6 ${String(10 + Math.floor(r * 89))} ${String(Math.floor(r * 97)).padStart(2, '0')} 4${Math.floor(r * 9)} 1${Math.floor(r * 7)}`,
    emergency: r > 0.5 ? 'Conjoint, joignable au +33 6 •• •• •• 21' : 'Parent, joignable au +33 6 •• •• •• 58',
    languages: p.location === 'Londres' ? 'Anglais (natif), français (intermédiaire)' : 'Français (natif), anglais (courant)',
    familyStatus: r > 0.55 ? 'Marié(e), 2 enfants à charge' : r > 0.3 ? 'Pacsé(e)' : 'Célibataire',
    fte: '100 %', costCenter: p.dept === 'Tech' ? 'CC-510 Tech Lyon' : p.dept === 'Produit' ? 'CC-410 Produit Lyon' : p.dept === 'Marketing' ? 'CC-910 Fonctions support Lyon' : 'CC-910 Fonctions support Lyon',
    probationEnd: probationEnd > s.today ? probationEnd : undefined,
    history: [
      { date: '2026-04-01', base: sal, reason: base.timeline.some(x => x.kind === 'promo' && x.date.startsWith('2026')) ? 'Promotion' : 'Revue annuelle 2026' },
      { date: '2025-04-01', base: Math.round(sal / 1.035 / 100) * 100, reason: 'Revue annuelle 2025' },
      { date: hire, base: Math.round(sal / 1.08 / 100) * 100, reason: 'Embauche' },
    ].filter(h => h.date >= hire || h.reason === 'Embauche'),
    forms: [
      { name: 'Revue annuelle 2025', status: base.reviewed ? 'done' : 'todo', date: '2026-01-26' },
      { name: 'Entretien de parcours professionnel (tous les 4 ans)', status: r > 0.5 ? 'late' : 'todo', date: r > 0.5 ? '2026-10-31' : '2027-03-31' },
      ...(probationEnd > addDays(s.today, -60) ? [{ name: 'Bilan de fin de période d’essai', status: (probationEnd > s.today ? 'todo' : 'done') as 'todo' | 'done', date: probationEnd }] : []),
      { name: 'Objectifs 2027', status: 'open', date: '2027-02-15', note: 'Campagne ouverte en janvier' },
      { name: 'Demande de mobilité interne', status: 'open' },
      { name: 'Attestation employeur', status: 'open', note: 'Générée et signée en un clic' },
    ],
    objectives: objs.map((t, i) => ({ title: t, weight: [40, 35, 25][i], progress: Math.min(100, Math.round((0.35 + ((r * (i + 3)) % 0.6)) * 100)), due: '2026-12-31', status: i === 1 && r < 0.4 ? 'risk' : i === 2 && r > 0.7 ? 'done' : 'ok' })),
    ...(L ? {
      history: [
        ...(s.journey.done.rehired ? [{ date: '2031-04-01', base: L.salary, reason: 'Réembauche Orféo UK Ltd (£)' }] : []),
        ...(s.journey.done.promoOk ? [{ date: '2028-11-02', base: Math.round(BASE_SAL(s) * 1.03 * (1 + (s.journey.done.raiseOk ? (s.journey.done.raiseProposed ?? 6) / 100 : 0)) * 1.08 / 100) * 100, reason: 'Promotion Product manager' }] : []),
        ...(s.journey.done.raiseOk ? [{ date: '2028-04-01', base: Math.round(BASE_SAL(s) * 1.03 * (1 + (s.journey.done.raiseProposed ?? 6) / 100) / 100) * 100, reason: 'Revue de rémunération 2028' }] : []),
        ...(s.today >= '2027-05-01' ? [{ date: '2027-05-01', base: Math.round(BASE_SAL(s) * 1.03 / 100) * 100, reason: 'Fin de période d’essai' }] : []),
        { date: s.onboarding?.startDate ?? '2027-02-01', base: BASE_SAL(s), reason: 'Embauche' },
      ],
      forms: [
        ...(s.journey.done.mgrReview ? [{ name: 'Revue annuelle 2027', status: 'done' as const, date: '2028-02-28', note: 'Au-dessus des attentes' }] : [{ name: 'Revue annuelle 2027', status: 'open' as const, date: '2028-02-28' }]),
        { name: 'Bilan de fin de période d’essai', status: (s.today > '2027-05-31' ? 'done' : 'todo') as 'done' | 'todo', date: '2027-05-31' },
        ...(s.journey.done.survey ? [{ name: 'Questionnaire d’onboarding à 3 mois', status: 'done' as const, date: '2027-05-03', note: 'Réponses confidentielles' }] : []),
        ...(s.journey.done.offSurvey ? [{ name: 'Questionnaire de départ', status: 'done' as const, date: '2030-04-10', note: 'Réponses confidentielles' }] : []),
      ],
    } : {})
  };
}

const BASE_SAL = (s: State) => Number(s.onboarding?.hr?.salary) || 50000;
export const compa = (salary: number, grade: string) => { const g = GRADES.find(x => x.code === grade); return g ? salary / g.mid : null; };

/** Profil public, façon réseau professionnel : rempli par le collaborateur, visible par toute l'entreprise. */
export type Pub = { about: string; before: { role: string; company: string; years: string }[]; skills: string[]; languages: string; interests: string; help: string };
const PUB_SKILLS: Record<string, string[]> = {
  Produit: ['Discovery produit', 'Priorisation', 'Ateliers utilisateurs', 'SQL', 'Figma'],
  Tech: ['TypeScript', 'Architecture cloud', 'Revue de code', 'Kubernetes', 'Mentorat'],
  Marketing: ['Acquisition payante', 'Contenus B2B', 'Marketing automation', 'Événements', 'Analyse de campagnes'],
  Sales: ['Prospection', 'Négociation', 'Grands comptes', 'Salesforce', 'Démonstrations'],
  default: ['Gestion de projet', 'Excel avancé', 'Animation de réunions', 'Relation client', 'Organisation'],
};
const PUB_CO = ['Transalys', 'Logivia', 'Novacap Conseil', 'Kerlog Systèmes', 'Messageries Alpines', 'Sylvane Retail', 'Atelier Numa', 'Brevia Software'];
const PUB_INT = ['Course à pied et trail', 'Photographie', 'Jeux de société', 'Cuisine du monde', 'Escalade', 'Musique, guitare', 'Bénévolat dans une association locale', 'Randonnée'];
/** Date d'arrivée chez Orféo, y compris pour les personnes sans date saisie dans l'annuaire. */
export const hireOf = (p: Mini) => p.hireDate ?? PROFILES[p.id]?.contractSince ?? '2021-01-04';
export function publicOf(p: Mini, s: State): Pub {
  const r = hash(p.id + 'pub'), k = Math.floor(r * 100);
  const skills = PUB_SKILLS[p.dept] ?? PUB_SKILLS.default;
  const hire = Number(hireOf(p).slice(0, 4));
  const base: Pub = {
    about: `${p.title} chez Orféo depuis ${hire}, basé${r > 0.5 ? 'e' : ''} à ${p.location}. J’aime les sujets concrets qui simplifient la vie de nos clients transporteurs, et travailler avec des équipes variées.`,
    before: [
      { role: p.dept === 'Tech' ? 'Développeur' : p.dept === 'Marketing' ? 'Chargé de marketing' : p.dept === 'Produit' ? 'Chef de projet' : 'Consultant', company: PUB_CO[k % PUB_CO.length], years: `${hire - 3} à ${hire}` },
      { role: 'Stage de fin d’études', company: PUB_CO[(k + 3) % PUB_CO.length], years: `${hire - 4}` },
    ],
    skills: [skills[k % 5], skills[(k + 1) % 5], skills[(k + 2) % 5]],
    languages: p.location === 'Londres' ? 'Anglais, français' : r > 0.6 ? 'Français, anglais, espagnol' : 'Français, anglais',
    interests: PUB_INT[k % PUB_INT.length],
    help: `Je peux aider sur : ${/^[A-Z]{2}|^(Excel|Figma|Jira|Python|Power)/.test(skills[k % 5]) ? skills[k % 5] : skills[k % 5].toLowerCase()} et l’accueil des nouveaux arrivants.`,
  };
  return { ...base, ...((s.pub ?? {})[p.id] as Partial<Pub> | undefined) };
}
