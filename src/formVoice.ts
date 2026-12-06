// « Remplir avec Orla » : Orla remplit un formulaire en discutant, question par question.
// Elle explique la notation, accepte qu'on l'interrompe (question, « passe », « retour », « stop »),
// écrit chaque réponse dans le formulaire ouvert à côté, puis laisse relire et envoyer.
import type { State } from './store';
import { ROLE_PERSON } from './store';
import { norm } from './util';
import { t as tt, trText } from './i18n';
import { orgPeople } from './OrgChart';
import { scaleOf, scaleHelp, valueIn, labelOf } from './scales';
import { FormInst, COMPETENCIES, OBJ_L, OBJ_D, CMP_L, CMP_D, PERF_L, PERF_D, W_OBJ, W_CMP, WB10_ALERT, FLOW, formLabel } from './forms';
import { formObjectives, seedAns, scores, finalPatch, dec, deN, Ans, SOUHAIT, CPF, PRO_TYPES, PRO_DEMO } from './pages/FormDoc';

type Act = { updateForm: (id: string, p: Partial<FormInst>) => void; go: (page: string, arg?: string) => void; toast: (t: string) => void };
export type FCtx = { s: State; act: Act };
export type FReply = { text: string; pending?: string; open?: string };
type Mode = 'self' | 'mgr';
type Kind = 'rate5' | 'rate10' | 'score' | 'text' | 'choice' | 'bool';
type Step = { key: string; kind: Kind; sec: number; q: string; short: string; opts?: string[]; sugg?: number; help?: string; draft?: () => string; optional?: boolean };

const clamp5 = (n: number) => Math.max(1, Math.min(5, Math.round(n)));
const first = (n?: string) => (n ?? '').split(' ')[0];
const lc = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

// ---------- Lecture des réponses ----------
const WORDS: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, one: 1, two: 2, three: 3, four: 4, five: 5, seven: 7, eight: 8, nine: 9, ten: 10 };
function nums(t: string, max: number): number[] {
  const c = t.replace(/\b(sur|out of|\/)\s*(5|10|cinq|dix)\b/g, ' ').replace(/\/\s*(5|10)\b/g, ' ');
  const d = [...c.matchAll(/\b(10|[1-9])\b/g)].map(m => Number(m[1])).filter(n => n <= max);
  if (d.length) return d;
  const w = [...c.matchAll(/\b(une?|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|one|two|three|four|five|seven|eight|nine|ten)\b/g)].map(m => WORDS[m[1]] ?? 0).filter(n => n && n <= max);
  return w.length > 1 ? w.filter((n, i) => !(n === 1 && /\bune?\b/.test(c) && i === w.indexOf(1))) : w;
}
const LABEL_N: [RegExp, number][] = [[/largement depasse|exceptionnel|reference|far exceeded|exceptional|role model/, 5], [/au.dessus|depasse|avance|above|exceeded|advanced/, 4], [/non atteint|insuffisant|non demontre|not achieved|unsatisfactory|not demonstrated/, 1], [/partiellement|a ameliorer|en developpement|en cours d.acquisition|partially|needs improvement|developing/, 2], [/atteint|conforme|maitrise|achieved|meets|proficient|mastered/, 3]];
const labelNum = (t: string) => LABEL_N.find(([re]) => re.test(t))?.[1];
const yes = (t: string) => /^(oui|yes|ouais|c.est fait|fait|bien sur|absolument|ok|d.accord|tout a fait|exact|yep|sure|done|of course|i did)/.test(t);
const no = (t: string) => /^(non|no|pas encore|pas du tout|jamais|not yet|never|nope)/.test(t);
const wantsDraft = (t: string) => /(propose|redige|ecris.le|ecris pour moi|suggere|aide.moi a l.ecrire|fais.le|je sais pas quoi|draft|suggest|write it|you write)/.test(t);
const isQuestion = (raw: string, t: string) => !wantsDraft(t) && (/\?\s*$/.test(raw) || /^(c.est quoi|qu.est.ce|que veut dire|ca veut dire|explique|comment|pourquoi|quelle diff|quelle est la diff|je comprends pas|je ne comprends pas|c.est a dire|a quoi|aide|what|how|why|explain|i don.t understand)/.test(t));

// ---------- Étapes de chaque formulaire ----------
/** Comment on note, selon les échelles réglées par l'admin. */
function rateIntro(s: State) {
  const so = scaleOf(s, 'obj'), scm = scaleOf(s, 'cmp');
  const o = so.kind === 'valeurs' ? `Pour chaque objectif, tu choisis : ${lc(scaleHelp(so, OBJ_L))}. On note le résultat, pas l’effort.` : 'Pour chaque objectif, une note de 1 à 5 : 1 non atteint, 3 atteint, 5 largement dépassé. 3 est une bonne note.';
  const c = scm.kind === 'etoiles' ? ' Les compétences se notent en étoiles, de 1 à 5.' : scm.kind === 'valeurs' ? ` Pour les compétences : ${lc(scaleHelp(scm, CMP_L))}.` : '';
  return `${o}${c}`;
}

