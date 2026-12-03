import React from 'react';
import { useStore, schedule } from '../store';
import { Avatar, Empty } from '../ui';
import { fmtDate, diffDays } from '../util';

export function OnboardingPage() {
  const { s, act } = useStore();
  const o = s.onboarding;
  if (!o) {
    return (
      <>
        <div className="page-h"><div><div className="eyebrow">Core HR</div><h1>Onboarding</h1></div></div>
        <Empty>Aucune arrivée en préparation. Le parcours démarre tout seul quand un candidat passe au statut embauche.</Empty>
      </>
    );
  }
  const c = s.candidates.find(x => x.id === o.candidateId)!;
  const ev = schedule(s);
  const nextIdx = ev.findIndex(e => !o.sent[e.key]);
  const d = diffDays(o.startDate, s.today);
  const tasks = [
    { label: 'Promesse d’embauche signée', ok: !!o.esigned, who: 'Journeh' },
    { label: 'Informations personnelles complétées', ok: !!o.info, who: 'Journeh' },
    { label: 'Rémunération, absences et événement renseignés', ok: !!o.hr?.salary && !!o.hr?.policy && !!o.hr?.subreason, who: 'RH' },
    { label: 'Checklist manager', ok: o.checklist.length > 0 && o.checklist.every(x => x.done), who: 'Marc', extra: o.checklist.length ? `${o.checklist.filter(x => x.done).length}/${o.checklist.length}` : '' },
    { label: 'E-learnings du premier jour', ok: o.elearning.onboarding >= 100 && o.elearning.securite >= 100, who: 'Journeh' },
    { label: 'Questionnaire à 1 mois', ok: !!o.survey, who: 'Journeh' },
  ];
  return (
    <>
      <div className="page-h">
        <div><div className="eyebrow">Core HR</div><h1>Onboarding</h1><p className="muted">Parcours automatisé, déclenché par le passage en embauche. Délais, mails et checklists se règlent dans le paramétrage.</p></div>
        <button className="btn" onClick={() => act.go('parametrage')}>Paramétrer le parcours</button>
      </div>
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div className="row"><Avatar name={c.name} hue={c.hue} size="lg" /><div><h2>{c.name}</h2><div className="faint">Cheffe de produit · Produit · Lyon · manager Marc Dubois</div></div></div>
          <div className="row">
            <span className={'pill ' + (d > 0 ? 'warn' : 'good')}>{d > 0 ? `Arrivée dans ${d} jours` : d === 0 ? "Arrive aujourd'hui" : `Arrivée il y a ${-d} jours`}</span>
            <span className="pill">{o.employeeId ? (d > 0 ? 'Préboarding' : 'Actif') : 'Embauchée'}</span>
            {o.employeeId && <button className="btn sm" onClick={() => act.go('salarie', 'emp-journeh')}>Profil core HR</button>}
          </div>
        </div>
      </div>
      <div className="grid-side">
        <div className="card">
          <div className="card-h"><h3>Étapes automatiques</h3><span className="faint">Embauche le {fmtDate(o.hireDate)} · arrivée le {fmtDate(o.startDate)}</span></div>
          <div className="timeline">
            {ev.map((e, i) => {
              const sent = o.sent[e.key];
              return (
                <div key={e.key} className={'tl-item' + (sent ? ' done' : i === nextIdx ? ' next' : '')}>
                  <span className="tl-date faint num">{fmtDate(e.date, { short: true })}</span>
                  <span className="tl-dot" />
                  <div><b>{e.label}</b><div className="faint">Pour {e.who} · règle : {e.rule}</div></div>
                  <span className="tl-act">{sent ? <span className="pill good">Envoyé</span> : i === nextIdx ? <button className="btn sm" onClick={() => act.setDate(e.date)}>Aller au {fmtDate(e.date, { short: true, year: false })}</button> : <span className="pill">Planifié</span>}</span>
                </div>
              );
            })}
          </div>
        </div>
        <div className="card">
          <h3 style={{ marginBottom: 10 }}>Avancement</h3>
          <div className="col" style={{ gap: 8 }}>
            {tasks.map(t => <div key={t.label} style={{ display: 'grid', gridTemplateColumns: '16px minmax(0,1fr) auto', gap: 8, alignItems: 'baseline' }}><span style={{ color: t.ok ? 'var(--good)' : 'var(--line-strong)' }}>{t.ok ? '●' : '○'}</span><span>{t.label}</span><span className="faint">{t.extra || t.who}</span></div>)}
          </div>
        </div>
      </div>
    </>
  );
}
