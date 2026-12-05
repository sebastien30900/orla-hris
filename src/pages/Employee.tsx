import { leilaOf } from '../journey';
import React, { useState } from 'react';
import { useStore, JOURNEH_PROFILE, gradeOf } from '../store';
import { PEOPLE, personById, ABSENCE_POLICIES, SUBREASONS, COST_CENTERS } from '../data';
import { Avatar, Field, Empty } from '../ui';
import { fmtDate, euros, diffDays } from '../util';

export function EmployeePage() {
  const { s, act } = useStore();
  if (s.pageArg === 'emp-journeh' && s.onboarding?.employeeId) return <JourneyProfile />;
  const rows = [
    ...(s.onboarding?.employeeId ? [{ id: 'emp-journeh', name: 'Leïla Karimi', title: leilaOf(s).title, dept: leilaOf(s).dept, location: leilaOf(s).location, hue: 12, status: ({ candidat: 'Candidate', preboarding: 'Préboarding', actif: 'Actif', parti: 'Partie', alumni: 'Alumni' } as const)[leilaOf(s).status], mgr: personById(leilaOf(s).managerId)?.name ?? '' }] : []),
    ...PEOPLE.map(p => ({ id: p.id, name: p.name, title: p.title, dept: p.dept, location: p.location, hue: p.hue, status: 'Actif', mgr: personById(p.managerId)?.name ?? '' })),
  ];
  return (
    <>
      <div className="page-h"><div><div className="eyebrow">Core HR</div><h1>Salariés</h1><p className="muted">340 salariés, extrait de l’annuaire. Les profils en préboarding apparaissent dès la demande d’informations.</p></div></div>
      <div className="card scroll-x" style={{ padding: 0 }}>
        <table className="t resp">
          <thead><tr><th>Nom</th><th>Poste</th><th>Département</th><th>Site</th><th>Manager</th><th>Statut</th></tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id} className="click" onClick={() => r.id === 'emp-journeh' ? act.go('salarie', 'emp-journeh') : act.go('profil', r.id)}>
                <td className="lead"><span className="row"><Avatar name={r.name} hue={r.hue} size="sm" /><b>{r.name}</b></span></td>
                <td data-label="Poste">{r.title}</td><td data-label="Département">{r.dept}</td><td data-label="Site">{r.location}</td><td data-label="Manager">{r.mgr}</td>
                <td data-label="Statut"><span className={'pill ' + (r.status === 'Préboarding' ? 'warn' : 'good')}>{r.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!s.onboarding?.employeeId && <p className="faint" style={{ marginTop: 10 }}>Leïla Karimi apparaîtra ici en préboarding, un mois avant son arrivée.</p>}
    </>
  );
}

