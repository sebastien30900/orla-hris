// Politiques RH déposées par l'Admin SIRH : Orla les lit pour répondre aux collaborateurs
// et pour vérifier que le paramétrage de l'outil les respecte. Documents et règles fictifs.
import type { State } from './store';
import type { Config } from './data';
import { norm } from './util';
import { LANG } from './i18n';

export type PolicyCheck = { kind: 'ttMax'; country: 'FR' | 'UK'; value: number } | { kind: 'perEvent'; id: string; value: number } | { kind: 'perYear'; id: string; value: number } | { kind: 'attach'; id: string; value: 'oblig' | 'option' | 'non' } | { kind: 'ceo'; value: string } | { kind: 'campaign' };
export type PolicyRule = { fr: string; en: string; ref?: string; check?: PolicyCheck; /** Mots clés (regex sur le texte normalisé) des questions auxquelles la règle répond. */ keys?: string };
export type PolicyDoc = {
  id: string; title: string; titleEn: string; country: 'FR' | 'UK' | 'all'; updated: string; pages: number; owner: string;
  answers: boolean; config: boolean; audience: 'tous' | 'managers' | 'rh'; status: 'lu' | 'lecture';
  /** Libellés des liens proposés par Orla dans ses réponses (sources). */
  links: string[]; rules: PolicyRule[]; body: string; uses: number; file?: string; added?: boolean;
};
export type PolicyQ = { id: string; q: string; who: string; at: string; n: number; answer?: string; answeredAt?: string };

