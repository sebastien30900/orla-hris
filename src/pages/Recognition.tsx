// Reconnaissance : kudos rattachés aux valeurs, badges de compétence, rythme d'apprentissage, préférences de notification.
// Rien n'est classé, rien n'est converti en points ; le rythme d'apprentissage reste personnel.
import React, { useEffect, useState } from 'react';
import '../gamif.css';
import { useStore, ROLE_PERSON } from '../store';
import { Avatar, Modal, Field } from '../ui';
import { fmtDate, firstName } from '../util';
import { ACTIVE, byId } from '../team';
import { kudosTo, badgesOf, improveKudo, rhythmOf, rhythmOn, sendWindow, nameOf, meOf, Earned } from '../gamification';
import type { BadgeDef } from '../gamifConfig';

const hueOf = (id: string) => (id === 'journeh' ? 12 : byId(id)?.hue ?? 200);

/** Ouvre la fenêtre d'envoi d'un kudo depuis n'importe où (accueil, profil, Orla). */
export const openKudo = (to?: string) => window.dispatchEvent(new CustomEvent('vela-kudo', { detail: to ?? '' }));

/** Fenêtre d'envoi d'un kudo, montée une seule fois dans l'application. */
export function KudoHost() {
  const [to, setTo] = useState<string | null>(null);
  useEffect(() => { const f = (e: Event) => setTo((e as CustomEvent<string>).detail || ''); window.addEventListener('vela-kudo', f); return () => window.removeEventListener('vela-kudo', f); }, []);
  return to === null ? null : <KudoModal to={to} onClose={() => setTo(null)} />;
}

export function KudoModal({ to: to0, onClose }: { to: string; onClose: () => void }) {
  const { s, act } = useStore();
  const c = s.config.gamif.kudos;
  const me = meOf(s);
  const people = ACTIVE.filter(p => p.id !== me && (!p.hireDate || p.hireDate <= s.today));
  const [to, setTo] = useState(to0 || people.find(p => p.managerId === me)?.id || people[0].id);
  const [value, setValue] = useState(c.values[0] ?? '');
  const [txt, setTxt] = useState('');
  const [pub, setPub] = useState(c.visibility === 'public');
  const [help, setHelp] = useState<ReturnType<typeof improveKudo> | null>(null);
  const fn = firstName(nameOf(to));
  const send = () => {
    act.giveKudo({ from: me, to, value: value || undefined, text: txt.trim(), pub: c.visibility === 'public' && pub });
    act.toast(pub && c.visibility === 'public' ? `Kudo publié pour ${fn}` : `Kudo envoyé à ${fn}`);
    onClose();
  };
  return (
    <Modal title="Envoyer un kudo" sub="Un merci précis compte plus qu’un merci fréquent." onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Annuler</button><button className="btn primary" disabled={!txt.trim()} onClick={send}>Envoyer</button></>}>
      <div className="col" style={{ gap: 12 }}>
        <Field label="Pour"><select className="input" value={to} onChange={e => { setTo(e.target.value); setHelp(null); }} aria-label="Destinataire">{people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
        {c.values.length > 0 && <Field label="Valeur d’Orféo">
          <div className="chips" role="group" aria-label="Valeur">{c.values.map(v => <button key={v} type="button" className={'chip' + (value === v ? ' on' : '')} onClick={() => setValue(value === v ? '' : v)}>{v}</button>)}</div>
        </Field>}
        <Field label="Ton message">
          <textarea className="input" rows={4} value={txt} onChange={e => { setTxt(e.target.value); setHelp(null); }} placeholder={`Ce que ${fn} a fait, et ce que ça a changé…`} aria-label="Message" />
        </Field>
        {c.ai && <div className="kudo-ai">
          <button type="button" className="btn sm" disabled={!txt.trim()} onClick={() => setHelp(improveKudo(s, to, txt, value))}><span className="ai-chip">IA</span>Rendre mon message plus précis</button>
          {help && <div className={'kudo-tip' + (help.specific ? ' ok' : '')}>
            <p>{help.tip}</p>
            {!help.specific && <><p className="kudo-sug">{help.suggestion}</p><button type="button" className="btn sm" onClick={() => { setTxt(help.suggestion); setHelp(null); }}>Utiliser cette version</button></>}
          </div>}
        </div>}
        {c.visibility === 'public'
          ? <label className="check"><input type="checkbox" checked={pub} onChange={e => setPub(e.target.checked)} /><span>Publier dans le fil d’actualité (sinon, seuls {fn} et son manager le voient)</span></label>
          : <p className="faint">Les kudos sont privés chez Orféo : seuls {fn} et son manager le verront.</p>}
      </div>
    </Modal>
  );
}

