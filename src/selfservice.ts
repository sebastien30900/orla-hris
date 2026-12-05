// Libre-service collaborateur : politiques RH d'Orféo (fictives) et situation personnelle, pour Orla.
import type { State, LeaveReq } from './store';
import { ROLE_PERSON } from './store';
import { Mini, hash } from './team';
import { orgPeople, journehMini } from './OrgChart';
import { fullProfile } from './profile';
import { isFem } from './faces';
import { LANG, t as tx } from './i18n';
import { leilaOf } from './journey';
import { addDays, diffDays, fmtDate, euros, norm, weekday } from './util';
import { ttType, ttOverCap, ttWeek, mondayOf } from './absences';
import type { AbsFile } from './catalog';
import { docForLink, isPolicyQuestion, sameQ, polTitle, SEED_POLICIES, searchOffers } from './policies';
/** Pièce jointe proposée sur une carte de confirmation (trombone). */
export type ConfirmAttach = { label: string; required: boolean };

// ---------- Jours fériés (France) ----------
const HOLIDAYS = ['2026-12-25', '2027-01-01', '2027-03-29', '2027-05-01', '2027-05-06', '2027-05-08', '2027-05-17', '2027-07-14', '2027-08-15', '2027-11-01', '2027-11-11', '2027-12-25', '2028-01-01'];
export const isWorkday = (d: string) => weekday(d) !== 0 && weekday(d) !== 6 && !HOLIDAYS.includes(d);
export function workdays(from: string, to: string) { let n = 0; for (let d = from; d <= to; d = addDays(d, 1)) if (isWorkday(d)) n++; return n; }

// ---------- Dossier de la personne connectée ----------
export type Me = {
  person: Mini; first: string; pre: boolean; start: string; uk: boolean; salary: number; monthly: number; bonusPct: number;
  cp: { acq: number; taken: number; left: number }; rtt: { acq: number; taken: number; left: number };
  addr: string; manager?: Mini; seniority: number; profitShare: number; participation: number;
};

const STREETS = ['rue Paul Bert', 'cours Gambetta', 'rue de la République', 'avenue Jean Jaurès', 'rue Garibaldi', 'quai Saint-Vincent'];
const CITY: Record<string, string> = { Lyon: '69003 Lyon', Paris: '75011 Paris', Nantes: '44000 Nantes', Londres: 'London E1 6AN' };

export function balances(s: State, me: Mini) {
  const posted = (t: string) => s.mine.leaves.filter(l => l.who === me.id && l.type === t && l.status !== 'annulee' && l.status !== 'refusee').reduce((x, l) => x + l.days, 0);
  if (me.id === 'journeh') {
    const start = s.onboarding?.startDate ?? '2027-02-01';
    const months = Math.max(0, 12 - Number(start.slice(5, 7)) + 1);
    return { pre: s.today < start, start, cp: [Math.round(25 * months / 12), posted('Congés payés')] as [number, number], rtt: [Math.round(10 * months / 12), posted('RTT')] as [number, number] };
  }
  const h = hash(me.id);
  const cpAcq = 25 + Math.round(h * 6), cpTaken = 12 + Math.round(h * 9), rttTaken = 2 + Math.round(hash(me.id + 'r') * 5);
  return { pre: false, start: me.hireDate ?? '2021-01-04', cp: [cpAcq, cpTaken + posted('Congés payés')] as [number, number], rtt: [10, rttTaken + posted('RTT')] as [number, number] };
}

export function meOf(s: State): Me {
  const id = ROLE_PERSON[s.role];
  const ppl = orgPeople(s);
  const person = ppl.find(p => p.id === id) ?? journehMini(s) ?? { id: 'journeh', name: 'Leïla Karimi', title: 'Product project manager', dept: 'Produit', location: 'Lyon', hue: 12, managerId: 'marc', hireDate: '2027-02-01' };
  const b = balances(s, person);
  const isJ = person.id === 'journeh';
  const salary = isJ ? leilaOf(s).salary : fullProfile(person, s).salary;
  const bonusPct = isJ ? Number(s.onboarding?.hr?.bonus) || 10 : fullProfile(person, s).bonus;
  const r = hash(person.id + 'addr');
  const addr = s.mine.addr[person.id] ?? `${2 + Math.floor(r * 60)} ${STREETS[Math.floor(r * STREETS.length)]}, ${CITY[person.location] ?? CITY.Lyon}`;
  const seniority = Math.max(0, diffDays(s.today, b.start) / 365);
  return {
    person, first: person.name.split(' ')[0], pre: b.pre, start: b.start, uk: person.location === 'Londres', salary, monthly: Math.round(salary / 12), bonusPct,
    cp: { acq: b.cp[0], taken: b.cp[1], left: b.cp[0] - b.cp[1] }, rtt: { acq: b.rtt[0], taken: b.rtt[1], left: b.rtt[0] - b.rtt[1] },
    addr, manager: ppl.find(p => p.id === person.managerId), seniority,
    profitShare: isJ ? 0 : Math.round((1400 + r * 900) / 10) * 10, participation: isJ ? 0 : Math.round((600 + r * 500) / 10) * 10,
  };
}

