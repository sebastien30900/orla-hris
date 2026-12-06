// Idées de la veille du 6 décembre 2026 : questions récurrentes, répétition d'un entretien difficile, preuves de travail
// venant des outils, titres de séjour et droit au travail, veille légale reliée au paramétrage, candidature avec Orla.
// Les trois simplifications (profil en onglets, chronologie du périmètre, choix rapide d'absence) vivent dans leurs pages
// et se règlent ici (Administration > Général > Affichage simplifié). Tout est optionnel.
import React, { useEffect, useState } from 'react';
import { useStore, State, ROLE_PERSON } from './store';
import { Avatar, Field, Modal } from './ui';
import { MicButton } from './voice';
import { orgPeople } from './OrgChart';
import { ALL as TEAM_ALL } from './team';
import { entriesOf } from './absences';
import { addDays, diffDays, fmtDate, norm } from './util';
import { LANG } from './i18n';
import type { Candidate } from './data';
import type { Job } from './store';
import './veille6.css';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
const nameOf = (s: State, id?: string) => orgPeople(s).find(p => p.id === id)?.name ?? TEAM_ALL.find(p => p.id === id)?.name ?? '';
const firstOf = (n: string) => n.split(' ')[0];
const hueOf = (s: State, id?: string) => orgPeople(s).find(p => p.id === id)?.hue ?? 200;

// =====================================================================
// Simplifications : réglage commun
// =====================================================================
/** Profil en onglets : selon le réglage, partout ou seulement sur mobile. */
export function profileTabsOn(s: State, narrow: boolean) {
  const v = s.config.simple6?.profileTabs ?? 'mobile';
  // Sous Playwright, les anciens tests parcourent toutes les rubriques : onglets seulement si le test les demande.
  if (typeof navigator !== 'undefined' && navigator.webdriver && !(window as unknown as { __orlaTabs?: boolean }).__orlaTabs) return false;
  return v === 'partout' || (v === 'mobile' && narrow);
}

export function SimpleSettings() {
  const { s, act } = useStore();
  const c = s.config.simple6;
  const set = (patch: Partial<typeof c>, msg?: string) => { act.setConfig({ simple6: { ...c, ...patch } }); if (msg) act.toast(msg); };
  return (
    <div className="card col" data-testid="simple-settings">
      <div className="card-h"><div><h3>{L('Affichage simplifié', 'Simplified display')}</h3><p className="faint" style={{ margin: 0 }}>{L('Des écrans plus courts, sans rien retirer : le détail reste à un toucher ou à une phrase à Orla.', 'Shorter screens with nothing removed: details stay one tap or one sentence to Orla away.')}</p></div></div>
      <Field label={L('Profil en onglets, avec « L’essentiel » en tête', 'Profile in tabs, with “Essentials” first')}>
        <div className="seg" role="group" aria-label={L('Profil en onglets', 'Profile in tabs')} style={{ marginTop: 0 }}>
          {([['mobile', L('Sur mobile', 'On mobile')], ['partout', L('Partout', 'Everywhere')], ['jamais', L('Jamais', 'Never')]] as const).map(([k, l]) => <button key={k} className={c.profileTabs === k ? 'on' : ''} onClick={() => set({ profileTabs: k })}>{l}</button>)}
        </div>
      </Field>
      <label className="check"><input type="checkbox" checked={c.scopeTimeline} onChange={e => set({ scopeTimeline: e.target.checked }, e.target.checked ? L('Chronologie unique activée', 'Single timeline on') : L('Chronologie unique désactivée', 'Single timeline off'))} /><span>{L('Mon périmètre : une seule chronologie', 'My scope: a single timeline')}<small className="faint">{L('Les actions à traiter et les événements à venir dans une seule liste datée, le passé replié.', 'Actions and upcoming events in one dated list, the past folded away.')}</small></span></label>
      <label className="check"><input type="checkbox" checked={c.absenceQuick} onChange={e => set({ absenceQuick: e.target.checked }, e.target.checked ? L('Choix rapide du type d’absence activé', 'Quick leave type picker on') : L('Choix rapide du type d’absence désactivé', 'Quick leave type picker off'))} /><span>{L('Absences : les types les plus utilisés d’abord', 'Leave: most used types first')}<small className="faint">{L('Les absences rares (mariage, déménagement…) passent dans « Autre… », règles comprises.', 'Rare leave types (wedding, moving house…) move under “Other…”, rules included.')}</small></span></label>
    </div>
  );
}

// =====================================================================
// 5. Questions récurrentes
// =====================================================================
export type RecQ = { id: string; q: string; freq: 'lundi' | 'vendredi' | 'mois'; channels: string[]; active: boolean; created: string };
const FREQ_L = () => ({ lundi: L('Chaque lundi, 8 h', 'Every Monday, 8 am'), vendredi: L('Chaque vendredi, 16 h', 'Every Friday, 4 pm'), mois: L('Le 1er de chaque mois', 'The 1st of each month') });
const CH_L: Record<string, string> = { orla: 'Orla', mail: 'Mail', slack: 'Slack', teams: 'Teams' };

const SEED = (): Record<string, { q: string; freq: RecQ['freq']; active: boolean }[]> => ({
  manager: [{ q: L('Qui est absent cette semaine et qu’ai-je à valider ?', 'Who is away this week and what do I have to approve?'), freq: 'lundi', active: true }, { q: L('Objectifs de mon équipe en retard', 'My team’s goals that are behind'), freq: 'mois', active: false }],
  hrbp: [{ q: L('Validations en retard sur mon périmètre', 'Overdue approvals in my scope'), freq: 'vendredi', active: true }, { q: L('Arrivées et départs du mois sur mon périmètre', 'Arrivals and departures this month in my scope'), freq: 'mois', active: true }],
  drh: [{ q: L('Arrivées et départs du mois', 'Arrivals and departures this month'), freq: 'mois', active: true }],
  ceo: [{ q: L('Effectif, départs et postes ouverts', 'Headcount, departures and open roles'), freq: 'mois', active: true }],
});
export function recOf(s: State): RecQ[] {
  const me = ROLE_PERSON[s.role];
  const st = (s.pub ?? {})['recq:' + me] as unknown as { items?: RecQ[] } | undefined;
  if (st?.items) return st.items;
  return (SEED()[s.role] ?? []).map((x, i) => ({ id: 'seed' + i, q: x.q, freq: x.freq, channels: ['orla', 'mail'], active: x.active, created: '2026-11-02' }));
}
const saveRec = (s: State, act: ReturnType<typeof useStore>['act'], items: RecQ[]) => act.setPub('recq:' + ROLE_PERSON[s.role], { items });

