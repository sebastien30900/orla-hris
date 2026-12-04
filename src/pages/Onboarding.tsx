import React, { useState } from 'react';
import { useStore, schedule } from '../store';
import { Avatar, Empty } from '../ui';
import { fmtDate, diffDays, addDays } from '../util';
import { arrivalsOf, ONB_STEPS, HIRES, Q3M, VERBATIMS, lateSteps, LateStep, stepDue, groupLate, reminderMail, onbScope, LateGroup } from '../onboard';
import { LANG, t as tl } from '../i18n';
import { personById } from '../data';
import { byId } from '../team';

export function OnboardingPage() {
  const { s } = useStore();
  if (s.pageArg === 'journeh' && s.onboarding) return <JourneyDetail />;
  return <OnbHome />;
}

function OnbHome() {
  const { s, act } = useStore();
  const role = s.role;
  const inScope = (dept: string, recruiter: string) => onbScope(role, { dept, recruiter });
  const scopeL = role === 'recruteur' ? 'Mes recrutements' : role === 'hrbp' ? 'Produit et Tech' : 'Orféo';
  const arr = arrivalsOf(s).filter(a => inScope(a.dept, a.recruiter) && a.start >= addDays(s.today, -14) && a.start <= addDays(s.today, 92));
  const avg = arr.length ? arr.reduce((x, a) => x + a.done.length / ONB_STEPS.length, 0) / arr.length : 0;
  const nameOf = (id: string) => personById(id)?.name ?? byId(id)?.name;
  const steps = lateSteps(s.today, arr, nameOf);
  const late = arr.filter(a => steps.some(x => x.a === a));
  const hires = HIRES.filter(h => inScope(h.dept, h.recruiter)).sort((a, b) => b.start.localeCompare(a.start));
  const due = hires.filter(h => addDays(h.start, 90) <= s.today);
  const resp = due.filter(h => h.scores);
  const ok = resp.length >= 5;
  const avgQ = Q3M.map((_, i) => resp.reduce((x, h) => x + h.scores![i], 0) / Math.max(1, resp.length));
  const enps = Math.round(((resp.filter(h => h.enps! >= 9).length - resp.filter(h => h.enps! <= 6).length) / Math.max(1, resp.length)) * 100);
  return (
    <>
      <div className="page-h">
        <div><div className="eyebrow">{role === 'recruteur' ? 'Espace recruteur' : role === 'hrbp' ? 'Espace HRBP' : 'Core HR'}</div><h1>Onboarding</h1><p className="muted">{scopeL} · arrivées des 3 prochains mois et retours des nouveaux arrivants à 3 mois.</p></div>
        {(role === 'rh' || role === 'drh') && <button className="btn" onClick={() => act.go('parametrage', 'onboarding/checklists')}>Paramétrer le parcours</button>}
      </div>
      <section className="card glance">
        <div className="glance-g g4">
          <G ico="➜" v={String(arr.length)} l="Arrivées dans les 3 prochains mois" />
          <G ico="◔" v={Math.round(avg * 100) + ' %'} l="Avancement moyen du préboarding" />
          <G ico="!" v={String(steps.length)} l="Étapes de checklist en retard" alert={steps.length > 0} />
          <G ico="♡" v={ok ? (enps > 0 ? '+' : '') + enps : 'n/a'} l={`eNPS à 3 mois (${resp.length} réponses)`} />
        </div>
      </section>
      <LateCard steps={steps} />
      <section className="card">
        <div className="card-h"><h3>Prochaines arrivées</h3><span className="faint">{ONB_STEPS.length} étapes par parcours</span></div>
        {!arr.length ? <Empty>Aucune arrivée prévue sur la période.</Empty> : (
          <div className="arr-l">{arr.map(a => {
            const d = diffDays(a.start, s.today); const rest = ONB_STEPS.map((l, i) => ({ l, i, late: stepDue(a, i) < s.today })).filter(x => !a.done.includes(x.i)).sort((x, y) => Number(y.late) - Number(x.late));
            const open = () => a.id === 'journeh' ? act.go('onboarding', 'journeh') : byId(a.id) ? act.go('profil', a.id) : act.toast('Dossier en préboarding');
            return (
              <div key={a.id} className={'arr' + (late.includes(a) ? ' late' : '')}>
                <button className="person-l" onClick={open}><Avatar name={a.name} hue={a.hue} /><span><b>{a.name}</b><small>{a.title} · {a.dept} · {a.site}</small></span></button>
                <div className="arr-d"><b className="num">{fmtDate(a.start, { short: true })}</b><span className={'pill ' + (d <= 14 ? 'warn' : '')}>{d > 0 ? `J-${d}` : d === 0 ? 'Aujourd’hui' : `Arrivé(e) il y a ${-d} j`}</span></div>
                <div className="arr-p">
                  <div className="row" style={{ justifyContent: 'space-between' }}><small className="faint">Fait {a.done.length}/{ONB_STEPS.length}</small><small className="faint">Recruteur {personById(a.recruiter)?.name.split(' ')[0]} · manager {personById(a.manager)?.name.split(' ')[0] ?? byId(a.manager)?.name.split(' ')[0]}</small></div>
                  <div className="pbar"><span style={{ width: (a.done.length / ONB_STEPS.length) * 100 + '%' }} /></div>
                  {rest.length > 0 ? <div className="arr-rest"><span className="faint">Reste à faire :</span>{rest.slice(0, 3).map(x => <span key={x.i} className={'pill' + (x.late ? ' bad' : '')} title={x.late ? 'En retard' : undefined}>{x.late && <span aria-hidden="true">! </span>}{x.l}</span>)}{rest.length > 3 && <span className="faint">+{rest.length - 3}</span>}</div> : <span className="pill good">Tout est prêt</span>}
                </div>
              </div>
            );
          })}</div>
        )}
      </section>
      <section className="card">
        <div className="card-h"><h3>Satisfaction à 3 mois</h3><span className="faint">{resp.length} réponses sur {due.length} questionnaires envoyés</span></div>
        {!ok ? <p className="faint">Moins de 5 réponses : les résultats restent masqués pour préserver l’anonymat.</p> : (
          <div className="sat">
            <div className="sat-q">{Q3M.map((q, i) => (
              <div key={q} className="sat-r"><span>{q}</span><div className="pbar"><span style={{ width: (avgQ[i] / 5) * 100 + '%', background: avgQ[i] < 3.5 ? 'var(--signal)' : undefined }} /></div><b className="num">{avgQ[i].toFixed(1).replace('.', ',')}/5</b></div>
            ))}</div>
            <div className="sat-v"><h4>Ce qui revient dans les commentaires</h4>{VERBATIMS.map((v, i) => <blockquote key={i}>« {v.t} »<small className="faint">{Q3M[v.q]}</small></blockquote>)}<p className="faint" style={{ fontSize: 12 }}>Vela résume les commentaires, les réponses individuelles ne sont jamais affichées.</p></div>
          </div>
        )}
        <div className="scroll-x" style={{ marginTop: 14 }}><table className="t resp">
          <thead><tr><th>Recrutement</th><th>Arrivée</th><th>Recruteur</th><th>Questionnaire à 3 mois</th></tr></thead>
          <tbody>{hires.map(h => { const q = addDays(h.start, 90); return (
            <tr key={h.name}><td className="lead"><b>{h.name}</b><div className="faint">{h.title} · {h.dept}</div></td><td data-label="Arrivée">{fmtDate(h.start, { short: true })}</td><td data-label="Recruteur">{personById(h.recruiter)?.name}</td>
              <td data-label="Questionnaire">{q > s.today ? <span className="pill">Prévu le {fmtDate(q, { short: true })}</span> : h.scores ? <span className="pill good">Répondu</span> : <span className="pill warn">Relance envoyée</span>}</td></tr>
          ); })}</tbody>
        </table></div>
      </section>
    </>
  );
}