function stepsOf(s: State, f: FormInst, mode: Mode, a: Ans): Step[] {
  const ppl = orgPeople(s);
  const p = ppl.find(x => x.id === f.person);
  const fn = first(p?.name);
  const objs = formObjectives(s, f.person, f.past);
  const out: Step[] = [];
  if (f.tpl === 'revue') {
    const who = mode;
    const so = scaleOf(s, 'obj'), scm = scaleOf(s, 'cmp');
    const said = (sc: typeof so, Lx: string[], v: number) => sc.kind === 'valeurs' ? lc(labelOf(sc, Lx, v)) : sc.kind === 'etoiles' ? `${v} étoile${v > 1 ? 's' : ''}` : String(v);
    objs.forEach((o, i) => {
      const self = a[`o:${o.id}:self`];
      const hint = o.pct === undefined ? '' : o.pct >= 100 ? ` Avancement ${o.pct} % : l’objectif est atteint, donc ${so.kind === 'valeurs' ? '« atteint » au moins' : '3 au moins'}.` : o.pct < 50 ? ` Avancement ${o.pct} % seulement.` : ` Avancement ${o.pct} %.`;
      out.push({ key: `o:${o.id}:${who}`, kind: 'rate5', sec: 1, short: 'quelle note pour cet objectif ?',
        q: `Objectif ${i + 1} sur ${objs.length} : « ${o.title} », poids ${Math.round(o.w * 100)} %.${hint}${mode === 'mgr' && typeof self === 'number' ? ` ${fn} s’est mis ${said(so, OBJ_L, self)}.` : ''} ${so.kind === 'valeurs' ? `Atteint, dépassé, ou autre ?` : mode === 'self' ? 'Quelle note te donnes-tu ?' : 'Quelle note lui donnes-tu ?'}`,
        help: so.kind === 'valeurs' ? `Pour un objectif, on note le résultat obtenu, pas l’effort. Les choix : ${lc(scaleHelp(so, OBJ_L))}.` : `Pour un objectif, on note le résultat obtenu, pas l’effort : ${OBJ_L.slice(1).map((l, k) => `${k + 1} ${lc(l)}`).join(', ')}.` });
    });
    COMPETENCIES.forEach((c, i) => {
      const self = a[`c:${c.id}:self`];
      out.push({ key: `c:${c.id}:${who}`, kind: 'rate5', sec: 2, short: 'quelle note pour cette compétence ?',
        q: `Compétence ${i + 1} sur ${COMPETENCIES.length} : ${c.label}. ${c.desc}${mode === 'mgr' && typeof self === 'number' ? ` ${fn} s’est mis ${said(scm, CMP_L, self)}.` : ''} ${scm.kind === 'etoiles' ? 'Combien d’étoiles, de 1 à 5 ?' : 'Ta note ?'}`,
        help: scm.kind === 'valeurs' ? `Pour une compétence, appuie-toi sur des situations observées dans l’année. Les choix : ${lc(scaleHelp(scm, CMP_L))}.` : `Pour une compétence, appuie-toi sur des situations observées dans l’année : ${CMP_L.slice(1).map((l, k) => `${k + 1} ${lc(l)}`).join(', ')}. 3 est le niveau attendu d’une personne autonome.` });
    });
    if (mode === 'self') {
      out.push({ key: 'selfComment', kind: 'text', sec: 3, short: 'dicte-moi ton bilan.', q: 'Dernière partie, ton bilan : tes réussites de l’année et ce que tu veux développer. Dicte-le-moi ; si tu préfères, dis « propose » et je rédige un premier jet à partir de tes notes.',
        draft: () => { const sc = objs.map(o => ({ o, n: Number(a[`o:${o.id}:self`] ?? 0) })).sort((x, y) => y.n - x.n); const low = COMPETENCIES.map(c => ({ c, n: Number(a[`c:${c.id}:self`] ?? 3) })).sort((x, y) => x.n - y.n)[0]; return `Cette année, j’ai surtout avancé sur « ${sc[0]?.o.title ?? 'mes objectifs'} ». Je veux maintenant progresser en ${lc(low.c.label)}, avec l’appui de mon manager.`; } });
    } else {
      const sc = () => scores(a, objs, 'mgr');
      out.push({ key: 'objScore', kind: 'score', sec: 3, short: 'tu gardes la moyenne ou tu arrondis ?', get sugg() { return sc().obj; }, get q() { const v = sc().obj; return `Les objectifs donnent une moyenne pondérée de ${dec(v)}. Tu gardes ${dec(v)}, tu arrondis à ${clamp5(v)}, ou tu choisis une autre note ?`; }, help: 'La note des objectifs est la moyenne de tes notes, pondérée par le poids de chaque objectif. Tu peux la garder telle quelle, l’arrondir, ou retenir une autre note si un objectif compte plus que son poids.' } as Step);
      out.push({ key: 'cmpScore', kind: 'score', sec: 3, short: 'tu gardes la moyenne ou tu arrondis ?', get sugg() { return sc().cmp; }, get q() { const v = sc().cmp; return `Pour les compétences, la moyenne est de ${dec(v)}. Tu gardes ${dec(v)} ou tu arrondis à ${clamp5(v)} ?`; }, help: 'La note des compétences est la moyenne simple de tes six notes.' } as Step);
      out.push({ key: 'global', kind: 'score', sec: 3, short: 'quelle note globale retiens-tu ?',
        get sugg() { const o = Number(a.objScore ?? sc().obj), c = Number(a.cmpScore ?? sc().cmp); return o * W_OBJ + c * W_CMP; },
        get q() { const o = Number(a.objScore ?? sc().obj), c = Number(a.cmpScore ?? sc().cmp), v = o * W_OBJ + c * W_CMP; return `Maintenant la performance globale, qui résume l’année : les résultats et la manière d’y arriver. Je la précalcule à ${dec(v)}, avec ${Math.round(W_OBJ * 100)} % pour les objectifs et ${Math.round(W_CMP * 100)} % pour les compétences. Repères : 3, conforme aux attentes, est une bonne note ; 4, au-dessus des attentes, veut dire que ${fn} apporte régulièrement plus que ce que le poste demande ; 5 reste rare.${f.selfPerf ? ` ${fn} s’est mis ${f.selfPerf} au global.` : ''} Tu gardes ${dec(v)}, tu arrondis à ${clamp5(v)}, ou autre ?`; },
        help: `Les cinq niveaux : ${PERF_L.slice(1).map((l, k) => `${k + 1}, ${lc(l)}`).join(' ; ')}. Après ton envoi, les RH comparent les notes entre équipes en calibration pour garder la même exigence partout.` } as Step);
      out.push({ key: 'comment', kind: 'text', sec: 4, short: 'dicte-moi ton commentaire global.', q: `Dernière étape, le commentaire global, obligatoire : ce qui a bien marché cette année et ce que tu attends ${deN(fn)} pour 2027. Dicte-le, ou dis « propose » et je rédige un premier jet à partir de tes notes.`,
        draft: () => { const g = Number(a.global ?? 3); const best = objs.map(o => ({ o, n: Number(a[`o:${o.id}:mgr`] ?? 0) })).sort((x, y) => y.n - x.n)[0]; const cs = COMPETENCIES.map(c => ({ c, n: Number(a[`c:${c.id}:mgr`] ?? 3) })).sort((x, y) => y.n - x.n); const ob = best?.o.title ?? 'ses objectifs'; const lead = g >= 4 ? `${fn} a réalisé une très bonne année, en particulier sur « ${ob} ».` : g >= 3 ? `${fn} a tenu ses engagements cette année, en particulier sur « ${ob} ».` : `${fn} a connu une année difficile, malgré des avancées sur « ${ob} ».`; return `${lead} Points forts : ${lc(cs[0].c.label)} et ${lc(cs[1].c.label)}. Pour 2027, j’attends ${deN(fn)} des progrès en ${lc(cs[cs.length - 1].c.label)}, avec un point d’étape à mi-année.`; } });
    }
  }
  if (f.tpl === 'bienetre') {
    out.push({ key: 'wb10', kind: 'rate10', sec: 1, short: 'quelle note de 1 à 10 ?', q: 'Sur une échelle de 1 à 10, comment te sens-tu au travail en ce moment ?', help: 'Ta réponse est confidentielle : ton manager ne la voit pas, seuls les RH y ont accès. Avec une note de 5 ou moins, ta HRBP te propose un échange sous 5 jours ouvrés.' });
    out.push({ key: 'b:comment', kind: 'text', sec: 2, short: 'qu’est-ce qui explique ta note ?', q: 'Qu’est-ce qui explique ta note ? Une ou deux phrases suffisent.' });
  }
  if (f.tpl === 'pro' && mode === 'self') {
    out.push({ key: 'p:comp', kind: 'text', sec: 1, short: 'quelles compétences utilises-tu le plus ?', q: 'Commençons par tes compétences : lesquelles utilises-tu le plus dans ton poste aujourd’hui ?', draft: () => PRO_DEMO.comp });
    out.push({ key: 'p:souhait', kind: 'choice', sec: 4, opts: SOUHAIT, short: 'quel est ton souhait d’évolution ?', q: 'Ton souhait d’évolution : rester dans ton poste et l’approfondir, évoluer dans ton métier, changer de métier en interne, une mobilité géographique, une reconversion externe, ou tu ne sais pas encore ?' });
    out.push({ key: 'p:projet', kind: 'text', sec: 4, short: 'où te vois-tu dans 2 à 3 ans ?', q: 'Où te vois-tu dans 2 à 3 ans ?', draft: () => PRO_DEMO.projet });
    out.push({ key: 'p:besoins', kind: 'text', sec: 3, short: 'de quelles formations aurais-tu besoin ?', q: 'De quelles formations ou de quel accompagnement aurais-tu besoin ?', draft: () => PRO_DEMO.besoins, help: 'Une formation pour ton poste actuel, pour suivre l’évolution de ton métier, ou pour un projet personnel. Tu peux aussi citer un bilan de compétences ou une VAE.' });
    out.push({ key: 'p:cpf', kind: 'choice', sec: 5, opts: CPF, short: 'as-tu activé ton CPF ?', q: 'Dernière question : as-tu activé ton compte personnel de formation, le CPF ? Oui, non, ou tu ne sais pas ?', help: 'Le CPF finance des formations certifiantes. Il s’active sur moncompteformation.gouv.fr.' });
  }
  if (f.tpl === 'pro' && mode === 'mgr') {
    out.push({ key: 'p:type', kind: 'choice', sec: 0, opts: PRO_TYPES, short: 'quel type d’entretien ?', q: 'De quel type d’entretien s’agit-il ? Le plus courant est l’entretien périodique, tous les 4 ans. Les autres cas : première année après l’embauche, retour après une longue absence, après la visite de mi-carrière, dans les 2 ans avant 60 ans, ou état des lieux des 8 ans.' });
    out.push({ key: 'p:compEvol', kind: 'text', sec: 1, short: 'comment ses compétences peuvent-elles évoluer ?', q: `Thème 1, les compétences.${a['p:comp'] ? ` ${fn} dit mobiliser surtout : « ${a['p:comp']} ».` : ''} Comment ces compétences peuvent-elles évoluer avec les transformations d’Orféo ?`, draft: () => PRO_DEMO.compEvol });
    out.push({ key: 'p:bilan', kind: 'text', sec: 2, short: 'quel a été son parcours ?', q: 'Thème 2, le parcours : postes, missions et évolutions depuis le dernier entretien ?', draft: () => PRO_DEMO.bilan });
    out.push({ key: 'p:persp', kind: 'text', sec: 2, short: 'quelles perspectives dans l’entreprise ?', q: 'Et les perspectives : comment évoluent les métiers, et quels postes pourraient s’ouvrir chez Orféo ?', draft: () => PRO_DEMO.persp });
    out.push({ key: 'p:info', kind: 'bool', sec: 5, short: 'as-tu donné l’information sur le CPF, la VAE et le CEP ?', q: `Thème 5, obligatoire : as-tu informé ${fn} sur le CPF, la VAE et le conseil en évolution professionnelle ?${a['p:souhait'] !== undefined ? ` Son souhait : ${lc(SOUHAIT[Number(a['p:souhait'])])}.` : ''}`, help: 'Le CPF finance des formations certifiantes. La VAE permet d’obtenir un diplôme grâce à son expérience. Le conseil en évolution professionnelle est un accompagnement gratuit et confidentiel.' });
    out.push({ key: 'p:abond', kind: 'bool', sec: 5, short: 'Orféo abonde-t-il son CPF ?', q: 'Orféo peut-il abonder son CPF pour ce projet ?', optional: true });
    out.push({ key: 'p:actions', kind: 'text', sec: 6, short: 'quelles actions convenues ?', q: 'Pour finir, les actions convenues, obligatoires : formation, accompagnement, prochain point. Dicte-les, ou dis « propose ».',
      draft: () => [a['p:besoins'] ? `Formation : ${lc(String(a['p:besoins']))}` : 'Formation à définir avec les RH.', a['p:souhait'] !== undefined ? `Accompagnement du souhait d’évolution (${lc(SOUHAIT[Number(a['p:souhait'])])}).` : '', 'Point d’étape dans 6 mois.'].filter(Boolean).join(' ') });
  }
  return out;
}

