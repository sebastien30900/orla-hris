// Talent review à la voix : lancer une séance sur un périmètre, positionner, nommer des successeurs avec un horizon,
// noter le risque de départ, passer à la personne suivante, envoyer le compte rendu, régler la grille.
// « Lance une talent review sur le département Produit », « place Léa en Étoile », « Hugo successeur de Léa dans 1 à 2 ans ».
import type { VCtx, VReply } from './v15Voice';
import type { State } from './store';
import { ROLE_PERSON } from './store';
import { orgPeople } from './OrgChart';
import { Mini } from './team';
import { LANG, t as tx } from './i18n';
const bx = (c: Parameters<typeof boxName>[0], a: number, b: number) => tx(boxName(c, a, b));
import { fmtDate, norm } from './util';
import {
  parseScope, scopePeopleTR, scopeLabel, sessionDate, boxName, HORIZON_L, Horizon, RISK_L, Risk, successorsOf, canSucceed, canSeeTalent, lastPlacement, gridOf, TRScope,
} from './talentReview';
import { createReview, startSession, missingRisk, buildMinutes, exportPpt, trParticipants } from './pages/TalentReview';

const EN = () => LANG === 'en';
const L = (fr: string, en: string) => (EN() ? en : fr);
const HOR_EN: Record<Horizon, string> = { now: 'ready now', '1-2': 'in 1 to 2 years', '3-5': 'in 3 to 5 years' };
const horL = (h: Horizon) => L(HORIZON_L[h].toLowerCase(), HOR_EN[h]);
const RISK_EN = ['', 'low', 'medium', 'high'];
const riskL = (k: Risk) => L(RISK_L[k].toLowerCase(), RISK_EN[k]);
const first = (p?: Mini) => p?.name.split(' ')[0] ?? '';

let askScope = false;

/** Personnes citées par leur prénom, dans l'ordre où elles apparaissent dans la phrase. */
function named(s: State, t: string): Mini[] {
  const ppl = orgPeople(s).filter(p => p.id !== 'journeh');
  return ppl.map(p => ({ p, i: t.search(new RegExp(`\\b${norm(first(p))}\\b`)) })).filter(x => x.i >= 0).sort((a, b) => a.i - b.i).map(x => x.p);
}
function horizonIn(t: string): Horizon | null {
  if (/(maintenant|tout de suite|immediat|des aujourd|pret|prete|ready now|\bnow\b|right away|immediately)/.test(t)) return 'now';
  if (/(1 a 2|un a deux|1-2|1 ou 2|un ou deux|d.ici un an|deux ans|2 ans|court terme|1 to 2|one to two|next year|within a year|two years)/.test(t)) return '1-2';
  if (/(3 a 5|trois a cinq|3-5|cinq ans|5 ans|long terme|moyen terme|3 to 5|three to five|five years|long term)/.test(t)) return '3-5';
  return null;
}
function riskIn(t: string): Risk | null {
  if (/(eleve|fort|haut|important|high|strong)/.test(t)) return 3;
  if (/(moyen|modere|medium|moderate)/.test(t)) return 2;
  if (/(faible|bas|aucun|low|none)/.test(t)) return 1;
  return null;
}
/** Case visée : nom de case, position (« en haut à droite ») ou niveaux des deux axes. */
function boxIn(s: State, t: string, cur: { perf: number; pot: number }): { perf: number; pot: number } | null {
  const c = s.talentReview.cfg; const max = c.cols - 1;
  const names: { perf: number; pot: number; n: string }[] = [];
  for (let pot = 0; pot < 3; pot++) for (let perf = 0; perf < c.cols; perf++) names.push({ perf, pot, n: norm(boxName(c, perf, pot)) });
  names.sort((a, b) => b.n.length - a.n.length);
  const hit = names.find(x => x.n && t.includes(x.n)); if (hit) return { perf: hit.perf, pot: hit.pot };
  const EN_BOX: [RegExp, number, number][] = [[/\bstar\b/, max, 2], [/high potential/, max - 1, 2], [/rough diamond|hidden talent/, 0, 2], [/high performer/, max, 1], [/core player|solid contributor/, max - 1, 1], [/trusted (professional|expert)/, max, 0], [/underperform/, 0, 0]];
  const e = EN_BOX.find(([re]) => re.test(t)); if (e) return { perf: e[1], pot: e[2] };
  const v = /(en haut|tout en haut|\btop\b|upper)/.test(t) ? 2 : /(en bas|\bbottom\b|lower)/.test(t) ? 0 : /(au milieu|au centre|\bmiddle\b|\bcent(er|re)\b)/.test(t) ? 1 : null;
  const h = /(a droite|\bright\b)/.test(t) ? max : /(a gauche|\bleft\b)/.test(t) ? 0 : /(au milieu|au centre|\bmiddle\b|\bcent(er|re)\b)/.test(t) ? Math.floor(max / 2) : null;
  if (v !== null || h !== null) return { perf: h ?? cur.perf, pot: v ?? cur.pot };
  const lev = (re: RegExp) => { const m = t.match(re); if (!m) return null; const w = m[1]; return /(faible|bas|low|insuffis)/.test(w) ? 0 : /(moyen|medium|conforme|partiel)/.test(w) ? 1 : 2; };
  const perf = lev(/performance (faible|basse|moyenne|forte|elevee|haute|low|medium|high|insuffisante|partielle|conforme|remarquable)/) ?? lev(/(low|medium|high) performance/);
  const pot = lev(/potentiel (faible|bas|moyen|fort|eleve|haut)/) ?? lev(/(low|medium|high) potential/) ?? lev(/potential (low|medium|high)/);
  if (perf === null && pot === null) return null;
  const mapPerf = (x: number) => c.cols === 4 ? (x === 0 ? 0 : x === 1 ? 2 : 3) : x;
  return { perf: perf === null ? cur.perf : mapPerf(perf), pot: pot ?? cur.pot };
}