// ---------- Politiques Orféo (fictives, cohérentes avec le droit français et Syntec) ----------
export const POLICY_TEXT = `Politiques RH Orféo (fictives) :
Congés : 25 jours ouvrés de congés payés par an, acquis de juin à mai, à poser avant le 31 mai suivant (report de 5 jours maximum avec accord du manager). 10 RTT par an pour les cadres au forfait 218 jours, à poser avant le 31 décembre, non reportables. 1 jour de congé en plus à 5 ans d'ancienneté, 2 à 10 ans. Royaume-Uni : 25 jours d'annual leave plus 8 bank holidays.
Congés pour événements familiaux (rémunérés) : déménagement 1 jour par an, mariage ou PACS 4 jours, mariage d'un enfant 1 jour, naissance ou adoption 3 jours plus congé paternité de 25 jours calendaires (Orféo maintient 100 % du salaire), décès conjoint ou enfant 5 à 14 jours selon les cas, parent ou frère et soeur 3 jours. Enfant malade : 5 jours payés par an. Maternité : 16 semaines, salaire maintenu à 100 %. Arrêt maladie : pas de jour de carence chez Orféo, salaire maintenu à 100 % pendant 90 jours dès 1 an d'ancienneté. Don de jours possible.
Télétravail : plafond hebdomadaire réglé par l'Admin SIRH dans Orla (valeur actuelle dans les données de la personne), jours habituels et ponctuels à déclarer dans Orla. Allocation de 30 € nets par mois et 400 € d'équipement à l'arrivée. Télétravail depuis l'étranger : 20 jours par an maximum dans l'Union européenne, avec accord RH préalable.
Avantages : mutuelle Alan prise en charge à 60 % par Orféo, ayants droit ajoutables à tout moment (enfant, conjoint), prévoyance 100 % employeur. Titres restaurant Swile de 11 € par jour travaillé, 60 % payés par Orféo. Transports en commun remboursés à 75 % (au lieu de 50 %). Forfait mobilités durables de 600 € par an (vélo, covoiturage). Abonnement sport Gymlib à 15 € par mois. CSE : chèques vacances, billetterie, 150 € de chèques cadeaux à Noël.
Rémunération variable : bonus annuel cible de 5 % (G8, G9) et 10 % (G10 et plus) du salaire de base, 50 % objectifs individuels et 50 % résultat Orféo, versé en mars. En cas de départ, versé au prorata si la personne est présente au 30 juin de l'année. Sales : commissions mensuelles. Prime de cooptation : 1 500 € bruts après la période d'essai de la personne recommandée.
Revue salariale : chaque année en mars, budget 2026 de 3,5 %. Paie versée le 28 du mois, bulletin dans le coffre-fort numérique. Acompte possible jusqu'à 50 % du net déjà acquis dans le mois.
Intéressement : accord 2025 à 2027, 5 % du résultat d'exploitation au delà de 8 % de marge, réparti 50 % au salaire et 50 % au temps de présence, versé en mai. Choix entre versement immédiat (imposable) ou placement sur le PEE (exonéré d'impôt, bloqué 5 ans). Participation : formule légale, versée en mai, bloquée 5 ans sur le PEE sauf cas de déblocage anticipé (mariage, PACS, naissance ou adoption d'un 3e enfant, achat de la résidence principale, fin du contrat, divorce, invalidité, surendettement). Abondement Orféo de 100 % jusqu'à 1 000 € par an sur le PEE.
Départ : préavis de démission de 3 mois pour les cadres Syntec (1 mois pour les ETAM, 1 mois au Royaume-Uni). Les congés payés et RTT acquis non pris sont payés dans le solde de tout compte (indemnité compensatrice). Intéressement et participation restent dus au prorata. Les jours peuvent aussi être posés pendant le préavis avec accord du manager.
Formation : CPF utilisable, 3 jours de formation par an et par personne, budget managé par Kevin. Mobilité interne : postes ouverts visibles dans Orla, entretien avec le HRBP possible en toute confidentialité.`;

