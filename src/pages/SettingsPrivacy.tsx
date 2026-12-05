// Administration : anonymiser un dossier candidat (Recrutement) et purge automatique des anciens salariés (Core HR).
import React, { useState } from 'react';
import { useStore, ROLE_PERSON } from '../store';
import { personById } from '../data';
import { askVela } from '../askVela';
import { fmtDate, norm } from '../util';
import { LANG, t as tx } from '../i18n';
import { MOVE_L, qualifyMove, ruleText } from '../moves';
import { CAND_ERASED, CAND_KEPT, ALUMNI_ERASED, ALUMNI_KEPT, COUNTRY_L, PURGE_WHY, purgeDate, purgeDue, nextRun } from '../privacy';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
const me = (s: { role: string }) => personById(ROLE_PERSON[s.role as keyof typeof ROLE_PERSON])?.name ?? 'Admin HRIS';

export function CandAnon() {
  const { s, act } = useStore();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState('');
  const live = s.candidates.filter(c => !c.anon);
  const hits = q.trim().length >= 2 ? live.filter(c => norm(c.name).includes(norm(q))).slice(0, 5) : [];
  const done = s.candidates.filter(c => c.anon);
  const c = s.candidates.find(x => x.id === sel);
  return (
    <div className="card col" data-testid="adm-anon">
      <h3>{L('Anonymiser un dossier candidat', 'Anonymise a candidate file')}</h3>
      <p className="muted" style={{ margin: 0 }}>{L('À la demande du candidat ou à la fin de la durée de conservation. L’anonymisation est définitive : on ne peut plus retrouver la personne, mais le dossier continue de compter dans les statistiques de recrutement et dans le benchmark de rémunération.', 'At the candidate’s request or at the end of the retention period. Anonymisation is final: the person can no longer be identified, but the file still counts in recruiting statistics and in the pay benchmark.')}</p>
      <div className="grid2">
        <div className="col" style={{ gap: 4 }}><b>{L('Effacé', 'Erased')}</b><small className="faint">{CAND_ERASED()}</small></div>
        <div className="col" style={{ gap: 4 }}><b>{L('Gardé pour les statistiques', 'Kept for statistics')}</b><small className="faint">{CAND_KEPT()}</small></div>
      </div>
      <input className="input" value={q} onChange={e => { setQ(e.target.value); setSel(''); }} placeholder={L('Nom du candidat', 'Candidate name')} aria-label={L('Rechercher un candidat', 'Search a candidate')} data-testid="anon-search" />
      {hits.map(h => <button key={h.id} className={'adm-row link' + (sel === h.id ? ' on' : '')} style={{ textAlign: 'left' }} onClick={() => setSel(h.id)}><span>{h.name}</span><span className="faint">{h.current}</span></button>)}
      {c && !c.anon && <div className="row" style={{ gap: 6 }}><button className="btn sm primary" data-testid="anon-go" onClick={() => { act.anonymizeCand(c.id, me(s)); setSel(''); setQ(''); act.toast(L('Dossier anonymisé', 'File anonymised')); }}>{L(`Anonymiser le dossier de ${c.name}`, `Anonymise ${c.name}’s file`)}</button><button className="btn sm ghost" onClick={() => setSel('')}>{L('Annuler', 'Cancel')}</button></div>}
      <p className="faint" style={{ margin: 0 }}>{L('À la voix : « Anonymise le dossier de Nora Valette ».', 'By voice: “Anonymise Nora Valette’s file”.')} <button className="link" onClick={() => askVela(L('Anonymise le dossier de Nora Valette', 'Anonymise Nora Valette’s file'))}>{L('Essayer', 'Try it')}</button></p>
      {done.length > 0 && <>
        <h4 style={{ margin: '6px 0 0' }}>{L(`Dossiers anonymisés (${done.length})`, `Anonymised files (${done.length})`)}</h4>
        {done.map(d => <div key={d.id} className="adm-row" data-testid="anon-row"><span className="anon-name">{d.name}</span><small className="faint">{L(`${d.source} · ${d.match} % · le ${fmtDate(d.anon!.date, { short: true })} par ${d.anon!.by}`, `${d.source} · ${d.match}% · on ${fmtDate(d.anon!.date, { short: true })} by ${d.anon!.by}`)}</small></div>)}
      </>}
    </div>
  );
}