function launchCard(c: VCtx, sc: TRScope): VReply {
  const { s, act, confirm } = c;
  const ppl = scopePeopleTR(s, sc);
  if (!ppl.length) return { text: L('Je ne trouve personne dans ce périmètre. Essaie un département ou un manager qui a une équipe.', 'I can’t find anyone in that scope. Try a department or a manager who has a team.') };
  const date = sessionDate(s.today);
  const miss = missingRisk(s, ppl.map(p => p.id));
  const parts = trParticipants(s, sc, ROLE_PERSON[s.role]).filter(id => id !== ROLE_PERSON[s.role]).map(id => orgPeople(s).find(p => p.id === id)).filter(Boolean) as Mini[];
  confirm(L(`Préparer la talent review : ${scopeLabel(s, sc)}`, `Prepare the talent review: ${tx(scopeLabel(s, sc))}`), [
    [L('Population', 'Population'), L(`${ppl.length} personnes : ${ppl.map(first).join(', ')}`, `${ppl.length} people: ${ppl.map(first).join(', ')}`)],
    [L('Séance', 'Session'), L(`${fmtDate(date, { day: true })}, avec ${parts.map(p => p.name).join(', ')}`, `${fmtDate(date, { day: true })}, with ${parts.map(p => p.name).join(', ')}`)],
    [L('Préparé par Orla', 'Prepared by Orla'), L('Un one pager par personne, une position proposée dans la grille à partir des notes calibrées, des successeurs suggérés', 'One pager per person, a suggested grid position based on calibrated ratings, suggested successors')],
    [L('Risque de départ', 'Flight risk'), miss.length ? L(`Demandé aux managers pour ${miss.length} personne${miss.length > 1 ? 's' : ''}`, `Requested from managers for ${miss.length} ${miss.length > 1 ? 'people' : 'person'}`) : L('Déjà renseigné pour tout le monde', 'Already filled in for everyone')],
  ], () => {
    const r = createReview(s, act, sc, date);
    act.go('talentreview');
    return L(`Séance préparée pour le ${fmtDate(r.session)}. Dis « démarre la séance » quand vous êtes prêts.`, `Session prepared for ${fmtDate(r.session)}. Say “start the session” when you’re ready.`);
  }, L('Préparer', 'Prepare'));
  return { text: L(`J’ai trouvé ${ppl.length} personnes. Vérifie la population et la date, puis valide.`, `I found ${ppl.length} people. Check the population and the date, then confirm.`) };
}