type Ans = { text: string; links?: string[] };
const TOPICS: [RegExp, (m: Me, s: State) => Ans][] = [
  [/teletravail.*(etranger|portugal|espagne|italie|vacances|hors de france)|(etranger|portugal|espagne).*teletravail|(remote|work from|working from).*(abroad|portugal|spain|italy|another country)|(abroad|portugal|spain|italy).*(remote|work from)/, m => ({ text: `Tu peux télétravailler depuis l’étranger jusqu’à 20 jours par an, dans l’Union européenne uniquement, avec l’accord préalable de RH (pour la sécurité sociale et l’assurance). Indique-moi les dates et le pays, je prépare la demande pour Inès et ${m.manager?.name.split(' ')[0] ?? 'ton manager'}.`, links: ['Charte télétravail'] })],
  [/teletravail|remote|domicile|home office/, (m, s) => { const max = ttType(s, m.person)?.maxPerWeek; const w = ttWeek(s, m.person, mondayOf(s.today)); return LANG === 'en' ? { text: `At Orféo, you can work from home ${max ? `up to ${max} day${max > 1 ? 's' : ''} a week` : 'with no weekly cap'}, declared in Orla. This week you have ${w.count}. You get a €30 net monthly allowance and €400 of equipment when you join.`, links: ['Charte télétravail'] } : { text: `Chez Orféo, tu peux télétravailler ${max ? `jusqu’à ${max} jour${max > 1 ? 's' : ''} par semaine` : 'sans plafond hebdomadaire'}, à déclarer dans Orla. Cette semaine, tu en as ${String(w.count).replace('.', ',')}. Tu reçois 30 € nets par mois d’allocation et 400 € d’équipement à ton arrivée.`, links: ['Charte télétravail'] }; }],
  [/mariage|pacs|marie/, () => ({ text: 'Pour ton mariage ou ton PACS, tu as droit à 4 jours de congé payés par Orféo, à prendre autour de la date de l’événement. C’est aussi un cas de déblocage anticipé de ta participation et de ton PEE, dans les 6 mois. Félicitations !', links: ['Événements familiaux'] })],
  [/naissance|paternit|bebe|accouch|adoption|deuxieme parent/, () => ({ text: 'Pour une naissance, tu as 3 jours de congé de naissance, puis 25 jours calendaires de congé paternité ou second parent, dont 4 à prendre juste après. Orféo maintient 100 % de ton salaire, sans attendre les indemnités de la Sécu. Pense aussi à ajouter ton enfant à la mutuelle, je peux le faire pour toi.', links: ['Événements familiaux', 'Mutuelle Alan'] })],
  [/maternit|enceinte|grossesse/, () => ({ text: 'Le congé maternité dure 16 semaines pour un premier ou deuxième enfant (6 avant, 10 après), et Orféo maintient ton salaire à 100 %. Préviens Inès dès que tu le souhaites, elle t’accompagne pour le planning et le retour.', links: ['Guide parentalité'] })],
  [/enfant malade|garde d.enfant|nounou/, () => ({ text: 'Tu as 5 jours payés par an pour enfant malade, sur simple déclaration avec un certificat médical. Au delà, tu peux poser des congés ou des RTT.', links: ['Événements familiaux'] })],
  [/deces|enterrement|obseques|funerailles/, () => ({ text: 'Je suis désolée pour toi. Tu as droit à un congé payé : 3 jours pour un parent, un frère ou une soeur, et de 5 à 14 jours pour ton conjoint ou ton enfant. Tu n’as rien à justifier tout de suite, déclare simplement l’absence et prends le temps qu’il faut.', links: ['Événements familiaux'] })],
  [/\barret\b|maladie|\bmalade\b|medecin/, m => ({ text: `En cas d’arrêt maladie, envoie l’arrêt sous 48 heures (une photo dans Orla suffit). Orféo n’applique pas de jour de carence et maintient 100 % de ton salaire pendant 90 jours${m.seniority < 1 && !m.pre ? ' dès 1 an d’ancienneté, donc pour toi pas encore : la Sécu et la prévoyance prennent le relais' : ''}.`, links: ['Déclarer un arrêt'] })],
  [/ticket|titre.restaurant|swile|\brepas\b/, () => ({ text: 'Tu reçois un titre restaurant Swile de 11 € par jour travaillé, y compris en télétravail. Orféo en paie 60 %, soit 4,40 € retenus par jour sur ta paie.', links: ['Avantages'] })],
  [/mutuelle|\balan\b|\bsante\b|lunettes|dentaire|ayant.droit/, () => ({ text: 'Ta mutuelle est Alan, prise en charge à 60 % par Orféo, avec la prévoyance à 100 %. Tu peux ajouter ton conjoint ou tes enfants à tout moment. Dis-moi par exemple « ajoute ma fille à la mutuelle ».', links: ['Mutuelle Alan'] })],
  [/navigo|transport|velo|trottinette|mobilit|covoiturage|tcl/, () => ({ text: 'Orféo rembourse 75 % de ton abonnement de transport en commun (Navigo, TCL, TAN). Si tu viens à vélo ou en covoiturage, tu as le forfait mobilités durables, jusqu’à 600 € par an. Les deux se cumulent dans la limite légale.', links: ['Avantages'] })],
  [/\bsport|gymlib|\bgym\b|\bcse\b|cheques? (vacances|cadeau)|billetterie/, () => ({ text: 'Le CSE propose des chèques vacances, de la billetterie à prix réduit et 150 € de chèques cadeaux à Noël. Orféo finance aussi Gymlib, il te reste 15 € par mois à payer.', links: ['Avantages'] })],
  [/bonus|\bvariable\b|\bprime\b(?! de coopt)/, m => ({ text: `Ton bonus cible est de ${m.bonusPct} % de ton salaire de base, soit ${euros(m.salary * m.bonusPct / 100)} bruts à 100 % d’atteinte. Il repose à 50 % sur tes objectifs individuels et à 50 % sur le résultat d’Orféo, et il est versé en mars.`, links: ['Politique de rémunération variable'] })],
  [/coopt|recommand|parrain/, () => ({ text: 'Si tu recommandes quelqu’un qui est recruté, tu touches 1 500 € bruts une fois sa période d’essai validée. Tu peux proposer un profil directement depuis une offre dans Orla.', links: ['Offres ouvertes'] })],
  [/interessement/, m => ({ text: m.pre ? 'L’intéressement est calculé chaque année sur le résultat d’Orféo et versé en mai. Tu y auras droit au prorata de ta présence en 2027, donc dès mai 2028.' : `L’intéressement dépend du résultat d’Orféo : 5 % du résultat d’exploitation au delà de 8 % de marge, réparti pour moitié selon le salaire et pour moitié selon le temps de présence. Ton intéressement 2026, versé en mai, est estimé à ${euros(m.profitShare)} bruts. Tu pourras choisir entre le recevoir sur ta paie (imposable) ou le placer sur le PEE, exonéré d’impôt et abondé à 100 % par Orféo jusqu’à 1 000 €. Je peux enregistrer ton choix dès maintenant.`, links: ['Accord d’intéressement'] })],
  [/participation|\bpee\b|epargne salariale|debloc|abondement/, m => ({ text: `La participation suit la formule légale, versée en mai et bloquée 5 ans sur le PEE${m.pre ? '' : ` (ta part 2026 est estimée à ${euros(m.participation)})`}. Tu peux la débloquer avant en cas de mariage ou PACS, naissance d’un 3e enfant, achat de ta résidence principale, fin de contrat ou divorce. Orféo abonde tes versements à 100 % jusqu’à 1 000 € par an.`, links: ['Épargne salariale'] })],
  [/augment|revue salariale|salaire.*(augment|revoir)|promotion/, () => ({ text: 'La revue salariale a lieu chaque année en mars, avec un budget de 3,5 % en 2026. Ton manager prépare une proposition à partir de ta revue annuelle et du positionnement marché de ton grade. Le mieux est d’en parler lors de ton entretien annuel.', links: ['Politique de rémunération'] })],
  [/acompte|avance sur (salaire|paie)/, () => ({ text: 'Tu peux demander un acompte jusqu’à 50 % du net déjà acquis dans le mois. Il est versé sous 3 jours ouvrés et déduit de ta paie du 28. Je peux faire la demande si tu me donnes le montant.' })],
  [/bulletin|fiche de paie|quand.*(paie|paye|salaire)|virement du salaire/, () => ({ text: 'La paie est versée le 28 de chaque mois (le jour ouvré précédent si c’est un week-end). Ton bulletin est déposé dans ton coffre-fort numérique la veille.', links: ['Mes bulletins'] })],
  [/\brib\b|iban|compte bancaire/, () => ({ text: 'Tu peux changer ton RIB ici. Donne-moi le nouvel IBAN, je te demanderai une confirmation par code reçu par SMS, et il sera pris en compte pour la paie suivante si c’est fait avant le 20.' })],
  [/attestation|certificat de travail|justificatif/, () => ({ text: 'Je peux générer tout de suite une attestation employeur (pour un bail, une banque ou une crèche). Dis-moi juste pour quoi c’est.' })],
  [/(droit|budget|jours?).*formation|\bcpf\b|me former/, () => ({ text: 'Tu as 3 jours de formation par an pris en charge par Orféo, en plus de ton CPF que tu peux mobiliser dans Orla. Choisis dans le catalogue et ton manager valide, ou demande-moi une recommandation.', links: ['Catalogue formation'] })],
  [/mobilite interne|changer de poste|autre equipe|postes ouverts/, () => ({ text: 'Les postes ouverts sont tous visibles dans Orla. La politique de mobilité d’Orféo demande d’en parler d’abord avec ton manager : je peux te caler un point avec lui.', links: ['Offres ouvertes'] })],
  [/sabbatique|sans solde|temps partiel|4\/5|80 ?%/, () => ({ text: 'Le congé sabbatique dure de 6 à 11 mois, à partir de 6 ans d’expérience dont 3 chez Orféo, à demander 3 mois avant. Le temps partiel (80 % par exemple) se discute avec ton manager et Inès, avec une réponse sous un mois.' })],
  [/note de frais|frais|rembourse/, () => ({ text: 'Tes notes de frais se déclarent dans Orla avec une photo du justificatif. Elles sont validées par ton manager et remboursées sur la paie suivante.' })],
  [/ferie|\bponts?\b|jour de solidarite/, () => ({ text: 'En 2027, les ponts à retenir sont le vendredi 7 mai (après l’Ascension) et le lundi 17 mai, journée de solidarité travaillée chez Orféo. Le 1er mai et le 8 mai tombent un samedi.' })],
  [/report.*(conge|jours|cp)|31 mai|perdre.*(jours|conges|rtt)/, m => ({ text: `Tes congés payés de l’année sont à poser avant le 31 mai, avec un report possible de 5 jours si ton manager est d’accord. Les RTT, elles, se perdent au 31 décembre. Il te reste ${m.rtt.left} RTT, ${m.rtt.left > 0 && !m.pre ? 'pense à les poser avant la fin du mois' : 'tout va bien de ce côté'}.` })],
];