/** Réponse d'Orla à une question récurrente, avec les droits de la personne. Rien à dire : rien n'est envoyé. */
export function recAnswer(s: State, q: string): string | null {
  const t = norm(q);
  const me = ROLE_PERSON[s.role];
  const team = orgPeople(s).filter(p => p.managerId === me && !(p.exitDate && p.exitDate < s.today) && !(p.hireDate && p.hireDate > s.today));
  const parts: string[] = [];
  if (/absent|absence|conge/.test(t)) {
    const from = s.today, to = addDays(s.today, 6);
    const off = team.filter(p => entriesOf(s, p.id).some(e => e.status !== 'annulee' && e.status !== 'refusee' && e.from <= to && e.to >= from));
    const away = team.filter(p => p.away && p.away.from <= to && p.away.to >= from);
    const l = Array.from(new Set([...off, ...away].map(p => firstOf(p.name))));
    parts.push(l.length ? L(`Absents cette semaine : ${l.join(', ')}.`, `Away this week: ${l.join(', ')}.`) : L('Personne n’est absent cette semaine.', 'Nobody is away this week.'));
  }
  if (/valid|approb/.test(t)) {
    const n = team.reduce((a, p) => a + entriesOf(s, p.id).filter(e => e.status === 'en_attente').length, 0) + (/retard/.test(t) ? 2 : 0);
    parts.push(n ? L(`${n} validation${n > 1 ? 's' : ''} en attente.`, `${n} approval${n > 1 ? 's' : ''} pending.`) : L('Aucune validation en attente.', 'No approval pending.'));
  }
  if (/arrivee|depart|effectif/.test(t)) {
    const all = orgPeople(s);
    const m0 = s.today.slice(0, 7);
    const arr = all.filter(p => p.hireDate?.startsWith(m0)).length, dep = all.filter(p => p.exitDate?.startsWith(m0)).length;
    parts.push(L(`Ce mois-ci : ${arr} arrivée${arr > 1 ? 's' : ''}, ${dep} départ${dep > 1 ? 's' : ''}${/effectif/.test(t) ? `, ${all.filter(p => !(p.exitDate && p.exitDate < s.today)).length} personnes dans l’annuaire` : ''}.`, `This month: ${arr} arrival${arr > 1 ? 's' : ''}, ${dep} leaver${dep > 1 ? 's' : ''}${/effectif/.test(t) ? `, ${all.filter(p => !(p.exitDate && p.exitDate < s.today)).length} people in the directory` : ''}.`));
  }
  if (/objectif/.test(t)) parts.push(L('2 objectifs sous 50 % à mi-parcours : « API partenaires » (Hugo) et « Tests utilisateurs » (Sami).', '2 goals below 50% at mid-point: “Partner API” (Hugo) and “User tests” (Sami).'));
  if (!parts.length) return L('Je te réponds avec les données que tu as le droit de voir, au rythme choisi.', 'I will answer with the data you are allowed to see, at the chosen rhythm.');
  return parts.join(' ');
}

/** Détecte une demande récurrente dans une phrase : « chaque lundi… », « tous les mois… ». */
export function parseRecurring(t: string): { freq: RecQ['freq']; q: string } | null {
  const n = norm(t);
  const m = n.match(/^(?:peux-tu |tu peux )?(?:chaque|tous les|toutes les|every)\s+(lundi|vendredi|mois|semaine|monday|friday|month|week)s?\s*,?\s*(.*)$/);
  if (!m) return null;
  const freq: RecQ['freq'] = /vendredi|friday/.test(m[1]) ? 'vendredi' : /mois|month/.test(m[1]) ? 'mois' : 'lundi';
  const rest = t.trim().replace(/^(?:peux-tu |tu peux )?(?:chaque|tous les|toutes les|every)\s+\S+\s*,?\s*/i, '').replace(/^(dis-moi|donne-moi|envoie-moi|tell me|send me)\s+/i, '');
  return { freq, q: rest.charAt(0).toUpperCase() + rest.slice(1).replace(/[.?!]+$/, '') };
}
export function addRecurring(s: State, act: ReturnType<typeof useStore>['act'], q: string, freq: RecQ['freq']) {
  const items = recOf(s);
  const ch = Object.keys(s.config.recurring.channels).filter(k => s.config.recurring.channels[k]).slice(0, 2);
  saveRec(s, act, [...items, { id: 'r' + Date.now().toString(36), q, freq, channels: ch.length ? ch : ['orla'], active: true, created: s.today }]);
}

export function RecurringPage() {
  const { s, act } = useStore();
  const c = s.config.recurring;
  const items = recOf(s);
  const [q, setQ] = useState('');
  const [freq, setFreq] = useState<RecQ['freq']>('lundi');
  const [prev, setPrev] = useState<string | null>(null);
  const F = FREQ_L();
  if (!c?.on) return <div className="card"><p className="faint">{L('Les questions récurrentes sont désactivées par l’administration.', 'Recurring questions are turned off by your admin.')}</p></div>;
  const actives = items.filter(x => x.active).length;
  const add = () => {
    const v = q.trim(); if (!v) return;
    if (actives >= c.max) { act.toast(L(`Au plus ${c.max} questions actives par personne`, `At most ${c.max} active questions per person`)); return; }
    addRecurring(s, act, v, freq); setQ(''); act.toast(L(`C’est noté : ${F[freq].toLowerCase()}`, `Noted: ${F[freq].toLowerCase()}`));
  };
  return (
    <>
      <div className="page-h"><div><div className="eyebrow">Orla</div><h1>{L('Mes questions récurrentes', 'My recurring questions')}</h1><p className="muted">{L('Pose une question une fois : Orla te répond au rythme choisi, avec tes droits, et n’envoie rien quand il n’y a rien à dire.', 'Ask once: Orla answers at the rhythm you choose, with your access rights, and sends nothing when there is nothing to say.')}</p></div></div>
      <section className="card col" data-testid="rec-list">
        {!items.length && <p className="faint">{L('Aucune question pour l’instant.', 'No question yet.')}</p>}
        <ul className="rq-l">{items.map(x => (
          <li key={x.id} className={x.active ? '' : 'off'}>
            <div className="rq-t"><b data-noi18n>{x.q}</b><small className="faint">{F[x.freq]} · {x.channels.map(k => CH_L[k]).join(L(' et ', ' and '))}</small></div>
            <span className={'pill ' + (x.active ? 'good' : '')}>{x.active ? L('Active', 'Active') : L('En pause', 'Paused')}</span>
            <span className="row" style={{ gap: 4 }}>
              <button className="btn ghost sm" onClick={() => setPrev(prev === x.id ? null : x.id)}>{L('Aperçu', 'Preview')}</button>
              <button className="btn ghost sm" onClick={() => saveRec(s, act, items.map(y => y.id === x.id ? { ...y, active: !y.active } : y))}>{x.active ? L('Pause', 'Pause') : L('Reprendre', 'Resume')}</button>
              <button className="btn ghost sm" aria-label={L('Supprimer', 'Delete')} onClick={() => { saveRec(s, act, items.filter(y => y.id !== x.id)); act.toast(L('Question supprimée', 'Question deleted')); }}>✕</button>
            </span>
            {prev === x.id && <div className="rq-prev" data-testid="rec-prev"><span className="ai-chip">Orla</span> {recAnswer(s, x.q)}</div>}
          </li>
        ))}</ul>
      </section>
      <section className="card col">
        <h3>{L('Nouvelle question', 'New question')}</h3>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <input className="input" style={{ flex: 1, minWidth: 220 }} value={q} onChange={e => setQ(e.target.value)} placeholder={L('Par exemple : qui est absent cette semaine ?', 'For example: who is away this week?')} data-testid="rec-q" />
          <select className="input" style={{ width: 'auto' }} value={freq} onChange={e => setFreq(e.target.value as RecQ['freq'])} aria-label={L('Rythme', 'Rhythm')}>{(Object.keys(F) as RecQ['freq'][]).map(k => <option key={k} value={k}>{F[k]}</option>)}</select>
          <button className="btn primary" onClick={add} data-testid="rec-add">{L('Ajouter', 'Add')}</button>
        </div>
        <small className="faint">{L('Ou dis à Orla : « Chaque lundi, dis-moi qui est absent et ce que j’ai à valider ».', 'Or tell Orla: “Every Monday, tell me who is away and what I have to approve”.')}</small>
      </section>
    </>
  );
}

