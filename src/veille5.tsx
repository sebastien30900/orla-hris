// Idées de la veille du 5 décembre 2026 : 1:1 préparé et résumé, brouillon de revue appuyé sur des preuves,
// contrôle d'impact avant une réorganisation, plan d'effectifs 2027 en scénarios, Orla dans Claude, ChatGPT et Copilot (MCP).
// Chaque fonctionnalité est optionnelle et réglable dans l'administration.
import React, { useEffect, useMemo, useState } from 'react';
import { useStore, State, ROLE_PERSON } from './store';
import { Avatar, Field, Modal } from './ui';
import { MicButton } from './voice';
import { kudosTo } from './gamification';
import { entriesOf } from './absences';
import { orgPeople } from './OrgChart';
import { ALL as TEAM_ALL, Mini } from './team';
import { DATA, DEPTS, A, active, BANDS } from './reporting/engine';
import { addDays, fmtDate } from './util';
import { t as tr } from './i18n';
import './veille5.css';
import { workEvidenceParts } from './veille6';

const nameOf = (s: State, id?: string) => orgPeople(s).find(p => p.id === id)?.name ?? TEAM_ALL.find(p => p.id === id)?.name ?? '';
const firstOf = (n: string) => n.split(' ')[0];

// =====================================================================
// 1. Préparer un 1:1 et en garder le résumé
// =====================================================================
export type OneAction = { id: string; who: string; text: string; due: string; done?: boolean };
export type OneRec = { date: string; notes: string; summary: string; actions: OneAction[]; topics?: string };

export const openOneOnOne = (pid: string) => window.dispatchEvent(new CustomEvent('vela-1on1', { detail: pid }));

export function oneOf(s: State, pid: string): OneRec | undefined { return (s.pub ?? {})['1on1:' + pid] as unknown as OneRec | undefined; }

/** Actions ouvertes issues des 1:1, pour la personne connectée. */
export function oneActionsFor(s: State, me: string): (OneAction & { pid: string })[] {
  if (!s.config.oneOnOne?.on || !s.config.oneOnOne.actionsHome) return [];
  return Object.entries(s.pub ?? {}).filter(([k]) => k.startsWith('1on1:')).flatMap(([k, v]) => ((v as unknown as OneRec).actions ?? []).filter(a => a.who === me && !a.done).map(a => ({ ...a, pid: k.slice(5) })));
}

type PrepItem = { src: string; text: string; val?: string; warn?: boolean };

/** Ce qu'Orla réunit avant un 1:1 : objectifs, reconnaissance, feedback, absences à venir, actions du dernier point. */
export function oneOnOnePrep(s: State, pid: string): { items: PrepItem[]; questions: string[] } {
  const items: PrepItem[] = [];
  const objs = (s.objectives[pid] ?? []).filter(o => o.active);
  const fn = firstOf(nameOf(s, pid));
  const late = objs.filter(o => o.progress < 50 && o.due <= '2027-06-30');
  objs.slice(0, 3).forEach(o => items.push({ src: 'Objectif', text: o.title, val: `${o.progress} %`, warn: o.progress < 40 }));
  const fb = objs.flatMap(o => o.feedback.filter(f => f.status === 'recu' && f.text).map(f => ({ ...f, o: o.title })));
  fb.slice(0, 1).forEach(f => items.push({ src: 'Feedback', text: `${nameOf(s, f.who)} : « ${f.text} »` }));
  const k = kudosTo(s, pid).filter(x => x.date >= addDays(s.today, -90));
  if (k.length) items.push({ src: 'Kudos', text: k.length > 1 ? `${k.length} kudos reçus en 3 mois, le dernier de ${nameOf(s, k[0].from)}` : `1 kudo reçu de ${nameOf(s, k[0].from)} : « ${k[0].text} »` });
  const abs = entriesOf(s, pid).filter(e => e.from >= s.today && e.from <= addDays(s.today, 45) && e.status !== 'refusee');
  abs.slice(0, 1).forEach(e => items.push({ src: 'Absences', text: `${e.type} du ${fmtDate(e.from, { short: true })} au ${fmtDate(e.to, { short: true })}` }));
  const prev = oneOf(s, pid);
  const open = prev?.actions.filter(a => !a.done) ?? [];
  if (open.length) items.push({ src: 'Dernier 1:1', text: open.length > 1 ? `${open.length} actions encore ouvertes depuis le ${fmtDate(prev!.date, { short: true })}` : `Action encore ouverte : ${open[0].text}`, warn: true });
  if (prev?.topics) items.push({ src: `Sujets de ${fn}`, text: prev.topics });
  const questions = [
    late[0] ? `Qu’est-ce qui freine « ${late[0].title} » et de quoi as-tu besoin ?` : 'Sur quel objectif veux-tu accélérer d’ici la fin du semestre ?',
    k.length ? `Ton travail a été salué par l’équipe : qu’est-ce que tu as envie de refaire ?` : 'Qu’est-ce qui t’a donné de l’énergie ce mois-ci ?',
    'Comment je peux t’aider d’ici notre prochain point ?',
  ];
  return { items, questions };
}

const DEMO_NOTES = (fn: string) => `${fn} avance bien sur la refonte du suivi, mais l’API partenaires bloque sur les arbitrages avec la tech. ${fn} va partager le plan de test d’ici vendredi. Je vais organiser un point avec Claire sur les priorités. On revoit la formation feedback au prochain point.`;

