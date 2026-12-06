// Espace HRBP et DRH : mon périmètre (at a glance, événements RH, organigramme, actions guidées).
import React, { useEffect, useMemo, useState } from 'react';
import { useStore, fillTpl, ROLE_PERSON } from '../store';
import { personById } from '../data';
import { Avatar, Modal, Field, Logo } from '../ui';
import { fmtDate, addDays, prevBusinessDay, firstName } from '../util';
import { select, kpis, A, DEFAULT_FILTERS } from '../reporting/engine';
import { pct } from './Reporting';
import { OrgChart, OrgLegend, orgPeople, vacanciesOf, orgSlides } from '../OrgChart';
import { eventsOf, EV_L, EV_ICO, EV_TONE, EvKind, Ev } from '../scope';
import { byId } from '../team';
import { GuidedChat } from './Guided';
import { ObjectivesBoard } from './Objectives';
import { CompanyGoals } from '../teamGoals';
import { ScopeForms } from './Forms';
import { ExportMenu } from '../ExportMenu';
import { orgPptx, saveFile, PPTX_MIME } from '../office';
import { LANG } from '../i18n';

const num1 = (v: number | null) => (v === null ? 'n/a' : v.toFixed(1).replace('.', ','));

export function Scope() {
  const { s, act } = useStore();
  const hrbp = s.role !== 'drh';
  const tabOf = (a?: string | null) => (a === 'orga' || a === 'forms' || a === 'obj' ? a : 'vue') as 'vue' | 'orga' | 'obj' | 'forms';
  const [tab, setTab] = useState<'vue' | 'orga' | 'obj' | 'forms'>(tabOf(s.pageArg));
  useEffect(() => { if (s.pageArg) setTab(tabOf(s.pageArg)); }, [s.pageArg]);
  const [span, setSpan] = useState<1 | 3>(1);
  const [kinds, setKinds] = useState<Set<EvKind>>(new Set());
  const [chat, setChat] = useState<null | 'position' | 'reorg'>(null);
  const [all, setAll] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const depts = hrbp ? ['Produit', 'Tech'] : null;
  const people = orgPeople(s).filter(p => !(p.exitDate && p.exitDate < s.today));
  const inScope = (id: string) => { const p = orgPeople(s).find(x => x.id === id) ?? byId(id); return !depts || (p && depts.includes(p.dept)); };
  const named = people.filter(p => inScope(p.id));
  const k = useMemo(() => kpis(select({ ...DEFAULT_FILTERS, d: hrbp ? [0, 1] : [] }), A), [hrbp]);
  const vac = vacanciesOf(s).filter(v => { const m = people.find(p => p.id === v.managerId); return !depts || (m && depts.includes(m.dept)); });
  const evs = eventsOf(s).filter(e => !e.who || inScope(e.who));
  const from = addDays(s.today, -30 * span), to = addDays(s.today, 30 * span);
  const fk = (e: Ev) => !kinds.size || kinds.has(e.kind);
  const past = evs.filter(e => e.date < s.today && e.date >= from && fk(e)).reverse();
  const next = evs.filter(e => e.date >= s.today && e.date <= to && fk(e));
  const todo = evs.filter(e => actionFor(e, s) && e.date >= s.today && e.date <= addDays(s.today, 45));
  // Chronologie unique : événements à venir sur la période et actions à traiter, sans doublon.
  const line = [...next, ...todo.filter(e => !next.includes(e) && fk(e))].sort((a, b) => a.date.localeCompare(b.date));
  const evRows = (l: Ev[]) => l.map(e => { const p = orgPeople(s).find(x => x.id === e.who) ?? byId(e.who); return [e.date, EV_L[e.kind], e.title, p?.name, p?.title, p?.dept, e.detail, actionFor(e, s)?.label]; });
  const EVH = ['Date', 'Type', 'Événement', 'Collaborateur', 'Poste', 'Département', 'Détail', 'Action RH'];
  const orgRows = () => { const all = orgPeople(s); const l = hrbp ? named : people; return [{ name: 'Organigramme', rows: [['Nom', 'Poste', 'Département', 'Site', 'Manager', 'Date d’entrée'], ...l.map(p => [p.name, p.title, p.dept, p.location, all.find(m => m.id === p.managerId)?.name, p.hireDate])] }]; };
  const orgPpt = async () => {
    const l = hrbp ? named : people; const slides = orgSlides(s, l);
    const ok = await saveFile('orfeo_organigramme.pptx', orgPptx(`Organigramme ${hrbp ? 'Produit et Tech' : 'Orféo'}`, `${l.length} personnes · au ${fmtDate(s.today)}`, slides), PPTX_MIME);
    if (ok) act.toast(`Organigramme exporté : ${slides.length + 1} diapositives`);
  };
  const [more, setMore] = useState(false);
  const kAll = useMemo(() => kpis(select({ ...DEFAULT_FILTERS }), A), []);
  const takeaways = [
    { t: `Le turnover annualisé atteint ${pct(k.attr)}, avec ${k.leavers} départs depuis janvier.`, cta: 'Voir les départs', run: () => act.go('reporting', 'scope') },
    { t: vac.length ? `${vac.length} poste${vac.length > 1 ? 's' : ''} vacant${vac.length > 1 ? 's' : ''} à pourvoir sur ${hrbp ? 'ton périmètre' : 'Orféo'}.` : 'Aucun poste vacant sur ton périmètre.', cta: 'Ouvrir le recrutement', run: () => act.go('recrutement') },
    hrbp
      ? { t: `Les femmes représentent ${pct(k.women, 0)} du périmètre, contre ${pct(kAll.women, 0)} chez Orféo.`, cta: 'Voir l’égalité', run: () => act.go('reporting', 'scope') }
      : { t: `Le taux d’absentéisme est de ${pct(k.absRate)} et ${todo.length} événement${todo.length > 1 ? 's' : ''} RH demande${todo.length > 1 ? 'nt' : ''} une action d’ici 45 jours.`, cta: 'Voir les événements', run: () => document.getElementById('sc-todo')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) },
  ];
  const usedKinds = Array.from(new Set(evs.filter(e => e.date >= from && e.date <= to).map(e => e.kind)));

  return (
    <>
      <div className="page-h">
        <div><div className="eyebrow">{hrbp ? 'Espace HRBP' : 'Espace DRH'}</div><h1>Mon périmètre</h1><p className="muted">{hrbp ? 'Produit et Tech' : 'Orféo, toutes entités'} · {k.hc} salariés</p></div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button className="btn primary" onClick={() => setChat('position')}><span className="ai-chip">IA</span>Créer une position</button>
          <button className="btn" onClick={() => setChat('reorg')}><span className="ai-chip">IA</span>Gérer une réorganisation</button>
        </div>
      </div>
      <div className="tabs" role="tablist">
        <button role="tab" className={'tab' + (tab === 'vue' ? ' active' : '')} aria-selected={tab === 'vue'} onClick={() => setTab('vue')}>Vue d’ensemble</button>
        <button role="tab" className={'tab' + (tab === 'orga' ? ' active' : '')} aria-selected={tab === 'orga'} onClick={() => setTab('orga')}>Organigramme</button>
        <button role="tab" className={'tab' + (tab === 'obj' ? ' active' : '')} aria-selected={tab === 'obj'} onClick={() => setTab('obj')}>Objectifs</button>
        <button role="tab" className={'tab' + (tab === 'forms' ? ' active' : '')} aria-selected={tab === 'forms'} onClick={() => setTab('forms')}>Formulaires</button>
      </div>

      {tab === 'vue' && <>
        <section className="card glance take">
          <div className="card-h"><h3>Ce qu’il faut retenir</h3><span className="ai-chip">Rédigé par Orla · 30 nov.</span></div>
          <ol className="take-l">
            {takeaways.map(t => <li key={t.t}><span>{t.t}</span><button className="link" onClick={t.run}>{t.cta}</button></li>)}
          </ol>
          <div className={'glance-g g4' + (more ? '' : ' four')}>
            <G ico="◉" v={String(k.hc)} l="Salariés sur mon périmètre" />
            <G ico="↻" v={pct(k.attr)} l="Turnover annualisé" />
            <G ico="+" v={String(vac.length)} l="Postes vacants" />
            <G ico="✚" v={pct(k.absRate)} l="Taux d’absentéisme" />
            {more && <>
              <G ico="➜" v={String(k.hires)} l="Embauches depuis janvier" />
              <G ico="⇥" v={String(k.leavers)} l="Départs depuis janvier" />
              <G ico="◷" v={num1(k.sen) + ' ans'} l="Ancienneté moyenne" />
              <G ico="♀" v={pct(k.women, 0)} l="Part de femmes" />
            </>}
          </div>
          <div className="dash-links">
            <button className="link" onClick={() => setMore(!more)}>{more ? 'Afficher l’essentiel' : 'Voir les 8 indicateurs'}</button>
            <span className="faint" style={{ marginLeft: 'auto' }}>Aller plus loin :</span>
            <button className="btn sm" onClick={() => act.go('reporting', 'scope')}>Reporting</button>
            <button className="btn sm" onClick={() => act.go('benchmark')}>Compensation</button>
            <button className="btn sm" onClick={() => act.go('positions')}>Positions</button>
            {s.config.rightToWork?.on && <button className="btn sm" onClick={() => act.go('sejour')} data-testid="sc-rtw">Titres de séjour</button>}
          </div>
        </section>

        {s.config.simple6?.scopeTimeline ? (
          <section className="card" id="sc-todo" data-testid="sc-timeline">
            <div className="card-h" style={{ flexWrap: 'wrap', gap: 8 }}>
              <h3>Chronologie {todo.length > 0 && <span className="todo-n" style={{ marginLeft: 6 }}>{todo.length}</span>}</h3>
              <div className="row" style={{ gap: 8 }}>
                <div className="seg" role="group" aria-label="Période" style={{ marginTop: 0 }}>
                  <button className={span === 1 ? 'on' : ''} onClick={() => setSpan(1)}>Mois</button>
                  <button className={span === 3 ? 'on' : ''} onClick={() => setSpan(3)}>Trimestre</button>
                </div>
                <ExportMenu file={span === 1 ? 'orfeo_evenements_mois' : 'orfeo_evenements_trimestre'} sheets={() => [{ name: 'À venir', rows: [EVH, ...evRows(line)] }, { name: span === 1 ? 'Mois passé' : 'Trimestre passé', rows: [EVH, ...evRows([...past].reverse())] }]} />
              </div>
            </div>
            <div className="chips" style={{ marginBottom: 12 }}>
              {usedKinds.map(kd => <button key={kd} className={'chip' + (kinds.has(kd) ? ' on' : '')} onClick={() => { const n = new Set(kinds); n.has(kd) ? n.delete(kd) : n.add(kd); setKinds(n); }}>{EV_ICO[kd]} {EV_L[kd]}</button>)}
            </div>
            {line.length ? <ul className="ev-list tl-l">{line.map((e, i) => <EvRow key={i} e={e} tag={actionFor(e, s) ? 'todo' : 'info'} />)}</ul> : <p className="faint">Rien sur la période.</p>}
            <div className="tl-past">{showPast ? <><h4>{span === 1 ? 'Le mois passé' : 'Le trimestre passé'}</h4><ul className="ev-list">{past.map((e, i) => <EvRow key={i} e={e} />)}</ul><button className="link sm" onClick={() => setShowPast(false)}>Replier</button></> : <button className="link sm" onClick={() => setShowPast(true)} data-testid="sc-past">{LANG === 'en' ? `${span === 1 ? 'Last month' : 'Last quarter'}: ${past.length} event${past.length > 1 ? 's' : ''} ›` : `${span === 1 ? 'Le mois passé' : 'Le trimestre passé'} : ${past.length} événement${past.length > 1 ? 's' : ''} ›`}</button>}</div>
          </section>
        ) : <>
        {todo.length > 0 && (
          <section className="card" id="sc-todo">
            <div className="card-h"><h3>À traiter <span className="todo-n" style={{ marginLeft: 6 }}>{todo.length}</span></h3><span className="row" style={{ gap: 8 }}><span className="faint">Dans les 45 prochains jours</span><ExportMenu file="orfeo_a_traiter" sheets={() => [{ name: 'À traiter', rows: [EVH, ...evRows(todo)] }]} /></span></div>
            <ul className="ev-list">{todo.map((e, i) => <EvRow key={i} e={e} action />)}</ul>
          </section>
        )}

        <section className="card">
          <div className="card-h" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h3>Événements RH</h3>
            <div className="row" style={{ gap: 8 }}>
            <div className="seg" role="group" aria-label="Période" style={{ marginTop: 0 }}>
              <button className={span === 1 ? 'on' : ''} onClick={() => setSpan(1)}>Mois</button>
              <button className={span === 3 ? 'on' : ''} onClick={() => setSpan(3)}>Trimestre</button>
            </div>
            <ExportMenu file={span === 1 ? 'orfeo_evenements_mois' : 'orfeo_evenements_trimestre'} sheets={() => [{ name: span === 1 ? 'Mois passé' : 'Trimestre passé', rows: [EVH, ...evRows([...past].reverse())] }, { name: span === 1 ? 'Mois à venir' : 'Trimestre à venir', rows: [EVH, ...evRows(next)] }]} />
            </div>
          </div>
          <div className="chips" style={{ marginBottom: 12 }}>
            {usedKinds.map(kd => <button key={kd} className={'chip' + (kinds.has(kd) ? ' on' : '')} onClick={() => { const n = new Set(kinds); n.has(kd) ? n.delete(kd) : n.add(kd); setKinds(n); }}>{EV_ICO[kd]} {EV_L[kd]}</button>)}
          </div>
          <div className="ev-cols">
            <div><h4>{span === 1 ? 'Le mois passé' : 'Le trimestre passé'} <span className="faint">({past.length})</span></h4>{past.length ? <ul className="ev-list">{past.map((e, i) => <EvRow key={i} e={e} />)}</ul> : <p className="faint">Rien sur la période.</p>}</div>
            <div><h4>{span === 1 ? 'Le mois à venir' : 'Le trimestre à venir'} <span className="faint">({next.length})</span></h4>{next.length ? <ul className="ev-list">{next.map((e, i) => <EvRow key={i} e={e} />)}</ul> : <p className="faint">Rien sur la période.</p>}</div>
          </div>
        </section>

        </>}
      </>}

      {tab === 'orga' && (
        <section className="card">
          <div className="card-h" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h3>Organigramme {hrbp ? 'Produit et Tech' : 'Orféo'}</h3>
            <div className="seg" role="group" aria-label="Affichage" style={{ marginTop: 0 }}>
              <button className={!all ? 'on' : ''} onClick={() => setAll(false)}>Niveaux principaux</button>
              <button className={all ? 'on' : ''} onClick={() => setAll(true)}>Tout déplier</button>
            </div>
            <ExportMenu file="orfeo_organigramme" sheets={orgRows} extra={[{ label: '▣ Exporter en PowerPoint', run: orgPpt }]} />
          </div>
          <OrgChart root="thomas" scope={hrbp ? ['marc', 'claire'] : undefined} all={all} defaultOpen={hrbp ? ['marc', 'claire'] : []} onOpen={id => act.go('profil', id)} onVacant={v => s.positions.some(p => p.id === v.id) ? act.go('positions', v.id) : act.toast('Position POS-0271, en attente d’ouverture du recrutement')} />
          <OrgLegend />
          {s.reorgs.length > 0 && <div className="faint" style={{ marginTop: 10 }}>Réorganisations appliquées : {s.reorgs.map(r => `${fmtDate(r.date, { short: true })}, ${r.label}`).join(' · ')}</div>}
        </section>
      )}

      {tab === 'forms' && <ScopeForms people={(hrbp ? named : people).filter(p => !(p.hireDate && p.hireDate > s.today))} />}
      {tab === 'obj' && <div className="cg-wrap"><CompanyGoals /></div>}
      {tab === 'obj' && <ObjectivesBoard people={named.filter(p => p.id !== 'thomas' && !(p.hireDate && p.hireDate > s.today))} canEdit={false} filters title={hrbp ? 'Produit et Tech' : 'Orféo'} />}

      {chat && <GuidedChat flow={chat} onClose={org => { setChat(null); if (org) setTab('orga'); }} />}
    </>
  );
}

