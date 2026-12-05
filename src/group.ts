// Groupe et harmonisation (version 42) : un réglage se décide une fois au groupe, chaque pays ou marque
// n'écrit que ses écarts. Axes naturels par réglage, trois états (hérité, modifié ici, verrouillé),
// verrous avec marge, score d'harmonisation, radar des écarts, modèles groupe, catalogue de notifications,
// identité et vocabulaire par marque, documentation générée. Tout est dans s.config.group.
import type { State } from './store';
import { orgPeople } from './OrgChart';
import { LANG } from './i18n';

export type T2 = [string, string];
export const tx = (t: T2) => (LANG === 'en' ? t[1] : t[0]);
export type Level = 'groupe' | 'FR' | 'UK' | 'tramo';
export type Axis = 'pays' | 'marque';
export const LEVEL_L: Record<Level, T2> = { groupe: ['Groupe Orféo', 'Orféo group'], FR: ['France', 'France'], UK: ['Royaume-Uni', 'United Kingdom'], tramo: ['Marque Tramo', 'Tramo brand'] };
export const LEVEL_AXIS: Record<Exclude<Level, 'groupe'>, Axis> = { FR: 'pays', UK: 'pays', tramo: 'marque' };
export const AXIS_L: Record<Axis, T2> = { pays: ['pays', 'country'], marque: ['marque', 'brand'] };

export type Val = number | string;
export interface SettingDef {
  id: string; fam: T2; label: T2; axes: Axis[]; def: Val;
  unit?: T2; options?: T2[]; step?: number; legal?: T2; identity?: boolean; kw: RegExp; where?: string;
}