// ---------- Détection d'une demande ----------
function target(text: string, s: State): { f?: FormInst; mode?: Mode; msg?: string } | null {
  const t = norm(text);
  const me = ROLE_PERSON[s.role];
  const ppl = orgPeople(s);
  const live = (pid: string, tpl: FormInst['tpl']) => s.forms.find(f => f.person === pid && f.tpl === tpl && !f.past);
  const team = ppl.filter(p => p.managerId === me);
  const who = team.find(p => t.includes(norm(p.name)) || new RegExp(`\\b${norm(first(p.name))}\\b`).test(t));
  const formWord = /(revue|evaluation|annuelle|formulaire|entretien|review)/.test(t);
  const fillVerb = /(rempli|complet|fais|faire|aide|prepar|noter|evaluer|evalue |commenc|reprend|continu|lance|demarr|ouvr|fill|start|help)/.test(t);
  if (/(reprend|continu|on reprend)/.test(t) && /(formulaire|revue|auto.?eval|entretien|questionnaire)/.test(t) && !who) {
    const mine = s.forms.filter(f => !f.past && f.person === me && f.selfStatus === 'en_cours');
    const mgr = s.forms.filter(f => !f.past && f.mgrStatus === 'en_cours' && team.some(p => p.id === f.person));
    if (mgr[0] && s.role === 'manager') return { f: mgr[0], mode: 'mgr' };
    if (mine[0]) return { f: mine[0], mode: 'self' };
    if (mgr[0]) return { f: mgr[0], mode: 'mgr' };
  }
  if (who && formWord && fillVerb) {
    const tpl: FormInst['tpl'] = /(parcours|entretien pro|career)/.test(t) ? 'pro' : 'revue';
    const f = live(who.id, tpl);
    if (!f) return who.id === 'journeh' ? null : { msg: `Je ne trouve pas ${tpl === 'pro' ? 'd’entretien de parcours professionnel' : 'de revue annuelle'} en cours pour ${who.name}.` };
    return { f, mode: 'mgr' };
  }
  if (/(auto.?eval|m.?auto.?evaluer|self.?assess|self.?review|ma revue annuelle|mon evaluation annuelle)/.test(t)) { const f = live(me, 'revue'); return f ? { f, mode: 'self' } : s.role === 'journeh' ? null : { msg: 'Tu n’as pas d’auto-évaluation en cours pour le moment.' }; }
  if (/(bien.?etre|well.?being)/.test(t) && /(questionnaire|repond|remplir|faire|survey|formulaire|enquete)/.test(t)) { const f = live(me, 'bienetre'); return f ? { f, mode: 'self' } : null; }
  if (/(parcours professionnel|entretien pro|career interview)/.test(t) && /(prepar|remplir|faire|mon |ma )/.test(t)) { const f = live(me, 'pro'); return f ? { f, mode: 'self' } : { msg: 'Tu n’as pas d’entretien de parcours professionnel à préparer pour le moment.' }; }
  if (s.role === 'manager' && /(mes formulaires|formulaires de (mon|l.)equipe|formulaires? a (remplir|completer))/.test(t)) {
    const todo = s.forms.filter(f => !f.past && f.mgrStatus !== 'termine' && team.some(p => p.id === f.person) && (f.tpl === 'revue' || f.tpl === 'pro'));
    return { msg: todo.length ? `Tu as ${todo.length} formulaires à compléter : ${todo.slice(0, 4).map(f => tt(`${lc(formLabel(f))} ${deN(ppl.find(p => p.id === f.person)?.name ?? '')}`)).join(', ')}. Dis par exemple « Aide-moi à remplir ${todo[0].tpl === 'pro' ? 'l’entretien de parcours professionnel' : 'la revue annuelle'} ${deN(ppl.find(p => p.id === todo[0].person)?.name ?? '')} ».` : 'Tous les formulaires de ton équipe sont à jour.' };
  }
  return null;
}
/** Demande de remplissage reconnue : traitée par Orla localement, jamais par un modèle qui pourrait dire qu'il ne sait pas faire. */
export const isFormIntent = (text: string, s: State) => !!target(text, s);

