// Absences : mes compteurs, mon calendrier et mes demandes ; vue équipe du manager ; vue périmètre des RH.
import React, { useMemo, useState } from 'react';
import { useStore, ROLE_PERSON } from '../store';
import { Avatar, Modal, Field } from '../ui';
import { addDays, fmtDate, weekday } from '../util';
import { orgPeople } from '../OrgChart';
import { Mini, reportsOf } from '../team';
import { meOf, workdays, isWorkday } from '../selfservice';
import { entriesOf, dayInfo, typesFor, typeByLabel, STATUS_L, AbsEntry, DayKind, ttType, ttOverCap } from '../absences';
import { CAT_L, VALID_L, AbsType, AbsFile } from '../catalog';
import { LANG, t as tl } from '../i18n';

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const J_FR = ['L', 'M', 'M', 'J', 'V', 'S', 'D'], J_EN = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`;
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'], DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const andL = (l: string[]) => l.length <= 1 ? l.join('') : `${l.slice(0, -1).join(', ')} ${LANG === 'en' ? 'and' : 'et'} ${l[l.length - 1]}`;
/** Noms des jours d'une liste de dates, dans la langue de l'interface. */
export const dayNames = (ds: string[]) => andL(ds.map(d => (LANG === 'en' ? DAYS_EN : JOURS)[weekday(d)]));
const kb = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace('.', LANG === 'en' ? '.' : ',')} ${LANG === 'en' ? 'MB' : 'Mo'}` : `${Math.max(1, Math.round(n / 1000))} ${LANG === 'en' ? 'KB' : 'Ko'}`);

/** Trombone : choisir une photo ou un PDF (appareil photo sur mobile), 5 Mo maximum. */
export function AttachIcon({ onFile, label = 'Joindre un fichier', text }: { onFile: (f: AbsFile) => void; label?: string; text?: string }) {
  const { act } = useStore();
  return (
    <label className={'att-ico' + (text ? ' txt' : '')} title={label} aria-label={label}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M21 11.5 12.6 19.9a5.5 5.5 0 0 1-7.8-7.8l8.5-8.5a3.7 3.7 0 0 1 5.2 5.2l-8.5 8.5a1.8 1.8 0 0 1-2.6-2.6l7.8-7.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      {text && <span>{text}</span>}
      <input type="file" accept="image/*,application/pdf" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; if (f.size > 5e6) { act.toast('Fichier trop lourd : 5 Mo maximum'); return; } onFile({ name: f.name, size: f.size }); }} />
    </label>
  );
}
/** Pièce jointe déposée : nom, taille et croix pour la retirer. */
export const AttachChip = ({ file, onRemove }: { file: AbsFile; onRemove?: () => void }) => (
  <span className="att-chip"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M21 11.5 12.6 19.9a5.5 5.5 0 0 1-7.8-7.8l8.5-8.5a3.7 3.7 0 0 1 5.2 5.2l-8.5 8.5a1.8 1.8 0 0 1-2.6-2.6l7.8-7.8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg><span className="att-n" data-noi18n>{file.name}</span><small className="faint" data-noi18n>{kb(file.size)}</small>{onRemove && <button type="button" className="att-x" onClick={onRemove} aria-label="Retirer la pièce jointe">✕</button>}</span>
);
const period = (e: { from: string; to: string; half?: string }) => (e.from === e.to ? `${fmtDate(e.from, { day: true })}${e.half ? (e.half === 'am' ? ', matin' : ', après-midi') : ''}` : `du ${fmtDate(e.from, { short: true })} au ${fmtDate(e.to, { short: true })}`);

