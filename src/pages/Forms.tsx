import { LANG, t as tl } from '../i18n';
// Formulaires : vue manager (à compléter, dictée, reformulation, traduction, aide au feedback) et vue HRBP/DRH (at a glance).
import React, { useState } from 'react';
import { useStore, ROLE_PERSON } from '../store';
import { Avatar, Modal } from '../ui';
import { fmtDate } from '../util';
import { Mini } from '../team';
import { orgPeople } from '../OrgChart';
import { MicButton } from '../voice';
import { FormInst, TPL_L, formLabel, PERF_L, WB_L, rephrase, translate, SOLO, isDone, WB10_ALERT, COMPETENCIES } from '../forms';
import { FormDoc, formObjectives } from './FormDoc';
import { ExportMenu, OrgFilters, applyOrgF, NO_F, OrgF } from '../ExportMenu';
import { CalibrationCard } from './Calibration';

const RICH = (t: FormInst['tpl']) => t === 'revue' || t === 'pro' || t === 'bienetre';
import { cap } from '../claude';

const ST: Record<string, [string, string]> = { a_faire: ['À faire', 'warn'], en_cours: ['En cours', 'info'], termine: ['Terminé', 'good'] };
const Pill = ({ st }: { st: string }) => <span className={'pill ' + ST[st][1]}>{ST[st][0]}</span>;

// ---------- Manager ----------
export function TeamForms({ people, me }: { people: Mini[]; me: string }) {
  const { s, act } = useStore();
  const [open, setOpen] = useState<FormInst | null>(null);
  const [st, setSt] = useState<'cours' | 'fini' | 'tous'>('cours');
  const ids = people.map(p => p.id);
  const direct = people.filter(p => p.managerId === me).map(p => p.id);
  const mine = s.forms.filter(f => !SOLO(f.tpl) && f.mgrStatus !== 'termine' && (f.tpl === 'upward' ? f.person === me : direct.includes(f.person)));
  const team = s.forms.filter(f => ids.includes(f.person) && f.tpl !== 'upward' && !SOLO(f.tpl));
  const all = team.filter(f => st === 'tous' || (st === 'fini' ? isDone(f) : !isDone(f) && !f.past)).sort((a, b) => st === 'cours' ? a.due.localeCompare(b.due) : b.due.localeCompare(a.due));
  const P = (id: string) => orgPeople(s).find(p => p.id === id);
  return (
    <>
      <section className="card fm-mine">
        <div className="card-h"><h3>À compléter par moi <span className="todo-n" style={{ marginLeft: 6 }}>{mine.length}</span></h3><span className="faint">Ouvre un formulaire puis « Remplir avec Vela » : Vela te pose les questions et préremplit tout</span></div>
        {!mine.length && <p className="faint">Tout est à jour.</p>}
        <div className="fm-cards">{mine.map(f => { const p = P(f.person); const up = f.tpl === 'upward'; const target = up ? P(P(me)?.managerId ?? '') : p; return (
          <button key={f.id} className="fm-card" onClick={() => setOpen(f)}>
            {target && <Avatar name={target.name} hue={target.hue} size="md" />}
            <span><b>{TPL_L[f.tpl]}{up ? ` : ${target?.name}` : ''}</b><small className="faint">{up ? 'Ton retour sur ton propre manager' : `${p?.name} · ${f.tpl === 'pro' ? 'préparation' : 'auto-évaluation'} ${({ a_faire: 'à faire', en_cours: 'en cours', termine: 'terminée' } as Record<string, string>)[f.selfStatus]}`}</small><small className="faint">Échéance {fmtDate(f.due, { short: true })}</small></span>
            <span className="btn sm primary">Compléter</span>
          </button>
        ); })}</div>
      </section>
      <section className="card">
        <div className="card-h"><h3>Formulaires de l’équipe</h3>
          <div className="row" style={{ gap: 8 }}><div className="seg" role="group" aria-label="Statut" style={{ marginTop: 0 }}>{([['cours', 'En cours'], ['fini', 'Terminés'], ['tous', 'Tous']] as const).map(([k, l]) => <button key={k} className={st === k ? 'on' : ''} onClick={() => setSt(k)}>{l} <span className="faint">{team.filter(f => k === 'tous' || (k === 'fini' ? isDone(f) : !isDone(f) && !f.past)).length}</span></button>)}</div></div>
        </div>
        {!all.length && <p className="faint">Aucun formulaire.</p>}
        <div className="scroll-x"><table className="t resp">
          <thead><tr><th>Collaborateur</th><th>Formulaire</th><th>Auto-évaluation</th><th>Partie manager</th><th>Échéance</th></tr></thead>
          <tbody>{all.map(f => { const p = P(f.person); return (
            <tr key={f.id} className="click" onClick={() => setOpen(f)}>
              <td className="lead">{p && <span className="person-l"><Avatar name={p.name} hue={p.hue} size="sm" /><span><b>{p.name}</b><small>{p.title}</small></span></span>}</td>
              <td data-label="Formulaire">{formLabel(f)}</td><td data-label="Auto-évaluation"><Pill st={f.selfStatus} /></td><td data-label="Partie manager"><Pill st={f.mgrStatus} /></td><td data-label="Échéance">{f.past ? `Signé le ${fmtDate(f.signed ?? f.due, { short: true })}` : fmtDate(f.due, { short: true })}</td>
            </tr>
          ); })}</tbody>
        </table></div>
      </section>
      {open && (RICH(open.tpl) ? <FormDoc f={s.forms.find(x => x.id === open.id)!} mode="mgr" onClose={() => setOpen(null)} onProfile={id => { setOpen(null); act.go('profil', id); }} /> : <FormFill f={s.forms.find(x => x.id === open.id)!} onClose={() => setOpen(null)} />)}
    </>
  );
}