// ---------- Moteur ----------
const enc = (f: FormInst, mode: Mode, i: number | 'end') => `f|${f.id}|${mode}|${i}`;
function ansOf(s: State, f: FormInst): Ans { return { ...seedAns(f, s), ...(f.ans ?? {}) }; }
function isSet(a: Ans, f: FormInst, st: Step) { return st.key === 'wb10' ? f.wb10 !== undefined : a[st.key] !== undefined && a[st.key] !== ''; }

function write(c: FCtx, f: FormInst, mode: Mode, patch: Ans, wb?: number) {
  const cur = c.s.forms.find(x => x.id === f.id) ?? f;
  const st = mode === 'self' ? { selfStatus: cur.selfStatus === 'a_faire' ? 'en_cours' as const : cur.selfStatus } : { mgrStatus: cur.mgrStatus === 'a_faire' ? 'en_cours' as const : cur.mgrStatus };
  c.act.updateForm(f.id, { ans: { ...ansOf(c.s, cur), ...patch }, ...(wb !== undefined ? { wb10: wb } : {}), ...st });
}

function intro(s: State, f: FormInst, mode: Mode, a: Ans, resumed: boolean) {
  const p = orgPeople(s).find(x => x.id === f.person);
  const fn = first(p?.name);
  const n = formObjectives(s, f.person, f.past).length;
  const again = resumed ? ' Je reprends là où on s’était arrêtés.' : '';
  const tail = ' Tu peux m’interrompre à tout moment pour poser une question, dire « passe », « retour » ou « stop ».';
  if (f.tpl === 'revue' && mode === 'self') return `J’ouvre ton auto-évaluation de la revue annuelle 2026. On la remplit ensemble en trois parties : ${n > 1 ? `tes ${n} objectifs` : 'ton objectif'}, les ${COMPETENCIES.length} compétences Orféo, puis ton bilan. ${rateIntro(s)}${again}${tail}`;
  if (f.tpl === 'revue') return `J’ouvre la revue annuelle ${deN(p?.name ?? '')}. Je te pose les questions une par une et je préremplis le formulaire au fur et à mesure : ${n > 1 ? `ses ${n} objectifs` : 'son objectif'}, les ${COMPETENCIES.length} compétences, puis les notes de synthèse et ton commentaire.${f.selfStatus === 'termine' ? ` ${fn} a fait son auto-évaluation${f.selfPerf ? `, ${f.selfPerf} sur 5 au global` : ''}.` : ` ${fn} n’a pas encore fait son auto-évaluation.`} ${rateIntro(s)}${again}${tail}`;
  if (f.tpl === 'bienetre') return `J’ouvre le questionnaire Bien-être 2026 : deux questions, et seuls les RH voient ta réponse.${again}`;
  if (mode === 'self') return `J’ouvre la préparation de ton entretien de parcours professionnel. Il ne sert pas à t’évaluer : on parle de tes compétences, de tes souhaits d’évolution et de formation. Cinq questions.${again}${tail}`;
  void a;
  return `J’ouvre l’entretien de parcours professionnel ${deN(p?.name ?? '')}. C’est un entretien obligatoire, tous les 4 ans, qui ne porte pas sur l’évaluation du travail : compétences, parcours, formation, souhaits d’évolution et CPF. Je te guide thème par thème.${f.selfStatus === 'termine' ? ` ${fn} a préparé sa partie.` : ''}${again}${tail}`;
}