/** Catalogue des réglages pilotés au groupe. Les options sont stockées par leur libellé français. */
export const SETTINGS: SettingDef[] = [
  { id: 'relance', fam: ['Validations', 'Approvals'], label: ['Relance des validations en attente', 'Reminder for pending approvals'], axes: ['pays'], def: 5, unit: ['jours', 'days'], kw: /(relance|rappel|reminder|chase).*(validation|approval)|(validation|approval).*(relance|rappel|reminder)/, where: 'flux/relances' },
  { id: 'ceo', fam: ['Validations', 'Approvals'], label: ['Validation du CEO à partir du grade', 'CEO approval from grade'], axes: [], def: 'G12', options: [['G10', 'G10'], ['G11', 'G11'], ['G12', 'G12'], ['G13', 'G13']], kw: /(validation|approval).*(ceo|pdg)|(ceo|pdg).*(grade|validation|approval)/, where: 'flux/flows' },
  { id: 'maladie', fam: ['Absences', 'Time off'], label: ['Justificatif d’arrêt maladie', 'Sick note required'], axes: ['pays'], def: 'Dès le 1er jour', options: [['Dès le 1er jour', 'From day 1'], ['Après 3 jours', 'After 3 days'], ['Après 7 jours', 'After 7 days']], legal: ['Au Royaume-Uni, le salarié se déclare seul les 7 premiers jours (self-certification).', 'In the UK, employees self-certify for the first 7 days.'], kw: /(justificatif|arret maladie|sick note|sick leave|fit note)/, where: 'absences/types' },
  { id: 'essai', fam: ['Absences', 'Time off'], label: ['Alerte avant la fin de la période d’essai', 'Alert before the end of probation'], axes: ['pays'], def: 15, unit: ['jours', 'days'], kw: /(periode d.essai|probation)/, where: 'actions/hra' },
  { id: 'budget', fam: ['Rémunération', 'Compensation'], label: ['Budget de la revue salariale', 'Salary review budget'], axes: ['pays'], def: 3, unit: ['%', '%'], step: 0.1, kw: /(budget).*(revue|review|augment|salar)|(revue salariale|salary review).*(budget)/, where: 'compensation/budgets' },
  { id: 'guide4', fam: ['Rémunération', 'Compensation'], label: ['Guideline d’augmentation pour la note 4', 'Raise guideline for rating 4'], axes: ['pays'], def: 3.5, unit: ['%', '%'], step: 0.1, kw: /(guideline|recommandation).*(note|rating)|(note|rating) 4/, where: 'compensation/budgets' },
  { id: 'plage', fam: ['Notifications', 'Notifications'], label: ['Plage d’envoi des notifications', 'Notification sending window'], axes: ['pays'], def: '8 h à 19 h', options: [['8 h à 19 h', '8 am to 7 pm'], ['9 h à 18 h', '9 am to 6 pm'], ['7 h à 20 h', '7 am to 8 pm']], kw: /(plage|horaire|window|hours).*(notif|envoi|sending)|(notif).*(plage|horaire|window|hours)/, where: 'general/notif' },
  { id: 'recap', fam: ['Notifications', 'Notifications'], label: ['Récapitulatif des validations pour les managers', 'Approvals digest for managers'], axes: ['pays'], def: 'Quotidien à 9 h', options: [['Quotidien à 9 h', 'Daily at 9 am'], ['Deux fois par jour', 'Twice a day'], ['En temps réel', 'Real time']], kw: /(recap|digest|resume quotidien)/, where: 'groupe/notifs' },
  { id: 'ton', fam: ['Mails', 'Emails'], label: ['Ton des mails en français', 'Tone of emails in French'], axes: ['pays', 'marque'], def: 'Tutoiement', options: [['Tutoiement', 'Informal (tu)'], ['Vouvoiement', 'Formal (vous)']], kw: /(tutoiement|vouvoiement|ton des mails|tone of (the )?emails|tutoie|vouvoie)/, where: 'general/ton' },
  { id: 'signature', fam: ['Mails', 'Emails'], label: ['Signature du mail de bienvenue', 'Welcome email signature'], axes: ['marque'], identity: true, def: 'Hélène Marchal, DRH du groupe', kw: /(signature|signe|signed).*(bienvenue|welcome)|(bienvenue|welcome).*(signature|signe|signed)/, where: 'groupe/marques' },
  { id: 'rgpd', fam: ['Recrutement', 'Recruiting'], label: ['Suppression des candidats sans accord RGPD', 'Deletion of candidates without GDPR consent'], axes: [], def: 30, unit: ['jours', 'days'], kw: /(rgpd|gdpr|consent).*(candidat|candidate|suppression|deletion)|(candidat|candidate).*(rgpd|gdpr)/, where: 'recrutement/rgpd' },
  { id: 'conges', fam: ['Absences', 'Time off'], label: ['Décompte des congés payés', 'Paid leave counting'], axes: ['pays'], def: 'Jours ouvrés', options: [['Jours ouvrés', 'Working days'], ['Jours ouvrables', 'Business days incl. Saturday']], kw: /(decompte|ouvres|ouvrables|leave counting|working days)/, where: 'absences/politiques' },
];
export const settingById = (id: string) => SETTINGS.find(x => x.id === id);

export interface Lock { margin?: number }
export interface Brand { id: string; name: string; palette: string; depts: string[]; vocab: Record<string, string> }
export interface TplDecl { level: Level; local?: T2; status: 'ajour' | 'local' | 'conflit' }
export interface Template { id: string; label: T2; kind: T2; version: number; decl: TplDecl[]; last?: T2 }
export interface NotifEvt { id: string; label: T2; module: T2; mail: boolean; push: boolean; chat: boolean; text: string; byCountry?: Partial<Record<'FR' | 'UK', string>> }
export interface GroupCfg {
  overrides: Record<string, Partial<Record<Exclude<Level, 'groupe'>, Val>>>;
  values: Record<string, Val>;
  locks: Record<string, Lock>;
  brands: Brand[];
  templates: Template[];
  notifs: NotifEvt[];
  docAt?: string;
}

export const VOCAB_TERMS: T2[] = [['Collaborateur', 'Employee'], ['Manager', 'Manager'], ['Position', 'Position'], ['Entretien annuel', 'Annual review'], ['Absence', 'Time off']];