function FormFill({ f, onClose }: { f: FormInst; onClose: () => void }) {
  const { s, act } = useStore();
  const p = orgPeople(s).find(x => x.id === f.person);
  const up = f.tpl === 'upward';
  const boss = up ? orgPeople(s).find(x => x.id === p?.managerId) : null;
  const [perf, setPerf] = useState(f.mgrPerf ?? 0);
  const [wb, setWb] = useState(f.wellbeing ?? 0);
  const [a, setA] = useState(f.strengths ?? '');
  const [b, setB] = useState(f.improve ?? '');
  const [t, setT] = useState(f.text ?? '');
  const gap = !up && f.selfPerf && perf && Math.abs(f.selfPerf - perf) >= 2;
  const done = f.mgrStatus === 'termine';
  const save = (final: boolean) => { act.updateForm(f.id, { mgrPerf: perf || undefined, wellbeing: wb || f.wellbeing, strengths: a, improve: b, text: t, mgrStatus: final ? 'termine' : 'en_cours' }); act.toast(final ? 'Formulaire envoyé' : 'Brouillon enregistré'); onClose(); };
  return (
    <Modal wide title={up ? `Feedback à ${boss?.name}` : `${TPL_L[f.tpl]} · ${p?.name}`} sub={up ? 'Ton retour reste bienveillant et factuel. Vela peut t’aider à le formuler.' : `Partie manager · échéance ${fmtDate(f.due)}`} onClose={onClose}
      footer={done ? <button className="btn primary" onClick={onClose}>Fermer</button> : <><button className="btn" onClick={() => save(false)}>Enregistrer le brouillon</button><button className="btn primary" onClick={() => save(true)} disabled={up ? !t.trim() : !perf}>Envoyer</button></>}>
      {up ? <>
        <FeedbackHelper boss={boss?.name ?? 'ton manager'} onDraft={setT} />
        <TextAI label={`Ton feedback à ${boss?.name.split(' ')[0]}`} value={t} onChange={setT} demo="J’apprécie la clarté des priorités données en début de trimestre. J’aimerais plus de visibilité sur les arbitrages budgétaires pour mieux préparer l’équipe." disabled={done} />
      </> : <>
        {f.selfStatus === 'termine' && f.selfPerf && <div className="fm-self"><span className="faint">Auto-évaluation de {p?.name.split(' ')[0]} :</span> <b>{PERF_L[f.selfPerf]}</b>{f.wellbeing ? <> · bien-être <b>{WB_L[f.wellbeing]}</b></> : null}</div>}
        <div className="fm-rate"><span>Note de performance</span><div className="seg" role="group" aria-label="Note de performance">{[1, 2, 3, 4, 5].map(n => <button key={n} className={perf === n ? 'on' : ''} disabled={done} onClick={() => setPerf(n)} title={PERF_L[n]}>{n}</button>)}</div><small className="faint">{PERF_L[perf]}</small></div>
        {gap && <div className="fm-alert">Vela : ta note est éloignée de l’auto-évaluation ({f.selfPerf} contre {perf}). Prévois des exemples concrets pour l’entretien.</div>}
        {f.tpl === 'revue' && <div className="fm-rate"><span>Bien-être perçu</span><div className="seg" role="group" aria-label="Bien-être">{[1, 2, 3, 4, 5].map(n => <button key={n} className={wb === n ? 'on' : ''} disabled={done} onClick={() => setWb(n)} title={WB_L[n]}>{n}</button>)}</div><small className="faint">{WB_L[wb]}</small></div>}
        <TextAI label="Points forts" value={a} onChange={setA} demo={`${p?.name.split(' ')[0]} a très bien piloté le lancement du module de suivi, il a su embarquer les Sales et le support.`} disabled={done} />
        <TextAI label="Axes de progrès" value={b} onChange={setB} demo="Il peut déléguer davantage et formaliser plus tôt les arbitrages avec la tech." disabled={done} />
      </>}
    </Modal>
  );
}