export function AlumniPurge() {
  const { s, act } = useStore();
  const cfg = s.config.purge;
  const [why, setWhy] = useState<Record<string, string>>({});
  const due = purgeDue(s.alumni, cfg, s.today);
  const live = s.alumni.filter(a => !a.anon).sort((a, b) => purgeDate(a, cfg).localeCompare(purgeDate(b, cfg)));
  const gone = s.alumni.filter(a => a.anon);
  return (
    <div className="card col" data-testid="adm-purge">
      <h3>{L('Purge des anciens salariés', 'Former employee purge')}</h3>
      <p className="muted" style={{ margin: 0 }}>{L('Quand la durée de conservation de son pays est dépassée, Orla anonymise automatiquement le dossier d’un ancien salarié. Les statistiques (effectifs, turnover, rémunération, ancienneté) restent justes. Une personne réembauchée garde son identifiant unique et n’est pas purgée.', 'When the retention period of their country is over, Orla automatically anonymises a former employee’s file. Statistics (headcount, turnover, pay, tenure) stay accurate. A rehired person keeps their unique ID and is not purged.')}</p>
      <label className="check"><input type="checkbox" checked={cfg.on} onChange={e => act.setPurge({ on: e.target.checked })} /><span>{L(`Purge automatique, chaque 1er du mois (prochain passage le ${fmtDate(nextRun(s.today))})`, `Automatic purge, on the 1st of each month (next run on ${fmtDate(nextRun(s.today))})`)}</span></label>
      {(['FR', 'UK'] as const).map(c => (
        <div key={c} className="col" style={{ gap: 2 }} data-country={c}>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><b style={{ minWidth: 120 }}>{COUNTRY_L(c)}</b><span>{L('Conserver', 'Keep for')}</span>
            <select className="input" style={{ width: 'auto' }} value={cfg.years[c]} aria-label={L(`Durée pour ${COUNTRY_L(c)}`, `Period for ${COUNTRY_L(c)}`)} onChange={e => act.setPurge({ years: { ...cfg.years, [c]: Number(e.target.value) } })}>{[3, 4, 5, 6, 7, 10].map(n => <option key={n} value={n}>{L(`${n} ans`, `${n} years`)}</option>)}</select>
            <span className="faint">{L('après le départ', 'after leaving')}</span></div>
          <small className="faint">{PURGE_WHY[c]()}</small>
        </div>))}
      <div className="grid2">
        <div className="col" style={{ gap: 4 }}><b>{L('Effacé', 'Erased')}</b><small className="faint">{ALUMNI_ERASED()}</small></div>
        <div className="col" style={{ gap: 4 }}><b>{L('Gardé pour les statistiques', 'Kept for statistics')}</b><small className="faint">{ALUMNI_KEPT()}</small></div>
      </div>
      <h4 style={{ margin: '6px 0 0' }}>{L(`Prochain passage : ${due.length} ${due.length > 1 ? 'dossiers' : 'dossier'}`, `Next run: ${due.length} file${due.length > 1 ? 's' : ''}`)}</h4>
      <div className="scroll-x"><table className="t" data-testid="purge-list"><thead><tr><th>{L('Ancien salarié', 'Former employee')}</th><th>{L('Pays', 'Country')}</th><th>{L('Départ', 'Left')}</th><th>{L('Purge prévue', 'Purge date')}</th><th></th></tr></thead><tbody>
        {live.map(a => { const b = cfg.blocks[a.id]; const d = purgeDate(a, cfg); return (
          <tr key={a.id} data-alum={a.id}>
            <td><b>{a.name}</b><small className="faint" style={{ display: 'block' }}>{`${a.uid} · ${a.job}`}</small></td><td>{COUNTRY_L(a.country)}</td><td className="num">{fmtDate(a.left, { short: true })}</td>
            <td className="num">{b ? <span className="pill warn">{L('Bloquée', 'Blocked')}</span> : <>{fmtDate(d, { short: true })}{d <= s.today && <small className="faint" style={{ display: 'block' }}>{L('au prochain passage', 'at next run')}</small>}</>}{b && <small className="faint" style={{ display: 'block' }}>{L(`${b.reason}, par ${b.by}`, `${tx(b.reason)}, by ${b.by}`)}</small>}</td>
            <td>{b ? <button className="btn sm ghost" onClick={() => act.blockPurge(a.id, null, me(s))}>{L('Débloquer', 'Unblock')}</button>
              : <span className="row" style={{ gap: 4 }}><input className="input sm" style={{ width: 150 }} placeholder={L('Motif, ex. contentieux', 'Reason, e.g. litigation')} value={why[a.id] ?? ''} onChange={e => setWhy({ ...why, [a.id]: e.target.value })} aria-label={L('Motif du blocage', 'Reason for blocking')} /><button className="btn sm" data-testid="purge-block" disabled={!(why[a.id] ?? '').trim()} onClick={() => { act.blockPurge(a.id, why[a.id].trim(), me(s)); act.toast(L(`Purge bloquée pour ${a.name}`, `Purge blocked for ${a.name}`)); }}>{L('Bloquer', 'Block')}</button></span>}</td>
          </tr>); })}
      </tbody></table></div>
      {due.length > 0 && <button className="btn sm" style={{ alignSelf: 'flex-start' }} data-testid="purge-run" onClick={() => { act.runPurge(); act.toast(L(`${due.length} dossiers anonymisés`, `${due.length} files anonymised`)); }}>{L('Lancer la purge maintenant', 'Run the purge now')}</button>}
      {gone.length > 0 && <><h4 style={{ margin: '6px 0 0' }}>{L(`Déjà purgés (${gone.length})`, `Already purged (${gone.length})`)}</h4>
        {gone.map(a => <div key={a.id} className="adm-row" data-testid="purged-row"><span className="anon-name">{a.name}</span><small className="faint">{`${COUNTRY_L(a.country)} · ${a.dept} · ${a.grade} · ${fmtDate(a.left, { short: true })}`}</small></div>)}</>}
      <p className="faint" style={{ margin: 0 }}>{L('À la voix : « Bloque la purge de Priya Natarajan, contentieux en cours », « Passe la conservation au Royaume-Uni à 7 ans », « Qui sera purgé le mois prochain ? ».', 'By voice: “Block the purge for Priya Natarajan, ongoing litigation”, “Set UK retention to 7 years”, “Who will be purged next month?”.')}</p>
    </div>
  );
}