export function AbsencesPage() {
  const { s, act } = useStore();
  const mgr = s.role === 'manager';
  const hr = s.role === 'hrbp' || s.role === 'drh';
  const tabs: [string, string][] = [['moi', 'Mes absences'], ...(mgr ? [['equipe', 'Mon équipe'] as [string, string]] : []), ...(hr ? [['perimetre', 'Mon périmètre'] as [string, string]] : [])];
  const tab = tabs.some(t => t[0] === s.pageArg) ? s.pageArg! : 'moi';
  return (
    <>
      <div className="page-h"><div><div className="eyebrow">Absences</div><h1>{tab === 'moi' ? 'Mes absences' : tab === 'equipe' ? 'Absences de l’équipe' : 'Absences du périmètre'}</h1>
        <p className="muted">{tab === 'moi' ? 'Tes compteurs, ton calendrier et tes demandes. Tu peux aussi dire à Orla « pose-moi vendredi en télétravail ».' : 'Qui est absent, qui est en télétravail, et les demandes à traiter.'}</p></div></div>
      {tabs.length > 1 && <div className="tabs" role="tablist">{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={'tab' + (tab === k ? ' active' : '')} onClick={() => act.go('absences', k)}>{l}</button>)}</div>}
      {tab === 'moi' && <MyAbsences />}
      {tab === 'equipe' && <TeamAbsences people={reportsOf(ROLE_PERSON[s.role], false).filter(p => !p.hireDate || p.hireDate <= s.today)} validate />}
      {tab === 'perimetre' && <TeamAbsences people={orgPeople(s).filter(p => (s.role === 'drh' || ['Produit', 'Tech'].includes(p.dept)) && (!p.hireDate || p.hireDate <= s.today) && !(p.exitDate && p.exitDate < s.today))} />}
    </>
  );
}

// ---------- Collaborateur ----------

function MyAbsences() {
  const { s, act } = useStore();
  const m = meOf(s);
  const [ask, setAsk] = useState<null | { from?: string; to?: string; type?: string }>(null);
  const [pick, setPick] = useState<string | null>(null);
  const mine = entriesOf(s, m.person.id);
  const types = typesFor(s, m.person);
  const counters = types.filter(t => t.cat === 'compteur');
  const weekStart = addDays(s.today, -((weekday(s.today) + 6) % 7));
  const ttWeek = Array.from({ length: 5 }, (_, i) => addDays(weekStart, i)).filter(d => dayInfo(s, m.person, d, mine).k === 'tt').length;
  const ttMax = ttType(s, m.person)?.maxPerWeek;
  const onDay = (d: string) => {
    if (!isWorkday(d)) return;
    if (!pick) { setPick(d); act.toast('Touche un second jour pour une période, ou le même jour'); return; }
    const [a, b] = pick <= d ? [pick, d] : [d, pick];
    setPick(null); setAsk({ from: a, to: b });
  };
  const cancel = (e: AbsEntry) => { act.setLeave(e.id, 'annulee'); act.toast('Demande annulée, ton manager est prévenu'); };
  return (
    <>
      <div className="abs-top">
        {counters.map(t => {
          const c = t.id === 'rtt' ? m.rtt : m.cp;
          return (
            <div key={t.id} className="card abs-k">
              <div className="leave-n num">{c.left}<small>j</small></div>
              <div><b>{t.label}</b><div className="progress"><i style={{ width: `${Math.min(100, (c.taken / Math.max(1, c.acq)) * 100)}%` }} /></div><div className="faint">{c.taken} pris sur {c.acq}{t.note && <> · <span>{t.note}</span></>}</div></div>
            </div>
          );
        })}
        <div className="card abs-k"><div className="leave-n num">{ttWeek}{ttMax ? <small>/{ttMax}</small> : null}</div><div><b>Télétravail cette semaine</b><div className="faint">{ttMax ? `Au plus ${ttMax} j par semaine` : 'Sans limite par semaine'}</div><div className="faint">Déclaratif, ton manager est informé</div></div></div>
        <button className="btn primary abs-cta" onClick={() => setAsk({})} disabled={m.pre}>＋ Poser une absence</button>
      </div>
      {m.pre && <p className="callout"><span className="ico">◷</span><span>Tes compteurs s’ouvrent à ton arrivée le {fmtDate(m.start)}.</span></p>}

      <div className="abs-grid">
        <section className="card">
          <MonthCal who={m.person} list={mine} pick={pick} onDay={onDay} />
        </section>
        <div className="col" style={{ gap: 16 }}>
          <section className="card">
            <div className="card-h"><h3>Mes demandes</h3><span className="faint">{mine.filter(e => e.status === 'en_attente').length} en attente</span></div>
            {!mine.length && <p className="faint">Aucune demande pour l’instant.</p>}
            <ul className="abs-list">{mine.slice(0, 8).map(e => {
              const t = typeByLabel(s, e.type); const info = t?.validation === 'info';
              return (
                <li key={e.id}>
                  <span className={'abs-dot ' + (t?.cat ?? 'evenement')} aria-hidden="true" />
                  <span><b>{e.type}</b><small className="faint">{period(e)} · {plural(e.days, 'jour')}</small>
                    {e.file ? <AttachChip file={e.file} /> : t && t.attach !== 'non' && e.src === 'mine' && e.status !== 'annulee' && e.status !== 'refusee' && <span className="row" style={{ gap: 4 }}><AttachIcon text="Ajouter la pièce jointe" onFile={f => { act.attachLeave(e.id, f); act.toast('Pièce jointe ajoutée à ta demande'); }} />{t.attach === 'oblig' && <small className="pill warn">Manquante</small>}</span>}</span>
                  <span className="row" style={{ gap: 6 }}><span className={'pill ' + STATUS_L[e.status][1]}>{info && e.status === 'validee' ? 'Déclarée' : STATUS_L[e.status][0]}</span>
                    {e.src === 'mine' && e.status !== 'annulee' && e.status !== 'refusee' && e.from > s.today && <button className="btn ghost sm" onClick={() => cancel(e)}>Annuler</button>}</span>
                </li>
              );
            })}</ul>
          </section>
          {s.config.simple6?.absenceQuick ? <QuickPick types={types} onPick={type => setAsk(type ? { type } : {})} /> : <>
          <section className="card">
            <div className="card-h"><h3>Absences sans compteur</h3><span className="faint">À l’événement</span></div>
            <ul className="abs-types">{types.filter(t => t.cat !== 'compteur').map(t => (
              <li key={t.id}><button className="link" onClick={() => setAsk({ type: t.label })}>{t.label}</button><small className="faint">{t.perEvent ? plural(t.perEvent, 'jour') + (t.cat === 'evenement' ? ' par événement' : '') : t.cat === 'teletravail' ? 'Selon la charte' : 'Selon la situation'}{t.attach === 'oblig' ? ', pièce jointe obligatoire' : t.attach === 'option' ? ', pièce jointe possible' : ''} · {t.validation === 'info' ? 'sans validation' : VALID_L[t.validation].toLowerCase()}</small></li>
            ))}</ul>
          </section>
          </>}
        </div>
      </div>
      {ask && <AbsenceRequest me={m.person} init={ask} onClose={() => setAsk(null)} />}
    </>
  );
}