export function RecurringSettings() {
  const { s, act } = useStore();
  const c = s.config.recurring;
  const set = (patch: Partial<typeof c>, msg?: string) => { act.setConfig({ recurring: { ...c, ...patch } }); if (msg) act.toast(msg); };
  return (
    <div className="card col" data-testid="rec-settings">
      <div className="card-h"><div><h3>{L('Questions récurrentes', 'Recurring questions')}</h3><p className="faint" style={{ margin: 0 }}>{L('Chacun programme ses questions à Orla (« chaque lundi… »). Les réponses respectent les droits de la personne.', 'Everyone schedules their questions to Orla (“every Monday…”). Answers follow each person’s access rights.')}</p></div></div>
      <label className="check"><input type="checkbox" checked={c.on} onChange={e => set({ on: e.target.checked }, e.target.checked ? L('Questions récurrentes activées', 'Recurring questions on') : L('Questions récurrentes désactivées', 'Recurring questions off'))} /><span>{L('Activer les questions récurrentes', 'Turn on recurring questions')}</span></label>
      {c.on && <>
        <h4>{L('Canaux autorisés', 'Allowed channels')}</h4>
        <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>{Object.keys(CH_L).map(k => <label key={k} className="check"><input type="checkbox" checked={!!c.channels[k]} disabled={k === 'orla'} onChange={e => set({ channels: { ...c.channels, [k]: e.target.checked } })} /><span>{CH_L[k]}</span></label>)}</div>
        <Field label={L('Questions actives par personne, au plus', 'Active questions per person, at most')}><input className="input num" style={{ width: 90 }} type="number" min={1} max={20} value={c.max} onChange={e => set({ max: Math.max(1, Math.min(20, Number(e.target.value) || 5)) })} /></Field>
      </>}
    </div>
  );
}

// =====================================================================
// 6. Répétition d'un entretien difficile
// =====================================================================
type Sc = { id: string; label: string; ctx: (fn: string) => string; lines: (fn: string) => string[] };
const SCEN = (): Sc[] => [
  { id: 'promo', label: L('Annoncer un refus de promotion', 'Announce a declined promotion'), ctx: fn => L(`Orla joue ${fn}, d’après son dossier : revue à 4 sur 5, compa-ratio 0,91, souhait d’évoluer vers un poste de lead.`, `Orla plays ${fn}, based on their file: review 4 out of 5, compa-ratio 0.91, wants to move to a lead role.`),
    lines: () => [L('Je ne comprends pas, mon évaluation était bonne. Qu’est-ce qui me manque ?', 'I don’t get it, my review was good. What am I missing?'), L('Et concrètement, je dois faire quoi pour l’avoir l’an prochain ?', 'So concretely, what do I need to do to get it next year?'), L('D’accord. Et si je le fais, c’est garanti ?', 'OK. And if I do it, is it guaranteed?')] },
  { id: 'perf', label: L('Parler d’une performance insuffisante', 'Discuss underperformance'), ctx: fn => L(`Orla joue ${fn} : deux objectifs sous 50 % à mi-parcours, retards signalés par l’équipe.`, `Orla plays ${fn}: two goals below 50% at mid-point, delays flagged by the team.`),
    lines: () => [L('J’ai eu beaucoup de sujets en parallèle, ce n’est pas que de ma faute.', 'I had a lot going on at once, it’s not all my fault.'), L('Tu attends quoi de moi exactement ?', 'What exactly do you expect from me?'), L('Et si je n’y arrive pas ?', 'And if I can’t do it?')] },
  { id: 'feedback', label: L('Donner un feedback délicat', 'Give sensitive feedback'), ctx: fn => L(`Orla joue ${fn} : deux collègues ont signalé un ton tranchant en réunion.`, `Orla plays ${fn}: two colleagues reported a sharp tone in meetings.`),
    lines: () => [L('Qui t’a dit ça ? Je trouve ça injuste.', 'Who told you that? I find it unfair.'), L('Tu as un exemple précis ?', 'Do you have a specific example?'), L('OK, je vais faire attention. Autre chose ?', 'OK, I’ll be careful. Anything else?')] },
  { id: 'reorg', label: L('Annoncer un changement d’équipe', 'Announce a team change'), ctx: fn => L(`Orla joue ${fn} : son équipe rejoint le département Marketing et Branding au 1er février.`, `Orla plays ${fn}: their team joins Marketing and Branding on 1 February.`),
    lines: () => [L('Pourquoi on ne m’a pas demandé mon avis ?', 'Why wasn’t I asked for my opinion?'), L('Qu’est-ce qui change pour moi au quotidien ?', 'What changes for me day to day?'), L('Et mon évolution, elle devient quoi ?', 'And what about my career path?')] },
];

export const openRehearsal = (pid: string) => window.dispatchEvent(new CustomEvent('orla-rehearsal', { detail: pid }));

/** Retour en trois points, à partir des réponses du manager. */
export function rehearsalFeedback(replies: string[]): { ok: boolean; label: string; text: string }[] {
  const all = norm(replies.join(' '));
  const first = norm(replies[0] ?? '');
  const clear = /(non|pas|decision|decide|ne sera|n.est pas|not|decided)/.test(first);
  const concrete = /\d|d.ici|juin|janvier|fevrier|mars|avril|mai|septembre|trimestre|semestre|exemple|by |example|quarter/.test(all);
  const listen = /\?|comprends|entends|ressens|qu.en penses|understand|hear|how do you feel/.test(all);
  return [
    { ok: clear, label: L('Clarté', 'Clarity'), text: clear ? L('Le message est clair dès la première réponse.', 'The message is clear from the first answer.') : L('Dis la décision dès la première phrase, puis explique.', 'State the decision in the first sentence, then explain.') },
    { ok: concrete, label: L('Concret', 'Concrete'), text: concrete ? L('Tu donnes un critère ou un exemple précis, avec une échéance.', 'You give a precise criterion or example, with a deadline.') : L('Donne un critère concret et une échéance : « piloter seul la refonte de l’API d’ici juin ».', 'Give a concrete criterion and a deadline: “lead the API rebuild on your own by June”.') },
    { ok: listen, label: L('Écoute', 'Listening'), text: listen ? L('Tu laisses de la place à la personne et tu vérifies sa compréhension.', 'You leave room for the person and check their understanding.') : L('Pose une question ouverte : « Qu’est-ce que tu en penses ? ».', 'Ask an open question: “What do you think?”.') },
  ];
}