/** Partie collaborateur d'un formulaire : auto-évaluation ou préparation de l'entretien de parcours professionnel. */
export function SelfFormFill({ f, onClose }: { f: FormInst; onClose: () => void }) {
  if (RICH(f.tpl)) return <FormDoc f={f} mode="self" onClose={onClose} />;
  return <SelfSimple f={f} onClose={onClose} />;
}
function SelfSimple({ f, onClose }: { f: FormInst; onClose: () => void }) {
  const { act } = useStore();
  const pro = f.tpl === 'pro';
  const [perf, setPerf] = useState(f.selfPerf ?? 0);
  const [wb, setWb] = useState(f.wellbeing ?? 0);
  const [a, setA] = useState(f.selfStrengths ?? '');
  const [b, setB] = useState(f.selfImprove ?? '');
  const done = f.selfStatus === 'termine';
  const save = (final: boolean) => { act.updateForm(f.id, { selfPerf: pro ? undefined : perf || undefined, wellbeing: wb || f.wellbeing, selfStrengths: a, selfImprove: b, selfStatus: final ? 'termine' : 'en_cours' }); act.toast(final ? 'Formulaire envoyé à ton manager' : 'Brouillon enregistré'); onClose(); };
  return (
    <Modal wide title={TPL_L[f.tpl]} sub={`${pro ? 'Ta préparation' : 'Ton auto-évaluation'} · échéance ${fmtDate(f.due)}. Ton manager la voit quand tu l’envoies.`} onClose={onClose}
      footer={done ? <button className="btn primary" onClick={onClose}>Fermer</button> : <><button className="btn" onClick={() => save(false)}>Enregistrer le brouillon</button><button className="btn primary" onClick={() => save(true)} disabled={!pro && !perf}>Envoyer</button></>}>
      {!pro && <div className="fm-rate"><span>Comment évalues-tu ton année ?</span><div className="seg" role="group" aria-label="Note de performance">{[1, 2, 3, 4, 5].map(n => <button key={n} className={perf === n ? 'on' : ''} disabled={done} onClick={() => setPerf(n)} title={PERF_L[n]}>{n}</button>)}</div><small className="faint">{PERF_L[perf]}</small></div>}
      {!pro && <div className="fm-rate"><span>Comment te sens-tu au travail ?</span><div className="seg" role="group" aria-label="Bien-être">{[1, 2, 3, 4, 5].map(n => <button key={n} className={wb === n ? 'on' : ''} disabled={done} onClick={() => setWb(n)} title={WB_L[n]}>{n}</button>)}</div><small className="faint">{WB_L[wb]}</small></div>}
      <TextAI label={pro ? 'Ce que tu veux développer dans les 2 prochaines années' : 'Tes réussites de l’année'} value={a} onChange={setA} demo={pro ? 'J’aimerais prendre en charge l’acquisition payante sur le Royaume-Uni et me former à l’analyse de cohortes.' : 'J’ai lancé les campagnes LinkedIn Ads sur la logistique urbaine : coût par lead divisé par deux et 140 démos générées.'} disabled={done} />
      <TextAI label={pro ? 'Formations ou accompagnement souhaités' : 'Ce que tu veux améliorer'} value={b} onChange={setB} demo={pro ? 'Une formation SQL niveau 2 et un mentorat avec Bastien sur la stratégie growth.' : 'Mieux documenter mes tests A/B pour que l’équipe puisse les réutiliser.'} disabled={done} />
    </Modal>
  );
}