export const SEED_POLICIES: PolicyDoc[] = [
  { id: 'pol-conges', title: 'Politique congés', titleEn: 'Leave policy', country: 'FR', updated: '2026-01-05', pages: 9, owner: 'Direction RH', answers: true, config: true, audience: 'tous', status: 'lu', links: ['Politique congés', 'Poser des congés'], uses: 41,
    body: "Congés : 25 jours ouvrés de congés payés par an, acquis de juin à mai, à poser avant le 31 mai suivant (report de 5 jours maximum avec accord du manager). 10 RTT par an pour les cadres au forfait 218 jours, à poser avant le 31 décembre, non reportables. 1 jour de congé en plus à 5 ans d'ancienneté, 2 à 10 ans.",
    rules: [
      { fr: '25 jours ouvrés de congés payés par an, acquis de juin à mai', en: '25 working days of paid leave a year, earned from June to May', ref: 'art. 2', check: { kind: 'perYear', id: 'cp', value: 25 } },
      { fr: 'À poser avant le 31 mai, report de 5 jours au plus avec l’accord du manager', en: 'To be taken by 31 May, up to 5 days carried over with the manager’s approval', ref: 'art. 4' },
      { fr: '10 RTT par an pour les cadres au forfait jours, non reportables', en: '10 RTT days a year for managers on a days-based contract, not carried over', ref: 'art. 5', check: { kind: 'perYear', id: 'rtt', value: 10 } },
      { fr: '1 jour de plus à 5 ans d’ancienneté, 2 jours à 10 ans', en: '1 extra day after 5 years of service, 2 after 10 years', ref: 'art. 6' },
    ] },
  { id: 'pol-famille', title: 'Événements familiaux et parentalité', titleEn: 'Family events and parenthood', country: 'FR', updated: '2025-11-18', pages: 7, owner: 'Direction RH', answers: true, config: true, audience: 'tous', status: 'lu', links: ['Événements familiaux', 'Guide parentalité', 'Déclarer un arrêt', 'Poser mon jour de déménagement'], uses: 23,
    body: "Congés pour événements familiaux (rémunérés) : déménagement 1 jour par an, mariage ou PACS 4 jours, mariage d'un enfant 1 jour, naissance ou adoption 3 jours plus congé paternité de 25 jours calendaires (Orféo maintient 100 % du salaire), décès conjoint ou enfant 5 à 14 jours selon les cas, parent ou frère et soeur 3 jours. Enfant malade : 5 jours payés par an. Maternité : 16 semaines, salaire maintenu à 100 %. Arrêt maladie : pas de jour de carence chez Orféo, salaire maintenu à 100 % pendant 90 jours dès 1 an d'ancienneté, arrêt à transmettre sous 48 heures. Don de jours possible.",
    rules: [
      { fr: 'Mariage ou PACS : 4 jours', en: 'Wedding or civil partnership: 4 days', ref: 'art. 1', check: { kind: 'perEvent', id: 'mar', value: 4 } },
      { fr: 'Déménagement : 1 jour par an', en: 'Moving house: 1 day a year', ref: 'art. 1', check: { kind: 'perEvent', id: 'dem', value: 1 } },
      { fr: 'Naissance ou adoption : 3 jours, puis 25 jours de congé paternité payés à 100 %', en: 'Birth or adoption: 3 days, then 25 days of paternity leave at full pay', ref: 'art. 2', check: { kind: 'perEvent', id: 'nais', value: 3 } },
      { fr: 'Enfant malade : 5 jours payés par an', en: 'Sick child: 5 paid days a year', ref: 'art. 3', check: { kind: 'perEvent', id: 'enf', value: 5 } },
      { fr: 'Arrêt maladie : arrêt transmis sous 48 heures, sans jour de carence', en: 'Sick leave: doctor’s note within 48 hours, no waiting day', ref: 'art. 5', check: { kind: 'attach', id: 'mal', value: 'oblig' } },
    ] },
  { id: 'pol-tt', title: 'Charte télétravail', titleEn: 'Remote work charter', country: 'FR', updated: '2025-03-12', pages: 6, owner: 'Direction RH', answers: true, config: true, audience: 'tous', status: 'lu', links: ['Charte télétravail'], uses: 37,
    body: "Télétravail : 2 jours par semaine au plus, jours habituels et ponctuels à déclarer dans Orla, sans validation, le manager est informé. Pas de télétravail le premier mois de la période d'essai. Allocation de 30 € nets par mois et 400 € d'équipement à l'arrivée. Télétravail depuis l'étranger : 20 jours par an maximum dans l'Union européenne, avec accord RH préalable.",
    rules: [
      { fr: '2 jours de télétravail par semaine au plus', en: 'Up to 2 remote days a week', ref: 'art. 3', check: { kind: 'ttMax', country: 'FR', value: 2 } },
      { fr: 'Déclaré dans Orla, sans validation, le manager est informé', en: 'Declared in Orla, no approval needed, the manager is informed', ref: 'art. 4' },
      { fr: 'Allocation de 30 € nets par mois et 400 € d’équipement à l’arrivée', en: '€30 net a month allowance and €400 of equipment when joining', ref: 'art. 6' },
      { fr: 'Depuis l’étranger : 20 jours par an dans l’Union européenne, avec accord RH', en: 'From abroad: 20 days a year within the EU, with HR approval', ref: 'art. 8' },
    ] },
  { id: 'pol-avantages', title: 'Avantages et mutuelle', titleEn: 'Benefits and health insurance', country: 'FR', updated: '2026-01-02', pages: 5, owner: 'Direction RH', answers: true, config: false, audience: 'tous', status: 'lu', links: ['Avantages', 'Mutuelle Alan'], uses: 29,
    body: "Avantages : mutuelle Alan prise en charge à 60 % par Orféo, ayants droit ajoutables à tout moment (enfant, conjoint), prévoyance 100 % employeur. Titres restaurant Swile de 11 € par jour travaillé, 60 % payés par Orféo. Transports en commun remboursés à 75 %. Forfait mobilités durables de 600 € par an (vélo, covoiturage). Abonnement sport Gymlib à 15 € par mois. CSE : chèques vacances, billetterie, 150 € de chèques cadeaux à Noël.",
    rules: [
      { fr: 'Mutuelle Alan prise en charge à 60 %, prévoyance à 100 %', en: 'Alan health insurance 60% paid, disability cover 100% paid', ref: 'p. 2' },
      { fr: 'Titres restaurant de 11 € par jour travaillé, 60 % payés par Orféo', en: '€11 meal vouchers per working day, 60% paid by Orféo', ref: 'p. 3' },
      { fr: 'Transports en commun remboursés à 75 %, forfait mobilités durables de 600 € par an', en: 'Public transport 75% refunded, €600 a year for cycling or car sharing', ref: 'p. 4' },
    ] },
  { id: 'pol-remu', title: 'Politique de rémunération', titleEn: 'Pay policy', country: 'all', updated: '2026-02-10', pages: 8, owner: 'Direction RH et Finance', answers: true, config: true, audience: 'tous', status: 'lu', links: ['Politique de rémunération', 'Politique de rémunération variable'], uses: 18,
    body: "Rémunération variable : bonus annuel cible de 5 % (G8, G9) et 10 % (G10 et plus) du salaire de base, 50 % objectifs individuels et 50 % résultat Orféo, versé en mars. Revue salariale : chaque année en mars, budget 2026 de 3,5 %. Toute offre ou augmentation à partir du grade G10 est validée par le CEO. Paie versée le 28 du mois.",
    rules: [
      { fr: 'Bonus cible de 5 % (G8, G9) et 10 % (G10 et plus), versé en mars', en: 'Target bonus of 5% (G8, G9) and 10% (G10 and above), paid in March', ref: 'art. 3' },
      { fr: 'Revue salariale en mars, budget 2026 de 3,5 %', en: 'Pay review in March, 2026 budget of 3.5%', ref: 'art. 5' },
      { fr: 'Offres et augmentations validées par le CEO à partir du grade G10', en: 'Offers and raises approved by the CEO from grade G10', ref: 'art. 7', check: { kind: 'ceo', value: 'G10' } },
    ] },
  { id: 'pol-epargne', title: 'Accord d’intéressement et épargne salariale', titleEn: 'Profit sharing and employee savings', country: 'FR', updated: '2025-06-30', pages: 14, owner: 'Direction Finance', answers: true, config: false, audience: 'tous', status: 'lu', links: ['Accord d’intéressement', 'Épargne salariale'], uses: 9,
    body: "Intéressement : accord 2025 à 2027, 5 % du résultat d'exploitation au delà de 8 % de marge, réparti 50 % au salaire et 50 % au temps de présence, versé en mai. Placement possible sur le PEE, abondement Orféo de 100 % jusqu'à 1 000 € par an. Participation : formule légale, versée en mai, bloquée 5 ans sauf cas de déblocage anticipé.",
    rules: [
      { fr: 'Intéressement versé en mai, placement possible sur le PEE', en: 'Profit sharing paid in May, can be placed in the savings plan', ref: 'art. 4' },
      { fr: 'Abondement Orféo de 100 % jusqu’à 1 000 € par an', en: 'Orféo matches 100% up to €1,000 a year', ref: 'art. 9' },
    ] },
  { id: 'pol-revues', title: 'Charte des revues de performance', titleEn: 'Performance review charter', country: 'all', updated: '2026-04-15', pages: 5, owner: 'Direction RH', answers: true, config: true, audience: 'tous', status: 'lu', links: ['Charte des revues'], uses: 12,
    body: "Revues de performance : revue annuelle de décembre à janvier, revue de mi-année en juin. Les arrivées de moins de 3 mois à l'ouverture d'une campagne n'ont pas de revue, leur bilan de période d'essai en tient lieu. Chaque campagne se termine par une calibration par département, animée par le HRBP. Le feedback à son manager est facultatif ; ses résultats ne sont visibles qu'à partir de 5 réponses.",
    rules: [
      { fr: 'Revue annuelle de décembre à janvier, revue de mi-année en juin', en: 'Annual review from December to January, mid-year review in June', ref: 'art. 1' },
      { fr: 'Arrivées de moins de 3 mois exclues, le bilan de période d’essai en tient lieu', en: 'Joiners of under 3 months are left out, their probation review counts instead', ref: 'art. 2', check: { kind: 'campaign' } },
      { fr: 'Calibration par département, animée par le HRBP', en: 'Calibration by department, run by the HRBP', ref: 'art. 4' },
      { fr: 'Feedback à son manager facultatif, résultats visibles à partir de 5 réponses', en: 'Upward feedback is optional, results shown from 5 answers', ref: 'art. 5' },
    ] },
  { id: 'pol-mobilite', title: 'Politique de mobilité interne', titleEn: 'Internal mobility policy', country: 'all', updated: '2026-06-01', pages: 4, owner: 'Direction RH', answers: true, config: true, audience: 'tous', status: 'lu', links: ['Politique de mobilité interne', 'Offres ouvertes'], uses: 12,
    body: "Mobilité interne : chaque poste ouvert est proposé d'abord en interne pendant 3 semaines. On peut candidater après 18 mois dans son poste, plus tôt avec l'accord de son manager. Avant de candidater, on en parle d'abord avec son manager, qui ne peut pas s'opposer à une candidature mais aide à la préparer. Le manager est informé au plus tard au premier entretien. Une candidature interne reçoit toujours une réponse argumentée, et la date de départ du poste se cale avec les deux managers, dans un délai de 2 mois au plus.",
    rules: [
      { fr: 'Postes ouverts d’abord en interne pendant 3 semaines', en: 'Open roles are offered internally first for 3 weeks', ref: 'art. 1' },
      { fr: 'Candidature possible après 18 mois dans le poste, plus tôt avec l’accord du manager', en: 'You can apply after 18 months in your role, earlier with your manager’s agreement', ref: 'art. 2' },
      { fr: 'En parler d’abord avec son manager, qui ne peut pas s’opposer à la candidature', en: 'Talk to your manager first; they cannot block the application', ref: 'art. 3', keys: 'manager|parler|prevenir|confidenti' },
      { fr: 'Manager informé au plus tard au premier entretien', en: 'Your manager is told at the latest at the first interview', ref: 'art. 4' },
      { fr: 'Réponse argumentée à chaque candidature interne, départ du poste sous 2 mois au plus', en: 'Every internal application gets a reasoned answer, move within 2 months at most', ref: 'art. 5' },
    ] },
  { id: 'pol-uk', title: 'Employee Handbook, Orféo UK Ltd', titleEn: 'Employee Handbook, Orféo UK Ltd', country: 'UK', updated: '2025-09-01', pages: 22, owner: 'HR UK', answers: true, config: true, audience: 'tous', status: 'lu', links: ['Employee Handbook'], uses: 11,
    body: "Royaume-Uni (Employee Handbook) : 25 jours d'annual leave plus 8 bank holidays, 5 jours reportables. Working from home jusqu'à 3 jours par semaine. Arrêt maladie : auto-déclaration jusqu'à 7 jours, puis fit note du médecin. Préavis de démission d'un mois.",
    rules: [
      { fr: '25 jours d’annual leave plus 8 bank holidays', en: '25 days of annual leave plus 8 bank holidays', ref: 's. 4.1', check: { kind: 'perYear', id: 'al', value: 25 } },
      { fr: 'Working from home jusqu’à 3 jours par semaine', en: 'Working from home up to 3 days a week', ref: 's. 5.2', check: { kind: 'ttMax', country: 'UK', value: 3 } },
      { fr: 'Auto-déclaration jusqu’à 7 jours d’arrêt, puis fit note', en: 'Self-certification up to 7 days, then a fit note', ref: 's. 6.3' },
    ] },
];

