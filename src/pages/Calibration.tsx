// Calibration de la revue annuelle préparée par Orla : sévérité des managers, high potentials, écarts, ajustements proposés.
import React, { useMemo, useState } from 'react';
import { useStore } from '../store';
import { Avatar, Modal } from '../ui';
import { orgPeople } from '../OrgChart';
import { FormInst, PERF_L } from '../forms';
import { Mini } from '../team';

export type CalibProp = { f: FormInst; to: number; why: string; kind: 'severe' | 'genereux' | 'hipo' | 'ecart' };
export const CALIB_KEY = 'calib-2026';

/** Analyse les notes retenues par les managers sur un périmètre et propose des ajustements. */
export function calibrate(forms: FormInst[], P: (id: string) => Mini | undefined, hipo: string[]) {
  const rated = forms.filter(f => f.tpl === 'revue' && !f.past && f.mgrPerf);
  const avg = (l: FormInst[]) => l.reduce((a, f) => a + f.mgrPerf!, 0) / Math.max(1, l.length);
  const global = avg(rated);
  const teams: Record<string, FormInst[]> = {};
  rated.forEach(f => { const m = P(f.person)?.managerId ?? '?'; (teams[m] ||= []).push(f); });
  const mgrs = Object.entries(teams).filter(([, l]) => l.length >= 2).map(([m, l]) => {
    const a = avg(l);
    return { m, n: l.length, avg: a, top: l.filter(f => f.mgrPerf! >= 4).length, tone: a <= global - 0.35 ? 'severe' as const : a >= global + 0.35 ? 'genereux' as const : 'ok' as const };
  }).sort((a, b) => a.avg - b.avg);
  const props: CalibProp[] = [];
  const seen = new Set<string>();
  const push = (p: CalibProp) => { if (!seen.has(p.f.id) && p.to !== p.f.mgrPerf && p.to >= 1 && p.to <= 5) { seen.add(p.f.id); props.push(p); } };
  for (const f of rated) if (hipo.includes(f.person) && f.mgrPerf! <= 3) push({ f, to: f.mgrPerf! + 1, kind: 'hipo', why: 'High potential noté en dessous de « Au-dessus des attentes » : à confirmer avec le manager.' });
  for (const t of mgrs) {
    for (const f of teams[t.m]) {
      if (t.tone === 'severe' && f.selfPerf && f.selfPerf > f.mgrPerf!) push({ f, to: f.mgrPerf! + 1, kind: 'severe', why: `Manager plus sévère que la moyenne (${t.avg.toFixed(1)} contre ${global.toFixed(1)}) et auto-évaluation plus haute.` });
      if (t.tone === 'genereux' && f.mgrPerf === 5 && (f.selfPerf ?? 5) <= 4) push({ f, to: 4, kind: 'genereux', why: `Manager plus généreux que la moyenne (${t.avg.toFixed(1)} contre ${global.toFixed(1)}) ; la personne s’est notée ${f.selfPerf}/5.` });
    }
  }
  for (const f of rated) if (f.selfPerf && Math.abs(f.selfPerf - f.mgrPerf!) >= 2) push({ f, to: Math.round((f.selfPerf + f.mgrPerf!) / 2), kind: 'ecart', why: `Écart de ${Math.abs(f.selfPerf - f.mgrPerf!)} points entre l’auto-évaluation (${f.selfPerf}/5) et le manager (${f.mgrPerf}/5).` });
  return { rated, global, mgrs, props: props.slice(0, 8) };
}

const KIND_L: Record<CalibProp['kind'], string> = { severe: 'Manager sévère', genereux: 'Manager généreux', hipo: 'High potential', ecart: 'Écart auto-évaluation' };

/** Carte d'entrée dans la page Formulaires des RH, puis séance de calibration en fenêtre. */
export function CalibrationCard({ forms }: { forms: FormInst[] }) {
  const { s, act } = useStore();
  const [open, setOpen] = useState(false);
  const P = (id: string) => orgPeople(s).find(p => p.id === id);
  const c = useMemo(() => calibrate(forms, P, s.hipo), [forms, s.hipo, s.org]);
  const done = s.guards[CALIB_KEY];
  return (
    <section className="card calib-card" data-testid="calibration">
      <div className="card-h"><div><h3>Calibration de la revue annuelle 2026</h3>
        <p className="faint" style={{ margin: 0 }}>{done ? 'Calibration validée. Les notes ajustées sont tracées dans chaque formulaire et alimentent l’axe performance de la talent review.' : `Orla a analysé ${c.rated.length} notes retenues par ${c.mgrs.length} managers et prépare ${c.props.length} ajustement${c.props.length > 1 ? 's' : ''} à discuter.`}</p></div>
        <span className="row" style={{ gap: 6 }}>{done && <button className="btn sm" onClick={() => act.go('talentreview')} title="Les notes calibrées alimentent l’axe performance de la talent review">Talent review</button>}<button className="btn sm primary" onClick={() => setOpen(true)}>{done ? 'Revoir la calibration' : 'Préparer la calibration avec Orla'}</button></span></div>
      {open && <CalibrationModal forms={forms} onClose={() => setOpen(false)} />}
    </section>
  );
}