/** Transforme des notes libres en résumé et en actions avec un responsable et une échéance. */
export function summarize(notes: string, pid: string, mgr: string, today: string): { summary: string; actions: OneAction[] } {
  const sents = notes.split(/(?<=[.!?])\s+/).map(x => x.trim()).filter(Boolean);
  const actions: OneAction[] = [];
  sents.forEach((t, i) => {
    const mine = /^(je vais|je m.occupe|je dois|je organise|je lance|i will|i'll|i’ll|i am going to)\b/i.test(t);
    const theirs = /\b(va|doit|s.engage a|s’engage à|partage|enverra|will|is going to)\b/i.test(t) && !mine;
    const both = /^(on |nous |we )/i.test(t);
    if (mine || theirs || both) actions.push({ id: 'a' + i, who: mine || both ? mgr : pid, text: t.replace(/^(je vais|i will|i'll|i’ll|i am going to)\s+/i, '').replace(/\.$/, '').replace(/^./, c => c.toUpperCase()), due: addDays(today, mine ? 14 : both ? 30 : 7) });
  });
  const facts = sents.filter(t => !actions.some(a => t.includes(a.text.slice(1, 20))));
  return { summary: (facts.length ? facts : sents).slice(0, 2).join(' '), actions };
}

function OneOnOneModal({ pid, onClose }: { pid: string; onClose: () => void }) {
  const { s, act } = useStore();
  const me = ROLE_PERSON[s.role];
  const asMgr = me !== pid;
  const p = orgPeople(s).find(x => x.id === pid) ?? TEAM_ALL.find(x => x.id === pid);
  const mgr = asMgr ? me : p?.managerId ?? '';
  const fn = firstOf(p?.name ?? '');
  const prep = useMemo(() => oneOnOnePrep(s, pid), [s.objectives, s.kudos, s.pub, pid]);
  const [notes, setNotes] = useState('');
  const [res, setRes] = useState<{ summary: string; actions: OneAction[] } | null>(null);
  const c = s.config.oneOnOne;
  const save = () => {
    if (!asMgr) { act.setPub('1on1:' + pid, { topics: notes.trim() }); act.toast(`Sujets envoyés à ${nameOf(s, mgr)}`); return onClose(); }
    const r = res ?? summarize(notes, pid, me, s.today);
    act.setPub('1on1:' + pid, { date: s.today, notes, summary: r.summary, actions: r.actions, topics: '' });
    act.toast(c.share ? `Résumé enregistré et partagé avec ${fn}` : 'Résumé enregistré');
    onClose();
  };
  return (
    <Modal title={asMgr ? `Préparer le 1:1 avec ${fn}` : 'Préparer ton point avec ton manager'} sub="Orla réunit ce qui s’est passé depuis le dernier point. Tu gardes la main sur la conversation." onClose={onClose} wide
      footer={<><button className="btn" onClick={onClose}>Fermer</button><button className="btn primary" disabled={!notes.trim()} onClick={save} data-testid="oo-save">{asMgr ? (c.share ? 'Enregistrer et partager' : 'Enregistrer') : 'Envoyer mes sujets'}</button></>}>
      <div className="oo" data-testid="one-on-one">
        <section className="oo-prep">
          <h4><span className="ai-chip">IA</span> Préparé par Orla</h4>
          {prep.items.length ? <ul className="oo-l">{prep.items.map((x, i) => <li key={i}><span className={'pill' + (x.warn ? ' warn' : '')}>{x.src}</span><span className="oo-t">{x.text}</span>{x.val && <b className="num">{x.val}</b>}</li>)}</ul> : <p className="faint">Rien de nouveau depuis le dernier point.</p>}
          {asMgr && <><h4>Questions à poser</h4><ol className="oo-q">{prep.questions.map(q => <li key={q}>{q}</li>)}</ol></>}
        </section>
        <section className="oo-notes">
          <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
            <h4 style={{ margin: 0 }}>{asMgr ? 'Notes du 1:1' : 'Les sujets que tu veux aborder'}</h4>
            <MicButton onText={t => setNotes(t)} demoText={tr(asMgr ? DEMO_NOTES(fn) : 'Je voudrais parler de la formation au pilotage de campagnes et de mes jours de télétravail en janvier.')} />
          </div>
          <textarea className="input" rows={5} value={notes} onChange={e => { setNotes(e.target.value); setRes(null); }} placeholder={asMgr ? 'Dicte ou écris pendant ou après l’échange' : 'Dicte ou écris tes sujets, ton manager les verra avant le point'} aria-label="Notes" />
          {asMgr && <button className="btn sm" style={{ alignSelf: 'flex-start' }} disabled={!notes.trim()} onClick={() => setRes(summarize(notes, pid, me, s.today))} data-testid="oo-sum"><span className="ai-chip">IA</span>Résumer avec Orla</button>}
          {res && (
            <div className="oo-res" data-testid="oo-res">
              <b>Résumé</b><p>{res.summary}</p>
              <b>Actions</b>
              {res.actions.length ? <ul className="oo-l">{res.actions.map(a => <li key={a.id}><Avatar name={nameOf(s, a.who)} hue={orgPeople(s).find(x => x.id === a.who)?.hue ?? 200} size="sm" /><span className="oo-t">{a.text}</span><span className="faint num">{fmtDate(a.due, { short: true })}</span></li>)}</ul> : <p className="faint">Aucune action repérée dans les notes.</p>}
              {c.actionsHome && <small className="faint">Les actions remontent dans « À faire » de chacun jusqu’à ce qu’elles soient faites.</small>}
            </div>
          )}
        </section>
      </div>
    </Modal>
  );
}

/** Fenêtre de 1:1, montée une seule fois dans l'application. */
export function OneOnOneHost() {
  const [pid, setPid] = useState<string | null>(null);
  useEffect(() => { const f = (e: Event) => setPid((e as CustomEvent<string>).detail); window.addEventListener('vela-1on1', f); return () => window.removeEventListener('vela-1on1', f); }, []);
  return pid ? <OneOnOneModal pid={pid} onClose={() => setPid(null)} /> : null;
}

/** Dernier 1:1 sur la fiche synthèse du manager. */
export function LastOneOnOne({ pid }: { pid: string }) {
  const { s, act } = useStore();
  const r = oneOf(s, pid);
  if (!s.config.oneOnOne?.on || !r?.date) return null;
  return (
    <section className="card oo-last" data-testid="oo-last"><h3>Dernier 1:1 · {fmtDate(r.date, { short: true })}</h3>
      <p>{r.summary}</p>
      <ul className="oo-l">{r.actions.map(a => <li key={a.id}><label className="check"><input type="checkbox" checked={!!a.done} onChange={e => act.setPub('1on1:' + pid, { actions: r.actions.map(x => x.id === a.id ? { ...x, done: e.target.checked } : x) })} /><span>{a.text} <small className="faint">{nameOf(s, a.who)}, {fmtDate(a.due, { short: true })}</small></span></label></li>)}</ul>
    </section>
  );
}

// =====================================================================
// 2. Brouillon de revue appuyé sur des preuves
// =====================================================================
type Ev = { n: number; src: string; text: string; val?: string };

export function evidenceDraft(s: State, pid: string, objs: { title: string; pct?: number }[]): { text: string; parts: string[]; ev: Ev[] } {
  const c = s.config.evidenceDraft;
  const fn = firstOf(nameOf(s, pid));
  const ev: Ev[] = [];
  const parts: string[] = [];
  const ref = (src: string, text: string, val?: string) => { ev.push({ n: ev.length + 1, src, text, val }); return `[${ev.length}]`; };
  const scored = objs.filter(o => typeof o.pct === 'number') as { title: string; pct: number }[];
  if (c.objectives && scored.length) {
    const best = [...scored].sort((a, b) => b.pct - a.pct)[0];
    const weak = [...scored].sort((a, b) => a.pct - b.pct)[0];
    const reached = scored.filter(o => o.pct >= 80).length;
    parts.push(`${fn} est à 80 % ou plus sur ${reached} de ses ${scored.length} objectifs, avec un beau résultat sur « ${best.title} » ${ref('Objectif', best.title, `${best.pct} %`)}.`);
    if (weak !== best && weak.pct < 70) parts.push(`« ${weak.title} » reste en retrait ${ref('Objectif', weak.title, `${weak.pct} %`)} et sera une priorité du prochain semestre.`);
  }
  if (s.config.workEvidence?.on) parts.push(...workEvidenceParts(s, pid, ref));
  if (c.feedback) {
    const fb = (s.objectives[pid] ?? []).flatMap(o => o.feedback.filter(f => f.status === 'recu' && f.text));
    if (fb[0]) parts.push(`Ses collègues soulignent sa coordination avec les équipes ${ref('Feedback', `${nameOf(s, fb[0].who)} : « ${fb[0].text} »`)}.`);
  }
  if (c.kudos) {
    const k = kudosTo(s, pid).filter(x => x.date.startsWith(s.today.slice(0, 4)));
    if (k[0]) parts.push(`L’équipe a salué son travail cette année, kudos reçus : ${k.length} ${ref('Kudos', `${nameOf(s, k[0].from)}, ${fmtDate(k[0].date, { short: true })} : « ${k[0].text} »`)}.`);
  }
  if (c.oneOnOne) {
    const r = oneOf(s, pid);
    const a = r?.actions?.[0];
    if (r?.date && a) parts.push(`Lors de notre dernier 1:1, nous avions convenu de : ${a.text.charAt(0).toLowerCase() + a.text.slice(1)} ${ref('1:1', `${fmtDate(r.date, { short: true })} : ${a.text}`)}.`);
  }
  if (!parts.length) parts.push(`Pas assez de données dans Orla pour appuyer un brouillon sur ${fn}. Complète d’abord les objectifs ou demande un feedback.`);
  return { text: parts.join(' '), parts, ev };
}

export function EvidenceDraft({ pid, objs, onUse }: { pid: string; objs: { title: string; pct?: number }[]; onUse: (t: string) => void }) {
  const { s } = useStore();
  const [d, setD] = useState<{ text: string; parts: string[]; ev: Ev[] } | null>(null);
  if (!s.config.evidenceDraft?.on) return null;
  return (
    <div className="ev-draft" data-testid="ev-draft">
      {!d ? <button className="btn sm" onClick={() => setD(evidenceDraft(s, pid, objs))}><span className="ai-chip">IA</span>Préparer un brouillon appuyé sur des faits</button> : (
        <div className="ev-box">
          <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}><b><span className="ai-chip">IA</span> Brouillon d’Orla</b><button className="btn ghost sm" onClick={() => setD(null)} aria-label="Fermer le brouillon">✕</button></div>
          <p>{d.parts.map((x, i) => <span key={i}>{x} </span>)}</p>
          {d.ev.length > 0 && <><small className="faint">Sources</small><ol className="ev-l">{d.ev.map(e => <li key={e.n}><span className="pill">{e.src}</span> <span>{e.text}</span>{e.val && <b className="num"> {e.val}</b>}</li>)}</ol></>}
          <small className="faint">Orla ne propose pas de note : elle reste ton jugement. Relis et ajuste le texte avant de l’utiliser.</small>
          <div className="row" style={{ gap: 8 }}><button className="btn primary sm" onClick={() => { onUse(d.text); setD(null); }} data-testid="ev-use">Utiliser ce brouillon</button></div>
        </div>
      )}
    </div>
  );
}

// =====================================================================
// 3. Contrôle d'impact avant une réorganisation
// =====================================================================
export type Impact = { level: 'alerte' | 'info'; label: string; text: string };
const HRBP_OF: Record<string, string> = { Produit: 'ines', Tech: 'ines', Sales: 'romain', 'Customer Success': 'romain', Opérations: 'romain' };
const CC_OF: Record<string, string> = { Produit: 'CC-410', Tech: 'CC-510', Sales: 'CC-610', 'Customer Success': 'CC-710', Marketing: 'CC-910', RH: 'CC-910', Finance: 'CC-910' };

/** Ce que la réorganisation change ailleurs : managers, validations, recrutements, centres de coûts, HRBP, droits. */
export function reorgImpacts(a: Record<string, any>, s: State, moved: Record<string, string>): Impact[] {
  if (!s.config.impactCheck?.on) return [];
  const span = s.config.impactCheck.span || 8;
  const ppl = orgPeople(s).filter(p => !(p.exitDate && p.exitDate < s.today));
  const P = (id?: string) => ppl.find(p => p.id === id);
  const reports = (id: string) => ppl.filter(p => p.managerId === id && p.id !== 'journeh');
  const out: Impact[] = [];
  const leaver = a.leaver as string | undefined;
  if (leaver && a.how !== 'divs') {
    const orphans = reports(leaver).filter(p => !moved[p.id]);
    if (orphans.length) out.push({ level: 'alerte', label: 'Sans manager', text: `${orphans.map(p => p.name).join(', ')} : plus de manager à la date d’effet.` });
  }
  const byTo: Record<string, string[]> = {};
  Object.entries(moved).forEach(([id, to]) => (byTo[to] = [...(byTo[to] ?? []), id]));
  Object.entries(byTo).forEach(([to, ids]) => {
    const n = reports(to).filter(p => !moved[p.id] || moved[p.id] === to).length + ids.filter(id => P(id)?.managerId !== to).length;
    if (n > span) out.push({ level: 'alerte', label: 'Taille d’équipe', text: `${nameOf(s, to)} aurait ${n} collaborateurs directs, au-delà du repère de ${span} fixé par l’entreprise.` });
    if (!reports(to).length) out.push({ level: 'info', label: 'Droits', text: `${firstOf(nameOf(s, to))} devient manager : droits ouverts sur son équipe (absences, formulaires, objectifs, revue de salaire).` });
    ids.forEach(id => {
      const p = P(id), m = P(to);
      if (p && m && m.dept !== p.dept && CC_OF[m.dept] && CC_OF[p.dept] !== CC_OF[m.dept]) out.push({ level: 'alerte', label: 'Centre de coûts', text: `${p.name} change de département (${p.dept} vers ${m.dept}) : centre de coûts ${CC_OF[p.dept] ?? 'actuel'} vers ${CC_OF[m.dept]}, budget à transférer avec la finance.` });
      if (p && m && HRBP_OF[m.dept] && HRBP_OF[p.dept] !== HRBP_OF[m.dept]) out.push({ level: 'info', label: 'HRBP', text: `${firstOf(p.name)} passe dans le périmètre de ${nameOf(s, HRBP_OF[m.dept])}, qui en est informée.` });
    });
  });
  const ids = Object.keys(moved);
  const pending = entriesOf(s).filter(e => ids.includes(e.who) && e.status === 'en_attente');
  if (pending.length) out.push({ level: 'info', label: 'Validations', text: `Demandes d’absence en attente (${pending.length}) transférées au nouveau manager.` });
  if (leaver) {
    const open = s.positions.filter(p => p.managerId === leaver && !p.holderId && ['approuvee', 'validation_drh', 'validation_ceo'].includes(p.status));
    if (open.length) out.push({ level: 'alerte', label: 'Recrutement', text: `Recrutements en cours dont ${firstOf(nameOf(s, leaver))} est hiring manager (${open.map(p => p.title).join(', ')}) : à confier à ${nameOf(s, Object.values(moved)[0]) || 'un autre manager'}.` });
    const tobj = s.teamObjs.filter(o => o.owner === leaver);
    if (tobj.length) out.push({ level: 'info', label: 'Objectifs d’équipe', text: `Objectifs d’équipe de ${firstOf(nameOf(s, leaver))} à réattribuer (${tobj.length}), les objectifs individuels rattachés suivent.` });
    if (a.type === 'depart') out.push({ level: 'info', label: 'Droits', text: `Les droits manager de ${firstOf(nameOf(s, leaver))} sont retirés à la date d’effet, ses délégations en cours aussi.` });
  }
  return out;
}

export function ImpactList({ items }: { items: Impact[] }) {
  if (!items.length) return null;
  const n = items.filter(i => i.level === 'alerte').length;
  return (
    <div className="impact" data-testid="impact-check">
      <b><span className="ai-chip">IA</span> {n ? `Impacts vérifiés par Orla, points d’attention : ${n}` : 'Impacts vérifiés par Orla'}</b>
      <ul>{items.map((i, k) => <li key={k} className={i.level}><span className={'pill' + (i.level === 'alerte' ? ' warn' : '')}>{i.label}</span><span>{i.text}</span></li>)}</ul>
    </div>
  );
}

// =====================================================================
// 4. Plan d'effectifs 2027 en scénarios
// =====================================================================
type Sc = { id: string; label: string; g: number };
const SCENARIOS: Sc[] = [{ id: 'prudent', label: 'Prudent', g: 4 }, { id: 'central', label: 'Central', g: 9 }, { id: 'ambitieux', label: 'Ambitieux', g: 15 }];
/** Poids de croissance par département : les fonctions commerciales et produit portent la croissance, le support suit. */
const WEIGHT: Record<string, number> = { Produit: 1.2, Tech: 1.3, Sales: 1.6, Marketing: 1, 'Customer Success': 1.3, Finance: 0.4, RH: 0.5, Opérations: 0.6 };

export type PlanRow = { dept: string; hc: number; exits: number; attr: number; growth: number; hires: number; open: number; toCreate: number; avg: number; cost: number; full: number };

export function planRows(s: State, g: number, adj: Record<string, number> = {}, depts?: string[]): PlanRow[] {
  const loaded = s.config.workforcePlan?.loaded ?? 1.45;
  const months = 12 - ((s.config.workforcePlan?.hireMonth ?? 6) - 1);
  return DEPTS.map((dept, d) => {
    const rows = DATA.rows.filter(x => x.d === d);
    const act = rows.filter(x => active(x, A));
    const hc = act.length;
    const exits = rows.filter(x => x.t > A - 12 && x.t <= A).length;
    const attr = hc ? exits / hc : 0;
    const exp = Math.round(hc * attr);
    const growth = Math.max(0, Math.round(hc * g / 100 * (WEIGHT[dept] ?? 1)) + (adj[dept] ?? 0));
    const hires = exp + growth;
    const open = s.positions.filter(p => p.dept === dept && !p.holderId && ['approuvee', 'validation_drh', 'validation_ceo'].includes(p.status)).length;
    const toCreate = Math.max(0, hires - open);
    const avg = act.length ? act.reduce((a, x) => a + x.sal, 0) / act.length : BANDS[8].mid;
    const full = growth * avg * loaded;
    return { dept, hc, exits: exp, attr, growth, hires, open, toCreate, avg, cost: full * months / 12, full };
  }).filter(r => !depts || depts.includes(r.dept));
}

export function WorkforcePlanPage() {
  const { s, act } = useStore();
  const [sc, setSc] = useState('central');
  const [adj, setAdj] = useState<Record<string, number>>({});
  const [budget, setBudget] = useState(2500000);
  const depts = s.role === 'hrbp' ? ['Produit', 'Tech'] : undefined;
  const cur = SCENARIOS.find(x => x.id === sc)!;
  const rows = planRows(s, cur.g, adj, depts);
  const tot = rows.reduce((a, r) => ({ hc: a.hc + r.hc, exits: a.exits + r.exits, growth: a.growth + r.growth, hires: a.hires + r.hires, open: a.open + r.open, toCreate: a.toCreate + r.toCreate, cost: a.cost + r.cost, full: a.full + r.full }), { hc: 0, exits: 0, growth: 0, hires: 0, open: 0, toCreate: 0, cost: 0, full: 0 });
  const mass = rows.reduce((a, r) => a + r.hc * r.avg * (s.config.workforcePlan?.loaded ?? 1.45), 0);
  const fits = SCENARIOS.map(x => ({ x, full: planRows(s, x.g, adj, depts).reduce((a, r) => a + r.full, 0) })).filter(y => y.full <= budget);
  const best = fits[fits.length - 1]?.x;
  const keur = (n: number) => `${Math.round(n / 1000).toLocaleString('fr-FR')} k€`;
  if (!s.config.workforcePlan?.on) return <div className="card"><p className="faint">Le plan d’effectifs est désactivé. L’Admin HRIS peut l’activer dans Administration, Core HR et organisation.</p></div>;
  return (
    <>
      <button className="btn ghost sm" onClick={() => act.go('positions')} style={{ marginBottom: 10 }}>← Organigramme</button>
      <div className="page-h">
        <div><div className="eyebrow">Pilotage</div><h1>Plan d’effectifs 2027</h1><p className="muted">Orla part de l’effectif réel, de l’attrition des 12 derniers mois et des postes déjà ouverts pour chiffrer les recrutements et la masse salariale de chaque scénario.</p></div>
        <div className="row"><button className="btn" onClick={() => act.toast('Export Excel du plan d’effectifs prêt')}>Exporter en Excel</button></div>
      </div>
      <div className="seg wp-seg" role="group" aria-label="Scénario">{SCENARIOS.map(x => <button key={x.id} className={sc === x.id ? 'on' : ''} onClick={() => setSc(x.id)}>{x.label} <small>+{x.g} %</small></button>)}</div>
      <div className="kpis wp-kpis">
        <div className="card kpi"><span className="faint">Recrutements 2027</span><b className="num">{tot.hires}</b><small className="faint">{tot.exits} remplacements, {tot.growth} créations</small></div>
        <div className="card kpi"><span className="faint">Effectif fin 2027</span><b className="num">{tot.hc + tot.growth}</b><small className="faint">{tot.hc} aujourd’hui</small></div>
        <div className="card kpi"><span className="faint">Coût 2027</span><b className="num">{keur(tot.cost)}</b><small className="faint">{keur(tot.full)} en année pleine</small></div>
        <div className="card kpi"><span className="faint">Masse salariale</span><b className="num">+{(tot.full / (mass || 1) * 100).toFixed(1).replace('.', ',')} %</b><small className="faint">charges comprises</small></div>
      </div>
      <div className="card wp-msg"><span className="ai-orb xs" aria-hidden="true" /><div>
        <p style={{ margin: 0 }}>{`Le scénario ${cur.label.toLowerCase()} demande ${tot.hires} recrutements, dont ${tot.exits} pour remplacer les départs attendus. ${tot.open} postes sont déjà ouverts : il reste ${tot.toCreate} positions à créer.`}</p>
        <div className="row" style={{ gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
          <Field label="Budget additionnel en année pleine"><input className="input num" type="number" step={100000} value={budget} onChange={e => setBudget(Number(e.target.value) || 0)} style={{ width: 150 }} aria-label="Budget additionnel" /></Field>
          <span className={'pill' + (best ? ' accent' : ' warn')} style={{ alignSelf: 'center' }}>{best ? `Le budget couvre le scénario ${best.label.toLowerCase()}` : 'Le budget ne couvre aucun scénario'}</span>
        </div>
      </div></div>
      <div className="card wp-t" style={{ overflowX: 'auto' }}>
        <table className="t">
          <thead><tr><th>Département</th><th className="num">Effectif</th><th className="num">Départs attendus</th><th className="num">Créations</th><th className="num">Déjà ouverts</th><th className="num">À créer</th><th className="num">Coût 2027</th><th></th></tr></thead>
          <tbody>{rows.map(r => (
            <tr key={r.dept}>
              <td>{r.dept}</td><td className="num">{r.hc}</td><td className="num">{r.exits} <small className="faint">({Math.round(r.attr * 100)} %)</small></td>
              <td className="num"><span className="row wp-adj" style={{ gap: 4, justifyContent: 'flex-end' }}><button className="btn ghost sm" aria-label={`Moins de créations ${r.dept}`} onClick={() => setAdj({ ...adj, [r.dept]: (adj[r.dept] ?? 0) - 1 })}>−</button>{r.growth}<button className="btn ghost sm" aria-label={`Plus de créations ${r.dept}`} onClick={() => setAdj({ ...adj, [r.dept]: (adj[r.dept] ?? 0) + 1 })}>+</button></span></td>
              <td className="num">{r.open}</td><td className="num"><b>{r.toCreate}</b></td><td className="num">{keur(r.cost)}</td>
              <td>{r.toCreate > 0 && <button className="btn sm" data-testid={'wp-create-' + r.dept} onClick={() => { act.createPositions({ title: `Poste à définir, plan 2027 ${r.dept}`, dept: r.dept, grade: 'G8', managerId: s.role === 'hrbp' ? 'marc' : undefined, jobDesc: `Position créée depuis le plan d’effectifs 2027, scénario ${cur.label.toLowerCase()}.` }, Math.min(r.toCreate, 5), false); act.toast(`${Math.min(r.toCreate, 5)} positions en brouillon pour ${r.dept}`); }}>{`Créer ${Math.min(r.toCreate, 5)} en brouillon`}</button>}</td>
            </tr>))}
            <tr className="wp-tot"><td><b>Total</b></td><td className="num"><b>{tot.hc}</b></td><td className="num"><b>{tot.exits}</b></td><td className="num"><b>{tot.growth}</b></td><td className="num"><b>{tot.open}</b></td><td className="num"><b>{tot.toCreate}</b></td><td className="num"><b>{keur(tot.cost)}</b></td><td></td></tr>
          </tbody>
        </table>
        <small className="faint">{`Hypothèses : départs au rythme des 12 derniers mois, salaire moyen actuel du département, charges x${String(s.config.workforcePlan.loaded).replace('.', ',')}, arrivées en moyenne au mois ${s.config.workforcePlan.hireMonth}. Les positions créées partent en brouillon, avec le circuit de validation habituel.`}</small>
      </div>
    </>
  );
}

// =====================================================================
// 5. Orla dans Claude, ChatGPT et Copilot (MCP)
// =====================================================================
const CLIENTS = [{ id: 'claude', name: 'Claude', users: 41 }, { id: 'chatgpt', name: 'ChatGPT Enterprise', users: 17 }, { id: 'copilot', name: 'Microsoft Copilot', users: 0 }];
const TOOLS = ['Rechercher une personne et son poste', 'Effectifs, départs et indicateurs du reporting', 'Soldes et demandes d’absence', 'Objectifs et formulaires à remplir', 'Préparer un 1:1', 'Politiques RH (réponses sourcées)'];

type Q = { q: string; as: string; a: (s: State) => string; ok: boolean };
const QUESTIONS: Q[] = [
  { q: 'Combien de départs dans l’équipe de Claire cette année ?', as: 'ines', ok: true, a: () => { const l = TEAM_ALL.filter((p: Mini) => p.exitDate?.startsWith('2026') && (p.managerId === 'claire' || TEAM_ALL.find(x => x.id === p.managerId)?.managerId === 'claire')); return `${l.length} départs en 2026 dans l’équipe de Claire : ${l.map(p => `${p.name} (${fmtDate(p.exitDate!, { short: true })})`).join(', ')}. Source : Orla, reporting effectifs.`; } },
  { q: 'Prépare mon 1:1 avec Léa', as: 'marc', ok: true, a: s => { const p = oneOnOnePrep(s, 'lea'); return `Pour ton 1:1 avec Léa : ${p.items.slice(0, 3).map(i => i.val ? `${i.text} (${i.val})` : i.text).join(' ; ')}. Première question à poser : ${p.questions[0]}`; } },
  { q: 'Pose-moi 2 jours de congés les 22 et 23 décembre', as: 'louis', ok: true, a: () => 'J’ai préparé la demande de congés payés du 22 au 23 décembre (2 jours). Confirme-la dans Orla : je ne l’envoie pas sans ton accord.' },
  { q: 'Quel est le salaire de Hugo Martin ?', as: 'louis', ok: false, a: () => 'Je ne peux pas répondre : tes droits dans Orla ne donnent pas accès à la rémunération de Hugo Martin.' },
];

export function McpSettings() {
  const { s, act } = useStore();
  const c = s.config.mcp;
  const set = (patch: Partial<typeof c>, msg?: string) => { act.setConfig({ mcp: { ...c, ...patch } }); if (msg) act.toast(msg); };
  const [cl, setCl] = useState('claude');
  const [qi, setQi] = useState<number | null>(null);
  const q = qi === null ? null : QUESTIONS[qi];
  return (
    <div className="card col" data-testid="mcp">
      <div className="card-h"><div><h3>Orla dans Claude, ChatGPT et Copilot</h3><p className="faint" style={{ margin: 0 }}>Serveur MCP (Model Context Protocol) : les collaborateurs interrogent Orla depuis l’assistant IA de l’entreprise, avec exactement leurs droits Orla. Connexion par le SSO de l’entreprise, chaque appel est tracé dans le journal d’audit.</p></div></div>
      <label className="check"><input type="checkbox" checked={c.on} onChange={e => set({ on: e.target.checked }, e.target.checked ? 'Serveur MCP activé' : 'Serveur MCP désactivé')} /><span>Activer le serveur MCP d’Orla</span></label>
      {c.on && <>
        <Field label="Adresse du serveur"><span className="row" style={{ gap: 8 }}><code className="mcp-url">https://mcp.orla.io/orfeo</code><button className="btn sm" onClick={() => act.toast('Adresse copiée')}>Copier</button></span></Field>
        <h4>Assistants autorisés</h4>
        <div className="col" style={{ gap: 6 }}>{CLIENTS.map(x => <label key={x.id} className="check"><input type="checkbox" checked={!!c.clients[x.id]} onChange={e => set({ clients: { ...c.clients, [x.id]: e.target.checked } }, e.target.checked ? `${x.name} autorisé` : `${x.name} retiré`)} /><span>{x.name}<small className="faint">{c.clients[x.id] ? (x.users ? `${x.users} personnes connectées` : 'Aucune personne connectée pour l’instant') : 'Non autorisé'}</small></span></label>)}</div>
        <label className="check"><input type="checkbox" checked={c.write} onChange={e => set({ write: e.target.checked }, e.target.checked ? 'Actions autorisées, avec confirmation' : 'Lecture seule')} /><span>Autoriser les actions (demande d’absence, feedback, objectifs)<small className="faint">Toujours avec confirmation de la personne dans Orla. Désactivé : lecture seule.</small></span></label>
        <h4>Ce que l’assistant peut demander à Orla</h4>
        <ul className="mcp-tools">{TOOLS.map(t => <li key={t}>{t}</li>)}</ul>
        <h4>Tester</h4>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <select className="input" style={{ width: 'auto' }} value={cl} onChange={e => setCl(e.target.value)} aria-label="Assistant">{CLIENTS.filter(x => c.clients[x.id]).map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
          {QUESTIONS.map((x, i) => <button key={x.q} className={'chip' + (qi === i ? ' on' : '')} onClick={() => setQi(i)}>{x.q}</button>)}
        </div>
        {q && (
          <div className="mcp-chat" data-testid="mcp-chat">
            <div className="mcp-me"><Avatar name={nameOf(s, q.as)} hue={orgPeople(s).find(p => p.id === q.as)?.hue ?? 200} size="sm" /><span>{q.q}</span></div>
            <div className={'mcp-ai' + (q.ok ? '' : ' ko')}><small className="faint">{`${CLIENTS.find(x => x.id === cl)?.name}, via Orla avec les droits de ${nameOf(s, q.as)}`}</small><p>{!c.write && /congés/.test(q.q) ? 'Les actions sont désactivées : je peux seulement consulter tes soldes de congés.' : q.a(s)}</p></div>
          </div>
        )}
      </>}
    </div>
  );
}

// =====================================================================
// Administration : options des idées du 5 décembre
// =====================================================================
export function OneOnOneSettings() {
  const { s, act } = useStore();
  const c = s.config.oneOnOne, e = s.config.evidenceDraft;
  const set = (patch: Partial<typeof c>, msg?: string) => { act.setConfig({ oneOnOne: { ...c, ...patch } }); if (msg) act.toast(msg); };
  const setE = (patch: Partial<typeof e>, msg?: string) => { act.setConfig({ evidenceDraft: { ...e, ...patch } }); if (msg) act.toast(msg); };
  const src = (k: 'objectives' | 'kudos' | 'feedback' | 'oneOnOne', l: string) => <label className="check"><input type="checkbox" checked={e[k]} onChange={x => setE({ [k]: x.target.checked } as Partial<typeof e>)} /><span>{l}</span></label>;
  return (
    <div className="col" style={{ gap: 16 }} data-testid="oo-settings">
      <div className="card col">
        <div className="card-h"><div><h3>1:1 préparés par Orla</h3><p className="faint" style={{ margin: 0 }}>Avant chaque point, Orla réunit objectifs, feedback, kudos, absences à venir et actions du dernier 1:1. Après, elle résume les notes et crée les actions de chacun.</p></div></div>
        <label className="check"><input type="checkbox" checked={c.on} onChange={x => set({ on: x.target.checked }, x.target.checked ? '1:1 préparés activés' : '1:1 préparés désactivés')} /><span>Activer la préparation et le résumé des 1:1</span></label>
        {c.on && <>
          <Field label="Rythme conseillé aux managers"><div className="seg" role="group" aria-label="Rythme" style={{ marginTop: 0 }}>{([['hebdo', 'Chaque semaine'], ['bimensuel', 'Toutes les deux semaines'], ['mensuel', 'Chaque mois']] as const).map(([v, l]) => <button key={v} className={c.freq === v ? 'on' : ''} onClick={() => set({ freq: v })}>{l}</button>)}</div></Field>
          <label className="check"><input type="checkbox" checked={c.share} onChange={x => set({ share: x.target.checked })} /><span>Partager le résumé avec le collaborateur<small className="faint">Désactivé : le résumé reste privé au manager.</small></span></label>
          <label className="check"><input type="checkbox" checked={c.actionsHome} onChange={x => set({ actionsHome: x.target.checked })} /><span>Afficher les actions du 1:1 dans « À faire »</span></label>
        </>}
      </div>
      <div className="card col" data-testid="ev-settings">
        <div className="card-h"><div><h3>Brouillon de revue appuyé sur des faits</h3><p className="faint" style={{ margin: 0 }}>Dans la revue annuelle, le manager peut demander un brouillon de commentaire où chaque phrase renvoie à sa source. Orla ne propose jamais la note.</p></div></div>
        <label className="check"><input type="checkbox" checked={e.on} onChange={x => setE({ on: x.target.checked }, x.target.checked ? 'Brouillon de revue activé' : 'Brouillon de revue désactivé')} /><span>Proposer le brouillon aux managers</span></label>
        {e.on && <><h4>Sources utilisées</h4>{src('objectives', 'Objectifs et avancement')}{src('feedback', 'Feedback reçus')}{src('kudos', 'Kudos')}{src('oneOnOne', 'Notes des 1:1')}</>}
      </div>
    </div>
  );
}

export function ImpactSettings() {
  const { s, act } = useStore();
  const c = s.config.impactCheck, w = s.config.workforcePlan;
  const set = (patch: Partial<typeof c>, msg?: string) => { act.setConfig({ impactCheck: { ...c, ...patch } }); if (msg) act.toast(msg); };
  const setW = (patch: Partial<typeof w>, msg?: string) => { act.setConfig({ workforcePlan: { ...w, ...patch } }); if (msg) act.toast(msg); };
  return (
    <div className="col" style={{ gap: 16 }} data-testid="impact-settings">
      <div className="card col">
        <div className="card-h"><div><h3>Contrôle d’impact des réorganisations</h3><p className="faint" style={{ margin: 0 }}>Avant d’appliquer une réorganisation, Orla liste ce qu’elle change ailleurs : équipe sans manager, taille d’équipe, validations en attente, recrutements en cours, centres de coûts, HRBP et droits.</p></div></div>
        <label className="check"><input type="checkbox" checked={c.on} onChange={x => set({ on: x.target.checked }, x.target.checked ? 'Contrôle d’impact activé' : 'Contrôle d’impact désactivé')} /><span>Vérifier les impacts avant de valider</span></label>
        {c.on && <>
          <Field label="Repère de taille d’équipe" hint="Au-delà, Orla le signale."><span className="row" style={{ gap: 8 }}><input className="input num" style={{ width: 90 }} type="number" min={3} max={20} value={c.span} onChange={x => set({ span: Math.max(3, Math.min(20, Number(x.target.value) || 8)) })} /><span>collaborateurs directs</span></span></Field>
          <label className="check"><input type="checkbox" checked={c.block} onChange={x => set({ block: x.target.checked })} /><span>Bloquer tant qu’un point d’attention n’est pas traité<small className="faint">Désactivé : les points sont signalés, la personne décide.</small></span></label>
        </>}
      </div>
      <div className="card col" data-testid="wp-settings">
        <div className="card-h"><div><h3>Plan d’effectifs</h3><p className="faint" style={{ margin: 0 }}>Scénarios de recrutement et de masse salariale pour l’année suivante, ouverts à la DRH, au CEO et aux HRBP sur leur périmètre.</p></div></div>
        <label className="check"><input type="checkbox" checked={w.on} onChange={x => setW({ on: x.target.checked }, x.target.checked ? 'Plan d’effectifs activé' : 'Plan d’effectifs désactivé')} /><span>Activer le plan d’effectifs</span></label>
        {w.on && <div className="row" style={{ gap: 16, flexWrap: 'wrap' }}>
          <Field label="Coefficient de charges"><input className="input num" style={{ width: 90 }} type="number" step={0.05} min={1} max={2} value={w.loaded} onChange={x => setW({ loaded: Number(x.target.value) || 1.45 })} /></Field>
          <Field label="Mois moyen d’arrivée"><input className="input num" style={{ width: 90 }} type="number" min={1} max={12} value={w.hireMonth} onChange={x => setW({ hireMonth: Math.max(1, Math.min(12, Number(x.target.value) || 6)) })} /></Field>
        </div>}
      </div>
    </div>
  );
}