export function talentReviewVoice(text: string, c: VCtx): VReply | null {
  const { s, act } = c;
  const t0 = norm(text).replace(/[’']/g, ' ');
  const t = t0;
  const tr = s.talentReview;
  const HR = ['hrbp', 'drh', 'rh'].includes(s.role);
  const isTR = /(talent review|revue des talents|revue de talents|people review|revue talents|9 box|nine box|neuf cases|12 cases|douze cases|matrice des talents)/.test(t);

  // Réponse au périmètre demandé juste avant.
  if (askScope && HR) { askScope = false; const sc = parseScope(s, t); if (sc) return launchCard(c, sc); }

  // ---------- En séance ----------
  const se = tr.session;
  if (se && HR && s.page === 'talentreview') {
    const r = tr.reviews.find(x => x.id === se.id)!;
    const pid = r.people[se.idx]; const cur = se.drafts[pid];
    const P = (id: string) => orgPeople(s).find(x => x.id === id);
    const me = P(pid);
    if (/(envoie|envoyer|send).*(compte rendu|cr\b|minutes|summary|recap)/.test(t)) {
      if (!se.done) act.trGo(se.idx, true);
      const minutes = buildMinutes(s, r);
      act.trClose(r.id, minutes, r.participants); act.go('talentreview');
      return { text: L(`C’est enregistré au ${fmtDate(s.today)} : ${r.people.length} décisions datées dans les profils, compte rendu envoyé à ${r.participants.length} participants.`, `Recorded on ${fmtDate(s.today)}: ${r.people.length} dated decisions in the profiles, minutes sent to ${r.participants.length} participants.`) };
    }
    if (/(termine|terminer|cloture|clos|finis|fin de (la )?seance|compte rendu|wrap up|finish|end the session|close the session|minutes)/.test(t)) { act.trGo(se.idx, true); return { text: L('Voici le compte rendu rédigé à partir de vos décisions. Relis-le, puis dis « envoie le compte rendu ».', 'Here are the minutes drafted from your decisions. Review them, then say “send the minutes”.') }; }
    if (/(powerpoint|ppt|presentation|slides|deck)/.test(t)) { exportPpt(act, r); return { text: L('La présentation est générée, une diapositive par personne.', 'The deck is generated, one slide per person.') }; }
    if (/^(suivant|suivante|personne suivante|au suivant|next|next one|next person)\b/.test(t) || /(passe|passons) (a|au) (la )?(suivant|personne suivante)/.test(t)) {
      if (se.idx >= r.people.length - 1) { act.trGo(se.idx, true); return { text: L('C’était la dernière personne. Voici le compte rendu.', 'That was the last person. Here are the minutes.') }; }
      act.trGo(se.idx + 1); const n = P(r.people[se.idx + 1]);
      return { text: L(`Au tour de ${n?.name}, ${n?.title.toLowerCase()}. Orla propose ${bx(tr.cfg, se.drafts[n!.id].perf, se.drafts[n!.id].pot)}.`, `Next: ${n?.name}, ${n?.title}. Orla suggests ${bx(tr.cfg, se.drafts[n!.id].perf, se.drafts[n!.id].pot)}.`) };
    }
    if (/^(precedent|precedente|retour|previous|back)\b/.test(t)) { act.trGo(Math.max(0, se.idx - 1)); return { text: L('Retour à la personne précédente.', 'Back to the previous person.') }; }
    const ns = named(s, t);
    // Note de séance
    const note = text.match(/^(?:note|ajoute en note|en note|note for|note pour)\s*(?:pour\s+\S+\s*)?[:,]?\s*(.+)$/i) ?? text.match(/^note pour \S+\s*:\s*(.+)$/i);
    if (note && note[1].trim()) { const target = ns.find(p => r.people.includes(p.id)) ?? me!; act.trDraft(target.id, { note: [se.drafts[target.id].note, note[1].trim()].filter(Boolean).join(' ') }); return { text: L(`Noté pour ${first(target)}.`, `Noted for ${first(target)}.`) }; }
    // Successeur
    if (/(successeur|succede|succeder|remplacer|remplacant|successor|succeed|replace)/.test(t) && !/^(qui|who|quels?|which)\b/.test(t)) {
      const ofM = t.match(/(?:successeur|successor|remplacer|succeder a|succeed|replace)s? (?:de |d |of |a )?(\w+)/);
      let target = me!;
      if (ofM) { const tp = ns.find(p => norm(first(p)) === ofM[1] && r.people.includes(p.id)); if (tp) target = tp; }
      const cand = ns.find(p => p.id !== target.id);
      if (!cand) return { text: L(`Qui proposes-tu comme successeur de ${first(target)} ?`, `Who do you suggest as ${first(target)}’s successor?`) };
      const h = horizonIn(t) ?? '1-2';
      const d = se.drafts[target.id];
      if (/(retire|enleve|supprime|remove)/.test(t)) { act.trDraft(target.id, { successors: d.successors.filter(x => x.id !== cand.id) }); return { text: L(`${first(cand)} n’est plus successeur de ${first(target)}.`, `${first(cand)} is no longer ${first(target)}’s successor.`) }; }
      act.trDraft(target.id, { successors: [...d.successors.filter(x => x.id !== cand.id), { id: cand.id, h }] });
      if (target.id !== pid) act.trGo(r.people.indexOf(target.id));
      return { text: L(`${cand.name} est successeur de ${first(target)}, ${horL(h)}.`, `${cand.name} is ${first(target)}’s successor, ${horL(h)}.`) };
    }
    // Risque de départ
    if (/(risque|risk|depart|flight)/.test(t)) { const k = riskIn(t.replace(/.*(risque|risk)/, '')); if (k) { const target = ns.find(p => r.people.includes(p.id)) ?? me!; act.trDraft(target.id, { risk: k }); return { text: L(`Risque de départ ${riskL(k)} pour ${first(target)}.`, `Flight risk ${riskL(k)} for ${first(target)}.`) }; } }
    // Positionnement
    const target = ns.find(p => r.people.includes(p.id)) ?? me!;
    const b = boxIn(s, t, se.drafts[target.id]);
    if (b && (/(place|mets|met|positionne|deplace|passe|bouge|en |put|move|place|is a|as a|potentiel|performance|potential)/.test(t))) {
      act.trDraft(target.id, b);
      if (target.id !== pid) act.trGo(r.people.indexOf(target.id));
      return { text: L(`${first(target)} est en ${bx(tr.cfg, b.perf, b.pot)} : performance ${tx(tr.cfg.xLevels[b.perf]).toLowerCase()}, potentiel ${tx(tr.cfg.yLevels[b.pot]).toLowerCase()}.`, `${first(target)} is now in ${bx(tr.cfg, b.perf, b.pot)}: performance ${tx(tr.cfg.xLevels[b.perf]).toLowerCase()}, potential ${tx(tr.cfg.yLevels[b.pot]).toLowerCase()}.`) };
    }
    if (/(ok|valide|garde|d accord|on garde|keep|agreed|fine)/.test(t) && t.length < 40) { act.trDraft(pid, { perf: cur.perf }); return { text: L(`Position de ${first(me)} confirmée : ${bx(tr.cfg, cur.perf, cur.pot)}. Dis « suivant » pour continuer.`, `${first(me)}’s position confirmed: ${bx(tr.cfg, cur.perf, cur.pot)}. Say “next” to continue.`) }; }
  }

  // ---------- Démarrer la séance ----------
  if (HR && /(demarre|commence|ouvre|lance|start|begin|open|reprend|resume)\b.{0,30}(seance|meeting|reunion|session)/.test(t)) {
    const r = tr.reviews.filter(x => x.status === 'preparee').sort((a, b) => a.session.localeCompare(b.session))[0];
    if (!r) return { text: L('Aucune talent review n’est préparée. Dis par exemple : « lance une talent review sur le département Produit ».', 'No talent review is prepared. Say for example: “launch a talent review on the Product department”.') };
    startSession(s, act, r);
    const p0 = orgPeople(s).find(x => x.id === r.people[0]);
    return { text: L(`Séance ouverte : ${r.people.length} personnes. On commence par ${p0?.name}. Orla a proposé une position et des successeurs, vous pouvez tout changer à la voix.`, `Session open: ${r.people.length} people. We start with ${p0?.name}. Orla has suggested a position and successors, you can change everything by voice.`) };
  }

  // ---------- Lancer une talent review ----------
  if (isTR && HR && /(lance|lancer|prepare|organise|cree|planifie|programme|fais|faire|launch|run|prepare|organi[sz]e|set up|schedule|start)/.test(t) && !/(seance|session|meeting)/.test(t.replace(/talent review/, ''))) {
    const sc = parseScope(s, t.replace(/talent review|revue des talents|people review/g, ' '));
    if (s.page !== 'talentreview') act.go('talentreview');
    if (!sc) { askScope = true; return { text: L('Sur quel périmètre ? Par exemple le département Produit, l’équipe de Claire, ou les N-1 et N-2 de Thomas.', 'On which scope? For example the Product department, Claire’s team, or Thomas’s N-1 and N-2.') }; }
    return launchCard(c, sc);
  }

  // ---------- Successeurs (lecture) ----------
  if (/(successeur|succession|qui (peut|pourrait) (remplacer|succeder)|successor|who could replace|who can replace)/.test(t) && !/(parametr|visible|voient|voit|see|show to|masque)/.test(t)) {
    const ns = named(s, t); const p = ns[0];
    if (!p) return null;
    const me = ROLE_PERSON[s.role];
    if (!canSeeTalent(s, p.id, me)) return { text: L('Les successions ne sont pas visibles pour ton rôle.', 'Successions are not visible for your role.') };
    const su = successorsOf(tr, p.id); const lp = lastPlacement(tr, p.id);
    const of = canSucceed(tr, p.id);
    const P = (id: string) => orgPeople(s).find(x => x.id === id);
    act.go('profil', p.id);
    if (!su.length) return { text: L(`Aucun successeur identifié pour ${p.name}${lp ? ` à la talent review du ${fmtDate(lp.date)}` : ''}. Je peux l’ajouter à la prochaine séance.`, `No successor identified for ${p.name}${lp ? ` at the talent review of ${fmtDate(lp.date)}` : ''}. I can add them to the next session.`) };
    return { text: L(`Successeurs de ${p.name}, ${p.title.toLowerCase()} (talent review du ${fmtDate(lp!.date)}) : ${su.map(x => `${P(x.id)?.name} ${horL(x.h)}`).join(', ')}.${!su.some(x => x.h === 'now') ? ' Personne n’est prêt maintenant.' : ''}${of.length ? ` ${first(p)} est aussi successeur de ${of.map(x => P(x.of)?.name).join(', ')}.` : ''}`,
      `${p.name}’s successors, ${p.title} (talent review of ${fmtDate(lp!.date)}): ${su.map(x => `${P(x.id)?.name} ${horL(x.h)}`).join(', ')}.${!su.some(x => x.h === 'now') ? ' Nobody is ready now.' : ''}${of.length ? ` ${first(p)} is also a successor of ${of.map(x => P(x.of)?.name).join(', ')}.` : ''}`) };
  }

  // ---------- Risque de départ sur le profil (manager direct, RH) ----------
  if (/(risque de depart|flight risk|risk of leaving|retention risk|risque.*(partir|depart))/.test(t) && tr.cfg.riskOnProfile) {
    const p = named(s, t)[0]; const k = riskIn(t.replace(/.*(risque|risk)/, ''));
    if (p && k && !se) {
      const me = ROLE_PERSON[s.role];
      const mine = orgPeople(s).find(x => x.id === p.id)?.managerId === me;
      if (!(HR || (s.role === 'manager' && mine))) return { text: L('Seuls son manager direct et les RH peuvent évaluer ce risque.', 'Only their direct manager and HR can assess that risk.') };
      act.trSetRisk(p.id, k, 'Profil');
      return { text: L(`C’est noté : risque de départ ${riskL(k)} pour ${p.name}, daté du ${fmtDate(s.today)}. Il sera repris dans la prochaine talent review${k >= 3 ? ', et je préviens Inès, son HRBP' : ''}.`, `Noted: ${riskL(k)} flight risk for ${p.name}, dated ${fmtDate(s.today)}. It will be used in the next talent review${k >= 3 ? ', and I’ll let Inès, the HRBP, know' : ''}.`) };
    }
  }

  // ---------- Paramétrage ----------
  if (['rh', 'drh'].includes(s.role)) {
    const cfg = tr.cfg;
    const m12 = /(12|douze|twelve) (cases|box|boxes)|(4|quatre) colonnes|twelve.?box/.test(t), m9 = /(9|neuf|nine) (cases|box|boxes)|nine.?box/.test(t);
    if ((m12 || m9) && /(passe|mets|grille|change|utilise|switch|use|move|make|set)/.test(t)) {
      const cols = m12 ? 4 : 3 as 3 | 4;
      if (cfg.cols === cols) return { text: L(`La grille est déjà en ${cols === 4 ? 12 : 9} cases.`, `The grid is already ${cols === 4 ? 12 : 9} boxes.`) };
      const g = gridOf(cols, cfg);
      c.confirm(L(`Passer la grille en ${cols === 4 ? 12 : 9} cases`, `Switch the grid to ${cols === 4 ? 12 : 9} boxes`), [
        [L('Performance', 'Performance'), (g.xLevels ?? []).map(tx).join(', ')], [L('Potentiel', 'Potential'), cfg.yLevels.map(tx).join(', ')],
        [L('Impact', 'Impact'), L('Même grille pour toute l’entreprise. Les positions déjà enregistrées gardent leur date et leur case d’origine.', 'Same grid for the whole company. Positions already recorded keep their date and original box.')],
      ], () => { act.trCfg(g); act.go('parametrage', 'talentreview/grille'); return L(`Grille en ${cols === 4 ? 12 : 9} cases. J’ai prérempli les noms des cases, tu peux les renommer.`, `Grid set to ${cols === 4 ? 12 : 9} boxes. I prefilled the box names, you can rename them.`); }, L('Appliquer', 'Apply'));
      return { text: L('Voici la nouvelle grille, valide pour l’appliquer.', 'Here is the new grid, confirm to apply it.') };
    }
    const ax = text.match(/(?:renomme|appelle|rename)\s+(?:l['’]\s*)?(?:axe|axis)\s+(vertical|horizontal|potentiel|performance|potential)\s+(?:en|to|as)\s+(.+)$/i);
    if (ax) { const k = /vertical|potentiel|potential/i.test(ax[1]) ? 'yLabel' : 'xLabel'; act.trCfg({ [k]: ax[2].trim().replace(/[.!]$/, '') }); act.go('parametrage', 'talentreview/grille'); return { text: L(`Axe ${k === 'yLabel' ? 'vertical' : 'horizontal'} renommé en « ${ax[2].trim()} ».`, `${k === 'yLabel' ? 'Vertical' : 'Horizontal'} axis renamed to “${ax[2].trim()}”.`) }; }
    if (/(manager|managers)/.test(t) && /(successeur|succession|talent review|successor)/.test(t) && /(voi|visible|see|show|masque|cache|hide|plus)/.test(t)) {
      const off = /(ne voient plus|masque|cache|hide|plus acces|ne plus|no longer)/.test(t);
      c.confirm(off ? L('Masquer la talent review aux managers', 'Hide the talent review from managers') : L('Montrer la talent review aux managers', 'Show the talent review to managers'), [
        [L('Qui', 'Who'), L('Manager direct, dans le profil privé de son équipe', 'Direct manager, in their team’s private profiles')],
        [L('Ce qu’ils voient', 'What they see'), L('Position dans la grille, successeurs et horizon, risque de départ', 'Grid position, successors and horizon, flight risk')],
        [L('Jamais', 'Never'), L('Le collaborateur lui-même', 'The employee themself')],
      ], () => { act.trCfg({ succRoles: off ? cfg.succRoles.filter(x => x !== 'manager' && x !== 'manager2') : [...new Set([...cfg.succRoles, 'manager' as const])] }); act.go('parametrage', 'talentreview/visibilite'); return off ? L('Les managers ne voient plus la talent review.', 'Managers no longer see the talent review.') : L('Les managers voient maintenant la talent review de leur équipe directe.', 'Managers now see their direct team’s talent review.'); }, L('Appliquer', 'Apply'));
      return { text: L('Vérifie ce que les managers verront, puis valide.', 'Check what managers will see, then confirm.') };
    }
    if (/(risque de depart|flight risk)/.test(t) && /(revue|formulaire|profil|seulement|uniquement|review|form|profile|only)/.test(t)) {
      const onlyForm = /(seulement|uniquement|only).*(revue|formulaire|review|form)/.test(t), onlyProf = /(seulement|uniquement|only).*(profil|profile)/.test(t);
      const patch = onlyForm ? { riskInForm: true, riskOnProfile: false } : onlyProf ? { riskInForm: false, riskOnProfile: true } : /(revue|formulaire|review|form)/.test(t) ? { riskInForm: true } : { riskOnProfile: true };
      act.trCfg(patch); act.go('parametrage', 'talentreview/visibilite');
      const f = { ...cfg, ...patch };
      return { text: L(`C’est réglé : risque de départ ${f.riskInForm ? 'demandé dans la revue annuelle' : 'absent de la revue'}${f.riskOnProfile ? ', modifiable à tout moment sur le profil' : ', non modifiable sur le profil'}.`, `Done: flight risk ${f.riskInForm ? 'asked in the annual review' : 'not in the review'}${f.riskOnProfile ? ', editable on the profile at any time' : ', not editable on the profile'}.`) };
    }
  }

  // ---------- Ouvrir la matrice ----------
  if (isTR && /(montre|affiche|ouvre|voir|show|open|display)/.test(t) && (HR || s.role === 'ceo')) { if (HR) act.go('talentreview'); return { text: L('Voici la matrice des talents de ton périmètre, avec les successions à risque repérées par Orla.', 'Here is your scope’s talent matrix, with the at-risk successions spotted by Orla.') }; }
  return null;
}