/** Core HR : définition de la promotion, de l'évolution et de la mobilité. */
export function MovesSettings() {
  const { s, act } = useStore();
  const c = s.config.moves;
  const set = (p: Partial<typeof c>) => act.setConfig({ moves: { ...c, ...p } } as never);
  const ex: [string, string, number][] = [['G8', 'G9', 8], ['G9', 'G9', 12], ['G9', 'G9', 5], ['G9', 'G9', 0]];
  return (
    <div className="card col" data-testid="adm-moves">
      <h3>{L('Promotion, évolution, mobilité', 'Promotion, progression, lateral move')}</h3>
      <p className="muted" style={{ margin: 0 }}>{L('Quand quelqu’un change de poste (embauche interne sur une offre, changement de position), Orla qualifie l’événement du core HR avec cette règle. Le HRBP peut le requalifier sur l’événement. La qualification alimente le taux de promotion du reporting et la revue de rémunération.', 'When someone changes job (internal hire on a job ad, position change), Orla qualifies the core HR event with this rule. The HRBP can requalify it on the event. The qualification feeds the promotion rate in reporting and the pay review.')}</p>
      <label className="check"><input type="checkbox" checked={c.gradeUp} onChange={e => set({ gradeUp: e.target.checked })} /><span>{L('Un grade supérieur est toujours une promotion', 'A higher grade is always a promotion')}</span></label>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><span>{L('À grade égal, promotion à partir de', 'Same grade: promotion from')}</span><select className="input" style={{ width: 'auto' }} aria-label={L('Seuil de promotion', 'Promotion threshold')} value={c.pct} onChange={e => set({ pct: Number(e.target.value) })}>{[5, 8, 10, 12, 15, 20].map(n => <option key={n} value={n}>{`${n} %`}</option>)}</select><span>{L('d’augmentation', 'raise')}</span></div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><span>{L('Évolution à partir de', 'Progression from')}</span><select className="input" style={{ width: 'auto' }} aria-label={L('Seuil d’évolution', 'Progression threshold')} value={c.evoMin} onChange={e => set({ evoMin: Number(e.target.value) })}>{[0, 1, 2, 3, 5].map(n => <option key={n} value={n}>{`${n} %`}</option>)}</select><span>{L('d’augmentation, en dessous : mobilité', 'raise, below: lateral move')}</span></div>
      <p className="faint" style={{ margin: 0 }} data-testid="moves-rule">{ruleText(c)}</p>
      <div className="col" style={{ gap: 4 }}>{ex.map(([a, b, p]) => { const q = qualifyMove(a, b, p, c); return <div key={a + b + p} className="adm-row"><span className="num">{`${a} → ${b}, +${p} %`}</span><span className="pill">{MOVE_L[q.kind]()}</span></div>; })}</div>
      <p className="faint" style={{ margin: 0 }}>{L('À la voix : « Une promotion, c’est un changement de grade ou au moins 8 % d’augmentation ».', 'By voice: “A promotion means a grade change or at least an 8% raise”.')}</p>
    </div>
  );
}