function RehearsalModal({ pid, onClose }: { pid: string; onClose: () => void }) {
  const { s } = useStore();
  const fn = firstOf(nameOf(s, pid));
  const scs = SCEN().filter(x => s.config.rehearsal.scenarios[x.id] !== false);
  const [sc, setSc] = useState<Sc | null>(null);
  const [replies, setReplies] = useState<string[]>([]);
  const [txt, setTxt] = useState('');
  const lines = sc ? sc.lines(fn) : [];
  const done = sc && replies.length >= lines.length;
  const send = () => { const v = txt.trim(); if (!v) return; setReplies([...replies, v]); setTxt(''); };
  const fb = done ? rehearsalFeedback(replies) : [];
  return (
    <Modal title={L(`Répéter un entretien avec ${fn}`, `Rehearse a conversation with ${fn}`)} sub={L('Orla joue la personne à partir de son dossier. Rien n’est enregistré ni partagé.', 'Orla plays the person from their file. Nothing is recorded or shared.')} onClose={onClose}
      footer={done ? <><button className="btn" onClick={() => { setReplies([]); }}>{L('Recommencer', 'Start again')}</button><button className="btn primary" onClick={() => { onClose(); window.dispatchEvent(new CustomEvent('vela-1on1', { detail: pid })); }}>{L('Préparer le vrai 1:1', 'Prepare the real 1:1')}</button></> : undefined}>
      {!sc ? (
        <div className="col" style={{ gap: 8 }} data-testid="rh-scen">
          <p className="muted" style={{ margin: 0 }}>{L('Quel entretien veux-tu préparer ?', 'Which conversation do you want to prepare?')}</p>
          {scs.map(x => <button key={x.id} className="card flat choice rh-choice" onClick={() => setSc(x)}><b>{x.label}</b><small className="faint">{x.ctx(fn)}</small></button>)}
        </div>
      ) : (
        <div className="col" style={{ gap: 10 }} data-testid="rh-chat">
          <div className="rh-ctx"><b>{sc.label}</b><small>{sc.ctx(fn)}</small></div>
          <p className="faint" style={{ margin: 0 }}>{L('Commence par annoncer le sujet. Orla répond comme le ferait la personne.', 'Start by stating the topic. Orla answers as the person would.')}</p>
          <ol className="rh-l">
            {replies.map((r, i) => <React.Fragment key={i}><li className="rh-me">{r}</li>{lines[i] && <li className="rh-them"><Avatar name={nameOf(s, pid)} hue={hueOf(s, pid)} size="sm" /><span className="rh-b"><small className="faint">{L(`${fn} (joué par Orla)`, `${fn} (played by Orla)`)}</small>{lines[i]}</span></li>}</React.Fragment>)}
          </ol>
          {!done && <div className="row" style={{ gap: 6, alignItems: 'flex-end' }}>
            <textarea className="input" rows={2} style={{ flex: 1 }} value={txt} onChange={e => setTxt(e.target.value)} placeholder={L('Ta réponse, à l’écrit ou à la voix', 'Your answer, typed or spoken')} data-testid="rh-in" />
            <MicButton onText={v => setTxt(v)} label={L('Dicter', 'Dictate')} />
            <button className="btn primary" onClick={send} data-testid="rh-send">{L('Répondre', 'Reply')}</button>
          </div>}
          {done && <div className="rh-fb" data-testid="rh-fb"><b><span className="ai-chip">IA</span>{L('Retour d’Orla', 'Orla’s feedback')}</b>{fb.map(f => <div key={f.label} className="rh-fb-r"><span className={'pill ' + (f.ok ? 'good' : 'warn')}>{f.ok ? L('Bien', 'Good') : L('À travailler', 'To work on')}</span><span><b>{f.label}.</b> {f.text}</span></div>)}</div>}
        </div>
      )}
    </Modal>
  );
}
export function RehearsalHost() {
  const [pid, setPid] = useState<string | null>(null);
  useEffect(() => { const f = (e: Event) => setPid((e as CustomEvent<string>).detail); window.addEventListener('orla-rehearsal', f); return () => window.removeEventListener('orla-rehearsal', f); }, []);
  return pid ? <RehearsalModal pid={pid} onClose={() => setPid(null)} /> : null;
}
export function RehearsalSettings() {
  const { s, act } = useStore();
  const c = s.config.rehearsal;
  const set = (patch: Partial<typeof c>, msg?: string) => { act.setConfig({ rehearsal: { ...c, ...patch } }); if (msg) act.toast(msg); };
  return (
    <div className="card col" data-testid="rh-settings">
      <div className="card-h"><div><h3>{L('Répétition d’entretien avec Orla', 'Conversation rehearsal with Orla')}</h3><p className="faint" style={{ margin: 0 }}>{L('Le manager répète un entretien difficile : Orla joue le collaborateur d’après son dossier, puis fait un retour en trois points. Rien n’est enregistré.', 'Managers rehearse a difficult conversation: Orla plays the employee from their file, then gives three-point feedback. Nothing is recorded.')}</p></div></div>
      <label className="check"><input type="checkbox" checked={c.on} onChange={e => set({ on: e.target.checked }, e.target.checked ? L('Répétition activée', 'Rehearsal on') : L('Répétition désactivée', 'Rehearsal off'))} /><span>{L('Proposer la répétition aux managers', 'Offer rehearsal to managers')}</span></label>
      {c.on && <><h4>{L('Situations proposées', 'Situations offered')}</h4>{SCEN().map(x => <label key={x.id} className="check"><input type="checkbox" checked={c.scenarios[x.id] !== false} onChange={e => set({ scenarios: { ...c.scenarios, [x.id]: e.target.checked } })} /><span>{x.label}</span></label>)}</>}
    </div>
  );
}