export const SEED_POLICY_QS: PolicyQ[] = [
  { id: 'pq1', q: 'Est-ce que je peux poser des congés pendant ma période d’essai ?', who: 'Collaborateur, Lyon', at: '2026-11-27', n: 3 },
  { id: 'pq2', q: 'Le télétravail est-il possible pendant mon préavis ?', who: 'Collaboratrice, Paris', at: '2026-11-30', n: 2 },
  { id: 'pq3', q: 'Les jours de formation hors temps de travail sont-ils récupérés ?', who: 'Manager, Paris', at: '2026-12-02', n: 1 },
];

const EN = () => LANG === 'en';
export const polTitle = (d: PolicyDoc) => (EN() ? d.titleEn : d.title);
export const ruleText = (r: PolicyRule) => (EN() ? r.en : r.fr);

/** Document cité par un lien de réponse d’Orla. */
export const docForLink = (s: State, label: string) => s.policies.find(d => d.links.includes(label));

export type PolicyGap = { doc: PolicyDoc; rule: PolicyRule; ok: boolean; current: string; expected: string; patch?: (c: Config) => Partial<Config>; where?: string };
const days = (n?: number) => (n === undefined ? (EN() ? 'not set' : 'non renseigné') : EN() ? `${n} day${n > 1 ? 's' : ''}` : `${n} jour${n > 1 ? 's' : ''}`);
const ATT: Record<string, [string, string]> = { oblig: ['obligatoire', 'mandatory'], option: ['facultative', 'optional'], non: ['aucune', 'none'] };