/** Core HR : rétroactivité autorisée par pays et validation au-delà. */
export function RetroSettings() {
  const { s, act } = useStore();
  const c = s.config.retro;
  const set = (p: Partial<typeof c>) => act.setConfig({ retro: { ...c, ...p } } as never);
  return (
    <div className="card col" data-testid="adm-retro">
      <h3>{L('Dates d’effet rétroactives', 'Retroactive effective dates')}</h3>
      <p className="muted" style={{ margin: 0 }}>{L('Un changement de salaire, de poste ou de temps de travail peut avoir une date d’effet passée. Orla ne modifie jamais un bulletin déjà émis : elle calcule le rappel ou le trop-perçu mois par mois et l’ajoute au prochain export de paie. Le bonus au prorata et les rapports sont recalculés à la bonne date, et le profil affiche « effet au X, saisi le Y ».', 'A change in salary, job or working time can have a past effective date. Orla never changes a payslip already issued: it computes back pay or overpayment month by month and adds it to the next payroll export. Prorated bonus and reports are recalculated at the right date, and the profile shows “effective X, entered Y”.')}</p>
      {(['FR', 'UK'] as const).map(k => <div key={k} className="row" style={{ gap: 8, flexWrap: 'wrap' }}><b style={{ minWidth: 120 }}>{COUNTRY_L(k)}</b><span>{L('Sans validation jusqu’à', 'No approval up to')}</span>
        <select className="input" style={{ width: 'auto' }} aria-label={L(`Rétroactivité ${COUNTRY_L(k)}`, `Retroactivity ${COUNTRY_L(k)}`)} value={c.maxMonths[k]} onChange={e => set({ maxMonths: { ...c.maxMonths, [k]: Number(e.target.value) } })}>{[0, 1, 2, 3, 6, 12].map(n => <option key={n} value={n}>{L(`${n} mois`, `${n} month${n > 1 ? 's' : ''}`)}</option>)}</select></div>)}
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><span>{L('Au-delà, validation par', 'Beyond that, approval by')}</span><select className="input" style={{ width: 'auto' }} value={c.approver} onChange={e => set({ approver: e.target.value as 'drh' | 'hrbp' })}><option value="drh">{L('la DRH', 'the HR director')}</option><option value="hrbp">{L('le HRBP du périmètre', 'the HRBP of the scope')}</option></select></div>
      <p className="faint" style={{ margin: 0 }}>{L('Chaque changement rétroactif est tracé dans le journal d’audit, avec le montant du rappel.', 'Each retroactive change is logged in the audit trail, with the back pay amount.')}</p>
    </div>
  );
}