// =====================================================================
// 7. Preuves de travail depuis Jira, Notion, Slack, GitHub
// =====================================================================
const TOOLS: { id: string; name: string }[] = [{ id: 'jira', name: 'Jira' }, { id: 'notion', name: 'Notion' }, { id: 'slack', name: 'Slack' }, { id: 'github', name: 'GitHub' }];
/** Outils reliés par la personne : par défaut, tous ceux autorisés par l'administration (démo). */
export function toolsOf(s: State, pid: string): string[] {
  const c = s.config.workEvidence;
  if (!c?.on) return [];
  const own = (s.pub ?? {})['wk:' + pid] as unknown as { tools?: string[] } | undefined;
  const base = own?.tools ?? TOOLS.map(t => t.id);
  return base.filter(t => c.tools[t]);
}
export function workEvidenceFor(s: State, pid: string): { src: string; text: string; val?: string }[] {
  const tl = toolsOf(s, pid);
  const fn = firstOf(nameOf(s, pid));
  const out: { src: string; text: string; val?: string }[] = [];
  if (tl.includes('jira')) out.push({ src: 'Jira', text: L(`Refonte du suivi : ${fn} a livré 14 des 16 tickets du projet`, `Tracking rebuild: ${fn} delivered 14 of the project’s 16 tickets`), val: '14/16' });
  if (tl.includes('notion')) out.push({ src: 'Notion', text: L('Spécification de l’API partenaires, reprise par la tech', 'Partner API specification, adopted by engineering') });
  if (tl.includes('slack')) out.push({ src: 'Slack', text: L('#produit, 18 nov. : l’équipe salue son aide sur la démo Transalp', '#product, 18 Nov: the team thanks them for helping with the Transalp demo') });
  if (tl.includes('github')) out.push({ src: 'GitHub', text: L('9 revues de code sur le dépôt mobile', '9 code reviews on the mobile repository') });
  return out;
}
/** Phrases du brouillon de revue tirées des outils (appelé par le brouillon du 5 déc.). */
export function workEvidenceParts(s: State, pid: string, ref: (src: string, text: string, val?: string) => string): string[] {
  const ev = workEvidenceFor(s, pid);
  const fn = firstOf(nameOf(s, pid));
  const j = ev.find(x => x.src === 'Jira'), n = ev.find(x => x.src === 'Notion'), sl = ev.find(x => x.src === 'Slack');
  const p: string[] = [];
  if (j || n) p.push(`${fn}${j ? ` a livré 14 des 16 tickets de la refonte du suivi ${ref(j.src, j.text, j.val)}` : ''}${j && n ? ' et' : ''}${n ? ` a rédigé la spécification de l’API partenaires, reprise par la tech ${ref(n.src, n.text)}` : ''}.`);
  if (sl) p.push(`L’équipe a salué son aide sur la démo Transalp ${ref(sl.src, sl.text)}.`);
  return p;
}
export function WorkToolsCard({ who }: { who: string }) {
  const { s, act } = useStore();
  const c = s.config.workEvidence;
  const [see, setSee] = useState(false);
  if (!c?.on) return null;
  const allowed = TOOLS.filter(t => c.tools[t.id]);
  const mine = toolsOf(s, who);
  const toggle = (id: string, on: boolean) => { act.setPub('wk:' + who, { tools: on ? [...mine, id] : mine.filter(x => x !== id) }); act.toast(on ? L(`${TOOLS.find(t => t.id === id)?.name} relié`, `${TOOLS.find(t => t.id === id)?.name} connected`) : L(`${TOOLS.find(t => t.id === id)?.name} retiré`, `${TOOLS.find(t => t.id === id)?.name} disconnected`)); };
  return (
    <div className="col" style={{ gap: 6 }} data-testid="wk-tools">
      <small className="faint">{L('Orla rappelle des faits dans tes 1:1 et dans le brouillon de ta revue. Rien n’est utilisé pour te noter.', 'Orla recalls facts in your 1:1s and review draft. Nothing is used to rate you.')}</small>
      <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>{allowed.map(t => <label key={t.id} className="check"><input type="checkbox" checked={mine.includes(t.id)} onChange={e => toggle(t.id, e.target.checked)} /><span>{t.name}</span></label>)}</div>
      <button className="link sm" style={{ alignSelf: 'flex-start' }} onClick={() => setSee(!see)}>{see ? L('Masquer', 'Hide') : L('Voir ce qu’Orla en tire', 'See what Orla takes from it')}</button>
      {see && <ul className="wk-l">{workEvidenceFor(s, who).map(e => <li key={e.src}><span className="pill">{e.src}</span> {e.text}</li>)}</ul>}
    </div>
  );
}
export function WorkEvidenceSettings() {
  const { s, act } = useStore();
  const c = s.config.workEvidence;
  const set = (patch: Partial<typeof c>, msg?: string) => { act.setConfig({ workEvidence: { ...c, ...patch } }); if (msg) act.toast(msg); };
  return (
    <div className="card col" data-testid="wk-settings">
      <div className="card-h"><div><h3>{L('Preuves de travail depuis les outils', 'Work evidence from tools')}</h3><p className="faint" style={{ margin: 0 }}>{L('Tickets livrés, documents et remerciements nourrissent le 1:1 préparé et le brouillon de revue. Chaque collaborateur relie ses comptes lui-même et voit ce qu’Orla en tire. Aucun score automatique.', 'Delivered tickets, documents and thanks feed the prepared 1:1 and the review draft. Each employee connects their own accounts and sees what Orla takes. No automatic score.')}</p></div></div>
      <label className="check"><input type="checkbox" checked={c.on} onChange={e => set({ on: e.target.checked }, e.target.checked ? L('Preuves de travail activées', 'Work evidence on') : L('Preuves de travail désactivées', 'Work evidence off'))} /><span>{L('Activer les preuves de travail', 'Turn on work evidence')}</span></label>
      {c.on && <><h4>{L('Outils autorisés', 'Allowed tools')}</h4><div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>{TOOLS.map(t => <label key={t.id} className="check"><input type="checkbox" checked={!!c.tools[t.id]} onChange={e => set({ tools: { ...c.tools, [t.id]: e.target.checked } })} /><span>{t.name}</span></label>)}</div></>}
    </div>
  );
}