function ending(s: State, f: FormInst, mode: Mode, a: Ans) {
  const p = orgPeople(s).find(x => x.id === f.person);
  const m = orgPeople(s).find(x => x.id === p?.managerId);
  const fn = first(p?.name);
  const objs = formObjectives(s, f.person, f.past);
  const send = ' Tu peux aussi me dire « envoie ».';
  if (f.tpl === 'bienetre') { const wb = (s.forms.find(x => x.id === f.id) ?? f).wb10 ?? 0; return `Merci. Relis ta réponse, puis clique sur « Envoyer ma réponse ».${wb && wb <= WB10_ALERT ? ' Comme ta note est de 5 ou moins, ta HRBP te contactera sous 5 jours ouvrés, en toute confidentialité.' : ''}${send}`; }
  if (f.tpl === 'revue' && mode === 'self') { const ss = scores(a, objs, 'self'); return `C’est fini : ton auto-évaluation est préremplie, objectifs ${dec(ss.obj)} et compétences ${dec(ss.cmp)}. Relis bien le formulaire, ajuste si besoin, puis clique sur « Envoyer » en bas. Il partira à ${m?.name ?? 'ton manager'} pour l’étape ${FLOW.revue[1]}.${send}`; }
  if (f.tpl === 'revue') { const g = Number(a.global ?? 0); return `Le formulaire ${deN(fn)} est prérempli : note globale ${dec(g).replace(',0', '')} sur 5${Number.isInteger(g) ? ` (${lc(PERF_L[g])})` : ''}. Fais attention à bien le relire, surtout le commentaire, puis clique sur « Envoyer ». Il passera à l’étape ${FLOW.revue[2]}.${send}`; }
  if (mode === 'self') return `Ta préparation est préremplie. Relis-la, puis clique sur « Envoyer » : ${m?.name ?? 'ton manager'} la verra avant votre entretien.${send}`;
  return `Le compte rendu de l’entretien ${deN(fn)} est prérempli. Relis-le bien, puis clique sur « Envoyer » : il passera à l’étape ${FLOW.pro[3]}, ${fn} le relira et le signera, puis toi.${send}`;
}