/** Choix rapide : les 4 types les plus utilisés par la personne, le reste dans « Autre… » avec ses règles (simplification du 6 déc.). */
function QuickPick({ types, onPick }: { types: AbsType[]; onPick: (type?: string) => void }) {
  const { s } = useStore();
  const m = meOf(s);
  const [other, setOther] = useState(false);
  const used = entriesOf(s, m.person.id).reduce<Record<string, number>>((a, e) => { a[e.type] = (a[e.type] ?? 0) + 1; return a; }, {});
  const order = ['compteur', 'teletravail'];
  const top = [...types].sort((a, b) => (used[b.label] ?? 0) - (used[a.label] ?? 0) || (order.indexOf(a.cat) < 0 ? 9 : order.indexOf(a.cat)) - (order.indexOf(b.cat) < 0 ? 9 : order.indexOf(b.cat))).slice(0, 4);
  const rest = types.filter(t => !top.includes(t));
  return (
    <section className="card abs-quick" data-testid="abs-quick">
      <div className="card-h"><h3>Poser</h3><span className="faint">ou dis-le à Orla</span></div>
      <div className="chips">{top.map(t => <button key={t.id} className="chip" onClick={() => onPick(t.label)}>{t.label}</button>)}<button className={'chip' + (other ? ' on' : '')} onClick={() => setOther(!other)} data-testid="abs-other">Autre…</button></div>
      {other && <ul className="abs-types">{rest.map(t => (
        <li key={t.id}><button className="link" onClick={() => onPick(t.label)}>{t.label}</button><small className="faint">{t.perEvent ? plural(t.perEvent, 'jour') + (t.cat === 'evenement' ? ' par événement' : '') : t.cat === 'teletravail' ? 'Selon la charte' : t.cat === 'compteur' ? 'Décompté du solde' : 'Selon la situation'}</small></li>
      ))}</ul>}
      <small className="faint">Par exemple : « J’ai déménagé jeudi ».</small>
    </section>
  );
}