/** Zone de texte avec dictée, reformulations et traduction. */
export function TextAI({ label, value, onChange, demo, disabled }: { label: string; value: string; onChange: (v: string) => void; demo: string; disabled?: boolean }) {
  const [alts, setAlts] = useState<string[] | null>(null);
  const [busy, setBusy] = useState('');
  return (
    <div className="field fm-text">
      <label>{label}</label>
      <textarea className="input" rows={3} value={value} onChange={e => onChange(e.target.value)} disabled={disabled} placeholder="Dicte ou écris ton commentaire" />
      {!disabled && <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <MicButton onText={onChange} demoText={demo} className="btn sm voice" />
        <button type="button" className="btn sm" disabled={!value.trim() || !!busy} onClick={async () => { setBusy('r'); setAlts(await rephrase(value)); setBusy(''); }}><span className="ai-chip">IA</span>{busy === 'r' ? 'Vela réfléchit…' : 'Proposer des reformulations'}</button>
        <button type="button" className="btn sm" disabled={!value.trim() || !!busy} onClick={async () => { setBusy('t'); onChange(await translate(value, LANG === 'en' ? 'fr' : 'en')); setBusy(''); }}><span className="ai-chip">IA</span>{busy === 't' ? 'Traduction…' : (LANG === 'en' ? 'Traduire en français' : 'Traduire en anglais')}</button>
      </div>}
      {alts && <div className="fm-alts">{alts.map((x, i) => <button key={i} type="button" className="fm-alt" onClick={() => { onChange(x); setAlts(null); }}><small className="faint">Proposition {i + 1}, touche pour l’utiliser</small>{x}</button>)}</div>}
    </div>
  );
}

/** Mini conversation guidée pour formuler un feedback à son manager. */
function FeedbackHelper({ boss, onDraft }: { boss: string; onDraft: (t: string) => void }) {
  const Q = [`Quelle situation récente avec ${boss.split(' ')[0]} veux-tu évoquer ?`, 'Qu’as-tu observé concrètement ?', 'Quel effet cela a-t-il eu sur toi ou sur l’équipe ?', 'Qu’est-ce qui t’aiderait à l’avenir ?'];
  const DEMO = ['La préparation du budget 2027', 'Les arbitrages sont arrivés tard, sans explication', 'L’équipe a dû replanifier deux sprints dans l’urgence', 'Être associé plus tôt aux arbitrages, même provisoires'];
  const [on, setOn] = useState(false);
  const [ans, setAns] = useState<string[]>([]);
  const [v, setV] = useState('');
  const i = ans.length;
  const finish = async (all: string[]) => {
    const local = `Lors de ${all[0].charAt(0).toLowerCase() + all[0].slice(1)}, j’ai observé que ${all[1].charAt(0).toLowerCase() + all[1].slice(1)}. Concrètement, ${all[2].charAt(0).toLowerCase() + all[2].slice(1)}. Pour la suite, ce qui m’aiderait : ${all[3].charAt(0).toLowerCase() + all[3].slice(1)}. Merci pour ton écoute.`;
    const sample = await cap('sample');
    if (sample) { try { const r = await sample(`Rédige un feedback ascendant bienveillant, factuel et constructif (modèle situation, comportement, impact, demande) en 3 à 4 phrases, en français, tutoiement, sans tiret long ni astérisques, à partir de : situation "${all[0]}", observation "${all[1]}", impact "${all[2]}", demande "${all[3]}". Réponds uniquement avec le texte.`, { modelTier: 'quick' }); onDraft(r.text.trim()); return; } catch { /* repli */ } }
    onDraft(local);
  };
  if (!on) return <button className="btn sm fm-help" onClick={() => setOn(true)}><span className="ai-chip">IA</span>M’aider à formuler mon feedback avec Vela</button>;
  return (
    <div className="fm-chat">
      {ans.map((x, k) => <React.Fragment key={k}><div className="gmsg vela"><span className="ai-orb xs" /><div className="gbub">{Q[k]}</div></div><div className="gmsg me"><div className="gbub">{x}</div></div></React.Fragment>)}
      {i < Q.length ? <>
        <div className="gmsg vela"><span className="ai-orb xs" /><div className="gbub">{Q[i]}</div></div>
        <form className="row" style={{ gap: 6 }} onSubmit={e => { e.preventDefault(); const x = v.trim() || DEMO[i]; const n = [...ans, x]; setAns(n); setV(''); if (n.length === Q.length) finish(n); }}>
          <input className="input" style={{ flex: 1 }} value={v} onChange={e => setV(e.target.value)} placeholder={DEMO[i]} aria-label="Ta réponse" />
          <MicButton onText={setV} demoText={DEMO[i]} label="" className="btn sm voice" />
          <button className="btn sm primary">Envoyer</button>
        </form>
      </> : <div className="gmsg vela"><span className="ai-orb xs" /><div className="gbub">J’ai rédigé une proposition dans le champ ci-dessous. Relis-la et ajuste-la avant d’envoyer.</div></div>}
    </div>
  );
}