function helpFor(st: Step, t: string, s: State, f: FormInst, a: Ans): string {
  const fn = first(orgPeople(s).find(x => x.id === f.person)?.name);
  if (/au.dessus/.test(t)) return `Au-dessus des attentes, c’est 4. ${PERF_D[4]}`;
  if (/exception/.test(t)) return `Exceptionnel, c’est 5. ${PERF_D[5]}`;
  if (/conforme/.test(t)) return `Conforme aux attentes, c’est 3. ${PERF_D[3]}`;
  if (/a ameliorer/.test(t)) return `À améliorer, c’est 2. ${PERF_D[2]}`;
  if (/insuffisant/.test(t)) return `Insuffisant, c’est 1. ${PERF_D[1]}`;
  if (/largement/.test(t)) return `Largement dépassé, c’est 5. ${OBJ_D[5]}`;
  if (/depasse/.test(t)) return `Dépassé, c’est 4. ${OBJ_D[4]}`;
  if (/partiel/.test(t)) return `Partiellement atteint, c’est 2. ${OBJ_D[2]}`;
  if (/maitris/.test(t)) return `Maîtrisée, c’est 3. ${CMP_D[3]}`;
  if (/reference/.test(t)) return `Référence, c’est 5. ${CMP_D[5]}`;
  if (/(poids|ponder)/.test(t)) return 'Chaque objectif a un poids fixé en début d’année. La note des objectifs est la moyenne de tes notes, pondérée par ces poids.';
  if (/calibr/.test(t)) return 'La calibration est une réunion des RH et des managers qui compare les notes entre équipes, pour garder la même exigence partout. Une note peut y être discutée, jamais changée sans le manager.';
  if (/(moyenne|precalc|suggest|arrondi|calcul)/.test(t)) return `La note globale suggérée combine ${Math.round(W_OBJ * 100)} % de la note des objectifs et ${Math.round(W_CMP * 100)} % de celle des compétences. Tu peux garder la valeur exacte, l’arrondir, ou choisir une autre note.`;
  if (/(auto.?eval|s.est mis|sa note|son avis)/.test(t)) { const v = a[st.key.replace(':mgr', ':self')]; return typeof v === 'number' ? `${fn} s’est mis ${v} sur ce point.` : `${fn} n’a pas noté ce point.`; }
  if (/\bcpf\b|compte personnel/.test(t)) return 'Le compte personnel de formation finance des formations certifiantes. Il s’active sur moncompteformation.gouv.fr, et l’entreprise peut l’abonder.';
  if (/\bvae\b|validation des acquis/.test(t)) return 'La validation des acquis de l’expérience permet d’obtenir tout ou partie d’un diplôme grâce à son expérience.';
  if (/\bcep\b|conseil en evolution/.test(t)) return 'Le conseil en évolution professionnelle est un accompagnement gratuit et confidentiel, assuré par des opérateurs agréés.';
  if (/(transition|reconversion)/.test(t)) return 'Le projet de transition professionnelle finance une formation certifiante pour changer de métier, avec maintien de la rémunération sous conditions.';
  if (/(confidenti|qui (voit|verra))/.test(t)) return 'Seuls les RH voient la réponse au questionnaire Bien-être. Le manager ne voit que des tendances d’équipe, et seulement à partir de 5 réponses.';
  if (/(echelle|niveau|note|noter|attente)/.test(t) || st.kind === 'rate5' || st.kind === 'score') return st.help ?? `Les niveaux : ${PERF_L.slice(1).map((l, k) => `${k + 1}, ${lc(l)}`).join(' ; ')}.`;
  return st.help ?? 'Réponds simplement avec tes mots : je l’écris dans le formulaire, et tu pourras tout modifier avant d’envoyer.';
}