type HrA = ReturnType<typeof useStore>['s']['config']['hrActions'][number];
type S = ReturnType<typeof useStore>['s'];

/** Action paramétrée pour un événement : seulement si l'événement en porte une et que ce type est activé dans l'administration. */
export const actionFor = (e: Ev, s: S) => (e.action ? s.config.hrActions.find(a => a.kind === e.kind && a.on) : undefined);

function varsOf(e: Ev, s: S) {
  const people = orgPeople(s);
  const p = people.find(x => x.id === e.who) ?? byId(e.who);
  const m = people.find(x => x.id === p?.managerId) ?? byId(p?.managerId ?? '');
  const me = personById(ROLE_PERSON[s.role]) ?? personById('ines')!;
  return { p, m, me, v: { personne: p?.name ?? '', prenom: p ? firstName(p.name) : '', manager: m?.name ?? 'son manager', prenom_manager: m ? firstName(m.name) : '', date: fmtDate(e.date), signataire: `${me.name}, ${me.title}` } as Record<string, string> };
}
const labelOf = (a: HrA, e: Ev, s: S) => fillTpl(a.label, varsOf(e, s).v);

/** Ouvre directement l'étape : invitation préremplie dans l'agenda connecté, mail, ou suivi de la checklist du manager. */
function HrAction({ e, a, onClose }: { e: Ev; a: HrA; onClose: () => void }) {
  const { s, act } = useStore();
  const { p, m, v } = varsOf(e, s);
  const target = a.with === 'manager' ? m : p;
  const [mode, setMode] = useState<'meeting' | 'mail' | null>(a.type === 'choice' ? null : a.type === 'checklist' ? null : a.type);
  const cal = s.config.calendar;
  const day = (() => { const d = addDays(e.date, -a.before); return d < s.today ? addDays(s.today, 1) : d; })();
  const [date, setDate] = useState(prevBusinessDay(addDays(day, 1)));
  const [time, setTime] = useState('10:00');
  const [title, setTitle] = useState(fillTpl(a.title, v));
  // Checklist d'accueil du manager (simulée) : ce qui est fait et ce qui reste.
  const chk = s.config.managerChecklist.map((l, i) => ({ l, done: i === 0 || i === 1 || i === 3 }));
  const it = [{ l: 'Ordinateur portable', st: 'Commandé, livraison le 6 janvier', ok: true }, { l: 'Accès GitHub, AWS et Jira', st: 'Demande pas encore faite par le manager', ok: false }, { l: 'Badge Nantes', st: 'Prêt à l’accueil', ok: true }];
  const reste = [...chk.filter(c => !c.done).map(c => c.l.toLowerCase()), ...it.filter(x => !x.ok).map(x => x.l.toLowerCase())].join(', ');
  const [body, setBody] = useState(fillTpl(a.body, { ...v, reste }));
  const send = () => {
    const ids = [target?.id, mode === 'meeting' && a.with === 'person' && m ? undefined : undefined].filter(Boolean) as string[];
    if (mode === 'meeting') { act.sendMail(ids, title, `${fmtDate(date, { day: true })} à ${time.replace(':', ' h ')}, ${a.duration} min, Teams\n\n${body}`, 'Invitation'); act.toast(`Invitation ${cal === 'outlook' ? 'Outlook' : 'Google Agenda'} envoyée à ${target?.name} pour le ${fmtDate(date, { short: true })} à ${time.replace(':', ' h ')}`); }
    else { act.sendMail(ids, title, body, 'Mail RH'); act.toast(`Mail envoyé à ${target?.name}`); }
    onClose();
  };
  if (a.type === 'checklist' && !mode) return (
    <Modal title={`Arrivée de ${p?.name}`} sub={`Checklist d’accueil de ${m?.name} et demandes à l’IT. Le ${fmtDate(e.date)}.`} onClose={onClose}
      footer={<><button className="btn" onClick={() => act.go('onboarding')}>Ouvrir l’onboarding</button><button className="btn primary" onClick={() => setMode('mail')}>{`Relancer ${m ? firstName(m.name) : 'le manager'}`}</button></>}>
      <h4>Checklist du manager</h4>
      <ul className="chk-l">{chk.map(c => <li key={c.l} className={c.done ? 'ok' : ''}><span aria-hidden="true">{c.done ? '✓' : '○'}</span>{c.l}</li>)}</ul>
      <h4>Matériel et accès</h4>
      <ul className="chk-l">{it.map(x => <li key={x.l} className={x.ok ? 'ok' : 'ko'}><span aria-hidden="true">{x.ok ? '✓' : '!'}</span><span><b>{x.l}</b><small className="faint"> · {x.st}</small></span></li>)}</ul>
      <p className="faint">C’est en général le manager qui commande le matériel et demande les accès. Orla te signale ce qui manque à 10 jours de l’arrivée.</p>
    </Modal>
  );
  if (!mode) return (
    <Modal title={fillTpl(a.title, v)} sub={`Avec ${target?.name}. Que veux-tu faire ?`} onClose={onClose}>
      <div className="grid2">
        <button className="card flat col choice" onClick={() => setMode('mail')}><b>✉ Envoyer un mail</b><span className="faint">Message prérempli par Orla, modifiable.</span></button>
        <button className="card flat col choice" onClick={() => setMode('meeting')}><b>◷ Créer une réunion</b><span className="faint">Invitation {cal === 'outlook' ? 'Outlook' : 'Google Agenda'} avec titre et ordre du jour.</span></button>
      </div>
    </Modal>
  );
  return (
    <Modal title={mode === 'meeting' ? 'Nouvelle réunion' : 'Nouveau mail'} sub={mode === 'meeting' ? `Dans ton agenda ${cal === 'outlook' ? 'Outlook' : 'Google'}, préparé par Orla. Modèle paramétrable dans l’administration.` : 'Préparé par Orla à partir du modèle de l’administration.'} onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Annuler</button><button className="btn primary" onClick={send}>{mode === 'meeting' ? 'Envoyer l’invitation' : 'Envoyer le mail'}</button></>}>
      <div className="row" style={{ gap: 8 }}>{mode === 'meeting' && <Logo name={cal === 'outlook' ? 'outlook' : 'gmail'} />}<span className="faint">À :</span>{target && <span className="chip"><Avatar name={target.name} hue={target.hue} size="sm" />{target.name}</span>}</div>
      <Field label={mode === 'meeting' ? 'Titre' : 'Objet'}><input className="input" value={title} onChange={ev => setTitle(ev.target.value)} /></Field>
      {mode === 'meeting' && <div className="grid2">
        <Field label="Date" hint={`Proposée ${a.before ? `${a.before} jours avant l’échéance, ` : ''}sur un créneau libre`}><input className="input" type="date" value={date} onChange={ev => setDate(ev.target.value)} /></Field>
        <Field label={`Heure (${a.duration} min)`}><input className="input" type="time" value={time} onChange={ev => setTime(ev.target.value)} /></Field>
      </div>}
      <Field label={mode === 'meeting' ? 'Ordre du jour' : 'Message'}><textarea className="input" rows={8} value={body} onChange={ev => setBody(ev.target.value)} /></Field>
    </Modal>
  );
}