/** Libellé court pour les cases du calendrier. */
const SHORT: Record<string, string> = { 'Congés payés': 'CP', 'RTT': 'RTT', 'Arrêt maladie': 'Maladie', 'Enfant malade': 'Enfant', 'Congé déménagement': 'Déménag.', 'Mariage ou PACS': 'Mariage', 'Naissance ou adoption': 'Naissance', 'Décès d’un proche': 'Décès', 'Congé sans solde': 'Sans solde', 'Annual leave': 'Leave', 'Moving day': 'Move', 'Compassionate leave': 'Compass.', 'Sickness absence': 'Sick', 'Formation': 'Form.' };
export const shortAbs = (l: string) => SHORT[l] ?? (l.length > 8 ? l.split(' ')[0].slice(0, 7) + '.' : l);

/** Calendrier du mois : absences, télétravail, jours fériés ; on pose une absence en touchant les jours. */
function MonthCal({ who, list, pick, onDay }: { who: Mini; list: AbsEntry[]; pick: string | null; onDay: (d: string) => void }) {
  const { s } = useStore();
  const [off, setOff] = useState(0);
  const base = new Date(s.today + 'T12:00:00Z'); base.setUTCDate(1); base.setUTCMonth(base.getUTCMonth() + off);
  const y = base.getUTCFullYear(), mo = base.getUTCMonth();
  const first = `${y}-${String(mo + 1).padStart(2, '0')}-01`;
  const lead = (weekday(first) + 6) % 7;
  const nDays = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: nDays }, (_, i) => addDays(first, i))];
  return (
    <>
      <div className="card-h"><h3>Mon calendrier</h3>
        <span className="row" style={{ gap: 6 }}><button className="btn ghost sm" onClick={() => setOff(off - 1)} aria-label="Mois précédent">‹</button><b className="abs-month" data-noi18n>{LANG === 'en' ? `${MONTHS_EN[mo]} ${y}` : `${MOIS[mo]} ${y}`}</b><button className="btn ghost sm" onClick={() => setOff(off + 1)} aria-label="Mois suivant">›</button></span></div>
      <div className="abs-cal" role="grid">
        {(LANG === 'en' ? J_EN : J_FR).map((d, i) => <span key={i} className="abs-wd" aria-hidden="true" data-noi18n>{d}</span>)}
        {cells.map((d, i) => {
          if (!d) return <span key={'x' + i} />;
          const inf = dayInfo(s, who, d, list);
          return (
            <button key={d} className={'abs-d ' + inf.k + (d === s.today ? ' today' : '') + (pick === d ? ' pick' : '') + (inf.half ? ' half' : '')} onClick={() => onDay(d)} title={inf.label ?? (inf.k === 'we' ? 'Week-end' : 'Poser une absence')} disabled={inf.k === 'we'}>
              <span className="num">{Number(d.slice(8))}</span>{inf.label && inf.k !== 'we' && <small>{inf.k === 'tt' ? 'TT' : inf.k === 'ferie' ? 'Férié' : shortAbs(inf.label)}</small>}
            </button>
          );
        })}
      </div>
      <Legend />
    </>
  );
}

const Legend = () => (
  <div className="legend"><span><span className="sw" style={{ background: 'var(--signal)' }} />Absence validée</span><span><span className="sw pend" />En attente</span><span><span className="sw" style={{ background: 'var(--info-soft)', borderColor: 'var(--info)' }} />Télétravail</span><span><span className="sw" style={{ background: 'var(--line-strong)' }} />Férié</span></div>
);