// ---------- Analyse de dates ----------
const MONTHS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const pad = (n: number) => String(n).padStart(2, '0');
function mk(day: number, month: number, year: number | undefined, today: string) {
  let y = year ?? Number(today.slice(0, 4));
  if (y < 100) y += 2000;
  let iso = `${y}-${pad(month)}-${pad(day)}`;
  if (!year && iso < today) iso = `${y + 1}-${pad(month)}-${pad(day)}`;
  return iso;
}
export function parseDates(t0: string, today: string): string[] {
  const t = norm(t0).replace(/1er/g, '1');
  const out: string[] = [];
  const reNum = /\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?\b/g;
  let m: RegExpExecArray | null;
  while ((m = reNum.exec(t))) out.push(mk(+m[1], +m[2], m[3] ? +m[3] : undefined, today));
  if (out.length) return fixOrder(out);
  const mo = `(${MONTHS.join('|')})`;
  const range = new RegExp(`(\\d{1,2})(?:\\s+${mo})?\\s+(?:au|a|jusqu.au)\\s+(\\d{1,2})\\s+${mo}(?:\\s+(\\d{4}))?`).exec(t);
  if (range) { const m2 = MONTHS.indexOf(range[4]) + 1; const m1 = range[2] ? MONTHS.indexOf(range[2]) + 1 : m2; const y = range[5] ? +range[5] : undefined; return fixOrder([mk(+range[1], m1, y, today), mk(+range[3], m2, y, today)]); }
  const week = new RegExp(`semaine du (\\d{1,2})\\s+${mo}`).exec(t);
  if (week) { let d = mk(+week[1], MONTHS.indexOf(week[2]) + 1, undefined, today); while (weekday(d) !== 1) d = addDays(d, -1); return [d, addDays(d, 4)]; }
  const one = new RegExp(`(\\d{1,2})\\s+${mo}(?:\\s+(\\d{4}))?`).exec(t);
  if (one) return [mk(+one[1], MONTHS.indexOf(one[2]) + 1, one[3] ? +one[3] : undefined, today)];
  if (/apres.demain/.test(t)) return [addDays(today, 2)];
  if (/demain/.test(t)) return [addDays(today, 1)];
  if (/aujourd.hui|ce matin|cet apres.midi/.test(t)) return [today];
  // Jour de la semaine : la prochaine occurrence (aujourd'hui compris).
  const days = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const wd = days.findIndex(d => new RegExp(`\\b${d}\\b`).test(t));
  if (wd >= 0) { let d = today; if (/prochain/.test(t)) d = addDays(d, 1); while (weekday(d) !== wd) d = addDays(d, 1); return [d]; }
  return [];
}
function fixOrder(l: string[]) { if (l.length >= 2 && l[1] < l[0]) l[1] = mk(+l[1].slice(8), +l[1].slice(5, 7), +l[1].slice(0, 4) + 1, '0000-00-00'); return l; }

// ---------- Interprétation locale (mode hors ligne) ----------
export type SelfCtx = {
  s: State;
  confirm: (title: string, rows: [string, string][], run: (file?: AbsFile) => string, label?: string, attach?: ConfirmAttach) => void;
  act: { setAddr: (w: string, a: string) => void; addLeave: (l: Omit<LeaveReq, 'id' | 'date'>) => void; addRequest: (w: string, l: string) => void; toast: (t: string) => void; askPolicy: (q: string, who: string) => void };
};
export type SelfReply = { text: string; links?: string[]; pending?: 'addr' | 'iban' };

/** Type d'absence reconnu dans une phrase, selon le pays de la personne (types paramétrés par l'Admin SIRH). */
export const leaveType = (t: string, uk = false) => uk
  ? (/teletravail|home office|maison|wfh|working from home/.test(t) ? 'Working from home' : /malad|sick/.test(t) ? 'Sickness absence' : /demenag|moving/.test(t) ? 'Moving day' : /deces|compassion/.test(t) ? 'Compassionate leave' : 'Annual leave')
  : /rtt/.test(t) ? 'RTT' : /sans solde/.test(t) ? 'Congé sans solde' : /demenag/.test(t) ? 'Congé déménagement' : /enfant malade|(fils|fille|enfant).{0,14}malade/.test(t) ? 'Enfant malade' : /teletravail|home office|de la maison|de chez moi/.test(t) ? 'Télétravail' : /mariage|pacs/.test(t) ? 'Mariage ou PACS' : /naissance|adoption|paternite/.test(t) ? 'Naissance ou adoption' : /arret|malade|maladie/.test(t) ? 'Arrêt maladie' : /deces|obseques|enterrement/.test(t) ? 'Décès d’un proche' : 'Congés payés';

const EN_TYPE: Record<string, string> = { 'Congés payés': 'paid leave', 'RTT': 'RTT', 'Télétravail': 'remote work', 'Enfant malade': 'sick child leave', 'Arrêt maladie': 'sick leave', 'Congé déménagement': 'moving day leave', 'Mariage ou PACS': 'wedding leave', 'Naissance ou adoption': 'birth or adoption leave', 'Décès d’un proche': 'bereavement leave', 'Congé sans solde': 'unpaid leave' };
const enL = (fr: string, en: string) => (LANG === 'en' ? en : fr);