/** Kudos reçus : liste simple, sans compteur affiché en public. */
export function KudosList({ who, max = 4 }: { who: string; max?: number }) {
  const { s } = useStore();
  const [all, setAll] = useState(false);
  const l = kudosTo(s, who);
  if (!l.length) return <p className="faint">Pas encore de kudo reçu.</p>;
  return (
    <>
      <ul className="kudo-l">{(all ? l : l.slice(0, max)).map(k => (
        <li key={k.id}>
          <Avatar name={nameOf(k.from)} hue={hueOf(k.from)} size="sm" />
          <div><div className="row" style={{ gap: 6, flexWrap: 'wrap' }}><b>{nameOf(k.from)}</b><span className="faint">{fmtDate(k.date, { short: true })}</span>{k.value && <span className="pill accent">◆ {k.value}</span>}{!k.pub && <span className="pill">Privé</span>}</div><p>{k.text}</p></div>
        </li>))}
      </ul>
      {l.length > max && <button className="link" onClick={() => setAll(!all)}>{all ? 'Voir moins' : `Voir les ${l.length} kudos`}</button>}
    </>
  );
}

export function BadgeShelf({ who, empty = true }: { who: string; empty?: boolean }) {
  const { s } = useStore();
  const l = badgesOf(s, who);
  if (!l.length) return empty ? <p className="faint">Aucun badge pour l’instant. Les badges prouvent une compétence : formation obligatoire validée, certification, accompagnement d’un nouvel arrivant.</p> : null;
  return <div className="badges">{l.map((b, i) => <BadgeChip key={b.def.id + i} b={b} />)}</div>;
}

function BadgeChip({ b }: { b: Earned }) {
  const { s } = useStore();
  const expired = !!b.until && b.until < s.today;
  return (
    <div className={'badge' + (expired ? ' off' : '')} title={b.def.desc}>
      <span className="badge-i" aria-hidden="true">{b.def.ico}</span>
      <span><b>{b.def.label}</b><small className="faint">{b.note ? b.note + ' · ' : ''}{expired ? `Expiré le ${fmtDate(b.until!, { short: true })}` : b.until ? `Valable jusqu’au ${fmtDate(b.until, { short: true })}` : `Obtenu le ${fmtDate(b.date, { short: true })}`}</small></span>
    </div>
  );
}

/** Portlet du dossier : badges et kudos reçus, envoi d'un kudo, attribution d'un badge par le manager ou les RH. */
export function RecognitionPortlet({ pid, mine, canGrant }: { pid: string; mine: boolean; canGrant: boolean }) {
  const { s } = useStore();
  const g = s.config.gamif;
  const [grant, setGrant] = useState(false);
  if (!g.kudos.on && !g.badges.on) return <p className="faint">La reconnaissance est désactivée chez Orféo.</p>;
  return (
    <div className="col" style={{ gap: 10 }}>
      {g.badges.on && <><div className="pf-sub">Badges de compétence</div><BadgeShelf who={pid} />
        {canGrant && <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => setGrant(true)}>Attribuer un badge</button>}</>}
      {g.kudos.on && <><div className="pf-sub">Kudos reçus</div><KudosList who={pid} />
        {!mine && <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => openKudo(pid)}>Envoyer un kudo à {firstName(nameOf(pid))}</button>}</>}
      {grant && <GrantModal pid={pid} onClose={() => setGrant(false)} />}
    </div>
  );
}