/** Fenêtre de demande d'absence : type, dates, demi-journée, décompte et circuit de validation. */
export function AbsenceRequest({ me, init = {}, onClose }: { me: Mini; init?: { from?: string; to?: string; type?: string }; onClose: () => void }) {
  const { s, act } = useStore();
  const m = meOf(s);
  const types = typesFor(s, me);
  const d0 = init.from ?? (isWorkday(addDays(s.today, 1)) ? addDays(s.today, 1) : addDays(s.today, 3));
  const [type, setType] = useState(init.type ?? types[0].label);
  const [from, setFrom] = useState(d0);
  const [to, setTo] = useState(init.to ?? d0);
  const [half, setHalf] = useState<'' | 'am' | 'pm'>('');
  const [comment, setComment] = useState('');
  const [file, setFile] = useState<AbsFile | undefined>();
  const t: AbsType = types.find(x => x.label === type) ?? types[0];
  const a = from <= to ? from : to, b = from <= to ? to : from;
  const n = half && a === b ? 0.5 : workdays(a, b);
  const bal = t.cat === 'compteur' ? (t.id === 'rtt' ? m.rtt.left : m.cp.left) : null;
  const over = bal !== null && n > bal;
  const mgr = orgPeople(s).find(p => p.id === me.managerId);
  const team = reportsOf(me.managerId ?? '', false).filter(p => p.id !== me.id);
  const cap = t.cat === 'teletravail' && n ? ttOverCap(s, me, a, b, half && a === b ? half : undefined) : null;
  const needFile = t.attach === 'oblig' && !file;
  const overlap = team.filter(p => { for (let d = a; d <= b; d = addDays(d, 1)) { const k = dayInfo(s, p, d).k; if (k === 'abs' || k === 'pending') return true; } return false; });
  const send = () => {
    const info = t.validation === 'info';
    act.addLeave({ who: me.id, type: t.label, from: a, to: b, days: n, status: info ? 'validee' : 'en_attente', half: half && a === b ? half : undefined, comment: comment || undefined, file: t.attach !== 'non' ? file : undefined });
    act.toast(info ? `${t.label} déclaré, ${mgr?.name.split(' ')[0] ?? 'ton manager'} est informé` : t.validation === 'manager_rh' ? `Demande envoyée à ${mgr?.name ?? 'ton manager'}, puis aux RH` : `Demande envoyée à ${mgr?.name ?? 'ton manager'}`);
    onClose();
  };
  const groups = (['compteur', 'teletravail', 'evenement', 'maladie'] as const).map(c => [c, types.filter(x => x.cat === c)] as const).filter(g => g[1].length);
  return (
    <Modal title="Poser une absence" sub="Ou dis simplement à Orla « pose-moi la semaine du 21 décembre »." onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Annuler</button><button className="btn primary" disabled={!n || over || !!cap || needFile} onClick={send} title={needFile ? 'Ajoute la pièce jointe pour envoyer' : undefined}>{t.validation === 'info' ? 'Déclarer' : 'Envoyer la demande'}</button></>}>
      <Field label="Type d’absence"><select className="input" value={type} onChange={e => setType(e.target.value)}>{groups.map(([c, l]) => <optgroup key={c} label={CAT_L[c]}>{l.map(x => <option key={x.id} value={x.label}>{x.label}</option>)}</optgroup>)}</select></Field>
      <div className="grid2">
        <Field label="Du"><input className="input" type="date" value={from} onChange={e => { setFrom(e.target.value); if (e.target.value > to) setTo(e.target.value); }} /></Field>
        <Field label="Au"><input className="input" type="date" value={to} onChange={e => setTo(e.target.value)} /></Field>
      </div>
      {t.half && a === b && <div className="seg" role="group" aria-label="Durée">{([['', 'Journée'], ['am', 'Matin'], ['pm', 'Après-midi']] as const).map(([k, l]) => <button key={k} className={half === k ? 'on' : ''} onClick={() => setHalf(k)}>{l}</button>)}</div>}
      <Field label="Commentaire (facultatif)">
        <div className={'att-row' + (t.attach !== 'non' ? ' on' : '')}>
          <input className="input" value={comment} onChange={e => setComment(e.target.value)} placeholder={t.cat === 'evenement' ? 'Ex. date de l’événement' : 'Un mot pour ton manager'} />
          {t.attach !== 'non' && <AttachIcon label={t.cat === 'maladie' ? 'Joindre l’arrêt de travail' : 'Joindre un justificatif'} onFile={setFile} />}
        </div>
      </Field>
      {t.attach !== 'non' && (file ? <AttachChip file={file} onRemove={() => setFile(undefined)} />
        : <p className={'att-hint' + (t.attach === 'oblig' ? ' req' : '')}>{t.attach === 'oblig' ? (t.cat === 'maladie' ? 'Pièce jointe obligatoire : ajoute ton arrêt de travail avec le trombone, en photo ou en PDF.' : 'Pièce jointe obligatoire : ajoute ton justificatif avec le trombone, en photo ou en PDF.') : 'Pièce jointe facultative : tu peux ajouter un justificatif avec le trombone, maintenant ou plus tard.'}</p>)}
      <div className={'callout' + (over || cap ? ' warn' : '')}><span className="ico">◷</span><div>
        {cap && <div><b>{LANG === 'en' ? `Remote work is capped at ${cap.max} days a week. The week of ${tl(fmtDate(cap.week, { short: true }))} would have ${String(cap.count).replace('.', '.')}: ${dayNames(cap.days)}.` : `Le télétravail est limité à ${cap.max} jours par semaine. La semaine du ${fmtDate(cap.week, { short: true })} en compterait ${String(cap.count).replace('.', ',')} : ${dayNames(cap.days)}.`}</b> <span>{LANG === 'en' ? 'Pick another week, or ask your manager for an exception.' : 'Choisis une autre semaine, ou demande une exception à ton manager.'}</span></div>}
        <div>{n ? `${n === 0.5 ? 'Une demi-journée' : plural(n, 'jour') + ' ouvré' + (n > 1 ? 's' : '')} décompté${n > 1 ? 's' : ''}` : 'Aucun jour ouvré sur cette période'}{bal !== null ? `. Solde après : ${bal - n} j${over ? ', insuffisant' : ''}` : t.perEvent ? `. Droit : ${plural(t.perEvent, 'jour')} par événement` : ''}.</div>
        <div className="faint">{t.validation === 'info' ? `Pas de validation : ${mgr?.name ?? 'ton manager'} est simplement informé.` : t.validation === 'manager_rh' ? `Validation par ${mgr?.name ?? 'ton manager'}, puis par les RH.` : `Validation par ${mgr?.name ?? 'ton manager'}.`}{t.cat === 'maladie' && t.attach !== 'non' ? ' La pièce jointe est visible par les RH uniquement.' : ''}</div>
        {overlap.length > 0 && t.cat !== 'teletravail' && <div className="faint">{overlap.map(p => p.name.split(' ')[0]).join(', ')} {overlap.length > 1 ? 'sont' : 'est'} déjà absent{overlap.length > 1 ? 's' : ''} sur une partie de la période.</div>}
      </div></div>
    </Modal>
  );
}