function EvRow({ e, action, tag }: { e: Ev; action?: boolean; tag?: 'todo' | 'info' }) {
  const { s, act } = useStore();
  const [open, setOpen] = useState(false);
  const cfgA = actionFor(e, s);
  void action;
  const p = orgPeople(s).find(x => x.id === e.who) ?? byId(e.who);
  return (
    <li className="ev">
      <span className={'ev-ico ' + EV_TONE[e.kind]} aria-hidden="true">{EV_ICO[e.kind]}</span>
      <div className="ev-b">
        <span className="faint num">{fmtDate(e.date, { short: true })} · {EV_L[e.kind]}{tag && <span className={'pill tl-tag ' + (tag === 'todo' ? 'warn' : '')} style={{ marginLeft: 6 }}>{tag === 'todo' ? 'À traiter' : 'Info'}</span>}</span>
        <b>{e.title}</b>
        {p && <button className="link sm ev-name" onClick={() => act.go('profil', p.id)}>{p.name}, {p.title}</button>}
        {e.detail && <small className="faint">{e.detail}</small>}
        {cfgA && e.date >= s.today && <button className="link sm" style={{ marginLeft: 0, textAlign: 'left' }} onClick={() => setOpen(true)}>→ {labelOf(cfgA, e, s)}</button>}
        {open && cfgA && <HrAction e={e} a={cfgA} onClose={() => setOpen(false)} />}
      </div>
      {p && <button className="ev-who" onClick={() => act.go('profil', p.id)} aria-label={'Ouvrir le dossier de ' + p.name}><Avatar name={p.name} hue={p.hue} size="sm" /></button>}
    </li>
  );
}

const G = ({ ico, v, l }: { ico: string; v: string; l: string }) => (
  <div className="g"><span className="g-ico" aria-hidden="true">{ico}</span><div><b className="num">{v}</b><span>{l}</span></div></div>
);