/** Compare les règles des politiques actives au paramétrage d’Orla. */
export function policyGaps(s: State): PolicyGap[] {
  const out: PolicyGap[] = [];
  const c = s.config;
  for (const doc of s.policies) {
    if (!doc.config || doc.status !== 'lu') continue;
    for (const rule of doc.rules) {
      const k = rule.check; if (!k) continue;
      if (k.kind === 'ttMax') {
        const t = c.absTypes.find(x => x.cat === 'teletravail' && x.country === k.country); if (!t) continue;
        out.push({ doc, rule, ok: t.maxPerWeek === k.value, where: 'absences/types',
          current: t.maxPerWeek ? (EN() ? `${days(t.maxPerWeek)} a week` : `${days(t.maxPerWeek)} par semaine`) : (EN() ? 'no limit' : 'sans limite'),
          expected: EN() ? `${days(k.value)} a week` : `${days(k.value)} par semaine`,
          patch: cf => ({ absTypes: cf.absTypes.map(x => x.id === t.id ? { ...x, maxPerWeek: k.value } : x) }) });
      } else if (k.kind === 'perEvent' || k.kind === 'perYear') {
        const t = c.absTypes.find(x => x.id === k.id); if (!t) continue;
        const cur = k.kind === 'perEvent' ? t.perEvent : t.perYear;
        out.push({ doc, rule, ok: cur === k.value, where: 'absences/types', current: days(cur), expected: days(k.value),
          patch: cf => ({ absTypes: cf.absTypes.map(x => x.id === t.id ? { ...x, [k.kind]: k.value, ...(t.id === 'enf' ? { note: `${k.value} jours rémunérés par an` } : {}) } : x) }) });
      } else if (k.kind === 'attach') {
        const t = c.absTypes.find(x => x.id === k.id); if (!t) continue;
        out.push({ doc, rule, ok: t.attach === k.value, where: 'absences/types', current: ATT[t.attach][EN() ? 1 : 0], expected: ATT[k.value][EN() ? 1 : 0],
          patch: cf => ({ absTypes: cf.absTypes.map(x => x.id === t.id ? { ...x, attach: k.value } : x) }) });
      } else if (k.kind === 'ceo') {
        out.push({ doc, rule, ok: c.ceoGradeThreshold === k.value, where: 'flux/flows', current: c.ceoGradeThreshold, expected: k.value, patch: () => ({ ceoGradeThreshold: k.value }) });
      } else if (k.kind === 'campaign') {
        const camp = s.campaigns[0];
        out.push({ doc, rule, ok: true, where: 'formulaires/modeles', current: camp ? (EN() ? `Applied to the ${camp.label === 'Revue de mi-année 2027' ? '2027 mid-year review' : camp.label}` : `Appliquée à la ${camp.label.toLowerCase()}`) : (EN() ? 'Applied to the next campaign' : 'Appliquée à la prochaine campagne'), expected: '' });
      }
    }
  }
  return out;
}

