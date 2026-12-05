// Dossier collaborateur : entrées créées par la revue de salaire à sa clôture (nouveau salaire daté, bonus),
// visibles dans le bloc Compensation et modifiables ensuite par les RH (HRBP, DRH, Admin HRIS), avec la trace de chaque correction.
import { retroImpact, retroText } from '../retro';
import React, { useState } from 'react';
import { useStore, ROLE_PERSON } from '../store';
import { Modal } from '../ui';
import { fmtDate } from '../util';
import { byId } from '../team';
import { isHR } from '../OrgChart';
import { LANG } from '../i18n';
import { fmt, pct } from './model';
import { useComp, editApplied, Applied } from './store';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
const num = (t: string) => { const n = parseFloat(t.replace(/[\s  ]/g, '').replace(',', '.')); return Number.isFinite(n) ? n : undefined; };

/** Ligne à ajouter à l'historique daté des salaires du dossier. */
export function appliedHist(a: Applied | undefined, today: string) {
  if (!a) return [];
  return [{ date: a.date, base: a.to, cur: a.cur, reason: L(`Revue de salaire ${a.cycle}${a.promo ? ', promotion' : ''} (${a.pct > 0 ? '+' : ''}${pct(a.pct)})`, `${a.cycle} salary review${a.promo ? ', promotion' : ''} (${a.pct > 0 ? '+' : ''}${pct(a.pct)})`), future: a.date > today, edited: a.edits.length > 0 }];
}

export function useApplied(pid: string) { return useComp().applied[pid]; }