function GrantModal({ pid, onClose }: { pid: string; onClose: () => void }) {
  const { s, act } = useStore();
  const defs = s.config.gamif.badges.defs.filter(d => d.on && d.rule.kind === 'manual');
  const [id, setId] = useState(defs[0]?.id ?? '');
  const [note, setNote] = useState('');
  return (
    <Modal title={`Attribuer un badge à ${nameOf(pid)}`} sub="Seuls les badges manuels s’attribuent ici. Les autres viennent des formations validées." onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Annuler</button><button className="btn primary" disabled={!id} onClick={() => { act.grantBadge({ who: pid, badge: id, by: ROLE_PERSON[s.role], note: note.trim() || undefined }); act.toast('Badge ajouté au profil'); onClose(); }}>Attribuer</button></>}>
      <div className="col" style={{ gap: 12 }}>
        <Field label="Badge"><select className="input" value={id} onChange={e => setId(e.target.value)} aria-label="Badge">{defs.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}</select></Field>
        <p className="faint" style={{ margin: 0 }}>{defs.find(d => d.id === id)?.desc}</p>
        <Field label="Précision" hint="Par exemple le nom de la certification ou de la personne accompagnée."><input className="input" value={note} onChange={e => setNote(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

/** Kudos de l'année proposés au manager pendant l'évaluation, comme matière à feedback. */
export function KudosRecap({ pid }: { pid: string }) {
  const { s } = useStore();
  const c = s.config.gamif.kudos;
  const year = s.today.slice(0, 4);
  const l = kudosTo(s, pid).filter(k => k.date.startsWith(year));
  if (!c.on || !c.inReview || !l.length) return null;
  return (
    <section className="fd-sec kudo-recap" data-testid="kudos-recap">
      <h4><span className="ai-chip">IA</span> Kudos reçus en {year} <small className="faint">{l.length > 1 ? `${l.length} messages` : '1 message'}</small></h4>
      <p className="faint" style={{ margin: '0 0 8px' }}>Orla te les propose comme exemples concrets pour ton commentaire. Ils ne comptent pas dans la note.</p>
      <ul className="kudo-l">{l.slice(0, 3).map(k => <li key={k.id}><Avatar name={nameOf(k.from)} hue={hueOf(k.from)} size="sm" /><div><div className="row" style={{ gap: 6 }}><b>{nameOf(k.from)}</b><span className="faint">{fmtDate(k.date, { short: true })}</span>{k.value && <span className="pill accent">◆ {k.value}</span>}</div><p>{k.text}</p></div></li>)}</ul>
    </section>
  );
}

/** Rythme d'apprentissage hebdomadaire : personnel, en pause pendant les absences, désactivable par chacun. */
export function RhythmCard() {
  const { s, act } = useStore();
  const me = meOf(s);
  if (!s.config.gamif.rhythm.on) return null;
  const on = rhythmOn(s, me);
  if (!on) return (
    <section className="card rhythm off" data-testid="rhythm">
      <div className="card-h"><h3>Mon rythme d’apprentissage</h3><button className="btn sm" onClick={() => { act.setPrefs(me, { rhythm: true }); act.toast('Rythme d’apprentissage activé'); }}>Activer</button></div>
      <p className="faint">Désactivé. Une petite activité par semaine suffit pour garder le fil ; tu peux le réactiver quand tu veux.</p>
    </section>
  );
  const r = rhythmOf(s, me);
  const L: Record<string, string> = { ok: 'Semaine comptée', pause: 'En pause (absence)', miss: 'Pas d’activité', now: 'Semaine en cours', future: '' };
  return (
    <section className="card rhythm" data-testid="rhythm">
      <div className="card-h"><div><h3>Mon rythme d’apprentissage</h3><small className="faint">Visible par toi seulement. Ni ton manager ni les RH ne le voient.</small></div>
        <label className="check"><input type="checkbox" checked onChange={() => { act.setPrefs(me, { rhythm: false }); act.toast('Rythme d’apprentissage désactivé pour toi'); }} /><span>Activé</span></label></div>
      <div className="rhythm-b">
        <div className="rhythm-n"><b className="num">{r.streak}</b><span>{r.streak > 1 ? 'semaines d’affilée' : 'semaine d’affilée'}</span></div>
        <div className="rhythm-w" role="list" aria-label="Semaines">{r.weeks.map(w => <span key={w.monday} role="listitem" className={'rw ' + w.state} title={`${fmtDate(w.monday, { short: true })} : ${L[w.state]}`} />)}</div>
      </div>
      <p className="faint" style={{ margin: 0 }}>{r.thisWeek ? 'Cette semaine est déjà comptée. ' : 'Un module de 10 minutes suffit pour compter cette semaine. '}Une semaine de congés ou d’arrêt met le rythme en pause, sans le casser{r.paused ? ` (${r.paused} semaine${r.paused > 1 ? 's' : ''} en pause sur la période)` : ''}.</p>
      <div className="rhythm-k faint"><span><i className="rw ok" />Comptée</span><span><i className="rw pause" />En pause</span><span><i className="rw miss" />Sans activité</span><span><i className="rw now" />En cours</span></div>
    </section>
  );
}

/** Préférences de notification de la personne connectée (menu Réglages). */
export function NotifPrefs({ onClose }: { onClose: () => void }) {
  const { s, act } = useStore();
  const me = meOf(s);
  const c = s.config.gamif;
  const p = s.prefs[me] ?? {};
  const row = (k: 'nKudos' | 'nBadges' | 'nRhythm', label: string, adminOn: boolean) => adminOn && <label className="check"><input type="checkbox" checked={p[k] !== false} onChange={e => act.setPrefs(me, { [k]: e.target.checked })} /><span>{label}</span></label>;
  return (
    <Modal title="Mes notifications" sub={`Envoi ${sendWindow(s, me)}. En dehors, tout attend le prochain créneau.`} onClose={onClose} footer={<button className="btn primary" onClick={onClose}>Fermer</button>}>
      <div className="col" style={{ gap: 10 }} data-testid="notif-prefs">
        <h4 style={{ margin: 0 }}>Me prévenir quand</h4>
        {row('nKudos', 'Je reçois un kudo', c.kudos.on && c.notif.kudos)}
        {row('nBadges', 'J’obtiens un badge', c.badges.on && c.notif.badges)}
        {row('nRhythm', 'Ma semaine d’apprentissage n’est pas encore comptée (rappel le jeudi)', c.rhythm.on && c.notif.rhythm && rhythmOn(s, me))}
        <p className="faint" style={{ margin: 0 }}>Les actions à faire (validations, formulaires, formations obligatoires) restent toujours notifiées.</p>
        <h4 style={{ margin: '6px 0 0' }}>Canaux</h4>
        <label className="check"><input type="checkbox" checked disabled /><span>Dans Orla (cloche)</span></label>
        <label className="check"><input type="checkbox" checked={p.mail !== false} onChange={e => act.setPrefs(me, { mail: e.target.checked })} /><span>Par mail</span></label>
        <label className="check"><input type="checkbox" checked={p.push !== false} onChange={e => act.setPrefs(me, { push: e.target.checked })} /><span>Sur mobile</span></label>
        {c.rhythm.on && <label className="check"><input type="checkbox" checked={rhythmOn(s, me)} onChange={e => act.setPrefs(me, { rhythm: e.target.checked })} /><span>Suivre mon rythme d’apprentissage hebdomadaire</span></label>}
      </div>
    </Modal>
  );
}

// ---------- Administration ----------

export function GamifKudos() {
  const { s, act } = useStore();
  const c = s.config.gamif.kudos;
  const [nv, setNv] = useState('');
  const set = (patch: Partial<typeof c>) => act.setGamif({ kudos: { ...c, ...patch } });
  return (
    <div className="card col" data-testid="adm-kudos">
      <div className="card-h"><div><h3>Kudos</h3><p className="faint" style={{ margin: 0 }}>Remerciements entre collègues, rattachés aux valeurs d’Orféo. Pas de compteur public ni de classement : c’est la qualité du merci qui compte.</p></div></div>
      <label className="check"><input type="checkbox" checked={c.on} onChange={e => { set({ on: e.target.checked }); act.toast(e.target.checked ? 'Kudos activés' : 'Kudos désactivés'); }} /><span>Activer les kudos</span></label>
      {c.on && <>
        <h4>Valeurs de l’entreprise</h4>
        <div className="col" style={{ gap: 6 }}>{c.values.map((v, i) => (
          <div key={i} className="row" style={{ gap: 6 }}>
            <input className="input" style={{ flex: 1 }} value={v} aria-label="Valeur" onChange={e => set({ values: c.values.map((x, j) => j === i ? e.target.value : x) })} />
            <button className="btn ghost sm" aria-label="Retirer la valeur" onClick={() => set({ values: c.values.filter((_, j) => j !== i) })}>✕</button>
          </div>))}</div>
        <div className="row" style={{ gap: 6 }}>
          <input className="input" style={{ flex: 1 }} value={nv} onChange={e => setNv(e.target.value)} placeholder="Nouvelle valeur, par exemple « Apprendre vite »" />
          <button className="btn sm" disabled={!nv.trim()} onClick={() => { set({ values: [...c.values, nv.trim()] }); setNv(''); }}>Ajouter</button>
        </div>
        <Field label="Visibilité">
          <div className="seg" role="group" aria-label="Visibilité"><button className={c.visibility === 'public' ? 'on' : ''} onClick={() => set({ visibility: 'public' })}>L’auteur choisit (fil ou privé)</button><button className={c.visibility === 'prive' ? 'on' : ''} onClick={() => set({ visibility: 'prive' })}>Toujours privé</button></div>
        </Field>
        <label className="check"><input type="checkbox" checked={c.ai} onChange={e => set({ ai: e.target.checked })} /><span>Orla aide à rendre le message précis</span></label>
        <label className="check"><input type="checkbox" checked={c.inReview} onChange={e => set({ inReview: e.target.checked })} /><span>Proposer au manager les kudos reçus pendant l’évaluation annuelle (exemples pour le commentaire, sans effet sur la note)</span></label>
        <label className="check"><input type="checkbox" checked={c.nudge} onChange={e => set({ nudge: e.target.checked })} /><span>Signaler en privé au manager un membre de l’équipe sans retour positif depuis</span></label>
        {c.nudge && <span className="row" style={{ gap: 8, marginLeft: 26 }}><input className="input num" style={{ width: 90 }} type="number" min={30} max={365} value={c.nudgeDays} onChange={e => set({ nudgeDays: Math.max(30, Math.min(365, Number(e.target.value) || 90)) })} aria-label="Jours sans kudo" /><span>jours</span></span>}
      </>}
    </div>
  );
}

const RULE_L = (d: BadgeDef, s: ReturnType<typeof useStore>['s']) => d.rule.kind === 'course' ? `Formation terminée : ${s.learning.courses.find(c => c.id === (d.rule as { course: string }).course)?.title ?? ''}` : d.rule.kind === 'onboarding' ? 'Module sécurité de l’arrivée validé' : 'Attribué par le manager ou les RH';

export function GamifBadges() {
  const { s, act } = useStore();
  const c = s.config.gamif.badges;
  const [nl, setNl] = useState('');
  const [nc, setNc] = useState('');
  const set = (patch: Partial<typeof c>) => act.setGamif({ badges: { ...c, ...patch } });
  const upd = (id: string, patch: Partial<BadgeDef>) => set({ defs: c.defs.map(d => d.id === id ? { ...d, ...patch } : d) });
  return (
    <div className="card col" data-testid="adm-badges">
      <div className="card-h"><div><h3>Badges de compétence</h3><p className="faint" style={{ margin: 0 }}>Un badge prouve une compétence : il apparaît sur le profil et sert à la mobilité interne et à la talent review. Pas de badge de participation.</p></div></div>
      <label className="check"><input type="checkbox" checked={c.on} onChange={e => { set({ on: e.target.checked }); act.toast(e.target.checked ? 'Badges activés' : 'Badges désactivés'); }} /><span>Activer les badges</span></label>
      {c.on && <>
        <table className="t"><thead><tr><th>Badge</th><th>Obtenu quand</th><th>Validité</th><th>Actif</th></tr></thead>
          <tbody>{c.defs.map(d => <tr key={d.id}>
            <td><span className="badge-i sm" aria-hidden="true">{d.ico}</span> {d.label}</td>
            <td className="faint">{RULE_L(d, s)}</td>
            <td><select className="input" value={d.expires ?? 0} onChange={e => upd(d.id, { expires: Number(e.target.value) || undefined })} aria-label={`Validité ${d.label}`}><option value={0}>Permanente</option><option value={12}>12 mois</option><option value={24}>24 mois</option><option value={36}>36 mois</option></select></td>
            <td><input type="checkbox" checked={d.on} onChange={e => upd(d.id, { on: e.target.checked })} aria-label={`Activer ${d.label}`} /></td>
          </tr>)}</tbody></table>
        <h4>Nouveau badge</h4>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <input className="input" style={{ flex: 1, minWidth: 180 }} value={nl} onChange={e => setNl(e.target.value)} placeholder="Nom du badge" aria-label="Nom du badge" />
          <select className="input" style={{ width: 'auto' }} value={nc} onChange={e => setNc(e.target.value)} aria-label="Condition"><option value="">Attribué à la main</option>{s.learning.courses.filter(x => x.status === 'publie').map(x => <option key={x.id} value={x.id}>{`Formation : ${x.title}`}</option>)}</select>
          <button className="btn sm" disabled={!nl.trim()} onClick={() => { set({ defs: [...c.defs, { id: 'b-' + Date.now(), label: nl.trim(), ico: '✦', desc: nc ? 'Formation terminée.' : 'Attribué par le manager ou les RH.', rule: nc ? { kind: 'course', course: nc } : { kind: 'manual' }, on: true }] }); setNl(''); setNc(''); act.toast('Badge créé'); }}>Créer</button>
        </div>
      </>}
    </div>
  );
}

export function GamifRhythm() {
  const { s, act } = useStore();
  const c = s.config.gamif.rhythm;
  const set = (patch: Partial<typeof c>) => act.setGamif({ rhythm: { ...c, ...patch } });
  return (
    <div className="card col" data-testid="adm-rhythm">
      <div className="card-h"><div><h3>Rythme d’apprentissage hebdomadaire</h3><p className="faint" style={{ margin: 0 }}>Une activité par semaine suffit (un module, une classe, un quiz). Les semaines d’absence mettent le rythme en pause sans le casser. Personnel : le manager et les RH ne le voient pas.</p></div></div>
      <label className="check"><input type="checkbox" checked={c.on} onChange={e => { set({ on: e.target.checked }); act.toast(e.target.checked ? 'Rythme d’apprentissage proposé' : 'Rythme d’apprentissage retiré'); }} /><span>Proposer le rythme d’apprentissage aux collaborateurs</span></label>
      {c.on && <label className="check"><input type="checkbox" checked={c.defaultOn} onChange={e => set({ defaultOn: e.target.checked })} /><span>Activé par défaut pour chaque collaborateur (chacun peut le couper pour lui)</span></label>}
    </div>
  );
}

export function GamifNotifs() {
  const { s, act } = useStore();
  const c = s.config.gamif.notif;
  const set = (patch: Partial<typeof c>) => act.setGamif({ notif: { ...c, ...patch } });
  const hrs = Array.from({ length: 24 }, (_, i) => i);
  return (
    <div className="card col" data-testid="adm-notif">
      <h3>Plage d’envoi et reconnaissance</h3>
      <p className="faint" style={{ margin: 0 }}>Aucune notification en dehors de cette plage, par pays. Ce qui arrive en dehors attend le créneau suivant (droit à la déconnexion).</p>
      {(['FR', 'UK'] as const).map(k => <div key={k} className="row" style={{ gap: 8 }}>
        <b style={{ width: 110 }}>{k === 'FR' ? 'France' : 'Royaume-Uni'}</b>
        <select className="input" style={{ width: 'auto' }} value={c.hours[k].from} onChange={e => set({ hours: { ...c.hours, [k]: { ...c.hours[k], from: Number(e.target.value) } } })} aria-label={`Début ${k}`}>{hrs.map(h => <option key={h} value={h}>{h} h</option>)}</select>
        <span>à</span>
        <select className="input" style={{ width: 'auto' }} value={c.hours[k].to} onChange={e => set({ hours: { ...c.hours, [k]: { ...c.hours[k], to: Number(e.target.value) } } })} aria-label={`Fin ${k}`}>{hrs.map(h => <option key={h} value={h}>{h} h</option>)}</select>
      </div>)}
      <label className="check"><input type="checkbox" checked={c.weekend} onChange={e => set({ weekend: e.target.checked })} /><span>Envoyer aussi le week-end</span></label>
      <h4>Notifications de reconnaissance</h4>
      <label className="check"><input type="checkbox" checked={c.kudos} onChange={e => set({ kudos: e.target.checked })} /><span>Kudo reçu</span></label>
      <label className="check"><input type="checkbox" checked={c.badges} onChange={e => set({ badges: e.target.checked })} /><span>Badge obtenu</span></label>
      <label className="check"><input type="checkbox" checked={c.rhythm} onChange={e => set({ rhythm: e.target.checked })} /><span>Rappel du jeudi si la semaine d’apprentissage n’est pas comptée</span></label>
      <p className="faint" style={{ margin: 0 }}>Chaque collaborateur peut couper ces notifications pour lui dans ses réglages. Les actions à faire restent toujours notifiées.</p>
    </div>
  );
}