export const seedGroup = (): GroupCfg => ({
  values: Object.fromEntries(SETTINGS.map(x => [x.id, x.def])),
  overrides: { relance: { UK: 7 }, maladie: { UK: 'Après 7 jours' }, budget: { UK: 3.4 }, guide4: { UK: 4 }, plage: { UK: '9 h à 18 h' }, ton: { tramo: 'Vouvoiement' }, signature: { tramo: 'Claire Moreau, directrice de Tramo' }, essai: { UK: 20 } },
  locks: { ceo: {}, rgpd: {}, guide4: { margin: 1 } },
  brands: [
    { id: 'orfeo', name: 'Orféo', palette: 'sarcelle', depts: [], vocab: {} },
    { id: 'tramo', name: 'Tramo', palette: 'terracotta', depts: ['Opérations'], vocab: { Collaborateur: 'Coéquipier', 'Entretien annuel': 'Point de saison' } },
  ],
  templates: [
    { id: 'revue', label: ['Revue annuelle', 'Annual review'], kind: ['Formulaire', 'Form'], version: 3, decl: [{ level: 'FR', status: 'ajour' }, { level: 'UK', status: 'local', local: ['Section Objectifs réécrite pour le Royaume-Uni', 'Objectives section rewritten for the UK'] }] },
    { id: 'bienvenue', label: ['Mail de bienvenue', 'Welcome email'], kind: ['Mail', 'Email'], version: 5, decl: [{ level: 'FR', status: 'ajour' }, { level: 'UK', status: 'ajour' }, { level: 'tramo', status: 'local', local: ['Signature et couleurs Tramo', 'Tramo signature and colours'] }] },
    { id: 'embauche', label: ['Circuit d’embauche', 'Hiring flow'], kind: ['Workflow', 'Workflow'], version: 4, decl: [{ level: 'FR', status: 'ajour' }, { level: 'UK', status: 'ajour' }] },
    { id: 'campagne', label: ['Campagne de revue salariale', 'Salary review campaign'], kind: ['Campagne', 'Campaign'], version: 2, decl: [{ level: 'FR', status: 'ajour' }, { level: 'UK', status: 'local', local: ['Dates et devise du Royaume-Uni', 'UK dates and currency'] }] },
    { id: 'survey3', label: ['Questionnaire à 3 mois', '3-month survey'], kind: ['Formulaire', 'Form'], version: 2, decl: [{ level: 'FR', status: 'ajour' }, { level: 'UK', status: 'ajour' }] },
  ],
  notifs: [
    { id: 'abs', label: ['Absence à valider', 'Time off to approve'], module: ['Absences', 'Time off'], mail: true, push: true, chat: true, text: '{prénom} demande {durée} de congé, du {début} au {fin}.' },
    { id: 'arrivee', label: ['Arrivée d’un collaborateur', 'New joiner'], module: ['Onboarding', 'Onboarding'], mail: true, push: false, chat: true, text: '{prénom} arrive le {date} dans ton équipe. Sa checklist est prête.', byCountry: { UK: '{prénom} joins your team on {date}. The checklist is ready, and the right to work check is due before day 1.' } },
    { id: 'form', label: ['Formulaire à compléter', 'Form to complete'], module: ['Formulaires', 'Forms'], mail: true, push: true, chat: false, text: 'Ton formulaire « {formulaire} » est à compléter avant le {date}.' },
    { id: 'essai', label: ['Fin de période d’essai', 'End of probation'], module: ['Core HR', 'Core HR'], mail: true, push: false, chat: false, text: 'La période d’essai de {prénom} se termine le {date}. Confirme ou prolonge.' },
    { id: 'revue', label: ['Feuille de revue salariale ouverte', 'Salary review sheet open'], module: ['Rémunération', 'Compensation'], mail: true, push: true, chat: false, text: 'Ta feuille de revue salariale est ouverte jusqu’au {date}.' },
    { id: 'kudos', label: ['Kudos reçu', 'Kudos received'], module: ['Reconnaissance', 'Recognition'], mail: false, push: true, chat: true, text: '{auteur} t’a envoyé un kudos : « {message} ».' },
  ],
});

export const groupOf = (s: State): GroupCfg => (s.config as unknown as { group?: GroupCfg }).group ?? seedGroup();