const G = ({ ico, v, l, alert }: { ico: string; v: string; l: string; alert?: boolean }) => (
  <div className={'g' + (alert ? ' alert' : '')}><span className="g-ico" aria-hidden="true">{ico}</span><div><b className="num">{v}</b><span>{l}</span></div></div>
);

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
const D = (iso: string) => tl(fmtDate(iso, { short: true }));

/** Étapes en retard, regroupées par responsable, avec relance par mail. */
function LateCard({ steps }: { steps: LateStep[] }) {
  const { act } = useStore();
  const [sent, setSent] = useState<string[]>([]);
  if (!steps.length) return <p className="callout"><span className="ico">✓</span><span>Aucune étape de checklist en retard.</span></p>;
  const groups = groupLate(steps);
  const remind = (gs: LateGroup[]) => {
    gs.forEach(g => { const m = reminderMail(g); act.sendMailTo([m.to], m.subject, m.body, 'Relance onboarding'); });
    setSent(x => [...x, ...gs.map(g => g.key)]);
    act.toast(gs.length > 1 ? L(`${gs.length} relances envoyées, visibles dans la boîte d’envoi`, `${gs.length} reminders sent, visible in the outbox`) : L(`Relance envoyée à ${gs[0].who}`, `Reminder sent to ${gs[0].who}`));
  };
  const todo = groups.filter(g => !sent.includes(g.key));
  return (
    <section className="card late-card">
      <div className="card-h"><h3>Étapes en retard</h3><span className="pill bad">{steps.length}</span>
        {todo.length > 0 && <button className="btn sm primary" style={{ marginLeft: 'auto' }} onClick={() => remind(todo)}>{L(`Relancer les ${todo.length} responsables`, `Remind the ${todo.length} owners`)}</button>}</div>
      <p className="muted">Par responsable, d’après les échéances de la checklist d’onboarding. Les plus en retard d’abord.</p>
      <div className="late-g">{groups.map(g => (
        <div key={g.key} className="late-o">
          <div className="late-h"><span><b data-noi18n={g.owner === 'manager' || g.owner === 'arrivant' ? '' : undefined}>{g.owner === 'manager' || g.owner === 'arrivant' ? g.who : tl(g.who)}</b><small className="faint">{g.owner === 'manager' ? 'Manager' : g.owner === 'arrivant' ? 'Nouvel arrivant' : 'Équipe'}</small></span>
            {sent.includes(g.key) ? <span className="pill good">Relancé</span> : <button className="btn ghost sm" onClick={() => remind([g])} aria-label={L(`Relancer ${g.who}`, `Remind ${tl(g.who)}`)}>Relancer</button>}</div>
          <ul>{g.items.map(x => (
            <li key={x.a.id + x.i}><Avatar name={x.a.name} hue={x.a.hue} size="sm" />
              <span><b>{x.step}</b><small className="faint" data-noi18n>{x.a.name} · {L(`arrivée le ${D(x.a.start)}`, `starts ${D(x.a.start)}`)} · {L(`prévue le ${D(x.due)}`, `due ${D(x.due)}`)}</small></span>
              <span className={'pill ' + (x.late > 7 ? 'bad' : 'warn')} data-noi18n>{L(`${x.late} j de retard`, `${x.late} d late`)}</span></li>
          ))}</ul>
        </div>
      ))}</div>
    </section>
  );
}