// ---------- HRBP et DRH ----------
const WB_B = ['1 à 2', '3 à 4', '5 à 6', '7 à 8', '9 à 10'];
const WB_BL = ['', 'Très mal', 'Mal', 'Moyen', 'Bien', 'Très bien'];
export function ScopeForms({ people: all }: { people: Mini[] }) {
  const { s, act } = useStore();
  const [of, setOf] = useState<OrgF>(NO_F);
  const people = applyOrgF(all, orgPeople(s), of);
  const ids = people.map(p => p.id);
  const fs = s.forms.filter(f => ids.includes(f.person) && f.tpl !== 'upward' && !f.past);
  const P = (id: string) => orgPeople(s).find(p => p.id === id);
  const tpls = Array.from(new Set(fs.map(f => f.tpl)));
  const rev = fs.filter(f => f.tpl === 'revue');
  const wbf = fs.filter(f => f.tpl === 'bienetre' && f.wb10);
  const perf = [1, 2, 3, 4, 5].map(n => rev.filter(f => f.mgrPerf === n).length);
  const bucket = (v: number) => Math.min(4, Math.floor((v - 1) / 2));
  const wb = [0, 1, 2, 3, 4].map(b => wbf.filter(f => bucket(f.wb10!) === b).length);
  const lowPerf = rev.filter(f => f.mgrPerf && f.mgrPerf <= 2);
  const lowWb = wbf.filter(f => f.wb10! <= WB10_ALERT);
  const gaps = rev.filter(f => f.selfPerf && f.mgrPerf && Math.abs(f.selfPerf - f.mgrPerf) >= 2);
  const [list, setList] = useState<{ title: string; forms: FormInst[] } | null>(null);
  const [view, setView] = useState<string | null>(null);
  const byTeam: Record<string, FormInst[]> = {};
  gaps.forEach(f => { const m = P(f.person)?.managerId ?? '?'; (byTeam[m] ||= []).push(f); });
  const Hist = ({ data, labels, title, pick, max5 }: { data: number[]; labels: string[]; title: string; pick: (i: number) => FormInst[]; max5: string }) => {
    const max = Math.max(1, ...data), n = data.reduce((a, b) => a + b, 0);
    return (
      <div className="fm-hist"><h4>{title} <span className="faint">({n} réponses)</span></h4>
        {data.map((v, i) => <button key={i} className="fm-hr fm-click" disabled={!v} onClick={() => setList({ title: `${title} : ${labels[i]}`, forms: pick(i) })}><span>{labels[i]}</span><div className="pbar"><span style={{ width: (v / max) * 100 + '%', background: i < 2 ? 'var(--signal)' : undefined }} /></div><b className="num link">{v}</b></button>)}
        <small className="faint">{max5}</small>
      </div>
    );
  };
  const st = (x: string) => x === 'termine' ? 'Terminé' : x === 'en_cours' ? 'En cours' : 'À faire';
  const rows = () => {
    const head = ['Collaborateur', 'Poste', 'Département', 'Site', 'Manager', 'Formulaire', 'Échéance', 'Partie collaborateur', 'Partie manager', 'Auto-évaluation /5', 'Note manager /5', 'Bien-être /10'];
    return [{ name: 'Formulaires', rows: [head, ...fs.map(f => { const p = P(f.person); return [p?.name, p?.title, p?.dept, p?.location, P(p?.managerId ?? '')?.name, TPL_L[f.tpl], f.due, st(f.selfStatus), SOLO(f.tpl) ? 'Sans objet' : st(f.mgrStatus), f.selfPerf, f.mgrPerf, f.tpl === 'bienetre' ? f.wb10 : undefined]; })] }];
  };
  const camps = s.campaigns.filter(c => s.role === 'drh' || c.by === s.role);
  const en = LANG === 'en', Lg = (fr: string, e: string) => (en ? e : fr);
  const cd = (d: string) => fmtDate(d, { year: false });
  return (
    <>
      {camps.map(c => (
        <section key={c.id} className="card camp-card" data-testid="campaign">
          <div className="card-h"><h3>{Lg(c.label, c.label === 'Revue de mi-année 2027' ? '2027 mid-year review' : c.label)}</h3><span className="pill good">Programmée</span></div>
          <p className="camp-pop" data-noi18n>{Lg(`${c.scope} · ${c.people} collaborateurs${c.joiners ? ` dont ${c.joiners} arrivées prévues` : ''} · ${c.managers} managers · lancée le ${fmtDate(c.launchedAt)}`, `${c.scope === 'Produit et Tech' ? 'Product and Tech' : c.scope} · ${c.people} employees${c.joiners ? ` including ${c.joiners} upcoming joiners` : ''} · ${c.managers} managers · launched ${tl(fmtDate(c.launchedAt))}`)}</p>
          <ol className="camp-steps">
            {([[c.open, 'Ouverture des formulaires'], [c.selfDue, 'Fin des auto-évaluations'], [c.mgrDue, 'Fin des entretiens managers'], [c.calib, 'Calibration']] as [string, string][]).map(([d, l], i) => (
              <li key={i}><b>{cd(d)}</b><span>{l}</span></li>
            ))}
          </ol>
          <div className="camp-tags">
            <span className="pill">Objectifs</span><span className="pill">Compétences</span><span className="pill">Note de performance</span><span className="pill">Bien-être</span>
            {c.upward && <span className="pill">Feedback à son manager</span>}
            <span className="faint">Relances automatiques 3 jours avant chaque échéance</span>
          </div>
        </section>
      ))}
      <OrgFilters people={all} all={orgPeople(s)} f={of} set={setOf} />
      <section className="card glance">
        <div className="card-h"><h3>Taux de complétion par formulaire</h3><span className="row" style={{ gap: 8 }}><span className="faint">{fs.length} formulaires sur le périmètre</span><ExportMenu file="orfeo_formulaires" sheets={rows} /></span></div>
        {tpls.map(t => { const l = fs.filter(f => f.tpl === t); const d = l.filter(isDone).length; const pc = Math.round((d / Math.max(1, l.length)) * 100); return (
          <button key={t} className="fm-hr wide fm-click" onClick={() => setList({ title: TPL_L[t], forms: l })}><span>{TPL_L[t]}</span><div className="pbar"><span style={{ width: pc + '%' }} /></div><b className="num">{pc} %</b><small className="faint link">{d}/{l.length}</small></button>
        ); })}
      </section>
      <section className="card">
        <div className="card-h"><h3>Répartition des notes</h3></div>
        <div className="fm-hists">
          <Hist data={perf} labels={[1, 2, 3, 4, 5].map(n => `${n} · ${PERF_L[n]}`)} title="Performance, revue annuelle 2026" pick={i => rev.filter(f => f.mgrPerf === i + 1)} max5="Note globale retenue par le manager" />
          <Hist data={wb} labels={WB_B.map((b, i) => `${b} · ${WB_BL[i + 1]}`)} title="Bien-être 2026" pick={i => wbf.filter(f => bucket(f.wb10!) === i)} max5={`Note sur 10. À ${WB10_ALERT} ou moins, le HRBP recontacte la personne.`} />
        </div>
        <h4 style={{ margin: '16px 0 8px' }}>Notes basses à regarder <span className="faint">({lowPerf.length + lowWb.length})</span></h4>
        <div className="fm-low">
          {lowPerf.map(f => { const p = P(f.person)!; return <button key={f.id} className="person-l" onClick={() => setView(f.id)}><Avatar name={p.name} hue={p.hue} size="sm" /><span><b>{p.name}</b><small>Performance {f.mgrPerf}/5</small></span></button>; })}
          {lowWb.map(f => { const p = P(f.person)!; return <button key={f.id} className="person-l" onClick={() => setView(f.id)}><Avatar name={p.name} hue={p.hue} size="sm" /><span><b>{p.name}</b><small>Bien-être {f.wb10}/10 · à recontacter</small></span></button>; })}
        </div>
      </section>
      <CalibrationCard forms={fs} />
      <section className="card">
        <div className="card-h"><h3>Écarts entre auto-évaluation et manager</h3><span className="faint">Écart de 2 points ou plus, par équipe</span></div>
        {!gaps.length && <p className="faint">Aucun écart significatif.</p>}
        <div className="fm-gaps">{Object.entries(byTeam).map(([m, l]) => { const mg = P(m); return (
          <div key={m} className="fm-gap">
            <div className="row" style={{ gap: 8 }}><span className="pill warn">{l.length} écart{l.length > 1 ? 's' : ''}</span><b>Équipe de {mg?.name}</b></div>
            {l.map(f => { const p = P(f.person)!; return <button key={f.id} className="link" style={{ textAlign: 'left' }} onClick={() => setView(f.id)}>{p.name} : auto-évaluation {f.selfPerf}/5, manager {f.mgrPerf}/5</button>; })}
          </div>
        ); })}</div>
      </section>
      {list && !view && (
        <Modal title={list.title} sub={`${list.forms.length} formulaire${list.forms.length > 1 ? 's' : ''}. Touche une ligne pour ouvrir le formulaire.`} onClose={() => setList(null)}>
          <div className="col" style={{ gap: 2 }}>{list.forms.map(f => { const p = P(f.person); if (!p) return null; return (
            <button key={f.id} className="fm-li" onClick={() => setView(f.id)}>
              <Avatar name={p.name} hue={p.hue} size="sm" /><span className="fm-li-t"><b>{p.name}</b><small className="faint">{p.title}</small></span>
              <span className="row" style={{ gap: 4 }}>{f.tpl === 'bienetre' && f.wb10 ? <span className={'pill ' + (f.wb10 <= WB10_ALERT ? 'warn' : 'good')}>{f.wb10}/10</span> : <StatusPill who="Collab." st={f.selfStatus} />}{!SOLO(f.tpl) && <StatusPill who="Manager" st={f.mgrStatus} />}</span><span className="faint" aria-hidden="true">›</span>
            </button>
          ); })}</div>
        </Modal>
      )}
      {view && (() => { const f = s.forms.find(x => x.id === view)!; const go = (id: string) => { setView(null); setList(null); act.go('profil', id); }; return RICH(f.tpl) ? <FormDoc f={f} mode="view" onClose={() => setView(null)} onProfile={go} /> : <FormView f={f} onClose={() => setView(null)} onProfile={go} />; })()}
    </>
  );
}