const ukOf = (loc?: string) => loc === 'Londres';
/** Effectifs couverts par niveau (Orféo compte 340 personnes ; Tramo porte les équipes Opérations en France et au Royaume-Uni). */
export const HEADCOUNT: Record<Level, number> = { groupe: 340, FR: 302, UK: 38, tramo: 46 };
/** Personnes couvertes par un niveau. */
export function peopleAt(s: State, lvl: Level) {
  const ps = orgPeople(s);
  if (lvl === 'groupe') return ps;
  if (lvl === 'UK') return ps.filter(p => ukOf(p.location));
  if (lvl === 'FR') return ps.filter(p => !ukOf(p.location));
  const b = groupOf(s).brands.find(x => x.id === lvl);
  return ps.filter(p => b?.depts.includes(p.dept));
}
/** Niveaux qui s'appliquent à une personne, du plus général au plus précis. */
export function levelsOf(s: State, personId: string): Level[] {
  const p = orgPeople(s).find(x => x.id === personId);
  const out: Level[] = ['groupe', ukOf(p?.location) ? 'UK' : 'FR'];
  if (p && groupOf(s).brands.find(b => b.id === 'tramo')?.depts.includes(p.dept)) out.push('tramo');
  return out;
}
export const allowed = (d: SettingDef, lvl: Level) => lvl === 'groupe' || d.axes.includes(LEVEL_AXIS[lvl]);
export const groupVal = (g: GroupCfg, id: string): Val => g.values[id] ?? settingById(id)!.def;
export const overrideAt = (g: GroupCfg, id: string, lvl: Level): Val | undefined => lvl === 'groupe' ? undefined : g.overrides[id]?.[lvl];

export type ChainStep = { level: Level; value: Val; state: 'groupe' | 'herite' | 'modifie' };
/** Chaîne d'héritage d'un réglage pour une personne : la marque l'emporte sur le pays, le pays sur le groupe. */
export function chainFor(s: State, id: string, personId: string): { steps: ChainStep[]; value: Val } {
  const g = groupOf(s); const d = settingById(id)!;
  let v = groupVal(g, id);
  const steps: ChainStep[] = [{ level: 'groupe', value: v, state: 'groupe' }];
  for (const l of levelsOf(s, personId).slice(1)) {
    if (!allowed(d, l)) continue;
    const o = overrideAt(g, id, l);
    if (o !== undefined) { v = o; steps.push({ level: l, value: o, state: 'modifie' }); } else steps.push({ level: l, value: v, state: 'herite' });
  }
  return { steps, value: v };
}
/** Valeur effective à un niveau (sans la marque pour un pays). */
export const effective = (g: GroupCfg, id: string, lvl: Level): Val => overrideAt(g, id, lvl) ?? groupVal(g, id);

export function fmtVal(d: SettingDef, v: Val): string {
  if (typeof v === 'number') return `${String(v).replace('.', LANG === 'en' ? '.' : ',')}${d.unit ? (d.unit[0] === '%' ? ' %' : ' ' + tx(d.unit)) : ''}`;
  const o = d.options?.find(x => x[0] === v);
  return o ? tx(o) : v;
}
/** Un écart dans la marge d'un verrou ne compte pas comme une dérive. */
export function withinMargin(g: GroupCfg, id: string, v: Val) {
  const m = g.locks[id]?.margin; const base = groupVal(g, id);
  return m !== undefined && typeof v === 'number' && typeof base === 'number' && Math.abs(v - base) <= m + 1e-9;
}
export function canOverride(g: GroupCfg, id: string, v?: Val): { ok: boolean; why?: T2 } {
  const l = g.locks[id];
  if (!l) return { ok: true };
  if (l.margin === undefined) return { ok: false, why: ['Verrouillé par le groupe', 'Locked by the group'] };
  if (v === undefined || withinMargin(g, id, v)) return { ok: true };
  return { ok: false, why: [`En dehors de la marge autorisée (plus ou moins ${String(l.margin).replace('.', ',')} point)`, `Outside the allowed margin (plus or minus ${l.margin} point)`] };
}