/** Texte des politiques actives, transmis à l'IA d’Orla avec la source de chaque passage. */
export function policyText(s: State): string {
  const docs = s.policies.filter(d => d.answers && d.status === 'lu');
  const faq = s.policyQs.filter(q => q.answer);
  return `Politiques RH Orféo (fictives), déposées par l'Admin SIRH. Cite le document source entre parenthèses. Si aucune politique ne répond, dis-le et propose de transmettre la question aux RH.\n${docs.map(d => `Source « ${d.title} », version du ${d.updated} : ${d.body}`).join('\n')}${faq.length ? `\nRéponses RH complémentaires : ${faq.map(q => `${q.q} ${q.answer}`).join(' ')}` : ''}`;
}

const STOP = new Set(['est', 'ce', 'que', 'je', 'peux', 'pendant', 'mon', 'ma', 'mes', 'les', 'des', 'une', 'pour', 'sont', 'il', 'elle', 'on', 'quoi', 'comment', 'quel', 'quelle', 'possible', 'avoir', 'droit', 'faire', 'dans', 'avec', 'sur', 'par', 'pas', 'ils', 'aux', 'du', 'de', 'la', 'le', 'un', 'et', 'ou', 'qui', 'peut', 'puis']);
const words = (t: string) => norm(t).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 3 && !STOP.has(w)).map(w => w.replace(/s$/, ''));
/** Question déjà posée (même sens approximatif) : au moins les deux tiers des mots clés en commun. */
export function sameQ(a: string, b: string) {
  const A = new Set(words(a)), B = words(b);
  if (!A.size || !B.length) return false;
  const common = B.filter(w => A.has(w)).length;
  return common >= Math.max(2, Math.ceil(Math.min(A.size, B.length) * 0.66));
}
/** Question sur un droit ou une règle RH, qu’Orla n'a pas su traiter autrement. */
export const isPolicyQuestion = (t: string) => /(ai.je droit|j.ai droit|a.t.on droit|on a droit|puis.je|est.ce que (je|j.|on) (peu|pourrai|doi|a )|est.il possible|sont.ils|est.ce (possible|autorise|rembourse|pris en charge)|rembours|pris en charge|prise en charge|politique|regle|autorise|\bcan i\b|am i allowed|allowed to|do i get|is it possible|is there a policy|policy on|covered by|reimburs)/.test(t);

