// Groupe et harmonisation à la voix ou à l'écrit (FR et EN), pour l'Admin HRIS et la DRH.
// « Au Royaume-Uni, la relance des validations passe à 5 jours », « Aligne le Royaume-Uni sur le groupe »,
// « Verrouille le budget de la revue salariale avec une marge de 0,5 point », « Quel est le score d'harmonisation ? »,
// « Compare la France et le Royaume-Uni », « Pourquoi Ethan est relancé au bout de 7 jours ? »,
// « Chez Tramo, le mail de bienvenue est signé par Claire Moreau », « Chez Tramo, manager devient chef d'équipe »,
// « Ajoute une question sur la RSE dans la revue annuelle », « Où je règle les rappels de validation ? »,
// « Génère la documentation du paramétrage ».
import type { VCtx, VReply } from './v15Voice';
import { LANG } from './i18n';
import { norm } from './util';
import { orgPeople } from './OrgChart';
import {
  SETTINGS, SettingDef, Level, LEVEL_L, LEVEL_AXIS, AXIS_L, Val, GroupCfg, groupOf, allowed, groupVal, overrideAt, fmtVal, canOverride,
  scoreAt, scoreGroup, compare, chainFor, tx, HEADCOUNT, VOCAB_TERMS, gaps,
} from './group';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
type Sub = Exclude<Level, 'groupe'>;

function levelIn(t: string): Level | null {
  if (/\btramo\b/.test(t)) return 'tramo';
  if (/(royaume.?uni|united kingdom|\buk\b|angleterre|england|londres|london|britain)/.test(t)) return 'UK';
  if (/\bfrance\b|\ben france\b|\bfrench entit/.test(t)) return 'FR';
  if (/\b(groupe|group)\b/.test(t)) return 'groupe';
  return null;
}
const settingIn = (t: string): SettingDef | undefined => SETTINGS.find(d => d.kw.test(t));

function valueIn(d: SettingDef, text: string, t: string): Val | undefined {
  if (d.options) { const o = d.options.find(x => t.includes(norm(x[0])) || t.includes(norm(x[1]))); return o?.[0]; }
  if (typeof d.def === 'number') { const all = [...text.matchAll(/(\d+(?:[.,]\d+)?)\s*(jours?|days?|%|pts?|points?)?/g)]; const m = all[all.length - 1]; return m ? Number(m[1].replace(',', '.')) : undefined; }
  const m = text.match(/(?:par|by|devient|becomes|:)\s+(.+?)\s*[.!]*$/i); return m?.[1];
}
const save = (c: VCtx, g: GroupCfg, patch: Partial<GroupCfg>) => c.act.setConfig({ group: { ...g, ...patch } } as never);
const open = (c: VCtx, sec: string) => c.act.go('parametrage', `groupe/${sec}`);