export function CalibrationModal({ forms, onClose }: { forms: FormInst[]; onClose: () => void }) {
  const { s, act } = useStore();
  const P = (id: string) => orgPeople(s).find(p => p.id === id);
  const [base] = useState(() => calibrate(forms, P, s.hipo));
  const [dec, setDec] = useState<Record<string, 'ok' | 'keep'>>({});
  const { global, mgrs, props } = base;
  const pending = props.filter(p => !dec[p.f.id]).length;
  const accept = (p: CalibProp) => { act.updateForm(p.f.id, { mgrPerf: p.to }); setDec(d => ({ ...d, [p.f.id]: 'ok' })); };
  const keep = (p: CalibProp) => setDec(d => ({ ...d, [p.f.id]: 'keep' }));
  const validate = () => {
    const n = Object.values(dec).filter(x => x === 'ok').length;
    act.setGuard(CALIB_KEY, true);
    act.toast(`Calibration validée : ${n} note${n > 1 ? 's' : ''} ajustée${n > 1 ? 's' : ''}, ${props.length - n} maintenue${props.length - n > 1 ? 's' : ''}. Les managers concernés sont prévenus avant leurs entretiens.`);
    onClose();
  };
  return (
    <Modal wide title="Calibration, revue annuelle 2026" sub={`Moyenne du périmètre : ${global.toFixed(1)}/5. Orla compare chaque manager à cette moyenne et propose des ajustements ; rien ne change sans ta validation.`} onClose={onClose}
      footer={<div className="row" style={{ justifyContent: 'space-between', width: '100%' }}><span className="faint">{pending ? `${pending} proposition${pending > 1 ? 's' : ''} à trancher` : 'Toutes les propositions sont tranchées'}</span><button className="btn primary" onClick={validate}>Valider la calibration</button></div>}>
      <h4 style={{ marginTop: 0 }}>Notes moyennes par manager</h4>
      <div className="calib-mgrs">{mgrs.map(t => { const m = P(t.m); return (
        <div key={t.m} className="calib-mgr">
          <span className="calib-who">{m && <Avatar name={m.name} hue={m.hue} size="sm" />}<span><b>{m?.name ?? 'Sans manager'}</b><small className="faint">{t.n} notes · {t.top} au-dessus des attentes</small></span></span>
          <div className="pbar calib-bar"><span style={{ width: (t.avg / 5) * 100 + '%', background: t.tone === 'ok' ? undefined : 'var(--signal)' }} /><i style={{ left: (global / 5) * 100 + '%' }} title="Moyenne du périmètre" /></div>
          <b className="num">{t.avg.toFixed(1)}</b>
          {t.tone !== 'ok' && <span className="pill warn">{t.tone === 'severe' ? 'Plus sévère' : 'Plus généreux'}</span>}
        </div>); })}</div>
      <h4>Ajustements proposés par Orla</h4>
      {!props.length && <p className="faint">Aucun ajustement à proposer : les notes sont cohérentes entre équipes.</p>}
      <div className="col" style={{ gap: 8 }}>{props.map(p => { const pe = P(p.f.person); const d = dec[p.f.id]; return (
        <div key={p.f.id} className={'calib-prop' + (d ? ' done' : '')}>
          <span className="calib-who">{pe && <Avatar name={pe.name} hue={pe.hue} size="sm" />}<span><b>{pe?.name}</b><small className="faint">{pe?.title} · {KIND_L[p.kind]}</small></span></span>
          <span className="calib-move"><span>{p.f.mgrPerf && d !== 'ok' ? `${p.f.mgrPerf} · ${PERF_L[p.f.mgrPerf]}` : ''}</span>{d === 'ok' ? <b>{`${p.to} · ${PERF_L[p.to]}`}</b> : <span className="faint">{`proposé : ${p.to} · ${PERF_L[p.to]}`}</span>}</span>
          <small className="faint calib-why">{p.why}</small>
          <span className="row" style={{ gap: 6 }}>{d ? <span className={'pill ' + (d === 'ok' ? 'good' : '')}>{d === 'ok' ? 'Ajustée' : 'Maintenue'}</span> : <><button className="btn sm primary" onClick={() => accept(p)}>Ajuster</button><button className="btn sm" onClick={() => keep(p)}>Garder la note</button></>}</span>
        </div>); })}</div>
      <p className="faint" style={{ marginTop: 12 }}>Chaque ajustement garde la note d’origine, l’auteur et la raison dans l’historique du formulaire. Tu peux aussi dire à Orla : « ajuste les notes de l’équipe de Marc » ou « garde toutes les notes des high potentials ».</p>
    </Modal>
  );
}