/** Point d'entrée : démarre un remplissage guidé, ou traite la réponse à la question en cours. */
export function formVoice(text: string, c: FCtx, pend?: string): FReply | null {
  const { s, act } = c;
  if (!pend) {
    const tg = target(text, s);
    if (!tg) return null;
    if (tg.msg) return { text: tg.msg };
    const f = tg.f!, mode = tg.mode!;
    const done = mode === 'self' ? f.selfStatus === 'termine' : f.mgrStatus === 'termine';
    act.go('formulaire', f.id);
    if (done) return { text: `Ce formulaire est déjà envoyé. Je te l’ouvre en lecture.`, open: f.id };
    const a = ansOf(s, f);
    write(c, f, mode, a);
    const steps = stepsOf(s, f, mode, a);
    const i = steps.findIndex(st => !isSet(a, f, st));
    const resumed = i > 0 || (i === -1 && steps.length > 0);
    if (i === -1) return { text: `${intro(s, f, mode, a, true)} Tout est déjà rempli. ${ending(s, f, mode, a)}`, pending: enc(f, mode, 'end'), open: f.id };
    return { text: `${intro(s, f, mode, a, resumed)} ${steps[i].q}`, pending: enc(f, mode, i), open: f.id };
  }
  const [, id, md, pos] = pend.split('|');
  const mode = md as Mode;
  const f = s.forms.find(x => x.id === id);
  if (!f) return null;
  const t = norm(text).trim();
  const a = ansOf(s, f);
  const steps = stepsOf(s, f, mode, a);

  if (/^(stop|arrete|pause|plus tard|on arrete|on reprendra|annule|laisse tomber|later|cancel)/.test(t)) return { text: 'D’accord, tout est enregistré en brouillon. Dis « reprends mon formulaire » ou rouvre-le avec « Remplir avec Orla » quand tu veux.' };

  if (pos === 'end') {
    if (/(envoie|envoyer|valide|c.est bon|vas.y|go\b|send|submit)/.test(t)) {
      const r = finalPatch(s, f, mode, a, f.wb10);
      if ('err' in r) { const k = steps.findIndex(st => !st.optional && !isSet(a, f, st)); return k >= 0 ? { text: `${r.err} ${steps[k].q}`, pending: enc(f, mode, k) } : { text: r.err, pending: pend }; }
      act.updateForm(f.id, r.patch); act.toast(r.toast);
      return { text: `${r.toast}.` };
    }
    if (isQuestion(text, t)) return { text: `${helpFor(steps[steps.length - 1] ?? { key: '', kind: 'text', sec: 0, q: '', short: '' }, t, s, f, a)} Quand tu as relu, clique sur « Envoyer » ou dis « envoie ».`, pending: pend };
    return { text: 'D’accord. Prends le temps de relire, puis clique sur « Envoyer » en bas du formulaire, ou dis « envoie ».', pending: pend };
  }

  let i = Number(pos);
  const st = steps[i];
  if (!st) return { text: ending(s, f, mode, a), pending: enc(f, mode, 'end') };
  const nextFrom = (k: number, ack: string, aa: Ans): FReply => {
    const all = stepsOf(s, f, mode, aa);
    let j = k; while (j < all.length && isSet(aa, f, all[j])) j++;
    if (j >= all.length) return { text: `${ack} ${ending(s, f, mode, aa)}`.trim(), pending: enc(f, mode, 'end') };
    const trans = all[j].sec !== all[Math.max(0, k - 1)].sec && k > 0 ? transition(s, f, mode, aa, all[j].sec) : '';
    return { text: `${ack}${trans ? ' ' + trans : ''} ${all[j].q}`.trim(), pending: enc(f, mode, j) };
  };

  if (/^(retour|reviens|precedent|revenir|on revient|back|go back|previous)/.test(t)) { const k = Math.max(0, i - 1); return { text: `On revient en arrière. ${steps[k].q}`, pending: enc(f, mode, k) }; }
  if (/^(passe|suivant|je ne sais pas|aucune idee|je passe|next|skip)/.test(t)) {
    let j = i + 1; while (j < steps.length && isSet(a, f, steps[j])) j++;
    if (j >= steps.length) return { text: `On laisse ce point de côté, tu pourras le compléter dans le formulaire. ${ending(s, f, mode, a)}`, pending: enc(f, mode, 'end') };
    return { text: `On laisse ce point de côté. ${steps[j].q}`, pending: enc(f, mode, j) };
  }
  if (isQuestion(text, t) && !(st.kind === 'text' && t.length > 60)) return { text: `${helpFor(st, t, s, f, a)} Alors, ${st.short}`, pending: pend };

  // Réponse à la question en cours
  if (st.kind === 'rate5') {
    const scx = scaleOf(s, st.key.startsWith('o:') ? 'obj' : 'cmp');
    const named = valueIn(scx, t);
    let ns = named !== undefined ? [named] : nums(t, 5); if (!ns.length) { const l = labelNum(t); if (l) ns = [l]; }
    if (!ns.length) return { text: `Donne-moi une note de 1 à 5. ${st.help ?? ''}`.trim(), pending: pend };
    const patch: Ans = {}; const got: number[] = [];
    let k = i;
    for (const n of ns) { if (k >= steps.length || steps[k].kind !== 'rate5' || steps[k].sec !== st.sec) break; patch[steps[k].key] = n; got.push(n); k++; }
    write(c, f, mode, patch);
    const aa = { ...a, ...patch };
    const L = st.key.startsWith('o:') ? OBJ_L : CMP_L;
    const ack = scx.kind === 'valeurs' ? `Noté : ${got.map(n => lc(labelOf(scx, L, n))).join(', ')}.` : got.length > 1 ? `Noté : ${got.slice(0, -1).join(', ')} et ${got[got.length - 1]}.` : `Noté : ${got[0]}${scx.kind === 'etoiles' ? ` étoile${got[0] > 1 ? 's' : ''}` : ''}, ${lc(L[got[0]])}.`;
    return nextFrom(k, ack, aa);
  }
  if (st.kind === 'rate10') {
    const ns = nums(t, 10);
    if (!ns.length) return { text: 'Donne-moi une note de 1 à 10.', pending: pend };
    const n = ns[0];
    write(c, f, mode, {}, n);
    const fresh = { ...f, wb10: n };
    const ack = n <= WB10_ALERT ? `Merci de me le dire. Avec ${n} sur 10, ta HRBP te proposera un échange confidentiel sous 5 jours ouvrés.` : `Noté : ${n} sur 10.`;
    const all = stepsOf(s, fresh, mode, a); let j = i + 1; while (j < all.length && isSet(a, fresh, all[j])) j++;
    return j >= all.length ? { text: `${ack} ${ending(s, fresh, mode, a)}`, pending: enc(f, mode, 'end') } : { text: `${ack} ${all[j].q}`, pending: enc(f, mode, j) };
  }
  if (st.kind === 'score') {
    const sugg = st.sugg ?? 3;
    let v: number | undefined;
    if (/(garde|garder|on garde|^ok|^oui|telle quelle|comme ca|exacte|keep|^yes|as is)/.test(t)) v = Math.round(sugg * 10) / 10;
    else if (/arrondi|round/.test(t)) v = clamp5(sugg);
    else { const m = t.match(/\b([1-5])(?:[.,]([0-9]))?\b/); if (m) v = Number(m[1] + (m[2] ? '.' + m[2] : '')); else { const l = labelNum(t); if (l) v = l; } }
    if (v === undefined) return { text: `Dis « je garde », « j’arrondis », ou donne une note de 1 à 5. ${st.short}`, pending: pend };
    write(c, f, mode, { [st.key]: v });
    const aa = { ...a, [st.key]: v };
    const lab = Number.isInteger(v) ? `, ${lc(PERF_L[v])}` : '';
    return nextFrom(i + 1, `Je retiens ${dec(v).replace(',0', '')}${st.key === 'global' ? lab : ''}.`, aa);
  }
  if (st.kind === 'choice') {
    const o = st.opts!;
    let k = -1;
    if (o === SOUHAIT) k = /rester|approfond|stay|deepen/.test(t) ? 0 : /reconver|externe|transition|retrain|career change|outside/.test(t) ? 4 : /geograph|demenag|ville|londres|autre site|paris|lyon|nantes|relocat|london|move to/.test(t) ? 3 : /changer de metier|autre metier|nouveau metier|change job|another job|different job|new role/.test(t) ? 2 : /evolu|responsab|promo|manag|grandir|progresser|grow|more responsib/.test(t) ? 1 : /sais pas|aucune idee|pas encore|don.t know|not sure/.test(t) ? 5 : -1;
    else if (o === CPF) k = /sais pas|don.t know|not sure/.test(t) ? 2 : /pas|non|jamais|^no|not yet|never/.test(t) ? 1 : /oui|deja|active|yes|already/.test(t) ? 0 : -1;
    else if (o === PRO_TYPES) k = /(premiere annee|embauche|nouvel|first year|new hire)/.test(t) ? 1 : /(retour|absence|conge|maladie|return|leave)/.test(t) ? 2 : /(mi.?carriere|45|mid.?career)/.test(t) ? 3 : /(60|fin de carriere|retraite|end of career|retire)/.test(t) ? 4 : /(8 ans|huit ans|etat des lieux|8.year|eight)/.test(t) ? 5 : /(oui|periodique|4 ans|quatre ans|classique|standard|normal|periodic|regular|every 4|yes)/.test(t) ? 0 : -1;
    if (k < 0) return { text: `Je n’ai pas compris. ${st.q}`, pending: pend };
    write(c, f, mode, { [st.key]: k });
    return nextFrom(i + 1, `C’est noté : ${lc(o[k])}.`, { ...a, [st.key]: k });
  }
  if (st.kind === 'bool') {
    const v = yes(t) ? true : no(t) ? false : undefined;
    if (v === undefined) return { text: `Oui ou non ? ${st.q}`, pending: pend };
    write(c, f, mode, { [st.key]: v });
    const ack = st.key === 'p:info' && !v ? 'D’accord. Pense à le faire pendant l’entretien : c’est obligatoire, et le formulaire ne pourra pas être envoyé sans.' : 'Noté.';
    return nextFrom(i + 1, ack, { ...a, [st.key]: v });
  }
  // Texte libre
  let v = text.trim().replace(/^(mon |le |son )?(commentaire|bilan|reponse)\s*:\s*/i, '');
  const drafted = wantsDraft(t) && !!st.draft;
  if (drafted) v = trText(st.draft!());
  else if (v.length < 3) return { text: `Dis-m’en un peu plus. ${st.short}`, pending: pend };
  write(c, f, mode, { [st.key]: v });
  return nextFrom(i + 1, drafted ? `Je te propose ceci, déjà écrit dans le formulaire : tu pourras le retoucher. ${v}` : 'C’est noté dans le formulaire.', { ...a, [st.key]: v });
}

function transition(s: State, f: FormInst, mode: Mode, a: Ans, sec: number) {
  const objs = formObjectives(s, f.person, f.past);
  if (f.tpl === 'revue' && sec === 2) { const v = scores(a, objs, mode).obj; return `Les objectifs sont notés, moyenne ${dec(v)}. Passons aux compétences.`; }
  if (f.tpl === 'revue' && sec === 3 && mode === 'mgr') return 'Les compétences sont notées. Passons aux notes de synthèse.';
  if (f.tpl === 'revue' && sec === 3) return 'Les compétences sont notées.';
  return '';
}