// ---------- Manager et RH ----------

function TeamAbsences({ people, validate }: { people: Mini[]; validate?: boolean }) {
  const { s, act } = useStore();
  const [weeks, setWeeks] = useState(0);
  const all = useMemo(() => entriesOf(s), [s.mine.leaves, s.decided]);
  const ids = new Set(people.map(p => p.id));
  const today = people.map(p => ({ p, i: dayInfo(s, p, s.today, all.filter(e => e.who === p.id)) }));
  const off = today.filter(x => x.i.k === 'abs');
  const tt = today.filter(x => x.i.k === 'tt');
  const pending = all.filter(e => ids.has(e.who) && e.status === 'en_attente');
  const start = addDays(s.today, -((weekday(s.today) + 6) % 7) + weeks * 7);
  const days = Array.from({ length: 35 }, (_, i) => addDays(start, i)).filter(d => weekday(d) !== 0 && weekday(d) !== 6);
  const P = (id: string) => people.find(p => p.id === id)!;
  const decide = (e: AbsEntry, ok: boolean) => {
    if (e.src === 'req') act.decideReq([e.id], ok ? 'ok' : 'ko'); else act.setLeave(e.id, ok ? 'validee' : 'refusee');
    act.toast(ok ? `Absence de ${P(e.who).name.split(' ')[0]} validée, son calendrier est à jour` : `Demande refusée, ${P(e.who).name.split(' ')[0]} est prévenu${/e$|a$/.test(P(e.who).name.split(' ')[0]) ? 'e' : ''}`);
  };
  return (
    <>
      <div className="abs-today">
        <section className="card"><div className="card-h"><h3>Absents aujourd’hui</h3><span className="pill">{off.length}</span></div>
          {!off.length ? <p className="faint">Tout le monde est là.</p> : <ul className="abs-who">{off.map(({ p, i }) => <li key={p.id}><Avatar name={p.name} hue={p.hue} size="sm" /><span><b>{p.name}</b><small className="faint">{i.label}</small></span></li>)}</ul>}</section>
        <section className="card"><div className="card-h"><h3>En télétravail</h3><span className="pill info">{tt.length}</span></div>
          {!tt.length ? <p className="faint">Personne aujourd’hui.</p> : <div className="abs-faces">{tt.map(({ p }) => <span key={p.id} title={p.name}><Avatar name={p.name} hue={p.hue} size="sm" /></span>)}</div>}
          <p className="faint" style={{ marginTop: 8 }}>{people.length - off.length - tt.length} au bureau sur {people.length}.</p></section>
        {validate && <section className="card"><div className="card-h"><h3>À valider</h3><span className="todo-n">{pending.length}</span></div>
          {!pending.length ? <p className="faint">Aucune demande en attente.</p> : <ul className="abs-list">{pending.map(e => (
            <li key={e.id}><Avatar name={P(e.who).name} hue={P(e.who).hue} size="sm" />
              <span><b>{P(e.who).name.split(' ')[0]} · {e.type}</b><small className="faint">{period(e)} · {plural(e.days, 'jour')}{e.comment && <> · <span>{e.comment}</span></>}</small>{e.file && <AttachChip file={e.file} />}</span>
              <span className="row" style={{ gap: 6 }}><button className="btn sm primary" onClick={() => decide(e, true)} aria-label={`Valider l’absence de ${P(e.who).name}`}>✓</button><button className="btn sm danger" onClick={() => decide(e, false)} aria-label={`Refuser l’absence de ${P(e.who).name}`}>✕</button></span></li>
          ))}</ul>}</section>}
      </div>
      <section className="card">
        <div className="card-h"><h3>Calendrier {validate ? 'de l’équipe' : 'du périmètre'}</h3>
          <span className="row" style={{ gap: 6 }}><button className="btn ghost sm" onClick={() => setWeeks(weeks - 5)} aria-label="Semaines précédentes">‹</button><span className="faint">5 semaines</span><button className="btn ghost sm" onClick={() => setWeeks(weeks + 5)} aria-label="Semaines suivantes">›</button></span></div>
        <div className="plan scroll-x">
          <table className="plan-t">
            <thead><tr><th></th>{days.map(d => <th key={d} className={d === s.today ? 'today' : ''}>{(LANG === 'en' ? J_EN : J_FR)[(weekday(d) + 6) % 7]}<small>{d.slice(8)}</small></th>)}</tr></thead>
            <tbody>{people.map(p => { const l = all.filter(e => e.who === p.id); return (
              <tr key={p.id}><th><button className="link" onClick={() => act.go('profil', p.id)}>{p.name.split(' ')[0]} {p.name.split(' ')[1]?.[0]}.</button></th>{days.map(d => { const i = dayInfo(s, p, d, l); const k: DayKind = i.k; return <td key={d} className={'pc ' + (k === 'abs' ? 'ok' : k)} title={`${p.name}, ${tl(fmtDate(d, { short: true }))}${LANG === 'en' ? ':' : ' :'} ${tl(i.label ?? 'présent')}`} />; })}</tr>
            ); })}</tbody>
          </table>
        </div>
        <Legend />
      </section>
    </>
  );
}