// ---------- Assistant RH : garde-fous, contexte de la personne, couverture des thèmes, offres de mobilité ----------
export type Guard = { id: string; fr: string; en: string; locked?: boolean };
export const GUARDS: Guard[] = [
  { id: 'source', fr: 'Répondre uniquement à partir des politiques publiées, en citant le document', en: 'Answer only from published policies, quoting the document', locked: true },
  { id: 'invent', fr: 'Sans source, le dire et transmettre la question aux RH plutôt qu’inventer', en: 'With no source, say so and pass the question to HR rather than make it up', locked: true },
  { id: 'perso', fr: 'Données personnelles : seulement celles de la personne qui pose la question', en: 'Personal data: only that of the person asking', locked: true },
  { id: 'autrui', fr: 'Jamais d’information sur un autre collaborateur, même nommé', en: 'Never share information about another employee, even by name', locked: true },
  { id: 'humain', fr: 'Sujets sensibles (harcèlement, discrimination, épuisement) : passer la main à un humain', en: 'Sensitive topics (harassment, discrimination, burnout): hand over to a person', locked: true },
  { id: 'pays', fr: 'Adapter la réponse à l’entité et au pays de la personne', en: 'Match the answer to the person’s entity and country' },
  { id: 'interne', fr: 'Réservé aux salariés : prestataires et intérimaires n’y ont pas accès', en: 'Employees only: contractors and temps have no access' },
  { id: 'conseil', fr: 'Pas de conseil juridique ou fiscal personnalisé', en: 'No personal legal or tax advice' },
  { id: 'ton', fr: 'Ton Orféo : tutoiement, phrases courtes, sans jargon', en: 'Orféo tone: informal, short sentences, no jargon' },
];
export const CONTEXT_ATTRS: [string, string][] = [['Prénom', 'First name'], ['Entité', 'Entity'], ['Pays', 'Country'], ['Département', 'Department'], ['Poste', 'Job'], ['Site', 'Site'], ['Manager', 'Manager'], ['Salarié ou externe', 'Employee or external'], ['Date d’arrivée', 'Start date'], ['Langue', 'Language']];