function JourneyDetail() {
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
    { label: 'Promesse d’embauche signée', ok: !!o.esigned, who: 'Leïla' },
    { label: 'Informations personnelles complétées', ok: !!o.info, who: 'Leïla' },
    { label: 'Rémunération, absences et événement renseignés', ok: !!o.hr?.salary && !!o.hr?.policy && !!o.hr?.subreason, who: 'RH' },
    { label: 'Checklist manager', ok: o.checklist.length > 0 && o.checklist.every(x => x.done), who: 'Marc', extra: o.checklist.length ? `${o.checklist.filter(x => x.done).length}/${o.checklist.length}` : '' },
    { label: 'E-learnings du premier jour', ok: o.elearning.onboarding >= 100 && o.elearning.securite >= 100, who: 'Leïla' },
    { label: 'Questionnaire à 3 mois', ok: !!o.survey, who: 'Leïla' },
  ];
  return (
    <>
      <button className="btn ghost sm" onClick={() => act.go('onboarding')} style={{ marginBottom: 6 }}>← Toutes les arrivées</button>
      <div className="page-h">
        <div><div className="eyebrow">Core HR</div><h1>Onboarding</h1><p className="muted">Parcours automatisé, déclenché par le passage en embauche. Délais, mails et checklists se règlent dans le paramétrage.</p></div>
        <button className="btn" onClick={() => act.go('parametrage', 'onboarding/checklists')}>Paramétrer le parcours</button>
      </div>
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div className="row"><Avatar name={c.name} hue={c.hue} size="lg" /><div><h2>{c.name}</h2><div className="faint">Product project manager · Produit · Lyon · manager Marc Dubois</div></div></div>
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