/** Bloc « Revue de salaire » du dossier : ancien et nouveau salaire, ancien et nouveau bonus, corrections RH. */
export function AppliedCard({ pid }: { pid: string }) {
  const { s, act } = useStore();
  const a = useComp().applied[pid];
  const [edit, setEdit] = useState(false);
  if (!a) return null;
  const canEdit = isHR(s.role);
  const live = a.date <= s.today;
  return (
    <div className="cr-applied">
      <div className="row" style={{ justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
        <span className="pf-sub" style={{ margin: 0 }}>{L(`Revue de salaire ${a.cycle}`, `${a.cycle} salary review`)} <span className={'pill ' + (live ? 'good' : 'info')}>{live ? L('Appliquée', 'Applied') : L(`Effet au ${fmtDate(a.date)}`, `Effective ${fmtDate(a.date)}`)}</span></span>
        {canEdit && <button className="btn ghost sm" onClick={() => setEdit(true)}>{L('Modifier', 'Edit')}</button>}
      </div>
      <table className="t cr-hist">
        <thead><tr><th></th><th>{L('Avant', 'Before')}</th><th>{L('Après', 'After')}</th></tr></thead>
        <tbody>
          <tr><td>{L('Salaire de base', 'Base salary')}</td><td className="num">{fmt(a.from, a.cur)}</td><td className="num"><b>{fmt(a.to, a.cur)}</b><small className="faint">{a.pct > 0 ? '+' : ''}{pct(a.pct)}, {L('au', 'on')} {fmtDate(a.date, { short: true })}</small></td></tr>
          {a.bonus !== null && <tr><td>{L('Bonus', 'Bonus')}</td><td className="num">{a.prevBonus !== null ? fmt(a.prevBonus, a.cur) : '·'}<small className="faint">{L(`bonus ${a.bonusYear - 1}`, `${a.bonusYear - 1} bonus`)}</small></td><td className="num"><b>{fmt(a.bonus, a.cur)}</b><small className="faint">{L(`bonus ${a.bonusYear}, versé le ${fmtDate(a.bonusDate, { short: true })}`, `${a.bonusYear} bonus, paid ${fmtDate(a.bonusDate, { short: true })}`)}</small></td></tr>}
        </tbody>
      </table>
      <small className="faint">{L(`Créé à la clôture de la revue le ${fmtDate(a.createdAt, { short: true })}.`, `Created when the review closed on ${fmtDate(a.createdAt, { short: true })}.`)}{a.edits.map((e, i) => <React.Fragment key={i}> {L(`Modifié par ${e.by} le ${fmtDate(e.date, { short: true })} : ${e.text}.`, `Edited by ${e.by} on ${fmtDate(e.date, { short: true })}: ${e.text}.`)}</React.Fragment>)}</small>
      {edit && <EditApplied pid={pid} a={a} onClose={() => setEdit(false)} done={m => { setEdit(false); act.toast(m); }} />}
    </div>
  );
}

function EditApplied({ pid, a, onClose, done }: { pid: string; a: Applied; onClose: () => void; done: (m: string) => void }) {
  const { s } = useStore();
  const [to, setTo] = useState(String(a.to));
  const [p, setP] = useState(String(a.pct).replace('.', LANG === 'en' ? '.' : ','));
  const [date, setDate] = useState(a.date);
  const [bonus, setBonus] = useState(a.bonus === null ? '' : String(a.bonus));
  const [why, setWhy] = useState('');
  const toN = num(to) ?? a.to;
  const who = byId(ROLE_PERSON[s.role])?.name ?? 'RH';
  // Effet rétroactif : rappel (ou reprise) calculé sur les mois de paie déjà clôturés.
  const r1 = retroImpact(date, s.today, a.from, toN), r0 = retroImpact(a.date, s.today, a.from, a.to);
  const retro = r1 || r0 ? { months: (r1 ?? r0)!.months.length >= (r0?.months.length ?? 0) ? (r1 ?? r0)!.months : r0!.months, amount: (r1?.amount ?? 0) - (r0?.amount ?? 0), payMonth: (r1 ?? r0)!.payMonth } : null;
  const ctry = a.cur === 'GBP' ? 'UK' : 'FR';
  const maxM = s.config.retro.maxMonths[ctry];
  const over = !!retro && retro.months.length > maxM;
  const save = () => {
    const ch: string[] = [];
    if (toN !== a.to) ch.push(L(`salaire ${fmt(a.to, a.cur)} vers ${fmt(toN, a.cur)}`, `salary ${fmt(a.to, a.cur)} to ${fmt(toN, a.cur)}`));
    if (date !== a.date) ch.push(L(`date d’effet au ${fmtDate(date, { short: true })}`, `effective date ${fmtDate(date, { short: true })}`));
    const bN = bonus.trim() === '' ? a.bonus : num(bonus) ?? a.bonus;
    if (bN !== a.bonus) ch.push(L(`bonus ${fmt(a.bonus ?? 0, a.cur)} vers ${fmt(bN ?? 0, a.cur)}`, `bonus ${fmt(a.bonus ?? 0, a.cur)} to ${fmt(bN ?? 0, a.cur)}`));
    if (!ch.length) { onClose(); return; }
    editApplied(pid, { to: toN, date, bonus: bN }, who, s.today, ch.join(', ') + (why.trim() ? ` (${why.trim()})` : ''));
    done(over ? L('Correction enregistrée, en attente de validation par la DRH. Le rappel partira après validation.', 'Change saved, awaiting HR director approval. Back pay will follow approval.') : retro && retro.amount !== 0 ? L('Dossier mis à jour, rappel ajouté au prochain export de paie, correction tracée', 'Record updated, back pay added to the next payroll export, change logged') : L('Dossier mis à jour, la correction est tracée', 'Record updated, the change is logged'));
  };
  return (
    <Modal title={L(`Modifier la revue de salaire ${a.cycle}`, `Edit the ${a.cycle} salary review`)} sub={byId(pid)?.name} onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>{L('Annuler', 'Cancel')}</button><button className="btn primary" onClick={save}>{over ? L('Envoyer en validation', 'Send for approval') : L('Enregistrer', 'Save')}</button></>}>
      <div className="cr-edit-f">
        <label>{L('Nouveau salaire', 'New salary')} ({a.cur === 'GBP' ? '£' : '€'})<input className="input" inputMode="decimal" value={to} aria-label={L('Nouveau salaire', 'New salary')} onChange={e => { setTo(e.target.value); const n = num(e.target.value); if (n && a.from) setP(String(Math.round((n / a.from - 1) * 1000) / 10).replace('.', LANG === 'en' ? '.' : ',')); }} /></label>
        <label>{L('Augmentation', 'Raise')} (%)<input className="input" inputMode="decimal" value={p} aria-label={L('Augmentation en pourcentage', 'Raise in percent')} onChange={e => { setP(e.target.value); const n = num(e.target.value); if (n !== undefined) setTo(String(Math.round(a.from * (1 + n / 100)))); }} /></label>
        <label>{L('Date d’effet', 'Effective date')}<input className="input" type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
        {a.bonus !== null && <label>{L(`Bonus ${a.bonusYear}`, `${a.bonusYear} bonus`)} ({a.cur === 'GBP' ? '£' : '€'})<input className="input" inputMode="decimal" value={bonus} aria-label={L('Bonus', 'Bonus')} onChange={e => setBonus(e.target.value)} /></label>}
        <label>{L('Motif de la correction', 'Reason for the change')}<input className="input" value={why} placeholder={L('Facultatif', 'Optional')} onChange={e => setWhy(e.target.value)} /></label>
        {retro && retro.amount !== 0 && <div className={'callout' + (over ? ' warn' : '')} data-testid="retro"><span className="ico">↺</span><div><b>{L('Effet rétroactif', 'Retroactive effect')}</b><div className="faint">{retroText(retro, n => fmt(n, a.cur))}</div>{over && <div className="faint">{L(`Au-delà de ${maxM} mois de rétroactivité (règle ${ctry === 'UK' ? 'Royaume-Uni' : 'France'}), la correction part en validation chez la ${s.config.retro.approver === 'drh' ? 'DRH' : 'HRBP'}.`, `Beyond ${maxM} months of retroactivity (${ctry === 'UK' ? 'UK' : 'France'} rule), the change goes to the ${s.config.retro.approver === 'drh' ? 'HR director' : 'HRBP'} for approval.`)}</div>}</div></div>}
        <small className="faint">{L(`Avant la revue : ${fmt(a.from, a.cur)}. La correction remplace l’entrée datée, l’export paie suit.`, `Before the review: ${fmt(a.from, a.cur)}. The change replaces the dated entry, the payroll export follows.`)}</small>
      </div>
    </Modal>
  );
}