export function prepareLeave(c: SelfCtx, type: string, from: string, to: string, asked?: number): SelfReply {
  const m = meOf(c.s);
  if (to < from) [from, to] = [to, from];
  const n = workdays(from, to);
  const D = (d: string) => tx(fmtDate(d, { day: true }));
  const range = from === to ? enL(`le ${D(from)}`, `on ${D(from)}`) : enL(`du ${D(from)} au ${D(to)}`, `from ${D(from)} to ${D(to)}`);
  const Range = range[0].toUpperCase() + range.slice(1);
  if (!n) return { text: enL(`${Range}, il n’y a aucun jour ouvré, donc rien à poser.`, `There is no working day ${range}, so nothing to book.`) };
  if (m.pre && from < m.start) return { text: enL(`Tu n’as pas encore pris ton poste (arrivée le ${fmtDate(m.start)}), je ne peux pas poser d’absence avant cette date.`, `You haven’t started yet (start date ${tx(fmtDate(m.start))}), so I can’t book time off before then.`) };
  const bal = type === 'RTT' ? m.rtt.left : type === 'Congés payés' || type === 'Annual leave' ? m.cp.left : null;
  const skipped: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) if (!isWorkday(d)) skipped.push(weekday(d) === 0 || weekday(d) === 6 ? 'week-end' : 'férié');
  const sk = [...new Set(skipped)];
  const why = skipped.length ? enL(` (${sk.join(' et ')} non décompté${skipped.length > 1 ? 's' : ''})`, ` (${sk.map(x => x === 'férié' ? 'public holiday' : 'weekend').join(' and ')} not counted)`) : '';
  const days = (k: number) => enL(`${k} jour${k > 1 ? 's' : ''}`, `${k} day${k === 1 ? '' : 's'}`);
  const wdays = (k: number) => enL(`${k} jour${k > 1 ? 's' : ''} ouvré${k > 1 ? 's' : ''}`, `${k} working day${k === 1 ? '' : 's'}`);
  const note = asked && asked !== n ? enL(`Attention, ${range} cela fait ${wdays(n)} et non ${asked}${why}. `, `Careful, ${range} that is ${wdays(n)}, not ${asked}${why}. `) : '';
  if (bal !== null && n > bal) return { text: enL(`${note}Il ne te reste que ${days(bal)} de ${type === 'RTT' ? 'RTT' : 'congés payés'}, ce n’est pas suffisant pour ${n} jours. Veux-tu compléter avec ${type === 'RTT' ? 'des congés payés' : 'des RTT'} ?`, `${note}You only have ${days(bal)} of ${type === 'RTT' ? 'RTT' : 'paid leave'} left, not enough for ${n} days. Do you want to top up with ${type === 'RTT' ? 'paid leave' : 'RTT'}?`) };
  const mgr = m.manager;
  const cfg = c.s.config.absTypes.find(x => x.label === type);
  if (cfg?.cat === 'teletravail') {
    const cap = ttOverCap(c.s, m.person, from, to);
    if (cap) {
      const J = (ds: string[]) => { const l = ds.map(d => (LANG === 'en' ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] : ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'])[weekday(d)]); return l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${enL('et', 'and')} ${l[l.length - 1]}`; };
      const mgrN = mgr ? mgr.name.split(' ')[0] : enL('ton manager', 'your manager');
      return { text: enL(`Je ne peux pas le déclarer : le télétravail est limité à ${cap.max} jour${cap.max > 1 ? 's' : ''} par semaine chez Orféo, et la semaine du ${D(cap.week)} en compterait ${String(cap.count).replace('.', ',')} (${J(cap.days)}). Choisis un autre jour, ou demande une exception à ${mgrN}.`, `I can’t declare it: remote work is capped at ${cap.max} day${cap.max > 1 ? 's' : ''} a week at Orféo, and the week of ${D(cap.week)} would have ${cap.count} (${J(cap.days)}). Pick another day, or ask ${mgrN} for an exception.`) };
    }
  }
  const info = cfg?.validation === 'info';
  const what0 = type === 'RTT' ? 'RTT' : type === 'Congés payés' ? 'congés payés' : type === 'Télétravail' ? 'télétravail' : type.toLowerCase();
  const deW = enL(/^[aeéèiouy]/i.test(what0) && what0 !== 'RTT' ? `d’${what0}` : `de ${what0}`, `of ${EN_TYPE[type] ?? type.toLowerCase()}`);
  const fM = mgr && isFem(mgr.name.split(' ')[0]) ? 'e' : '';
  const max = cfg?.cat === 'evenement' && cfg.perEvent && n > cfg.perEvent ? enL(` Le droit est de ${days(cfg.perEvent)} par événement, le reste sera décompté en congés payés si ton manager l’accepte.`, ` The entitlement is ${days(cfg.perEvent)} per event, the rest will count as paid leave if your manager agrees.`) : '';
  const mgrF = mgr ? mgr.name.split(' ')[0] : enL('ton manager', 'your manager');
  const valid = info ? enL(`Aucune, ${mgr ? mgr.name : 'ton manager'} est informé${fM}`, `None, ${mgr ? mgr.name : 'your manager'} is informed`)
    : cfg?.validation === 'manager_rh' ? enL(`${mgr ? mgr.name : 'Ton manager'}, puis les RH`, `${mgr ? mgr.name : 'Your manager'}, then HR`)
      : mgr ? enL(`${mgr.name}, notifié${isFem(mgr.name.split(' ')[0]) ? 'e' : ''} tout de suite`, `${mgr.name}, notified right away`) : enL('Ton manager', 'Your manager');
  c.confirm(`${info ? enL('Déclarer', 'Declare') : enL('Poser', 'Book')} ${days(n)} ${deW}`, [
    [enL('Période', 'Period'), Range], [enL('Décompte', 'Count'), `${wdays(n)}${why}`],
    ...(bal !== null ? [[enL('Solde après', 'Balance after'), enL(`${bal - n} ${type === 'RTT' ? 'RTT' : 'jours de CP'}`, `${bal - n} ${type === 'RTT' ? 'RTT' : 'days of paid leave'}`)] as [string, string]] : []),
    [enL('Validation', 'Approval'), valid],
  ], (file?: AbsFile) => { c.act.addLeave({ who: m.person.id, type, from, to, days: n, status: info ? 'validee' : 'en_attente', file }); return info ? enL(`C’est noté dans ton calendrier, ${mgrF} est informé${fM}.`, `It’s in your calendar, ${mgrF} has been informed.`) : enL(`Demande envoyée à ${mgrF}. Ton compteur est mis à jour, en attente de validation.`, `Request sent to ${mgrF}. Your balance is updated, pending approval.`); }, info ? enL('Déclarer', 'Declare') : enL('Envoyer la demande', 'Send the request'),
    cfg && cfg.attach !== 'non' ? { label: cfg.cat === 'maladie' ? enL('Joindre l’arrêt de travail', 'Attach the sick note') : enL('Joindre un justificatif', 'Attach a document'), required: cfg.attach === 'oblig' } : undefined);
  const att = cfg?.attach === 'oblig' ? enL(` Ajoute ${cfg.cat === 'maladie' ? 'ton arrêt de travail' : 'le justificatif'} avec le trombone de la carte, en photo ou en PDF, c’est obligatoire.`, ` Add ${cfg.cat === 'maladie' ? 'your sick note' : 'the document'} with the paperclip on the card, as a photo or PDF: it’s required.`) : cfg?.attach === 'option' ? enL(' Tu peux joindre un justificatif avec le trombone de la carte.', ' You can attach a document with the paperclip on the card.') : '';
  if (info) return { text: enL(`${note}Je t’ai préparé la déclaration : ${days(n)} ${deW} ${range}. Pas de validation nécessaire, ${mgrF} sera simplement informé${fM}.${att} Tu confirmes ?`, `${note}I’ve prepared the declaration: ${days(n)} ${deW} ${range}. No approval needed, ${mgrF} will simply be informed.${att} Shall I go ahead?`) };
  const left = bal !== null ? enL(` Il te restera ${bal - n} ${type === 'RTT' ? 'RTT' : 'jours'}.`, ` You will have ${bal - n} ${type === 'RTT' ? 'RTT' : 'days'} left.`) : '';
  return { text: enL(`${note}Je t’ai préparé la demande : ${days(n)} ${deW} ${range}.${max}${left}${att} Tu confirmes ?`, `${note}I’ve prepared the request: ${days(n)} ${deW} ${range}.${max}${left}${att} Shall I go ahead?`) };
}

export function prepareAddress(c: SelfCtx, addr: string): SelfReply {
  const m = meOf(c.s);
  c.confirm('Mettre à jour mon adresse', [['Ancienne adresse', m.addr], ['Nouvelle adresse', addr], ['Prise en compte', 'Paie de ce mois, mutuelle Alan, attestation de télétravail'], ['À prévoir', 'Nouveau justificatif transport si ton abonnement change']],
    () => { c.act.setAddr(m.person.id, addr); return 'Adresse mise à jour. La paie, Alan et ton lieu de télétravail déclaré suivent automatiquement.'; }, 'Mettre à jour');
  return { text: 'Voici la mise à jour prête. Je la répercute partout où ton adresse est utilisée. Tu confirmes ?' };
}

export function departSim(s: State): string {
  const m = meOf(s);
  if (m.pre) {
    const left = Math.round(25 * 5 / 12), rtt = Math.round(10 * 5 / 12);
    return `Tu n’as pas encore commencé, donc il n’y a rien à te payer aujourd’hui. Pour te donner un ordre d’idée, si tu partais fin juin 2027 sans avoir rien posé, tu aurais environ ${left} jours de congés et ${rtt} RTT acquis, soit à peu près ${euros((m.monthly / 21.67) * (left + rtt))} bruts payés dans ton solde de tout compte.`;
  }
  const daily = m.monthly / 21.67;
  const cp = Math.max(0, m.cp.left), rtt = Math.max(0, m.rtt.left);
  const end = ((d: string, n: number) => { const [y, mo, dd] = d.split('-').map(Number); const t = new Date(Date.UTC(y, mo - 1 + n, dd)); let r = t.toISOString().slice(0, 10); while (weekday(r) === 0 || weekday(r) === 6) r = addDays(r, -1); return r; })(s.today, m.uk ? 1 : 3);
  const after30June = end >= `${end.slice(0, 4)}-06-30`;
  return `Ta simulation, qui reste privée (ton manager n’est pas informé) : avec un préavis de ${m.uk ? 'un mois' : '3 mois'}, ton dernier jour serait vers le ${fmtDate(end)}. Il te reste aujourd’hui ${cp} jours de congés payés et ${rtt} RTT. S’ils ne sont pas pris, ils te seraient payés environ ${euros(daily * cp)} bruts pour les congés et ${euros(daily * rtt)} pour les RTT, soit ${euros(daily * (cp + rtt))} au total, sur la base de ton salaire de ${euros(m.salary)} par an. Tu continues d’acquérir des jours pendant le préavis. Ton bonus ne serait versé au prorata que si tu es encore présent au 30 juin${after30June ? ', ce qui serait le cas' : ', ce qui ne serait pas le cas'}, et ton intéressement et ta participation restent dus.`;
}

export function balanceText(s: State): string {
  const m = meOf(s);
  const posted = s.mine.leaves.filter(l => l.who === m.person.id);
  if (m.pre) return `Tes compteurs s’ouvrent à ton arrivée le ${fmtDate(m.start)}. Pour 2027, tu auras ${m.cp.acq} jours de congés payés et ${m.rtt.acq} RTT au prorata${posted.length ? `, dont ${posted.reduce((x, l) => x + l.days, 0)} déjà demandés` : ''}.`;
  if (m.uk) return `Il te reste ${m.cp.left} jours d’annual leave sur ${m.cp.acq}, plus les bank holidays.`;
  return `Il te reste ${m.cp.left} jours de congés payés sur ${m.cp.acq} (à poser avant le 31 mai) et ${m.rtt.left} RTT sur ${m.rtt.acq} (à poser avant le 31 décembre, sinon ils sont perdus)${posted.length ? `. Cela tient compte de ta demande en attente` : ''}.`;
}

/** Répond aux questions d'un collaborateur sur les politiques et sa situation. Renvoie null si ce n'est pas le sujet. */
export function selfServe(text: string, c: SelfCtx, pending?: 'addr' | 'iban'): SelfReply | null {
  const t = norm(text);
  const m = meOf(c.s);
  // Une réponse qui ne ressemble pas à une adresse ou à un IBAN est une nouvelle demande (« je change de banque »).
  if (pending === 'addr' && (!/\d/.test(text) || /(banque|\brib\b|iban|conge|rtt|jour)/.test(t))) pending = undefined;
  if (pending === 'iban' && !/^[A-Z]{2}\d{2}[A-Z0-9]{8,30}$/.test(text.replace(/[\s.-]/g, '').toUpperCase())) pending = undefined;
  if (pending === 'addr') return prepareAddress(c, text.trim());
  if (pending === 'iban') { const iban = text.replace(/\s/g, '').toUpperCase(); c.confirm('Changer mon RIB', [['Nouvel IBAN', iban.replace(/(.{4})/g, '$1 ').trim()], ['Sécurité', 'Code de confirmation envoyé par SMS'], ['Prise en compte', 'Paie du 28 si validé avant le 20']], () => { c.act.addRequest(m.person.id, 'Changement de RIB'); return 'RIB mis à jour après vérification du code SMS.'; }, 'Envoyer le code'); return { text: 'C’est prêt. Je t’envoie un code par SMS pour confirmer, par sécurité.' }; }

  // Garde-fou : un sujet sensible passe à un humain, sans réponse automatique.
  if (/(harcel|discrimin|burn.?out|epuisement|souffrance au travail|agress|harass|bullied|bullying|burnt out)/.test(t)) return { text: LANG === 'en' ? 'This matters, and I’d rather a person handles it with you. I can put you in touch with Inès, your HRBP, in confidence, or with the occupational health service. Nothing you tell me here is shared with your manager.' : 'C’est un sujet important, et je préfère qu’une personne s’en occupe avec toi. Je peux te mettre en relation avec Inès, ta HRBP, en toute confidentialité, ou avec la médecine du travail. Rien de ce que tu me dis ici n’est partagé avec ton manager.', links: ['Parler à Inès en confidentialité'] };

  // Déclarer du télétravail ou un arrêt, sans verbe « poser »
  if ((/(teletravail|teletravaille|home office|de chez moi|working from home)/.test(t) || /(je suis|je serai|suis tombe|(fils|fille|enfant).{0,14}est) malade|arret (maladie|de travail)/.test(t)) && !/(qui |equipe|combien|politique|charte|droit|valid|informati|regle|type|je peux|puis.?je|pourrais|est.ce que|etranger|portugal|espagne|italie|hors de france|abroad|can i)/.test(t)) {
    const d = parseDates(text, c.s.today);
    const type = leaveType(t, m.uk);
    if (!d.length) return { text: type === 'Télétravail' || type === 'Working from home' ? 'Quel jour seras-tu en télétravail ? Par exemple « vendredi » ou « du 14 au 16 décembre ».' : 'Pour quels jours ? Je déclare l’absence, ton manager est informé et tu pourras déposer l’arrêt dans Orla.' };
    return prepareLeave(c, type, d[0], d[d.length - 1]);
  }
  // Poser une absence
  if (/\b(pose|poser|posez|prendre|prends|bloque|reserve)\b.*(jour|conge|rtt|vacance|absence|\d{1,2}[/.]\d{1,2}|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|semaine|demain)/.test(t) && !/(combien|reste|droit a)/.test(t) && !/(equipe|valide|approuv)/.test(t)) {
    const d = parseDates(text, c.s.today);
    const type = leaveType(t, m.uk);
    if (!d.length) return { text: `Bien sûr. Pour quelles dates ? Dis-moi par exemple « du 21 au 24 décembre » ou « le 8 janvier ». Il te reste ${m.cp.left} jours de congés payés et ${m.rtt.left} RTT.` };
    const asked = Number((t.match(/(\d+)\s*(?:jours?|j\b|rtt)/) || [])[1]) || undefined;
    return prepareLeave(c, type, d[0], d[d.length - 1], asked);
  }
  // Déménagement
  if (/demenag|nouvelle adresse|change.*adresse|mets? a jour.*adresse|adresse.*(change|jour)/.test(t)) {
    const a = /(?:au|a|:|adresse est|habite)\s+(\d{1,4}[^,]*,?\s*[^?.!]*\d{5}[^?.!]*)/i.exec(text) || /(\d{1,4}\s*(?:bis|ter)?,?\s+(?:rue|avenue|bd|boulevard|cours|place|quai|chemin|allee|impasse)[^?.!]+)/i.exec(text);
    const intro = /demenag/.test(t) ? `Chez Orféo, tu as droit à 1 jour de congé payé pour ton déménagement, une fois par an. Je peux te le poser quand tu veux. ` : '';
    if (a) { const r = prepareAddress(c, a[1].trim()); return { ...r, text: intro + r.text }; }
    return { text: `${intro}Quelle est ta nouvelle adresse ? Je la mets à jour pour la paie, la mutuelle et ta déclaration de télétravail.`, pending: 'addr', links: ['Poser mon jour de déménagement'] };
  }
  // Départ, démission
  if (/(demission|je quitte|quitter (orfeo|l.entreprise|mon poste)|si je pars|si je partais|rupture conventionnelle|solde de tout compte)/.test(t) && !/equipe|turnover/.test(t)) return { text: departSim(c.s), links: ['Parler à Inès en confidentialité'] };
  // Soldes
  if (/(combien|reste|solde|compteur|il me reste|j.ai encore).*(jour|conge|rtt|vacance|cp\b)|(jour|conge|rtt).*(reste|restant|combien)/.test(t) && !/(teletravail|remote|home office|enfant malade|mariage|pacs|demenag|naissance|deces)/.test(t)) return { text: balanceText(c.s), links: ['Poser des congés'] };
  // Actions personnelles
  if (/ajout.*(mutuelle|alan)|(fils|fille|enfant|conjoint|femme|mari|compagne?).*(mutuelle|alan)/.test(t)) {
    const who = /fils/.test(t) ? 'Fils' : /fille/.test(t) ? 'Fille' : /enfant/.test(t) ? 'Enfant' : 'Conjoint';
    c.confirm(`Ajouter un ayant droit à la mutuelle`, [['Lien', who], ['Couverture', 'Dès le 1er du mois prochain'], ['Coût', who === 'Conjoint' ? '38 € par mois sur ta paie' : 'Gratuit à partir du 3e enfant, 22 € par mois sinon'], ['À fournir', 'Acte de naissance ou attestation de PACS, déposé dans Orla']],
      () => { c.act.addRequest(m.person.id, 'Ajout ayant droit mutuelle'); return 'Demande transmise à Alan, tu recevras la carte mise à jour par mail.'; }, 'Ajouter');
    return { text: 'Je prépare l’ajout à ta mutuelle Alan. Vérifie et confirme.' };
  }
  if (/(change|nouveau|modifie).*(\brib\b|iban|banque)/.test(t)) return { text: 'D’accord. Quel est ton nouvel IBAN ?', pending: 'iban' };
  if (/attestation/.test(t) && /(fais|genere|besoin|veux|donne|edite)/.test(t)) {
    c.confirm('Attestation employeur', [['Contenu', `${m.person.name}, ${m.person.title}, en CDI depuis le ${fmtDate(m.start)}${/salaire|banque|pret|bail|logement/.test(t) ? `, salaire annuel brut ${euros(m.salary)}` : ''}`], ['Signature', 'Hélène Marchal, DRH, signature électronique'], ['Format', 'PDF dans ton coffre-fort et par mail']],
      () => { c.act.addRequest(m.person.id, 'Attestation employeur'); c.act.toast('Attestation déposée dans ton coffre-fort'); return 'Attestation générée et signée, elle est dans ton coffre-fort.'; }, 'Générer');
    return { text: 'Je génère ton attestation, signée électroniquement par Hélène. Tu confirmes ?' };
  }
  if (/interessement/.test(t) && /(place|pee|verse|recevoir|toucher|choix|choisi)/.test(t) && !m.pre) {
    const pee = /place|pee|bloque/.test(t);
    c.confirm('Choix pour ton intéressement 2026', [['Montant estimé', euros(m.profitShare) + ' bruts'], ['Choix', pee ? 'Placement sur le PEE, exonéré d’impôt' : 'Versement sur la paie de mai, imposable'], ...(pee ? [['Abondement Orféo', euros(Math.min(1000, m.profitShare)) + ' en plus'] as [string, string]] : []), ['Modifiable', 'Jusqu’au 15 mai']],
      () => { c.act.addRequest(m.person.id, 'Choix intéressement'); return 'Choix enregistré, tu peux le modifier jusqu’au 15 mai.'; }, 'Enregistrer');
    return { text: pee ? `Bon choix fiscalement : placé sur le PEE, tes ${euros(m.profitShare)} sont exonérés d’impôt et Orféo ajoute jusqu’à 1 000 €. Tu confirmes ?` : 'Je note le versement sur ta paie de mai. Tu confirmes ?' };
  }
  if (/(acompte|avance sur salaire)/.test(t) && /\d/.test(t)) {
    const amt = Number((t.match(/(\d[\d ]*)\s*(€|euros?)/) || [])[1]?.replace(/\s/g, '')) || 500;
    c.confirm('Demande d’acompte', [['Montant', euros(amt)], ['Versement', 'Sous 3 jours ouvrés'], ['Retenue', 'Sur la paie du 28']], () => { c.act.addRequest(m.person.id, 'Acompte'); return 'Demande d’acompte envoyée à la paie.'; }, 'Demander');
    return { text: `Je prépare la demande d’acompte de ${euros(amt)}. Tu confirmes ?` };
  }
  // Mobilité interne : recherche à facettes dans les offres ouvertes (site, département, contrat).
  if (/(postes?|offres?|jobs?|roles?|positions?) (sont |are )?(ouverts?|disponibles?|open|available)|mobilite interne|internal mobility|open (jobs|roles|positions)|job openings|(postes?|offres?|jobs?) .{0,25}\b(a|en|au|in) (lyon|paris|londres|london|tech|produit|sales|marketing)/.test(t)) return mobility(t, c);
  // Questions de politique : d'abord les documents déposés par l'Admin SIRH, puis les politiques connues.
  const pol = policyAnswer(t, text, c);
  if (pol) return pol;
  for (const [re, f] of TOPICS) if (re.test(t)) return checked(f(m, c.s), text, c);
  if (/(conge|vacances|jours? de repos|rtt)/.test(t) && /(droit|combien|politique|comment)/.test(t)) return checked({ text: `${balanceText(c.s)} Chez Orféo, on acquiert 25 jours de congés payés par an, plus 10 RTT pour les cadres au forfait jours, et 1 jour en plus à 5 ans d’ancienneté.`, links: ['Politique congés'] }, text, c);
  if (c.s.role === 'collab' && isPolicyQuestion(t)) return unanswered(text, c);
  return null;
}

const KNOWN_LINKS = new Set(SEED_POLICIES.flatMap(d => d.links));
const whoAsks = (c: SelfCtx) => { const m = meOf(c.s); return `${c.s.role === 'manager' ? 'Manager' : 'Collaborateur'}, ${m.person.location}`; };
/** Question sans politique pour y répondre : Orla le dit et la transmet aux RH. */
function unanswered(text: string, c: SelfCtx): SelfReply {
  c.act.askPolicy(text.trim().replace(/\s+/g, ' '), whoAsks(c));
  return { text: 'Je ne trouve pas de réponse dans les politiques RH d’Orféo, et je préfère ne pas inventer. J’ai transmis ta question à l’équipe RH : leur réponse s’affichera ici, et servira aussi aux prochains qui la poseront.' };
}
/** Une réponse issue d'une politique n'est donnée que si le document est actif pour les collaborateurs. */
function checked(a: SelfReply, text: string, c: SelfCtx): SelfReply {
  const src = a.links?.find(l => KNOWN_LINKS.has(l));
  if (!src) return a;
  const d = docForLink(c.s, src);
  return d && d.answers && d.status === 'lu' ? a : unanswered(text, c);
}
/** Réponses publiées par les RH et documents déposés par l'Admin SIRH. */
function policyAnswer(t: string, text: string, c: SelfCtx): SelfReply | null {
  const faq = c.s.policyQs.find(q => q.answer && sameQ(q.q, text));
  if (faq) return { text: LANG === 'en' ? `${faq.answer} (HR team answer of ${tx(fmtDate(faq.answeredAt!))})` : `${faq.answer} (réponse de l’équipe RH du ${fmtDate(faq.answeredAt!)})` };
  const ctry = meOf(c.s).person.location === 'Londres' ? 'UK' : 'FR';
  for (const d of c.s.policies) {
    if (!d.added || !d.answers || d.status !== 'lu') continue;
    if (c.s.guards.pays !== false && d.country !== 'all' && d.country !== ctry) continue;
    const r = d.rules.find(x => x.keys && new RegExp(x.keys).test(t));
    if (r) return LANG === 'en' ? { text: `According to the “${polTitle(d)}”${r.ref ? ` (${r.ref})` : ''}: ${r.en.charAt(0).toLowerCase() + r.en.slice(1)}.`, links: [d.title] }
      : { text: `D’après la ${d.title.toLowerCase().startsWith('politique') ? '' : 'politique '}« ${d.title} »${r.ref ? ` (${r.ref})` : ''} : ${r.fr.charAt(0).toLowerCase() + r.fr.slice(1)}.`, links: [d.title] };
  }
  return null;
}

function mobility(t: string, c: SelfCtx): SelfReply {
  const r = searchOffers(c.s, t);
  const EN = LANG === 'en';
  const crit = [r.dept && (EN ? `in ${tx(r.dept)}` : `en ${r.dept}`), r.site && (EN ? `in ${tx(r.site)}` : `à ${r.site}`), r.contract && (EN ? `on ${tx(r.contract)}` : `en ${r.contract}`)].filter(Boolean).join(' ');
  const conf = EN ? 'Orféo’s mobility policy asks you to talk to your manager first: just say "book a meeting with my manager".' : 'La politique de mobilité d’Orféo demande d’en parler d’abord avec ton manager : dis « cale un point avec mon manager ».';
  if (!r.list.length) return { text: EN ? `No role is open ${crit} right now, out of ${r.total} open to internal mobility. I’ll let you know as soon as one matches.` : `Aucune offre ouverte ${crit} pour l’instant, sur ${r.total} offres ouvertes à la mobilité. Je te préviens dès qu’une offre correspond.`, links: ['Offres ouvertes'] };
  const top = r.list.slice(0, 4).map(o => EN ? `${o.title} (${tx(o.site)}, ${tx(o.contract)})` : `${o.title} (${o.site}, ${o.contract})`);
  const j = top.length > 1 ? `${top.slice(0, -1).join(', ')} ${EN ? 'and' : 'et'} ${top[top.length - 1]}` : top[0];
  return { text: EN ? `${r.list.length} role${r.list.length > 1 ? 's' : ''} open to internal mobility${crit ? ' ' + crit : ''}: ${j}. ${conf}` : `${r.list.length} offre${r.list.length > 1 ? 's' : ''} ouverte${r.list.length > 1 ? 's' : ''} à la mobilité${crit ? ' ' + crit : ''} : ${j}. ${conf}`, links: ['Offres ouvertes'] };
}

/** Faits sur la personne connectée, pour l'IA. */
export function selfFacts(s: State): string {
  const m = meOf(s);
  return `Personne connectée (collaborateur) : ${m.person.name}, ${m.person.title}, ${m.person.location}, manager ${m.manager?.name ?? 'aucun'}, ${m.pre ? `arrivée prévue le ${m.start} (pas encore en poste)` : `en poste depuis le ${m.start}`}. Salaire de base ${m.salary} € bruts par an, bonus cible ${m.bonusPct} %. Congés payés : ${m.cp.acq} acquis, ${m.cp.taken} pris, ${m.cp.left} restants. RTT : ${m.rtt.acq} acquis, ${m.rtt.taken} pris, ${m.rtt.left} restants. Adresse : ${m.addr}. Intéressement 2026 estimé ${m.profitShare} €, participation ${m.participation} €. Jours fériés à exclure du décompte : ${HOLIDAYS.join(', ')}. Valeur journalière pour l'indemnité de congés : salaire mensuel / 21,67. Télétravail : ${ttType(s, m.person)?.maxPerWeek ? `au plus ${ttType(s, m.person)!.maxPerWeek} jours par semaine` : 'sans plafond hebdomadaire'}, ${ttWeek(s, m.person, mondayOf(s.today)).count} cette semaine.`;
}