const ST_L: Record<string, string> = { a_faire: 'à faire', en_cours: 'en cours', termine: 'terminé' };
const StatusPill = ({ who, st }: { who: string; st: string }) => <span className={'pill ' + (st === 'termine' ? 'good' : st === 'en_cours' ? 'info' : 'warn')}>{who} {ST_L[st]}</span>;

/** Lecture d'un formulaire par les RH : réponses du collaborateur et du manager. La photo ouvre le profil. */
function FormView({ f, onClose, onProfile }: { f: FormInst; onClose: () => void; onProfile: (id: string) => void }) {
  const { s } = useStore();
  const p = orgPeople(s).find(x => x.id === f.person);
  const m = orgPeople(s).find(x => x.id === p?.managerId);
  const gap = f.selfPerf && f.mgrPerf && Math.abs(f.selfPerf - f.mgrPerf) >= 2;
  const fn = p?.name.split(' ')[0] ?? '';
  return (
    <Modal wide title={<div className="row" style={{ gap: 10 }}>{p && <button className="fm-ph" onClick={() => onProfile(p.id)} title="Ouvrir le profil" aria-label={`Ouvrir le profil de ${p.name}`}><Avatar name={p.name} hue={p.hue} size="md" /></button>}<div><h2 style={{ fontSize: 18 }}>{TPL_L[f.tpl]} · {p?.name}</h2><div className="faint">{p?.title} · manager {m?.name ?? 'non renseigné'} · échéance {fmtDate(f.due)}</div></div></div>} onClose={onClose}
      footer={<><button className="btn" onClick={() => p && onProfile(p.id)}>Voir le profil</button><button className="btn primary" onClick={onClose}>Fermer</button></>}>
      <div className="row" style={{ gap: 6 }}><StatusPill who="Collaborateur" st={f.selfStatus} /><StatusPill who="Manager" st={f.mgrStatus} /></div>
      <div className="fm-cols">
        <div className="card flat col" style={{ gap: 6 }}>
          <h4>Partie collaborateur</h4>
          {f.selfStatus === 'a_faire' ? <p className="faint">Pas encore commencée.</p> : <>
            {f.selfPerf ? <span>Auto-évaluation : <b>{f.selfPerf}/5, {PERF_L[f.selfPerf]}</b></span> : null}
            {f.wellbeing ? <span>Bien-être : <b>{f.wellbeing}/5, {WB_L[f.wellbeing]}</b></span> : null}
            <p>{f.selfStrengths || (f.tpl === 'revue' ? `${fn} met en avant la livraison de ses projets du second semestre et sa collaboration avec les équipes voisines.` : `${fn} souhaite développer de nouvelles compétences et prendre plus de responsabilités.`)}</p>
            {f.selfImprove && <p className="faint">{f.selfImprove}</p>}
          </>}
        </div>
        <div className="card flat col" style={{ gap: 6 }}>
          <h4>Partie manager</h4>
          {f.mgrStatus === 'a_faire' ? <p className="faint">Pas encore commencée.</p> : <>
            {f.mgrPerf ? <span>Note : <b>{f.mgrPerf}/5, {PERF_L[f.mgrPerf]}</b></span> : null}
            <p>{f.strengths || `Points forts relevés par ${m?.name.split(' ')[0] ?? 'le manager'} : fiabilité, sens du client et bonne coopération.`}</p>
            {f.improve && <p className="faint">{f.improve}</p>}
          </>}
        </div>
      </div>
      {gap ? <div className="fm-alert">Écart de {Math.abs(f.selfPerf! - f.mgrPerf!)} points entre l’auto-évaluation et la note du manager. À aborder lors de la calibration.</div> : null}
      {f.wellbeing && f.wellbeing <= 2 ? <div className="fm-alert">Bien-être bas ({f.wellbeing}/5). Un échange avec {fn} est recommandé.</div> : null}
    </Modal>
  );
}

/** Page « formulaire » : le formulaire en pleine page, à côté de Vela qui peut le remplir en discutant. */
export function FormPage() {
  const { s, act } = useStore();
  const f = s.forms.find(x => x.id === s.pageArg);
  const me = ROLE_PERSON[s.role];
  if (!f) return <div className="card"><p className="faint">Formulaire introuvable.</p><button className="btn sm" onClick={() => act.go('accueil')}>Retour à l’accueil</button></div>;
  const p = orgPeople(s).find(x => x.id === f.person);
  const mode = f.person === me ? 'self' : p?.managerId === me ? 'mgr' : 'view';
  const back = () => act.go(mode === 'mgr' ? 'equipe' : mode === 'self' ? 'accueil' : 'profil', mode === 'mgr' ? 'forms' : mode === 'view' ? f.person : undefined);
  return <FormDoc inline f={f} mode={mode} onClose={back} />;
}