function JourneyProfile() {
  const { s, act } = useStore();
  const o = s.onboarding!;
  const pos = s.positions.find(p => p.holderId === 'emp-journeh');
  const [tab, setTab] = useState('orga');
  const hr = o.hr ?? {};
  const setHr = (patch: Partial<NonNullable<typeof o.hr>>) => act.updateOnb({ hr: { ...hr, ...patch } });
  const g = gradeOf(pos?.grade ?? 'G9')!;
  const pre = s.today < o.startDate;
  const canComp = s.role === 'rh' || s.role === 'drh';
  const pol = ABSENCE_POLICIES.find(p => p.id === hr.policy);
  const monthsIn = Math.max(0, Math.floor(diffDays(s.today, o.startDate) / 30.4));
  const prorata = Math.round(((12 - Number(o.startDate.slice(5, 7)) + 1) / 12) * 100) / 100;
  const tabs: [string, string][] = [['orga', 'Organisation'], ['perso', 'Données personnelles'], ['remu', 'Rémunération'], ['abs', 'Absences'], ['evt', 'Événements'], ['cv', 'Parcours']];
  return (
    <>
      <button className="btn ghost sm" onClick={() => act.go('positions')} style={{ marginBottom: 10 }}>← Organigramme</button>
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div className="row"><Avatar name="Leïla Karimi" hue={12} size="lg" /><div><h1>Leïla Karimi</h1><div className="faint">Product project manager · {pos?.code} · Produit · Lyon</div></div></div>
          <div className="row"><span className={'pill ' + (pre ? 'warn' : 'good')}>{pre ? 'Préboarding' : 'Actif'}</span><span className="pill">Arrivée le {fmtDate(o.startDate)}</span></div>
        </div>
      </div>
      <div className="tabs">{tabs.map(([k, l]) => <button key={k} className={'tab' + (tab === k ? ' active' : '')} onClick={() => setTab(k)}>{l}</button>)}</div>

      {tab === 'orga' && (
        <div className="grid2">
          <div className="card">
            <div className="card-h"><h3>Hérité de la position</h3><span className="ai-chip">Pré-rempli</span></div>
            <dl className="kv">
              <dt>Position</dt><dd>{pos?.code} {pos?.title}</dd>
              <dt>Job family</dt><dd>{pos?.jobFamily}</dd>
              <dt>Grade</dt><dd>{g.label}</dd>
              <dt>Département</dt><dd>{pos?.dept}</dd>
              <dt>Cost center</dt><dd>{pos?.costCenter} {COST_CENTERS.find(c => c.code === pos?.costCenter)?.label}</dd>
              <dt>Site</dt><dd>{pos?.location}</dd>
              <dt>Manager</dt><dd>{personById(pos?.managerId)?.name}</dd>
              <dt>HRBP</dt><dd>{personById(pos?.hrbpId)?.name}</dd>
              <dt>Compensation manager</dt><dd>{personById(pos?.compManagerId)?.name}</dd>
            </dl>
          </div>
          <div className="card col">
            <h3>Contrat</h3>
            <Field label="Date d’arrivée" hint="Renseignée au passage en embauche, modifiable. Les étapes automatiques se recalculent."><input className="input" type="date" value={o.startDate} onChange={e => act.updateOnb({ startDate: e.target.value })} /></Field>
            <Field label="Type de contrat"><select className="input" value={hr.contract ?? 'CDI'} onChange={e => setHr({ contract: e.target.value })}><option>CDI</option><option>CDD</option></select></Field>
            <Field label="Période d’essai"><input className="input" value="4 mois, renouvelable une fois" readOnly /></Field>
          </div>
        </div>
      )}

      {tab === 'perso' && (
        <div className="card">
          <div className="card-h"><h3>Renseigné par Leïla</h3>{o.info ? <span className="pill good">Complété le {fmtDate(o.info.date)}</span> : <span className="pill warn">En attente de Leïla</span>}</div>
          {!o.info ? <Empty>Leïla a reçu la demande le {fmtDate(o.sent.info)}. Ses réponses apparaîtront ici.</Empty> : (
            <div className="grid2">
              <dl className="kv">
                <dt>Nom de naissance</dt><dd>{o.info.birthName}</dd><dt>Date de naissance</dt><dd>{fmtDate(o.info.birth)}</dd><dt>Nationalité</dt><dd>{o.info.nationality}</dd>
                <dt>Pièce d’identité</dt><dd>Passeport n° {o.info.passport}, valable jusqu’au {fmtDate(o.info.passportEnd)}</dd>
                <dt>Sécurité sociale</dt><dd className="num">{o.info.ssn}</dd>
              </dl>
              <dl className="kv">
                <dt>Adresse</dt><dd>{o.info.address}</dd><dt>IBAN</dt><dd className="num">{o.info.iban}</dd><dt>Contact d’urgence</dt><dd>{o.info.emergency}</dd>
                <dt>Personnes à charge</dt><dd>{o.dependents.length ? o.dependents.map(d => `${d.name} (${d.relation}, née le ${fmtDate(d.birth)})`).join(', ') : 'Aucune'}</dd>
              </dl>
            </div>
          )}
        </div>
      )}

      {tab === 'remu' && (
        <div className="card col">
          <div className="card-h"><h3>Rémunération à l’embauche</h3><span className="faint">Grade {g.code} : {euros(g.min)} à {euros(g.max)}</span></div>
          {!canComp ? <Empty>Données de rémunération masquées pour ton rôle.</Empty> : (
            <>
              <div className="grid2">
                <Field label="Salaire de base annuel brut (€)" hint={s.candidates.find(c => c.id === 'cand-journeh')?.interview?.form?.pretentions ? `Prétentions en entretien : ${s.candidates.find(c => c.id === 'cand-journeh')!.interview!.form!.pretentions} k€` : undefined}>
                  <input className="input num" type="number" value={hr.salary ?? ''} onChange={e => setHr({ salary: e.target.value })} placeholder="60000" />
                </Field>
                <Field label="Bonus annuel cible (% du fixe)"><input className="input num" type="number" value={hr.bonus ?? ''} onChange={e => setHr({ bonus: e.target.value })} placeholder="10" /></Field>
              </div>
              {hr.salary && <p className="faint">Position dans la bande : compa-ratio {(Number(hr.salary) / g.mid).toFixed(2)} · rémunération cible {euros(Number(hr.salary) * (1 + Number(hr.bonus || 0) / 100))}</p>}
            </>
          )}
        </div>
      )}

      {tab === 'abs' && (
        <div className="card col">
          <h3>Politique d’absence</h3>
          <Field label="Politique" hint="Ouvre automatiquement les compteurs, au prorata de la date d’arrivée."><select className="input" value={hr.policy ?? ''} onChange={e => setHr({ policy: e.target.value })}><option value="">Choisir…</option>{ABSENCE_POLICIES.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}</select></Field>
          {pol && (
            <table className="t"><thead><tr><th>Compteur</th><th>Droit annuel</th><th>Prorata {o.startDate.slice(0, 4)}</th><th>Acquis à ce jour</th></tr></thead>
              <tbody>{pol.counters.map(c => <tr key={c.name}><td>{c.name}</td><td className="num">{c.perYear} j</td><td className="num">{(c.perYear * prorata).toFixed(1)} j</td><td className="num">{(c.perYear / 12 * monthsIn).toFixed(1)} j</td></tr>)}</tbody></table>
          )}
        </div>
      )}

      {tab === 'evt' && (
        <div className="card col">
          <h3>Historique des événements</h3>
          <table className="t"><thead><tr><th>Date d’effet</th><th>Événement</th><th>Motif</th><th>Sous-motif</th></tr></thead>
            <tbody><tr><td>{fmtDate(o.startDate)}</td><td><b>Hire</b> <span className="ai-chip">Pré-rempli</span></td><td>Embauche externe</td>
              <td><select className="input" value={hr.subreason ?? ''} onChange={e => setHr({ subreason: e.target.value })} style={{ minWidth: 180 }}><option value="">Choisir…</option>{SUBREASONS.map(x => <option key={x}>{x}</option>)}</select></td></tr></tbody></table>
          <p className="faint">Les sous-motifs sont un référentiel propre à Orféo, modifiable dans le paramétrage.</p>
        </div>
      )}

      {tab === 'cv' && (
        <div className="card col">
          <div className="card-h"><h3>Repris du CV</h3><span className="ai-chip">Extrait par Orla</span></div>
          <dl className="kv"><dt>Formation</dt><dd>{JOURNEH_PROFILE.education}</dd><dt>Expériences</dt><dd>{JOURNEH_PROFILE.experience.map(x => <div key={x}>{x}</div>)}</dd><dt>Compétences</dt><dd className="row" style={{ gap: 6 }}>{JOURNEH_PROFILE.skills.map(x => <span key={x} className="pill">{x}</span>)}</dd></dl>
        </div>
      )}
    </>
  );
}