export type Gap = { id: string; level: Exclude<Level, 'groupe'>; value: Val; legal: boolean; margin: boolean };
export function gaps(g: GroupCfg): Gap[] {
  const out: Gap[] = [];
  for (const d of SETTINGS) for (const [l, v] of Object.entries(g.overrides[d.id] ?? {})) {
    if (v === undefined || v === groupVal(g, d.id)) continue;
    out.push({ id: d.id, level: l as Gap['level'], value: v, legal: (!!d.legal && l === 'UK') || (!!d.identity && l === 'tramo'), margin: withinMargin(g, d.id, v) });
  }
  return out;
}
/** Score d'harmonisation : part des réglages qui suivent le groupe. Les écarts légaux et ceux dans la marge comptent comme alignés. */
export function scoreAt(g: GroupCfg, lvl: Exclude<Level, 'groupe'>): number {
  const ds = SETTINGS.filter(d => allowed(d, lvl));
  if (!ds.length) return 100;
  const drift = gaps(g).filter(x => x.level === lvl && !x.legal && !x.margin).length;
  return Math.round((1 - drift / ds.length) * 100);
}
export function scoreGroup(g: GroupCfg): number {
  const lv: Exclude<Level, 'groupe'>[] = ['FR', 'UK', 'tramo'];
  const tot = lv.reduce((a, l) => a + SETTINGS.filter(d => allowed(d, l)).length, 0);
  const drift = gaps(g).filter(x => !x.legal && !x.margin).length;
  return Math.round((1 - drift / tot) * 100);
}
/** Différences entre deux niveaux, avec la suggestion d'Orla. */
export function compare(g: GroupCfg, a: Exclude<Level, 'groupe'>, b: Exclude<Level, 'groupe'>) {
  return SETTINGS.filter(d => allowed(d, a) && allowed(d, b)).map(d => ({ d, va: effective(g, d.id, a), vb: effective(g, d.id, b) })).filter(x => x.va !== x.vb)
    .map(x => { const lgl = !!x.d.legal; const mg = withinMargin(g, x.d.id, x.va) && withinMargin(g, x.d.id, x.vb); return { ...x, keep: lgl || mg, why: (lgl ? x.d.legal : mg ? ['Dans la marge laissée par le groupe', 'Within the margin left by the group'] : undefined) as T2 | undefined }; });
}

/** Contraste WCAG entre deux couleurs hexadécimales. */
export function contrast(a: string, b: string) {
  const lum = (h: string) => { const n = parseInt(h.replace('#', ''), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

/** Documentation du paramétrage, écrite à partir des réglages réels. */
export function docText(s: State): string {
  const g = groupOf(s);
  const en = LANG === 'en';
  const lines: string[] = [en ? 'Orféo settings documentation' : 'Documentation du paramétrage d’Orféo', ''];
  const fams = [...new Set(SETTINGS.map(d => tx(d.fam)))];
  for (const f of fams) {
    lines.push(f);
    for (const d of SETTINGS.filter(x => tx(x.fam) === f)) {
      const lk = g.locks[d.id];
      const head = `  ${tx(d.label)} : ${fmtVal(d, groupVal(g, d.id))}${lk ? (lk.margin !== undefined ? (en ? ` (locked, local margin ${lk.margin} pt)` : ` (verrouillé, marge locale de ${String(lk.margin).replace('.', ',')} point)`) : (en ? ' (locked by the group)' : ' (verrouillé par le groupe)')) : ''}`;
      lines.push(head);
      const ax = d.axes.length ? d.axes.map(a => tx(AXIS_L[a])).join(en ? ' and ' : ' et ') : (en ? 'nothing, same everywhere' : 'rien, identique partout');
      lines.push(en ? `    Can vary by: ${ax}` : `    Peut varier par : ${ax}`);
      for (const [l, v] of Object.entries(g.overrides[d.id] ?? {})) if (v !== undefined && v !== groupVal(g, d.id)) lines.push(`    ${tx(LEVEL_L[l as Level])} : ${fmtVal(d, v)}${d.legal && l === 'UK' ? ` (${tx(d.legal)})` : ''}`);
    }
    lines.push('');
  }
  lines.push(en ? `Harmonisation score: ${scoreGroup(g)}%` : `Score d’harmonisation : ${scoreGroup(g)} %`);
  return lines.join('\n');
}