export function groupVoice(text: string, c: VCtx): VReply | null {
  const { s, confirm } = c;
  const t = norm(text);
  const admin = s.role === 'rh' || s.role === 'drh';
  const g = groupOf(s);
  const deny = () => ({ text: L('Le paramétrage du groupe est réservé à l’Admin HRIS et à la DRH.', 'Group settings are for the HRIS admin and the HR director only.') });

  // Score d'harmonisation
  if (/(score|niveau|taux|level|rate).{0,20}(harmonis)|harmonis.{0,20}(score|ou en est|where)/.test(t)) {
    if (!admin) return deny();
    open(c, 'harmonisation');
    const lv: Sub[] = ['FR', 'UK', 'tramo'];
    const drift = gaps(g).filter(x => !x.legal && !x.margin);
    return { text: L(`Le groupe Orféo est harmonisé à ${scoreGroup(g)} % : ${lv.map(l => `${tx(LEVEL_L[l])} ${scoreAt(g, l)} %`).join(', ')}. ${drift.length ? `${drift.length} écart${drift.length > 1 ? 's' : ''} sans raison légale à examiner : ${drift.map(x => `${tx(SETTINGS.find(d => d.id === x.id)!.label).toLowerCase()} (${tx(LEVEL_L[x.level])})`).join(', ')}.` : 'Aucun écart à examiner.'} Les écarts imposés par la loi ne comptent pas.`, `The Orféo group is ${scoreGroup(g)}% harmonised: ${lv.map(l => `${tx(LEVEL_L[l])} ${scoreAt(g, l)}%`).join(', ')}. ${drift.length ? `${drift.length} gap${drift.length > 1 ? 's' : ''} with no legal reason to review: ${drift.map(x => `${tx(SETTINGS.find(d => d.id === x.id)!.label).toLowerCase()} (${tx(LEVEL_L[x.level])})`).join(', ')}.` : 'No gap to review.'} Gaps required by law do not count.`) };
  }

  // Comparer deux niveaux
  if (/(compare|comparer|difference|ecarts? entre|gaps? between)/.test(t) && /(france|royaume|uni|\buk\b|tramo|united)/.test(t) && !/(attrition|turnover|effectif|headcount|salaire|salar|remuneration|absen|engagement|kpi|indicat|secteur|sector|entreprises|companies)/.test(t)) {
    if (!admin) return deny();
    const a: Sub = /tramo/.test(t) && !/france/.test(t) ? 'tramo' : 'FR';
    const b: Sub = /(royaume|\buk\b|united)/.test(t) ? 'UK' : 'tramo';
    const ds = compare(g, a, b);
    open(c, 'harmonisation');
    if (!ds.length) return { text: L(`Aucune différence entre ${tx(LEVEL_L[a])} et ${tx(LEVEL_L[b])}.`, `No difference between ${tx(LEVEL_L[a])} and ${tx(LEVEL_L[b])}.`) };
    const al = ds.filter(x => !x.keep);
    return { text: L(`${ds.length} différence${ds.length > 1 ? 's' : ''} sur ${SETTINGS.length} réglages entre ${tx(LEVEL_L[a])} et ${tx(LEVEL_L[b])} : ${ds.map(x => `${tx(x.d.label).toLowerCase()} (${fmtVal(x.d, x.va)} contre ${fmtVal(x.d, x.vb)}${x.keep ? ', à garder' : ''})`).join(' ; ')}. ${al.length ? `Je propose d’aligner ${al.length === 1 ? 'la première' : `les ${al.length} autres`} sur le groupe : dis « aligne le Royaume-Uni sur le groupe ».` : ''}`, `${ds.length} difference${ds.length > 1 ? 's' : ''} out of ${SETTINGS.length} settings between ${tx(LEVEL_L[a])} and ${tx(LEVEL_L[b])}: ${ds.map(x => `${tx(x.d.label).toLowerCase()} (${fmtVal(x.d, x.va)} versus ${fmtVal(x.d, x.vb)}${x.keep ? ', keep' : ''})`).join('; ')}. ${al.length ? 'I suggest aligning the others with the group: say “align the United Kingdom with the group”.' : ''}`) };
  }

  // Pourquoi telle règle s'applique à telle personne
  const why = /(pourquoi|why|quelle regle|which rule|d.ou vient|where does)/.test(t);
  if (why) {
    const p = orgPeople(s).find(x => new RegExp(`\\b${norm(x.name.split(' ')[0])}\\b`).test(t));
    const d = settingIn(t) ?? (/(relance|reminded|rappel)/.test(t) ? SETTINGS[0] : /(signe|signature|bienvenue|welcome)/.test(t) ? SETTINGS.find(x => x.id === 'signature') : undefined);
    if (p && d) {
      if (!admin) return deny();
      const ch = chainFor(s, d.id, p.id);
      const steps = ch.steps.map(x => `${tx(LEVEL_L[x.level])} : ${fmtVal(d, x.value)}${x.state === 'modifie' ? L(' (modifié ici)', ' (changed here)') : x.state === 'herite' ? L(' (hérité)', ' (inherited)') : ''}`);
      c.act.go('parametrage', 'groupe/harmonisation');
      const from = [...ch.steps].reverse().find(x => x.state === 'modifie');
      return { text: L(`Pour ${p.name}, « ${tx(d.label).toLowerCase()} » vaut ${fmtVal(d, ch.value)}. Voici la chaîne, du plus général au plus précis : ${steps.join(', puis ')}. ${from ? `La valeur vient de ${tx(LEVEL_L[from.level])}${d.legal && from.level === 'UK' ? `, et c’est un écart légal : ${tx(d.legal)}` : ''}.` : 'C’est la valeur du groupe.'}`, `For ${p.name}, “${tx(d.label).toLowerCase()}” is ${fmtVal(d, ch.value)}. Here is the chain, from the most general to the most specific: ${steps.join(', then ')}. ${from ? `The value comes from ${tx(LEVEL_L[from.level])}${d.legal && from.level === 'UK' ? `, and it is a legal gap: ${tx(d.legal)}` : ''}.` : 'It is the group value.'}`) };
    }
  }

  // Où régler quelque chose
  if (/^(ou|where)\b.*(regle|change|modifi|parametre|set|configure)/.test(t)) {
    const d = settingIn(t);
    if (d) {
      const lv: Sub[] = ['FR', 'UK', 'tramo'];
      const ov = lv.filter(l => overrideAt(g, d.id, l) !== undefined && overrideAt(g, d.id, l) !== groupVal(g, d.id));
      open(c, 'reglages');
      return { text: L(`« ${tx(d.label)} » se règle dans Administration, Groupe et harmonisation, Réglages hérités. Aujourd’hui : ${fmtVal(d, groupVal(g, d.id))} pour le groupe${ov.map(l => `, ${fmtVal(d, overrideAt(g, d.id, l)!)} pour ${tx(LEVEL_L[l])}`).join('')}. Je peux aussi le faire pour toi : dis par exemple « au Royaume-Uni, ${tx(d.label).toLowerCase()} passe à … ».`, `“${tx(d.label)}” is set in Administration, Group and harmonisation, Inherited settings. Today: ${fmtVal(d, groupVal(g, d.id))} for the group${ov.map(l => `, ${fmtVal(d, overrideAt(g, d.id, l)!)} for ${tx(LEVEL_L[l])}`).join('')}. I can also do it for you: say for example “in the United Kingdom, set ${tx(d.label).toLowerCase()} to …”.`) };
    }
  }

  // Documentation
  if (/(documentation|documente|document the|doc du parametrage|settings doc)/.test(t)) {
    if (!admin) return deny();
    open(c, 'doc'); save(c, g, { docAt: s.today });
    return { text: L(`La documentation du paramétrage est à jour : ${SETTINGS.length} réglages, ${gaps(g).length} écarts expliqués, score ${scoreGroup(g)} %. Tu peux la copier pour un auditeur ou un intégrateur.`, `The settings documentation is up to date: ${SETTINGS.length} settings, ${gaps(g).length} gaps explained, score ${scoreGroup(g)}%. You can copy it for an auditor or an integrator.`) };
  }

  const lvl = levelIn(t);

  // Marque : signature et vocabulaire
  if (lvl === 'tramo' && /(signe|signature|signed)/.test(t)) {
    if (!admin) return deny();
    const m = text.match(/(?:par|by)\s+(.+?)\s*[.!]*$/i);
    if (!m) return { text: L('Qui doit signer le mail de bienvenue chez Tramo ?', 'Who should sign the welcome email at Tramo?') };
    const who = m[1].replace(/^(la |le |l'|l’|the )/i, '');
    confirm(L('Signature du mail de bienvenue chez Tramo', 'Welcome email signature at Tramo'), [[L('Niveau', 'Level'), tx(LEVEL_L.tramo)], [L('Signature', 'Signature'), who], [L('Concerne', 'Applies to'), L(`Arrivées Tramo, en France et au Royaume-Uni (${HEADCOUNT.tramo} personnes aujourd’hui)`, `Tramo joiners, in France and the United Kingdom (${HEADCOUNT.tramo} people today)`)], [L('Score', 'Score'), L('Identité de marque : sans effet sur le score', 'Brand identity: no effect on the score')], [L('Journal', 'Log'), L('Tracé à ton nom, avec Orla', 'Logged under your name, with Orla')]], () => {
      const g2 = groupOf(c.s);
      save(c, g2, { overrides: { ...g2.overrides, signature: { ...(g2.overrides.signature ?? {}), tramo: who } } });
      open(c, 'marques');
      return L(`C’est fait : le mail de bienvenue Tramo est signé par ${who}.`, `Done: the Tramo welcome email is signed by ${who}.`);
    });
    return { text: L('Je le règle au niveau de la marque Tramo, en France et au Royaume-Uni. Vérifie et valide.', 'I set it at the Tramo brand level, in France and the United Kingdom. Check and confirm.') };
  }
  const voc = text.match(/(?:chez|at)\s+tramo,?\s+(.+?)\s+(?:devient|becomes)\s+(.+?)\s*[.!]*$/i);
  if (voc) {
    if (!admin) return deny();
    const term = VOCAB_TERMS.find(x => norm(voc[1]).includes(norm(x[0])) || norm(voc[1]).includes(norm(x[1])));
    if (!term) return { text: L(`Je peux renommer : ${VOCAB_TERMS.map(x => x[0].toLowerCase()).join(', ')}.`, `I can rename: ${VOCAB_TERMS.map(x => x[1].toLowerCase()).join(', ')}.`) };
    const nw = voc[2].replace(/^(un |une |a |an )/i, '');
    const word = nw.charAt(0).toUpperCase() + nw.slice(1);
    confirm(L('Vocabulaire de la marque Tramo', 'Tramo brand vocabulary'), [[L('Terme', 'Term'), tx(term)], [L('Devient', 'Becomes'), word], [L('Où', 'Where'), L('Écrans, mails et réponses d’Orla pour les équipes Tramo', 'Screens, emails and Orla’s answers for Tramo teams')]], () => {
      const g2 = groupOf(c.s);
      save(c, g2, { brands: g2.brands.map(b => b.id === 'tramo' ? { ...b, vocab: { ...b.vocab, [term[0]]: word } } : b) });
      open(c, 'marques');
      return L(`C’est fait : chez Tramo, « ${tx(term)} » devient « ${word} ».`, `Done: at Tramo, “${tx(term)}” becomes “${word}”.`);
    });
    return { text: L('Je l’applique à la marque Tramo seulement. Vérifie et valide.', 'I apply it to the Tramo brand only. Check and confirm.') };
  }

  // Modèle groupe : nouvelle version
  if (/(ajoute|add).*(question|section|bloc|block).*(revue annuelle|annual review|entretien annuel)/.test(t)) {
    if (!admin) return deny();
    const tp = g.templates.find(x => x.id === 'revue')!;
    const what = (text.match(/(?:question|section)\s+(?:sur|on|about)\s+(?:la |le |l'|l’|les |the )?(.+?)\s+(?:dans|to|in)\b/i)?.[1] ?? 'nouvelle question').trim();
    const local = tp.decl.filter(x => x.status !== 'ajour');
    confirm(L(`Revue annuelle : version ${tp.version + 1}`, `Annual review: version ${tp.version + 1}`), [[L('Ajout', 'Addition'), L(`Question sur ${what}`, `Question on ${what}`)], [L('Descend dans', 'Flows to'), tp.decl.filter(x => x.status === 'ajour').map(x => tx(LEVEL_L[x.level])).join(', ')], [L('Versions locales', 'Local versions'), local.length ? local.map(x => `${tx(LEVEL_L[x.level])} : ${L('gardée, son responsable est prévenu', 'kept, its owner is notified')}`).join(' ; ') : L('aucune', 'none')], [L('Campagne en cours', 'Running campaign'), L('Pour la prochaine campagne seulement', 'For the next campaign only')]], () => {
      const g2 = groupOf(c.s);
      save(c, g2, { templates: g2.templates.map(x => x.id !== 'revue' ? x : { ...x, version: x.version + 1, last: [`question sur ${what}`, `question on ${what}`], decl: x.decl.map(d => d.status === 'ajour' ? d : { ...d, status: 'conflit' as const }) }) });
      open(c, 'modeles');
      return L(`Revue annuelle v${tp.version + 1} publiée.`, `Annual review v${tp.version + 1} published.`);
    });
    return { text: L(`La question descend dans les déclinaisons à jour. ${local.length ? `Le Royaume-Uni a réécrit sa section Objectifs : je garde sa version et je le préviens.` : ''}`, `The question flows to the up-to-date variants. ${local.length ? 'The UK rewrote its Objectives section: I keep its version and notify it.' : ''}`) };
  }

  const d = settingIn(t);

  // Verrouiller un réglage
  if (d && /(verrouille|bloque|lock)/.test(t) && !/(deverrouille|unlock)/.test(t)) {
    if (!admin) return deny();
    const mm = text.match(/marge\s+(?:de\s+)?(\d+(?:[.,]\d+)?)|margin\s+(?:of\s+)?(\d+(?:[.,]\d+)?)/i);
    const margin = mm ? Number((mm[1] ?? mm[2]).replace(',', '.')) : undefined;
    const out = (['FR', 'UK', 'tramo'] as Sub[]).filter(l => { const o = overrideAt(g, d.id, l); return o !== undefined && o !== groupVal(g, d.id) && (margin === undefined || typeof o !== 'number' || Math.abs(o - Number(groupVal(g, d.id))) > margin); });
    confirm(L(`Verrouiller « ${tx(d.label)} »`, `Lock “${tx(d.label)}”`), [[L('Valeur du groupe', 'Group value'), fmtVal(d, groupVal(g, d.id))], [L('Marge locale', 'Local margin'), margin !== undefined ? L(`plus ou moins ${String(margin).replace('.', ',')}`, `plus or minus ${margin}`) : L('aucune', 'none')], [L('Écarts hors marge', 'Gaps outside the margin'), out.length ? out.map(l => `${tx(LEVEL_L[l])} (${fmtVal(d, overrideAt(g, d.id, l)!)}) : ${L('ramené au groupe', 'brought back to the group')}`).join(' ; ') : L('aucun', 'none')]], () => {
      const g2 = groupOf(c.s);
      const ov = { ...(g2.overrides[d.id] ?? {}) }; for (const l of out) delete ov[l];
      save(c, g2, { locks: { ...g2.locks, [d.id]: margin !== undefined ? { margin } : {} }, overrides: { ...g2.overrides, [d.id]: ov } });
      open(c, 'reglages');
      return L(`« ${tx(d.label)} » est verrouillé${margin !== undefined ? ' avec sa marge' : ''}.`, `“${tx(d.label)}” is locked${margin !== undefined ? ' with its margin' : ''}.`);
    });
    return { text: L('Voici l’effet du verrou. Valide si c’est bon.', 'Here is the effect of the lock. Confirm if it looks right.') };
  }

  // Aligner sur le groupe
  if (/(aligne|align|revenir|reviens|back to|reset).*(groupe|group|heritage|inherit)/.test(t) && lvl && lvl !== 'groupe') {
    if (!admin) return deny();
    const l = lvl as Sub;
    const ids = (d ? [d] : SETTINGS).filter(x => { const o = overrideAt(g, x.id, l); return o !== undefined && o !== groupVal(g, x.id) && !(x.legal && l === 'UK'); });
    if (!ids.length) return { text: L(`${tx(LEVEL_L[l])} suit déjà le groupe${d ? ` pour « ${tx(d.label).toLowerCase()} »` : ''}, hors écarts légaux.`, `${tx(LEVEL_L[l])} already follows the group${d ? ` for “${tx(d.label).toLowerCase()}”` : ''}, apart from legal gaps.`) };
    const before = scoreGroup(g);
    const g3: GroupCfg = { ...g, overrides: { ...g.overrides } }; for (const x of ids) { const o = { ...(g3.overrides[x.id] ?? {}) }; delete o[l]; g3.overrides[x.id] = o; }
    confirm(L(`Aligner ${tx(LEVEL_L[l])} sur le groupe`, `Align ${tx(LEVEL_L[l])} with the group`), [...ids.map(x => [tx(x.label), `${fmtVal(x, overrideAt(g, x.id, l)!)} → ${fmtVal(x, groupVal(g, x.id))}`] as [string, string]), [L('Concerne', 'Applies to'), L(`${HEADCOUNT[l]} personnes`, `${HEADCOUNT[l]} people`)], [L('Score', 'Score'), `${before} % → ${scoreGroup(g3)} %`], ...(d?.legal || SETTINGS.some(x => x.legal && l === 'UK' && overrideAt(g, x.id, l) !== undefined) ? [[L('Gardé', 'Kept'), L('Les écarts imposés par la loi', 'Gaps required by law')] as [string, string]] : [])], () => {
      const g2 = groupOf(c.s); const ov = { ...g2.overrides };
      for (const x of ids) { const o = { ...(ov[x.id] ?? {}) }; delete o[l]; ov[x.id] = o; }
      save(c, g2, { overrides: ov }); open(c, 'harmonisation');
      return L(`${tx(LEVEL_L[l])} est aligné sur le groupe pour ${ids.length} réglage${ids.length > 1 ? 's' : ''}.`, `${tx(LEVEL_L[l])} is aligned with the group for ${ids.length} setting${ids.length > 1 ? 's' : ''}.`);
    });
    return { text: L('Voici ce qui change. Valide si c’est bon.', 'Here is what changes. Confirm if it looks right.') };
  }

  // Modifier un réglage à un niveau
  if (d && lvl && /(passe|mets|met |fixe|regle|change|devient|set |make|becomes|is now|doit|should|=|a \d|to \d)/.test(t)) {
    if (!admin) return deny();
    const v = valueIn(d, text, t);
    if (v === undefined) return { text: L(`Quelle valeur pour « ${tx(d.label).toLowerCase()} » ?`, `What value for “${tx(d.label).toLowerCase()}”?`) };
    if (!allowed(d, lvl)) {
      return { text: L(`« ${tx(d.label)} » ne varie pas par ${tx(AXIS_L[LEVEL_AXIS[lvl as Sub]])} : ${d.axes.length ? `il se règle par ${d.axes.map(a => tx(AXIS_L[a])).join(' et ')}` : 'il est identique dans tout le groupe'}. Je peux le changer pour tout le groupe si tu veux.`, `“${tx(d.label)}” does not vary by ${tx(AXIS_L[LEVEL_AXIS[lvl as Sub]])}: ${d.axes.length ? `it is set by ${d.axes.map(a => tx(AXIS_L[a])).join(' and ')}` : 'it is the same across the group'}. I can change it for the whole group if you want.`) };
    }
    if (lvl !== 'groupe') { const ck = canOverride(g, d.id, v); if (!ck.ok) return { text: L(`Impossible pour ${tx(LEVEL_L[lvl])} : ${tx(ck.why!).toLowerCase()}. La valeur du groupe est ${fmtVal(d, groupVal(g, d.id))}.`, `Not possible for ${tx(LEVEL_L[lvl])}: ${tx(ck.why!).toLowerCase()}. The group value is ${fmtVal(d, groupVal(g, d.id))}.`) }; }
    const before = scoreGroup(g);
    const g3: GroupCfg = lvl === 'groupe' ? { ...g, values: { ...g.values, [d.id]: v } } : { ...g, overrides: { ...g.overrides, [d.id]: { ...(g.overrides[d.id] ?? {}), [lvl]: v } } };
    const cur = lvl === 'groupe' ? groupVal(g, d.id) : (overrideAt(g, d.id, lvl) ?? groupVal(g, d.id));
    const same = lvl !== 'groupe' && v === groupVal(g, d.id);
    confirm(L(`${tx(d.label)} : ${tx(LEVEL_L[lvl])}`, `${tx(d.label)}: ${tx(LEVEL_L[lvl])}`), [[L('Niveau', 'Level'), tx(LEVEL_L[lvl])], [L('Valeur', 'Value'), `${fmtVal(d, cur)} → ${fmtVal(d, v)}`], [L('Concerne', 'Applies to'), L(`${HEADCOUNT[lvl]} personnes`, `${HEADCOUNT[lvl]} people`)], [L('Écart', 'Gap'), lvl === 'groupe' ? L('Nouvelle valeur du groupe, héritée partout où rien n’est modifié', 'New group value, inherited wherever nothing is changed') : same ? L('Aucun : la valeur redevient celle du groupe', 'None: the value goes back to the group’s') : L(`Écart créé par rapport au groupe (${fmtVal(d, groupVal(g, d.id))})`, `Gap created against the group (${fmtVal(d, groupVal(g, d.id))})`)], [L('Score', 'Score'), `${before} % → ${scoreGroup(g3)} %`]], () => {
      const g2 = groupOf(c.s);
      if (lvl === 'groupe') save(c, g2, { values: { ...g2.values, [d.id]: v } });
      else { const o = { ...(g2.overrides[d.id] ?? {}) }; if (v === groupVal(g2, d.id)) delete o[lvl]; else o[lvl] = v; save(c, g2, { overrides: { ...g2.overrides, [d.id]: o } }); }
      c.act.go('parametrage', `groupe/reglages/${lvl}`);
      return L(`C’est fait : ${tx(d.label).toLowerCase()} vaut ${fmtVal(d, v)} pour ${tx(LEVEL_L[lvl])}.`, `Done: ${tx(d.label).toLowerCase()} is ${fmtVal(d, v)} for ${tx(LEVEL_L[lvl])}.`);
    });
    return { text: L(`Je le règle au niveau ${tx(LEVEL_L[lvl])}. Voici l’impact avant de valider.`, `I set it at the ${tx(LEVEL_L[lvl])} level. Here is the impact before you confirm.`) };
  }
  return null;
}