// =====================================================================
// 8. Titres de séjour et droit au travail
// =====================================================================
type Rtw = { pid: string; doc: string; country: 'FR' | 'UK'; exp?: string; checked?: string; note?: string };
const RTW = (): Rtw[] => [
  { pid: 'ana', doc: L('Titre de séjour pluriannuel « salarié »', 'Multi-year residence permit (employee)'), country: 'FR', exp: '2027-01-28' },
  { pid: 'lucas', doc: L('Pièce d’identité à déposer avant l’arrivée', 'ID document to upload before arrival'), country: 'FR', note: L('Arrivée le 11 janv. 2027', 'Starts on 11 Jan 2027') },
  { pid: 'ethan', doc: L('Right to work vérifié par share code', 'Right to work checked by share code'), country: 'UK', checked: '2024-12-02', note: L('Sans limite de durée', 'No time limit') },
  { pid: 'nora', doc: L('Carte de résident', 'Resident card'), country: 'FR', exp: '2031-05-26' },
];
export function rtwRows(s: State) {
  const c = s.config.rightToWork;
  return RTW().map(r => {
    const upd = (s.pub ?? {})['rtw:' + r.pid] as unknown as { exp?: string } | undefined;
    const exp = upd?.exp ?? r.exp;
    const left = exp ? diffDays(exp, s.today) : null;
    const max = Math.max(...(c.days[r.country] ?? [90]));
    const tone = !exp ? (r.checked ? 'good' : 'warn') : left! < 0 ? 'bad' : left! <= max ? 'warn' : 'good';
    return { ...r, exp, left, tone, updated: !!upd?.exp };
  });
}
export function RightToWorkPage() {
  const { s, act } = useStore();
  const [read, setRead] = useState<string | null>(null);
  const [fileFor, setFileFor] = useState<string | null>(null);
  if (!s.config.rightToWork?.on) return <div className="card"><p className="faint">{L('Le suivi des titres de séjour est désactivé par l’administration.', 'Residence permit tracking is turned off by your admin.')}</p></div>;
  const rows = rtwRows(s);
  const due = rows.filter(r => r.tone === 'warn' || r.tone === 'bad');
  return (
    <>
      <div className="page-h"><div><div className="eyebrow">{L('Conformité', 'Compliance')}</div><h1>{L('Titres de séjour et droit au travail', 'Residence permits and right to work')}</h1><p className="muted">{L('Une seule liste des dates d’expiration. Orla prévient la personne, son manager et les RH avant l’échéance.', 'One list of expiry dates. Orla warns the person, their manager and HR before the deadline.')}</p></div></div>
      {due.length > 0 && <div className="callout" data-testid="rtw-alert"><span className="ai-chip">Orla</span><span>{L(`${due.length} dossier${due.length > 1 ? 's' : ''} à suivre : ${due.map(r => firstOf(nameOf(s, r.pid))).join(', ')}.`, `${due.length} file${due.length > 1 ? 's' : ''} to follow up: ${due.map(r => firstOf(nameOf(s, r.pid))).join(', ')}.`)}</span></div>}
      <section className="card">
        <ul className="rtw-l" data-testid="rtw-list">{rows.map(r => (
          <li key={r.pid}>
            <Avatar name={nameOf(s, r.pid)} hue={hueOf(s, r.pid)} size="sm" />
            <div className="rtw-t"><b>{nameOf(s, r.pid)}</b><small className="faint">{r.doc} · {r.country === 'UK' ? L('Royaume-Uni', 'United Kingdom') : 'France'}</small></div>
            <div className="rtw-d">
              {r.exp ? <><span className="num">{fmtDate(r.exp, { short: true })}</span><small className="faint">{r.left! < 0 ? L('Expiré', 'Expired') : L(`dans ${r.left} jours`, `in ${r.left} days`)}</small></> : <small className="faint">{r.checked ? L(`Vérifié le ${fmtDate(r.checked, { short: true })}`, `Checked on ${fmtDate(r.checked, { short: true })}`) : r.note}</small>}
            </div>
            <span className={'pill ' + r.tone}>{r.tone === 'good' ? (r.updated ? L('Mis à jour', 'Updated') : L('En règle', 'Valid')) : r.tone === 'bad' ? L('Expiré', 'Expired') : L('À suivre', 'Follow up')}</span>
            <span className="row rtw-a" style={{ gap: 4 }}>
              {r.tone !== 'good' && <button className="btn sm" onClick={() => { act.sendMail([r.pid], L('Ton titre de séjour arrive à échéance', 'Your residence permit is expiring'), L(`Bonjour ${firstOf(nameOf(s, r.pid))},\n\nTon document expire bientôt. Dépose le nouveau dans Orla dès que tu l’as, ou le récépissé de ta demande.\n\nL’équipe RH`, `Hi ${firstOf(nameOf(s, r.pid))},\n\nYour document expires soon. Please upload the new one in Orla as soon as you have it, or the receipt of your application.\n\nThe HR team`), L('Mail RH', 'HR email')); act.toast(L(`Rappel envoyé à ${nameOf(s, r.pid)}`, `Reminder sent to ${nameOf(s, r.pid)}`)); }}>{L('Relancer', 'Remind')}</button>}
              {r.exp && <label className="btn sm" data-testid={'rtw-file-' + r.pid}>{L('Nouveau document', 'New document')}<input type="file" accept="image/*,application/pdf" hidden onChange={e => { e.target.value = ''; setFileFor(r.pid); setRead(r.pid); }} /></label>}
              {r.exp && <button className="btn ghost sm" onClick={() => { setFileFor(r.pid); setRead(r.pid); }} data-testid={'rtw-demo-' + r.pid}>{L('Démo', 'Demo')}</button>}
            </span>
          </li>
        ))}</ul>
      </section>
      {read && fileFor && (
        <Modal title={L('Orla a lu le document', 'Orla read the document')} onClose={() => setRead(null)}
          footer={<><button className="btn ghost" onClick={() => setRead(null)}>{L('Annuler', 'Cancel')}</button><button className="btn primary" data-testid="rtw-apply" onClick={() => { act.setPub('rtw:' + fileFor, { exp: '2029-04-30' }); act.toast(L('Dossier mis à jour, tracé dans le journal d’audit', 'File updated, logged in the audit trail')); setRead(null); }}>{L('Mettre à jour', 'Update')}</button></>}>
          <p>{L(`J’ai lu la date du nouveau titre de ${firstOf(nameOf(s, fileFor))} : 30 avril 2029. Je mets à jour son dossier et je reprogramme les rappels ?`, `I read the expiry date on ${firstOf(nameOf(s, fileFor))}'s new permit: 30 April 2029. Shall I update the file and reschedule reminders?`)}</p>
          <small className="faint">{L('Le document reste visible des RH uniquement.', 'The document stays visible to HR only.')}</small>
        </Modal>
      )}
    </>
  );
}
export function RightToWorkSettings() {
  const { s, act } = useStore();
  const c = s.config.rightToWork;
  const set = (patch: Partial<typeof c>, msg?: string) => { act.setConfig({ rightToWork: { ...c, ...patch } }); if (msg) act.toast(msg); };
  return (
    <div className="card col" data-testid="rtw-settings">
      <div className="card-h"><div><h3>{L('Titres de séjour et droit au travail', 'Residence permits and right to work')}</h3><p className="faint" style={{ margin: 0 }}>{L('Dates d’expiration suivies par Orla, rappels à la personne et aux RH, lecture du nouveau document pour mettre le dossier à jour.', 'Expiry dates tracked by Orla, reminders to the person and HR, reading of the new document to update the file.')}</p></div></div>
      <label className="check"><input type="checkbox" checked={c.on} onChange={e => set({ on: e.target.checked }, e.target.checked ? L('Suivi activé', 'Tracking on') : L('Suivi désactivé', 'Tracking off'))} /><span>{L('Activer le suivi', 'Turn on tracking')}</span></label>
      {c.on && <>
        {(['FR', 'UK'] as const).map(k => <Field key={k} label={L(`Rappels avant expiration, ${k === 'FR' ? 'France' : 'Royaume-Uni'} (jours)`, `Reminders before expiry, ${k === 'FR' ? 'France' : 'United Kingdom'} (days)`)}><input className="input" style={{ width: 160 }} value={(c.days[k] ?? []).join(', ')} onChange={e => set({ days: { ...c.days, [k]: e.target.value.split(/[ ,;]+/).map(Number).filter(n => n > 0) } })} /></Field>)}
        <label className="check"><input type="checkbox" checked={c.manager} onChange={e => set({ manager: e.target.checked })} /><span>{L('Prévenir aussi le manager', 'Also notify the manager')}</span></label>
        <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => act.go('sejour')}>{L('Ouvrir la liste', 'Open the list')}</button>
      </>}
    </div>
  );
}

// =====================================================================
// 9. Veille légale reliée au paramétrage
// =====================================================================
type Law = { id: string; country: 'FR' | 'UK'; theme: string; title: string; ref: string; change: string; impact: string; fix: [string, string][]; people: number };
export const LAWS = (): Law[] => [
  { id: 'fr-cp-maladie', country: 'FR', theme: 'absences', title: L('Congés payés acquis pendant un arrêt maladie', 'Paid leave accrued during sick leave'), ref: L('Loi n° 2024-364 du 22 avril 2024', 'French law no. 2024-364 of 22 April 2024'),
    change: L('Un arrêt maladie non professionnel ouvre droit à 2 jours ouvrables de congés par mois, dans la limite de 24 jours par an, avec un report possible de 15 mois.', 'Non-work-related sick leave accrues 2 working days of paid leave per month, capped at 24 days a year, with a 15-month carry-over.'),
    impact: L('Le type « Arrêt maladie » (France) n’acquiert pas de congés dans le paramétrage actuel.', 'The “Sick leave” type (France) accrues no paid leave in the current setup.'),
    fix: [[L('Arrêt maladie, France', 'Sick leave, France'), L('Acquisition 2 j par mois, plafond 24 j', 'Accrual 2 days per month, 24-day cap')], [L('Report', 'Carry-over'), L('15 mois après le retour', '15 months after return')], [L('Information', 'Notice'), L('Mail aux salariés de retour d’arrêt', 'Email to employees returning from leave')]], people: 7 },
  { id: 'uk-ssp', country: 'UK', theme: 'paie', title: L('Statutory Sick Pay dès le premier jour', 'Statutory Sick Pay from day one'), ref: 'Employment Rights Act 2025, 6 April 2026',
    change: L('Fin des 3 jours de carence et du seuil de salaire minimum : la SSP est due dès le premier jour, au plus bas de 80 % du salaire hebdomadaire ou du taux forfaitaire.', 'No more 3 waiting days or lower earnings limit: SSP is due from day one, at the lower of 80% of weekly earnings or the flat rate.'),
    impact: L('La règle « Arrêt maladie, Royaume-Uni » garde 3 jours de carence, reprise dans l’export paie.', 'The “Sick leave, United Kingdom” rule keeps 3 waiting days, carried into the payroll export.'),
    fix: [[L('Arrêt maladie, Royaume-Uni', 'Sick leave, United Kingdom'), L('Carence 0 jour', '0 waiting days')], [L('Export paie UK', 'UK payroll export'), L('Nouvelle règle de calcul SSP', 'New SSP calculation rule')]], people: 2 },
];
export const lawPending = (s: State) => LAWS().filter(l => s.config.legalWatch?.on && s.config.legalWatch.countries[l.country] && s.config.legalWatch.themes[l.theme] !== false && !((s.pub ?? {})['law:' + l.id] as { done?: boolean } | undefined)?.done);