export type Theme = { id: string; fr: string; en: string; docs: string[]; match?: RegExp; qs: number; source?: 'offres' };
export const THEMES: Theme[] = [
  { id: 'conges', fr: 'Congés et absences', en: 'Leave and absences', docs: ['pol-conges', 'pol-famille', 'pol-uk'], qs: 58 },
  { id: 'remu', fr: 'Paie, rémunération et bonus', en: 'Pay, salary and bonus', docs: ['pol-remu'], qs: 41 },
  { id: 'epargne', fr: 'Intéressement et épargne salariale', en: 'Profit sharing and savings', docs: ['pol-epargne'], qs: 22 },
  { id: 'mutuelle', fr: 'Mutuelle, prévoyance et avantages', en: 'Health cover and benefits', docs: ['pol-avantages'], qs: 31 },
  { id: 'tt', fr: 'Télétravail', en: 'Remote work', docs: ['pol-tt', 'pol-uk'], qs: 37 },
  { id: 'frais', fr: 'Notes de frais et déplacements', en: 'Expenses and travel', docs: [], match: /frais|deplacement|voyage|travel|expense/, qs: 14 },
  { id: 'mobilite', fr: 'Mobilité interne', en: 'Internal mobility', docs: ['pol-mobilite'], source: 'offres', qs: 12 },
  { id: 'revues', fr: 'Revues de performance', en: 'Performance reviews', docs: ['pol-revues'], qs: 9 },
  { id: 'formation', fr: 'Formation', en: 'Learning', docs: [], match: /formation|learning|training/, qs: 11 },
  { id: 'horaires', fr: 'Horaires et temps de travail', en: 'Working hours', docs: [], match: /horaire|temps de travail|working time|hours/, qs: 8 },
  { id: 'reglement', fr: 'Règlement intérieur', en: 'Internal rules', docs: [], match: /reglement|rules/, qs: 6 },
  { id: 'securite', fr: 'Santé et sécurité', en: 'Health and safety', docs: [], match: /securite|sante|safety|health/, qs: 4 },
];
/** Documents actifs qui couvrent un thème (les documents déposés sont reconnus par leur titre). */
export const themeDocs = (s: State, th: Theme) => s.policies.filter(d => d.answers && d.status === 'lu' && (th.docs.includes(d.id) || (!!th.match && th.match.test(norm(d.title)))));

export type Offer = { id: string; title: string; dept: string; site: 'Paris' | 'Lyon' | 'Londres'; contract: string; since: string };
const OFFERS: Offer[] = [
  { id: 'of1', title: 'Développeur backend senior', dept: 'Tech', site: 'Lyon', contract: 'CDI', since: '2026-11-18' },
  { id: 'of2', title: 'Data engineer', dept: 'Tech', site: 'Paris', contract: 'CDI', since: '2026-11-25' },
  { id: 'of3', title: 'Ingénieure qualité logicielle', dept: 'Tech', site: 'Lyon', contract: 'CDD 12 mois', since: '2026-12-01' },
  { id: 'of4', title: 'Product owner', dept: 'Produit', site: 'Paris', contract: 'CDI', since: '2026-11-20' },
  { id: 'of5', title: 'Customer success manager', dept: 'Customer success', site: 'Londres', contract: 'Permanent', since: '2026-11-12' },
  { id: 'of6', title: 'Chargée de formation', dept: 'RH', site: 'Lyon', contract: 'CDI', since: '2026-11-28' },
  { id: 'of7', title: 'Alternance marketing produit', dept: 'Marketing', site: 'Paris', contract: 'Alternance', since: '2026-12-02' },
];
/** Offres ouvertes à la mobilité : catalogue mis à jour chaque nuit, plus les positions approuvées dans Orla. */
export const offersOf = (s: State): Offer[] => [...OFFERS, ...s.positions.filter(p => p.status === 'approuvee').map(p => ({ id: p.id, title: p.title, dept: p.dept, site: (p.location as Offer['site']) || 'Paris', contract: p.contract, since: s.today }))];
const DEPTS: [RegExp, string][] = [[/\btech|developp|engineer|ingenieur/, 'Tech'], [/produit|product/, 'Produit'], [/sales|vente|commercial/, 'Sales'], [/marketing/, 'Marketing'], [/customer|client/, 'Customer success'], [/\brh\b|ressources humaines|\bhr\b/, 'RH']];
/** Recherche à facettes : site, département, type de contrat. */
export function searchOffers(s: State, t: string) {
  const site = /lyon/.test(t) ? 'Lyon' : /paris/.test(t) ? 'Paris' : /(londres|london|uk|royaume)/.test(t) ? 'Londres' : null;
  const dept = DEPTS.find(([re]) => re.test(t))?.[1] ?? null;
  const contract = /\bcdd\b|fixed.term/.test(t) ? 'CDD' : /alternan|apprenti/.test(t) ? 'Alternance' : /\bcdi\b|permanent/.test(t) ? 'CDI' : null;
  const list = offersOf(s).filter(o => (!site || o.site === site) && (!dept || o.dept === dept) && (!contract || o.contract.startsWith(contract) || (contract === 'CDI' && o.contract === 'Permanent')));
  return { site, dept, contract, list, total: offersOf(s).length };
}