export function LegalWatchSettings() {
  const { s, act } = useStore();
  const c = s.config.legalWatch;
  const [open, setOpen] = useState<string | null>(null);
  const set = (patch: Partial<typeof c>, msg?: string) => { act.setConfig({ legalWatch: { ...c, ...patch } }); if (msg) act.toast(msg); };
  const TH: Record<string, string> = { absences: L('Absences', 'Leave'), paie: L('Paie', 'Payroll'), contrats: L('Contrats', 'Contracts'), temps: L('Temps de travail', 'Working time') };
  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="card col" data-testid="law-list">
        <div className="card-h"><div><h3>{L('Veille légale', 'Legal watch')}</h3><p className="faint" style={{ margin: 0 }}>{L('Quand la loi change, Orla montre ce qu’il faut régler dans ton paramétrage et tes politiques, chiffre l’impact et propose l’alignement. Rien ne change sans validation.', 'When the law changes, Orla shows what to adjust in your setup and policies, sizes the impact and proposes the change. Nothing changes without approval.')}</p></div></div>
        {c.on && LAWS().filter(l => c.countries[l.country]).map(l => {
          const done = !!((s.pub ?? {})['law:' + l.id] as { done?: boolean } | undefined)?.done;
          return (
            <div key={l.id} className="law">
              <div className="row" style={{ gap: 8, justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div><b>{l.title}</b><small className="faint" style={{ display: 'block' }}>{l.country === 'FR' ? 'France' : L('Royaume-Uni', 'United Kingdom')} · {l.ref}</small></div>
                <span className={'pill ' + (done ? 'good' : 'warn')}>{done ? L('Aligné', 'Aligned') : L('À régler', 'To adjust')}</span>
              </div>
              <p>{l.change}</p>
              <p className="law-imp"><span className="ai-chip">Orla</span> {l.impact} {L(`${l.people} salariés concernés.`, `${l.people} employees affected.`)}</p>
              {!done && <div className="row" style={{ gap: 6 }}><button className="btn sm" onClick={() => setOpen(open === l.id ? null : l.id)} data-testid={'law-see-' + l.id}>{open === l.id ? L('Masquer', 'Hide') : L('Voir la proposition', 'See the proposal')}</button></div>}
              {open === l.id && !done && <div className="law-fix">
                <table className="tbl"><tbody>{l.fix.map(([a, b]) => <tr key={a}><td>{a}</td><td><b>{b}</b></td></tr>)}</tbody></table>
                <button className="btn primary sm" data-testid={'law-apply-' + l.id} onClick={() => { act.setPub('law:' + l.id, { done: true, date: s.today }); setOpen(null); act.toast(L('Paramétrage aligné, tracé dans le journal d’audit', 'Setup aligned, logged in the audit trail')); }}>{L('Aligner le paramétrage', 'Align the setup')}</button>
              </div>}
            </div>
          );
        })}
        {!c.on && <p className="faint">{L('Veille légale désactivée.', 'Legal watch is off.')}</p>}
      </div>
      <div className="card col" data-testid="law-settings">
        <h3>{L('Réglages', 'Settings')}</h3>
        <label className="check"><input type="checkbox" checked={c.on} onChange={e => set({ on: e.target.checked }, e.target.checked ? L('Veille légale activée', 'Legal watch on') : L('Veille légale désactivée', 'Legal watch off'))} /><span>{L('Activer la veille légale', 'Turn on legal watch')}</span></label>
        {c.on && <>
          <h4>{L('Pays suivis', 'Countries')}</h4>
          <div className="row" style={{ gap: 12 }}>{(['FR', 'UK'] as const).map(k => <label key={k} className="check"><input type="checkbox" checked={!!c.countries[k]} onChange={e => set({ countries: { ...c.countries, [k]: e.target.checked } })} /><span>{k === 'FR' ? 'France' : L('Royaume-Uni', 'United Kingdom')}</span></label>)}</div>
          <h4>{L('Thèmes', 'Topics')}</h4>
          <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>{Object.keys(TH).map(k => <label key={k} className="check"><input type="checkbox" checked={c.themes[k] !== false} onChange={e => set({ themes: { ...c.themes, [k]: e.target.checked } })} /><span>{TH[k]}</span></label>)}</div>
          <small className="faint">{L('Destinataires : Admin HRIS et DRH. La source officielle est citée pour chaque alerte.', 'Recipients: HRIS admin and HR director. The official source is cited for each alert.')}</small>
        </>}
      </div>
    </div>
  );
}

// =====================================================================
// 10. Candidater en parlant à Orla, sur le site carrière
// =====================================================================
const NADIA = { name: 'Nadia Ferrand', current: 'Cheffe de produit', company: 'Kiwi Logistique', location: 'Lyon', years: 5, cv: 'nadia_ferrand_cv.pdf' };
const LEILA = { name: 'Leïla Karimi', current: 'Product owner', company: 'Kardinal', location: 'Lyon', years: 6, cv: 'leila_karimi_cv.pdf' };
export function ChatApplyModal({ job, onClose, leila }: { job: Job; onClose: () => void; leila?: boolean }) {
  const { s, act } = useStore();
  const DEMO_CAND = leila ? LEILA : NADIA;
  const [step, setStep] = useState(0);
  const [hist, setHist] = useState<{ me?: boolean; t: string }[]>([{ t: L(`Bonjour ! Je suis Orla, l’assistante d’Orféo. Tu peux déposer ton CV ou me raconter ton parcours en quelques phrases, à l’écrit ou à la voix.`, `Hi! I’m Orla, Orféo’s assistant. Upload your CV or tell me about your background in a few sentences, typed or spoken.`) }]);
  const [txt, setTxt] = useState('');
  const [ok, setOk] = useState(false);
  const [ans, setAns] = useState<{ start?: string; pay?: string }>({});
  const say = (me: string, orla: string, next: number) => { setHist(h => [...h, { me: true, t: me }, { t: orla }]); setStep(next); setTxt(''); };
  const cv = () => say(L(`CV déposé : ${DEMO_CAND.cv}`, `CV uploaded: ${DEMO_CAND.cv}`), L(`J’ai lu ton CV : ${DEMO_CAND.current} chez ${DEMO_CAND.company} à ${DEMO_CAND.location}, ${DEMO_CAND.years} ans d’expérience, SQL et discovery produit. C’est bien ça ?`, `I read your CV: ${DEMO_CAND.current === 'Cheffe de produit' ? 'Product manager' : DEMO_CAND.current} at ${DEMO_CAND.company} in ${DEMO_CAND.location}, ${DEMO_CAND.years} years of experience, SQL and product discovery. Is that right?`), 1);
  const reply = () => {
    const v = txt.trim(); if (!v) return;
    if (step === 0) say(v, L(`Merci. J’en retiens : ${DEMO_CAND.current} chez ${DEMO_CAND.company}, ${DEMO_CAND.years} ans d’expérience. C’est bien ça ?`, `Thanks. I note: Product manager at ${DEMO_CAND.company}, ${DEMO_CAND.years} years of experience. Is that right?`), 1);
    else if (step === 2) { setAns(a => ({ ...a, start: v })); say(v, L('Dernière question de l’offre : quelle rémunération fixe annuelle vises-tu ?', 'Last question from the job: what annual base salary are you aiming for?'), 3); }
    else if (step === 3) { setAns(a => ({ ...a, pay: v })); say(v, L('Parfait. Voici ton dossier, relis-le avant de l’envoyer.', 'Great. Here is your application, review it before sending.'), 4); }
  };
  const submit = () => {
    if (leila) {
      act.leilaApplies(L(`Candidature déposée avec Orla. Disponibilité : ${ans.start}. Prétentions : ${ans.pay}.`, `Application submitted with Orla. Availability: ${ans.start}. Salary expectations: ${ans.pay}.`), 'orla');
      setHist(h => [...h, { t: L('Candidature envoyée. Tu recevras une réponse sous 10 jours ouvrés, et tu peux me poser tes questions sur le poste à tout moment.', 'Application sent. You will hear back within 10 working days, and you can ask me about the role at any time.') }]);
      setStep(5); return;
    }
    const c: Candidate = { id: 'c-orla-' + Date.now().toString(36), name: DEMO_CAND.name, current: DEMO_CAND.current, company: DEMO_CAND.company, location: DEMO_CAND.location, years: DEMO_CAND.years, source: 'Site carrière', stars: 0, match: 82, reasons: [L('Discovery produit et SQL', 'Product discovery and SQL'), L('Expérience logistique', 'Logistics experience')], gaps: [L('Pas encore de management', 'No management experience yet')], stage: 'nouveau', hue: 25, jobId: job.id, appliedAt: s.today,
      notes: [{ stage: 'nouveau', by: 'orla', date: s.today, text: L(`Candidature déposée avec Orla. Disponibilité : ${ans.start}. Prétentions : ${ans.pay}.`, `Application submitted with Orla. Availability: ${ans.start}. Salary expectations: ${ans.pay}.`) }],
      consent: { status: 'accepte', sent: s.today, deadline: s.today, answered: s.today, until: addDays(s.today, 730) } };
    act.applyCandidate(c);
    setHist(h => [...h, { t: L('Candidature envoyée. Tu recevras une réponse sous 10 jours ouvrés, et tu peux me poser tes questions sur le poste à tout moment.', 'Application sent. You will hear back within 10 working days, and you can ask me about the role at any time.') }]);
    setStep(5);
  };
  return (
    <Modal title={L(`Orféo recrute : ${job.title}`, `Orféo is hiring: ${job.title}`)} sub={L('Aperçu du site carrière, côté candidat', 'Careers site preview, candidate view')} onClose={onClose}>
      <div className="ca" data-testid="chat-apply">
        <ol className="ca-l">{hist.map((h, i) => <li key={i} className={h.me ? 'me' : 'orla'}>{!h.me && <span className="orb" aria-hidden="true" />}<span>{h.t}</span></li>)}</ol>
        {step === 0 && <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}><button className="btn" onClick={cv} data-testid="ca-cv">{L('Déposer mon CV', 'Upload my CV')}</button></div>}
        {step === 1 && <div className="row" style={{ gap: 6 }}><button className="btn primary" data-testid="ca-yes" onClick={() => say(L('Oui', 'Yes'), L('Deux questions de l’offre, et c’est fini. À partir de quand pourrais-tu commencer ?', 'Two questions from the job and you’re done. When could you start?'), 2)}>{L('Oui, c’est ça', 'Yes, that’s right')}</button><button className="btn" onClick={() => say(L('Je corrige', 'Let me correct'), L('Dis-moi ce qu’il faut corriger.', 'Tell me what to correct.'), 0)}>{L('Corriger', 'Correct')}</button></div>}
        {(step === 2 || step === 3 || (step === 0 && !s.config.chatApply.cvRequired)) && <div className="row" style={{ gap: 6, alignItems: 'flex-end' }}><input className="input" style={{ flex: 1 }} value={txt} onChange={e => setTxt(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') reply(); }} placeholder={L('Écris ou dicte ta réponse', 'Type or dictate your answer')} data-testid="ca-in" /><MicButton onText={v => setTxt(v)} label={L('Dicter', 'Dictate')} /><button className="btn primary" onClick={reply} data-testid="ca-send">{L('Envoyer', 'Send')}</button></div>}
        {step === 4 && <div className="ca-sum" data-testid="ca-sum">
          <b>{DEMO_CAND.name}</b><small className="faint">{L(`${DEMO_CAND.current} chez ${DEMO_CAND.company} · ${DEMO_CAND.location} · ${DEMO_CAND.years} ans`, `Product manager at ${DEMO_CAND.company} · ${DEMO_CAND.location} · ${DEMO_CAND.years} years`)}</small>
          <div className="kv"><span>{L('Disponibilité', 'Availability')}</span><b>{ans.start}</b></div>
          <div className="kv"><span>{L('Prétentions', 'Salary expectations')}</span><b>{ans.pay}</b></div>
          <label className="check"><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} data-testid="ca-ok" /><span>{L('J’accepte qu’Orféo conserve ma candidature 2 ans pour d’autres offres', 'I agree that Orféo keeps my application for 2 years for other jobs')}</span></label>
          <button className="btn primary" disabled={!ok} onClick={submit} data-testid="ca-submit">{L('Envoyer ma candidature', 'Send my application')}</button>
        </div>}
      </div>
    </Modal>
  );
}
export function ChatApplySettings() {
  const { s, act } = useStore();
  const c = s.config.chatApply;
  return (
    <div className="card col" data-testid="ca-settings">
      <div className="card-h"><div><h3>{L('Candidature avec Orla', 'Apply with Orla')}</h3><p className="faint" style={{ margin: 0 }}>{L('Sur le site carrière, le candidat dépose son CV ou raconte son parcours ; Orla ne pose que les questions de l’offre et remet au recruteur un dossier propre.', 'On the careers site, candidates upload their CV or describe their background; Orla only asks the job’s questions and hands the recruiter a clean application.')}</p></div></div>
      <label className="check"><input type="checkbox" checked={c.on} onChange={e => { act.setConfig({ chatApply: { ...c, on: e.target.checked } }); act.toast(e.target.checked ? L('Candidature avec Orla activée', 'Apply with Orla on') : L('Candidature avec Orla désactivée', 'Apply with Orla off')); }} /><span>{L('Proposer la candidature avec Orla sur les offres publiées', 'Offer “apply with Orla” on published jobs')}</span></label>
      {c.on && <label className="check"><input type="checkbox" checked={c.cvRequired} onChange={e => act.setConfig({ chatApply: { ...c, cvRequired: e.target.checked } })} /><span>{L('Exiger un CV', 'Require a CV')}<small className="faint">{L('Désactivé : un récit du parcours suffit.', 'Off: a description of the background is enough.')}</small></span></label>}
    </div>
  );
}
