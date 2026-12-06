// Formulaire complet, façon suites SIRH : en-tête collaborateur, workflow, sections du modèle.
// Trois modèles détaillés : revue annuelle (objectifs, compétences, notes calculées), entretien de parcours professionnel, bien-être.
// Affiché en fenêtre ou en page (page « formulaire », à côté d’Orla qui peut le remplir en discutant).
import { riskOf, RISK_L, Risk } from '../talentReview';
import { KudosRecap } from './Recognition';
import { EvidenceDraft } from '../veille5';
import { StrengthsPick } from './Skills';
import React, { useEffect, useMemo, useState } from 'react';
import { useStore, ROLE_PERSON } from '../store';
import { Avatar, Modal } from '../ui';
import { fmtDate } from '../util';
import { orgPeople } from '../OrgChart';
import { hash } from '../team';
import { periodOf } from '../objectives';
import { FormInst, PERF_L, PERF_D, OBJ_L, OBJ_D, CMP_L, CMP_D, COMPETENCIES, W_OBJ, W_CMP, FLOW, flowStep, WB10_ALERT, formLabel } from '../forms';
import { askVela } from '../askVela';
import { t } from '../i18n';
import { TextAI } from './Forms';
import { scaleOf, ScaleInput, Hint, shortOf, labelOf, NA, ScaleCfg } from '../scales';

type Mode = 'self' | 'mgr' | 'view';
export type Ans = Record<string, string | number | boolean>;
type S = ReturnType<typeof useStore>['s'];

const OFF = [0, 1, -1, 0, 1, 0, -1, 1];
const QUALS = (dept?: string) => dept === 'Tech' ? ['Diplôme d’ingénieur informatique · 2016', 'Certification AWS Solutions Architect · 2024'] : dept === 'Marketing' ? ['Master Marketing digital · 2018', 'Certification Google Ads · 2025'] : ['Master Management de projet · 2017', 'Certification Scrum Product Owner · 2023'];
const clamp = (n: number) => Math.max(1, Math.min(5, Math.round(n)));
export const dec = (n: number) => n.toFixed(1).replace('.', ',');

/** Objectifs évalués dans la revue 2026 de la personne (avec repli si aucun objectif n'a été saisi). */
export function formObjectives(s: S, pid: string, past?: string): { id: string; title: string; w: number; pct?: number }[] {
  if (past) return [{ id: pid + '-p1', title: `Tenir les engagements de l’équipe en ${past}`, w: 0.5 }, { id: pid + '-p2', title: 'Améliorer la satisfaction des clients internes', w: 0.3 }, { id: pid + '-p3', title: 'Monter en compétence sur un sujet clé du poste', w: 0.2 }];
  const l = (s.objectives[pid] ?? []).filter(o => periodOf(o).id === 'Y2026' || o.active).slice(0, 5);
  if (l.length) { const tw = l.reduce((a, o) => a + (o.weight || 1), 0); return l.map(o => ({ id: o.id, title: o.title, w: (o.weight || 1) / tw, pct: o.progress })); }
  return [{ id: pid + '-x1', title: 'Atteindre les objectifs de l’équipe', w: 0.5 }, { id: pid + '-x2', title: 'Développer une compétence clé', w: 0.5 }];
}

// Entretien de parcours professionnel (article L6315-1 du Code du travail, rédaction de la loi du 24 octobre 2025).
export const PRO_TYPES = ['Entretien périodique (tous les 4 ans)', 'Première année après l’embauche', 'Retour après une longue absence', 'Après la visite médicale de mi-carrière', 'Dans les 2 ans avant 60 ans', 'État des lieux récapitulatif (tous les 8 ans)'];
export const SOUHAIT = ['Rester dans mon poste et l’approfondir', 'Évoluer dans mon métier, avec plus de responsabilités', 'Changer de métier en interne', 'Mobilité géographique', 'Reconversion externe ou projet de transition professionnelle', 'Je ne sais pas encore'];
export const CPF = ['Oui', 'Non', 'Je ne sais pas'];
export const BF: [string, string][] = [['p:bf:poste', 'Liés à mon poste actuel'], ['p:bf:evol', 'Liés à l’évolution de mon emploi'], ['p:bf:perso', 'Liés à un projet personnel']];
export const OUTILS: [string, string][] = [['p:o:bilan', 'Bilan de compétences'], ['p:o:vae', 'Validation des acquis de l’expérience (VAE)'], ['p:o:ptp', 'Projet de transition professionnelle'], ['p:o:cert', 'Formation certifiante']];
const USURE = ['Pas de signe', 'À surveiller', 'Avéré, aménagement nécessaire'];
const FIN: [string, string][] = [['p:fc:tp', 'Passage à temps partiel'], ['p:fc:rp', 'Retraite progressive'], ['p:fc:tut', 'Transmission et tutorat']];
const EDL: [string, string][] = [['p:edl:ent', 'Entretiens de parcours tenus tous les 4 ans'], ['p:formation6', 'Au moins une action de formation suivie, hors formations obligatoires'], ['p:edl:cert', 'Éléments de certification acquis, par la formation ou la VAE'], ['p:edl:prog', 'Progression salariale ou professionnelle']];
export const PRO_DEMO = {
  comp: 'Pilotage de projet, analyse des besoins clients et animation d’ateliers avec les équipes Sales.',
  compEvol: 'Avec l’automatisation du suivi des livraisons, l’analyse de données devient centrale. Une montée en compétence sur la data est conseillée.',
  bilan: 'Poste occupé depuis l’arrivée, périmètre élargi en 2026 au suivi de deux clients grands comptes.',
  persp: 'Le métier évolue vers plus de pilotage produit. Deux postes de Product manager s’ouvriront en 2027 dans le département Produit.',
  besoins: 'Une formation à la conduite de projet et un accompagnement sur la prise de parole.',
  projet: 'Évoluer vers un rôle de référent sur mon domaine d’ici deux ans, avec une première expérience d’encadrement.',
  actions: 'Inscription à la formation conduite de projet au 1er semestre 2027, financée par le plan de développement des compétences. Point à 6 mois sur la prise de référence du domaine.',
};
const WB_TXT = (n: number) => n <= 3 ? 'Charge de travail très forte depuis l’été, je dors mal avant les mises en production.' : n <= 5 ? 'Beaucoup de changements dans l’équipe, je manque de visibilité sur mes priorités.' : n <= 7 ? 'Ça va globalement, avec quelques périodes chargées.' : 'Bonne ambiance dans l’équipe et des projets qui me motivent.';

/** Réponses de démonstration cohérentes avec les statuts et les notes déjà connues. */
export function seedAns(f: FormInst, s: S): Ans {
  // Un formulaire déjà touché dans la session garde exactement ses réponses : pas de valeurs de démo ajoutées ensuite.
  if (f.ans) return { ...f.ans };
  const a: Ans = {};
  const sh = Math.floor(hash(f.person + 'fd') * OFF.length);
  const fill = (k: string, v: string | number | boolean) => { if (a[k] === undefined) a[k] = v; };
  if (f.tpl === 'revue') {
    const objs = formObjectives(s, f.person, f.past);
    const items = [...objs.map(o => 'o:' + o.id), ...COMPETENCIES.map(c => 'c:' + c.id)];
    const side = (who: 'self' | 'mgr', st: string, base?: number) => {
      if (st === 'a_faire') return;
      const b = base ?? 3;
      items.forEach((k, i) => { if (st === 'en_cours' && i >= Math.ceil(items.length / 2)) return; fill(`${k}:${who}`, clamp(b + OFF[(i + sh) % OFF.length] * (i % 3 === 2 ? 1 : 0.6))); });
    };
    side('self', f.selfStatus, f.selfPerf);
    side('mgr', f.mgrStatus, f.mgrPerf);
    if (f.selfStatus === 'termine') fill('selfComment', f.selfStrengths || 'J’ai livré mes projets du second semestre et renforcé la collaboration avec les équipes voisines. Je veux maintenant prendre plus de responsabilités.');
    if (f.mgrStatus === 'termine') {
      const sc = scores(a, objs, 'mgr');
      fill('objScore', Math.round(sc.obj * 10) / 10); fill('cmpScore', Math.round(sc.cmp * 10) / 10);
      fill('global', f.mgrPerf ?? Math.round(sc.obj * W_OBJ + sc.cmp * W_CMP));
      fill('comment', f.strengths || 'Une année solide : les engagements sont tenus et la coopération avec les équipes voisines est appréciée. Pour 2027, l’enjeu est de prendre plus de place dans les arbitrages.');
    }
  }
  if (f.tpl === 'pro' && f.selfStatus !== 'a_faire') {
    fill('p:comp', PRO_DEMO.comp); fill('p:souhait', 1); fill('p:projet', PRO_DEMO.projet); fill('p:besoins', PRO_DEMO.besoins);
    fill('p:bf:evol', true); fill('p:cpf', 0); fill('p:o:cert', true);
  }
  if (f.tpl === 'pro' && f.mgrStatus !== 'a_faire') { fill('p:bilan', PRO_DEMO.bilan); fill('p:formation6', true); }
  if (f.tpl === 'pro' && f.mgrStatus === 'termine') { fill('p:compEvol', PRO_DEMO.compEvol); fill('p:persp', PRO_DEMO.persp); fill('p:info', true); fill('p:actions', PRO_DEMO.actions); }
  if (f.tpl === 'bienetre' && f.wb10) fill('b:comment', WB_TXT(f.wb10));
  return a;
}

export function scores(a: Ans, objs: { id: string; w: number }[], who: 'self' | 'mgr') {
  // « Non applicable » (0) compte comme répondu mais n'entre pas dans les moyennes.
  const ans = objs.filter(o => typeof a[`o:${o.id}:${who}`] === 'number');
  const on = ans.filter(o => a[`o:${o.id}:${who}`] !== NA);
  const tw = on.reduce((x, o) => x + o.w, 0);
  const obj = tw ? on.reduce((x, o) => x + (a[`o:${o.id}:${who}`] as number) * o.w, 0) / tw : 0;
  const all = COMPETENCIES.map(c => a[`c:${c.id}:${who}`]).filter((v): v is number => typeof v === 'number');
  const cs = all.filter(v => v !== NA);
  const cmp = cs.length ? cs.reduce((x, v) => x + v, 0) / cs.length : 0;
  return { obj, cmp, objN: ans.length, cmpN: all.length };
}

/** Échelle de notation, repliée par défaut : libellé et définition de chaque niveau, ou valeurs réglées par l'admin. */
const Scale = ({ title, L, D, note, sc }: { title: string; L: string[]; D: string[]; note: string; sc?: ScaleCfg }) => (
  <details className="fd-scale" data-testid="fd-scale">
    <summary>Comment noter {title} ?</summary>
    {sc?.kind === 'valeurs'
      ? <ul className="fd-vals-help">{sc.values.map(x => <li key={x.label}><b data-noi18n>{labelOf(sc, L, x.score)}</b><small className="faint">{x.score === NA ? t('Exclu des moyennes') : `${t('Compte pour')} ${x.score}/5`}</small></li>)}</ul>
      : <ol>{[1, 2, 3, 4, 5].map(n => <li key={n}><b className="num">{sc?.kind === 'etoiles' ? '★'.repeat(n) : n}</b><span><b>{L[n]}</b><small>{D[n]}</small></span></li>)}</ol>}
    <p className="faint">{note}</p>
  </details>
);
const Other = ({ who, v, sc, L }: { who: string; v?: unknown; sc?: ScaleCfg; L?: string[] }) => typeof v === 'number' ? <span className="pill fd-other" title={sc && L ? labelOf(sc, L, v) : PERF_L[v]}>{who} {sc && L ? shortOf(sc, L, v) : v}</span> : null;

/** Choix entre la note calculée et son arrondi, ou une autre note. */
function ScorePick({ label, sugg, value, onChange, dis, detail }: { label: string; sugg: number; value?: number; onChange: (n: number) => void; dis?: boolean; detail: string }) {
  const r = Math.round(sugg * 10) / 10, rd = clamp(sugg);
  const opts = Array.from(new Set([r, rd]));
  return (
    <div className="fd-score">
      <div><b>{label}</b><small className="faint">{detail}</small></div>
      <div className="fd-score-v"><span className="fd-sugg"><small className="faint">Suggestion</small><b className="num">{sugg ? dec(r) : 'n/a'}</b><small className="faint">/5</small></span>
        {!dis && sugg > 0 && <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {opts.map(o => <button key={o} type="button" className={'btn sm' + (value === o ? ' primary' : '')} onClick={() => onChange(o)}>{o === r && o !== rd ? `Garder ${dec(o)}` : `Arrondir à ${o}`}</button>)}
          {[1, 2, 3, 4, 5].filter(n => n !== rd).map(n => <button key={n} type="button" className={'btn sm ghost' + (value === n ? ' primary' : '')} onClick={() => onChange(n)} title={PERF_L[n]}>{n}</button>)}
        </div>}
        {value !== undefined && <span className="pill accent num">{`${t('Retenue :')} ${Number.isInteger(value) ? value : dec(value)}/5${Number.isInteger(value) ? `, ${t(PERF_L[value])}` : ''}`}</span>}
      </div>
    </div>
  );
}

export function FormDoc({ f, mode, onClose, onProfile, inline }: { f: FormInst; mode: Mode; onClose: () => void; onProfile?: (id: string) => void; inline?: boolean }) {
  const { s, act } = useStore();
  const people = orgPeople(s);
  const p = people.find(x => x.id === f.person);
  const m = people.find(x => x.id === p?.managerId);
  const hrbp = people.find(x => x.id === ROLE_PERSON.hrbp);
  const [a, setA] = useState<Ans>(() => seedAns(f, s));
  const [wb, setWb] = useState<number | undefined>(f.wb10);
  const [err, setErr] = useState('');
  const set = (k: string, v: string | number | boolean) => setA(x => ({ ...x, [k]: v }));
  // Orla remplit le formulaire pendant la discussion : ses réponses arrivent par le store.
  useEffect(() => { if (f.ans) setA(x => ({ ...x, ...f.ans })); }, [f.ans]);
  useEffect(() => { if (f.wb10 !== undefined) setWb(f.wb10); }, [f.wb10]);
  const objs = useMemo(() => formObjectives(s, f.person, f.past), [s.objectives, f.person, f.past]);
  const selfDone = f.selfStatus === 'termine', mgrDone = f.mgrStatus === 'termine';
  const canSelf = mode === 'self' && !selfDone, canMgr = mode === 'mgr' && !mgrDone;
  const showMgr = mode !== 'self';
  const fn = p?.name.split(' ')[0] ?? '';
  const flow = FLOW[f.tpl], step = flowStep(f);
  const sc = scores(a, objs, 'mgr'), ss = scores(a, objs, 'self');
  const so = scaleOf(s, 'obj'), scm = scaleOf(s, 'cmp');
  const sugGlobal = sc.obj && sc.cmp ? (Number(a.objScore ?? sc.obj) * W_OBJ + Number(a.cmpScore ?? sc.cmp) * W_CMP) : 0;
  const seniority = p?.hireDate ? Math.max(0, (Date.parse(s.today) - Date.parse(p.hireDate)) / 31557600000) : null;
  const ptype = Number(a['p:type'] ?? (seniority !== null && seniority < 1 ? 1 : 0));
  const lastPro = f.past ? null : s.forms.find(x => x.person === f.person && x.tpl === 'pro' && x.past)?.signed ?? null;
  const nextPro = `${Number((f.past ? f.signed ?? f.due : f.due).slice(0, 4)) + 4}${(f.past ? f.signed ?? f.due : f.due).slice(4)}`;

  const save = (final: boolean) => {
    setErr('');
    if (final) {
      const r = finalPatch(s, f, mode === 'self' ? 'self' : 'mgr', a, wb);
      if ('err' in r) { setErr(r.err); return; }
      act.updateForm(f.id, r.patch); act.toast(r.toast); onClose(); return;
    }
    act.updateForm(f.id, { ans: a, ...(f.tpl === 'bienetre' ? { wb10: wb } : {}), ...(mode === 'self' || f.tpl === 'bienetre' ? { selfStatus: 'en_cours' as const } : { mgrStatus: 'en_cours' as const }) });
    act.toast('Brouillon enregistré'); onClose();
  };

  const editable = canSelf || canMgr;
  const footer = editable
    ? <>{err && <span className="fd-err">{err}</span>}<button className="btn" onClick={() => save(false)}>Enregistrer le brouillon</button><button className="btn primary" onClick={() => save(true)}>{f.tpl === 'bienetre' ? 'Envoyer ma réponse' : 'Envoyer'}</button></>
    : <>{onProfile && p && <button className="btn" onClick={() => onProfile(p.id)}>Voir le profil</button>}<button className="btn primary" onClick={onClose}>Fermer</button></>;

  return (
    <Shell inline={inline} title={`${formLabel(f)}${mode === 'self' ? '' : ' · ' + (p?.name ?? '')}`} sub={f.past ? `Campagne ${f.past} · signé le ${fmtDate(f.signed ?? f.due)}` : `Échéance ${fmtDate(f.due)}${f.tpl === 'revue' ? ' · période évaluée : année 2026' : ''}`} onClose={onClose} footer={footer}>
      {editable && <div className="fd-vela">
        <span className="ai-orb" aria-hidden="true" />
        <div><b>Remplis ce formulaire en discutant avec Orla</b><small className="faint">Orla te pose les questions une par une, explique comment noter et préremplit tout. Tu relis, puis tu envoies.</small></div>
        <button type="button" className="btn primary sm" onClick={() => { if (!inline) onClose(); act.go('formulaire', f.id); askVela(velaPhrase(f, mode, p?.name ?? '')); }}>◉ Remplir avec Orla</button>
      </div>}
      <div className="fd-head">
        {p && (onProfile ? <button className="fm-ph" onClick={() => onProfile(p.id)} title="Ouvrir le profil" aria-label={`Ouvrir le profil de ${p.name}`}><Avatar name={p.name} hue={p.hue} size="lg" /></button> : <Avatar name={p.name} hue={p.hue} size="lg" />)}
        <div className="fd-id"><b>{p?.name}</b><span className="faint">{p?.title}</span></div>
        <dl className="fd-kv">
          <div><dt>Département</dt><dd>{p?.dept ?? 'n/a'}</dd></div>
          <div><dt>Site</dt><dd>{p?.location ?? 'n/a'}</dd></div>
          <div><dt>Manager</dt><dd>{m?.name ?? 'n/a'}</dd></div>
          <div><dt>Ancienneté</dt><dd>{seniority === null ? 'n/a' : seniority < 1 ? `${Math.max(1, Math.round(seniority * 12))} mois` : `${dec(seniority)} ans`}</dd></div>
        </dl>
      </div>

      {flow.length > 1 ? (
        <div className="fd-flow" aria-label="Workflow">{flow.map((l, i) => <div key={l} className={'fd-step' + (i < step ? ' done' : i === step ? ' on' : '')}><span className="fd-dot">{i < step ? '✓' : i + 1}</span><span>{l}</span></div>)}</div>
      ) : <p className="faint fd-solo">Rempli par le collaborateur uniquement, sans validation. {f.tpl === 'bienetre' ? 'Le manager ne voit pas les réponses individuelles, seuls les RH y ont accès.' : ''}</p>}

      {f.tpl === 'revue' && mode === 'mgr' && p && <KudosRecap pid={p.id} />}
      {f.tpl === 'revue' && mode !== 'self' && p && <StrengthsPick who={p.id} value={String(a['sk:top'] ?? '').split('|').filter(Boolean)} onChange={v => set('sk:top', v.join('|'))} dis={!canMgr} />}
      {f.tpl === 'revue' && <>
        <section className="fd-sec">
          <h4>{`1. Objectifs ${f.past ?? '2026'}`} <small className="faint">{objs.length > 1 ? `${objs.length} objectifs pondérés` : '1 objectif'}</small></h4>
          <Scale title="un objectif" L={OBJ_L} D={OBJ_D} sc={so} note={so.kind === 'valeurs' ? 'On note le résultat obtenu, pas l’effort fourni. « Atteint » est une bonne note. « Non applicable » sert quand l’objectif est devenu sans objet.' : 'On note le résultat obtenu, pas l’effort fourni. 3 veut dire que l’objectif est atteint : c’est une bonne note.'} />
          {objs.map(o => (
            <div key={o.id} className="fd-item">
              <div className="fd-item-t"><span>{o.title}</span><small className="faint">Poids {Math.round(o.w * 100)} %{o.pct !== undefined && !so.progress ? ` · avancement ${o.pct} %` : ''}</small>
                {so.progress && o.pct !== undefined && <div className="fd-prog" data-testid="fd-prog" title={`Avancement ${o.pct} %`}><div className="bar"><i style={{ width: `${Math.min(100, o.pct)}%` }} /></div><small className="faint num">{o.pct} %</small></div>}</div>
              <div className="fd-item-r">
                {showMgr && <Other who="Collab." v={a[`o:${o.id}:self`]} sc={so} L={OBJ_L} />}
                {mode === 'self' ? <ScaleInput sc={so} label={o.title} Lx={OBJ_L} D={OBJ_D} v={a[`o:${o.id}:self`] as number} dis={!canSelf} on={n => set(`o:${o.id}:self`, n)} /> : <ScaleInput sc={so} label={o.title} Lx={OBJ_L} D={OBJ_D} v={a[`o:${o.id}:mgr`] as number} dis={!canMgr} on={n => set(`o:${o.id}:mgr`, n)} />}
              </div>
            </div>
          ))}
        </section>
        <section className="fd-sec">
          <h4>2. Compétences <small className="faint">Référentiel commun Orféo</small></h4>
          <Scale title="une compétence" L={CMP_L} D={CMP_D} sc={scm} note="Appuie-toi sur des situations observées dans l’année. 3 est le niveau attendu d’une personne autonome dans son poste." />
          {COMPETENCIES.map(c => (
            <div key={c.id} className="fd-item">
              <div className="fd-item-t"><span>{c.label}</span><Hint label="Ce qu’on regarde">{c.desc}</Hint></div>
              <div className="fd-item-r">
                {showMgr && <Other who="Collab." v={a[`c:${c.id}:self`]} sc={scm} L={CMP_L} />}
                {mode === 'self' ? <ScaleInput sc={scm} label={c.label} Lx={CMP_L} D={CMP_D} v={a[`c:${c.id}:self`] as number} dis={!canSelf} on={n => set(`c:${c.id}:self`, n)} /> : <ScaleInput sc={scm} label={c.label} Lx={CMP_L} D={CMP_D} v={a[`c:${c.id}:mgr`] as number} dis={!canMgr} on={n => set(`c:${c.id}:mgr`, n)} />}
              </div>
            </div>
          ))}
        </section>
        {mode === 'self' ? (
          <section className="fd-sec">
            <h4>3. Ton bilan</h4>
            {ss.objN + ss.cmpN > 0 && <p className="faint">Ta moyenne : objectifs {ss.obj ? dec(ss.obj) : 'n/a'}/5, compétences {ss.cmp ? dec(ss.cmp) : 'n/a'}/5.</p>}
            <TextAI label="Tes réussites et ce que tu veux développer" value={String(a.selfComment ?? '')} onChange={v => set('selfComment', v)} demo="J’ai lancé les campagnes LinkedIn Ads sur la logistique urbaine : coût par lead divisé par deux et 140 démos générées. J’aimerais prendre en charge l’acquisition payante sur le Royaume-Uni." disabled={!canSelf} />
          </section>
        ) : (
          <section className="fd-sec">
            <h4>3. Synthèse du manager</h4>
            {f.mgrStatus === 'a_faire' && mode === 'view' ? <p className="faint">Pas encore commencée.</p> : <>
              <ScorePick label="Note des objectifs" detail="Moyenne pondérée de tes notes par objectif" sugg={sc.obj} value={a.objScore as number | undefined} dis={!canMgr} onChange={n => set('objScore', n)} />
              <ScorePick label="Note des compétences" detail="Moyenne de tes notes par compétence" sugg={sc.cmp} value={a.cmpScore as number | undefined} dis={!canMgr} onChange={n => set('cmpScore', n)} />
              <ScorePick label="Note globale" detail={`Précalculée : ${Math.round(W_OBJ * 100)} % objectifs et ${Math.round(W_CMP * 100)} % compétences, modifiable`} sugg={sugGlobal} value={a.global as number | undefined} dis={!canMgr} onChange={n => set('global', n)} />
              {canMgr && <Scale title="la performance globale" L={PERF_L} D={PERF_D} note="La note globale résume l’année : les résultats (objectifs) et la manière d’y arriver (compétences). En calibration, les RH comparent les notes entre équipes pour garder la même exigence partout." />}
              {typeof a.global === 'number' && <p className="fd-def"><b>{PERF_L[clamp(Number(a.global))]}</b> : {PERF_D[clamp(Number(a.global))]}</p>}
              {typeof a.global === 'number' && f.selfPerf && Math.abs(f.selfPerf - Number(a.global)) >= 2 && <div className="fm-alert">Écart de {Math.round(Math.abs(f.selfPerf - Number(a.global)))} points avec l’auto-évaluation de {fn} ({f.selfPerf}/5). À préparer pour l’entretien et la calibration.</div>}
              {canMgr && p && f.tpl === 'revue' && <EvidenceDraft pid={p.id} objs={objs} onUse={v => set('comment', v)} />}
              <TextAI label="Commentaire global (obligatoire)" value={String(a.comment ?? '')} onChange={v => set('comment', v)} demo={`${fn} a très bien piloté le lancement du module de suivi, il a su embarquer les Sales et le support. Il peut déléguer davantage et formaliser plus tôt les arbitrages avec la tech.`} disabled={!canMgr} />
              {!f.past && s.talentReview.cfg.riskInForm && p && <RiskAsk pid={p.id} edit={canMgr} />}
            </>}
            {selfDone && a.selfComment ? <div className="fd-quote"><small className="faint">{`Bilan ${deN(fn)}`}</small><p>{String(a.selfComment)}</p></div> : null}
          </section>
        )}
      </>}

      {f.tpl === 'pro' && <>
        <p className="faint fd-legal">Entretien de parcours professionnel, article L6315-1 du Code du travail (loi du 24 octobre 2025) : dans l’année qui suit l’embauche, puis tous les 4 ans, avec un état des lieux récapitulatif tous les 8 ans. Il ne porte pas sur l’évaluation du travail, se déroule pendant le temps de travail et donne lieu à un compte rendu dont une copie est remise au salarié.</p>
        <div className="fd-pro-meta">
          <div className="field"><label>Type d’entretien</label><select className="input" value={ptype} disabled={!canMgr} onChange={e => set('p:type', Number(e.target.value))}>{PRO_TYPES.map((l, i) => <option key={i} value={i}>{l}</option>)}</select></div>
          <dl className="fd-kv fd-kv2"><div><dt>Dernier entretien</dt><dd>{lastPro ? fmtDate(lastPro) : 'Aucun, premier entretien'}</dd></div><div><dt>Prochain entretien</dt><dd>{fmtDate(nextPro)}</dd></div></dl>
        </div>
        {ptype === 2 && <div className="fm-note">Proposé systématiquement au retour d’un congé maternité, d’adoption, parental, de proche aidant, d’un congé sabbatique, d’un arrêt longue maladie ou d’un mandat syndical, si aucun entretien n’a eu lieu dans les 12 mois précédents.</div>}
        <section className="fd-sec">
          <h4>1. Compétences et qualifications</h4>
          <Hint>Les compétences réellement utilisées aujourd’hui, et celles qui compteront demain chez Orféo.</Hint>
          <div className="fd-train"><small className="faint">Qualifications et certifications, issues du profil</small>{QUALS(p?.dept).map(q => <span key={q}>{q}</span>)}</div>
          <TextAI label={mode === 'self' ? 'Compétences que tu mobilises le plus dans ton poste actuel' : `Compétences mobilisées dans le poste actuel, selon ${fn}`} value={String(a['p:comp'] ?? '')} onChange={v => set('p:comp', v)} demo={PRO_DEMO.comp} disabled={!canSelf} />
          <TextAI label="Évolution possible de ces compétences au regard des transformations d’Orféo" value={String(a['p:compEvol'] ?? '')} onChange={v => set('p:compEvol', v)} demo={PRO_DEMO.compEvol} disabled={!canMgr} />
        </section>
        <section className="fd-sec">
          <h4>2. Situation et parcours professionnel</h4>
          <Hint>Ce qui a changé depuis le dernier entretien, et les métiers qui évoluent ou recrutent dans l’entreprise.</Hint>
          <TextAI label="Postes, missions et évolutions depuis le dernier entretien" value={String(a['p:bilan'] ?? '')} onChange={v => set('p:bilan', v)} demo={PRO_DEMO.bilan} disabled={!canMgr} />
          <div className="fd-train"><small className="faint">Formations suivies, issues du profil</small><span>Sécurité et prévention des risques · e-learning · 2026</span><span>Animer une réunion efficace · présentiel · 2025</span></div>
          <TextAI label="Évolution des métiers et perspectives d’emploi dans l’entreprise" value={String(a['p:persp'] ?? '')} onChange={v => set('p:persp', v)} demo={PRO_DEMO.persp} disabled={!canMgr} />
        </section>
        <section className="fd-sec">
          <h4>3. Besoins de formation</h4>
          <Hint>Pour le poste actuel, pour suivre l’évolution de l’emploi, ou pour un projet personnel.</Hint>
          <div className="chips">{BF.map(([k, l]) => <button key={k} type="button" className={'chip' + (a[k] ? ' on' : '')} disabled={!canSelf} onClick={() => set(k, !a[k])}>{l}</button>)}</div>
          <TextAI label="Formations ou accompagnements souhaités" value={String(a['p:besoins'] ?? '')} onChange={v => set('p:besoins', v)} demo={PRO_DEMO.besoins} disabled={!canSelf} />
        </section>
        <section className="fd-sec">
          <h4>4. Souhaits d’évolution professionnelle</h4>
          <Hint>Le souhait de la personne, même s’il dépasse Orféo : reconversion interne ou externe, transition professionnelle, bilan de compétences, VAE.</Hint>
          <div className="field"><label>Souhait principal</label><select className="input" value={Number(a['p:souhait'] ?? 5)} disabled={!canSelf} onChange={e => set('p:souhait', Number(e.target.value))}>{SOUHAIT.map((l, i) => <option key={i} value={i}>{l}</option>)}</select></div>
          <TextAI label="Où te vois-tu dans 2 à 3 ans ?" value={String(a['p:projet'] ?? '')} onChange={v => set('p:projet', v)} demo={PRO_DEMO.projet} disabled={!canSelf} />
          <div className="field"><label>Dispositifs envisagés</label><div className="chips">{OUTILS.map(([k, l]) => <button key={k} type="button" className={'chip' + (a[k] ? ' on' : '')} disabled={!editable} onClick={() => set(k, !a[k])}>{l}</button>)}</div></div>
        </section>
        <section className="fd-sec">
          <h4>5. Compte personnel de formation et conseil en évolution professionnelle</h4>
          <Hint>Le CPF s’active sur moncompteformation.gouv.fr. Le conseil en évolution professionnelle est gratuit et confidentiel.</Hint>
          <div className="field"><label>{mode === 'self' ? 'As-tu activé ton compte personnel de formation (CPF) ?' : `${fn} a-t-il activé son compte personnel de formation (CPF) ?`}</label><div className="seg" role="group" aria-label="CPF activé">{CPF.map((l, i) => <button key={i} type="button" className={a['p:cpf'] === i ? 'on' : ''} disabled={!canSelf} onClick={() => set('p:cpf', i)}>{l}</button>)}</div></div>
          <label className="fd-check"><input type="checkbox" checked={!!a['p:abond']} disabled={!canMgr} onChange={e => set('p:abond', e.target.checked)} /> Orféo peut abonder le CPF pour ce projet</label>
          <label className="fd-check"><input type="checkbox" checked={!!a['p:info']} disabled={!canMgr} onChange={e => set('p:info', e.target.checked)} /> {fn} a été informé(e) sur le CPF, la VAE et le conseil en évolution professionnelle</label>
        </section>
        {ptype === 3 && <section className="fd-sec">
          <h4>6. Mi-carrière : poste de travail et usure professionnelle</h4>
          <div className="fm-note">Entretien organisé dans les 2 mois qui suivent la visite médicale de mi-carrière. Les mesures proposées par le médecin du travail sont évoquées ; l’employeur n’a jamais accès aux données de santé.</div>
          <TextAI label="Adaptation ou aménagement des missions et du poste de travail" value={String(a['p:poste'] ?? '')} onChange={v => set('p:poste', v)} demo="Passage à 2 jours de télétravail et répartition différente des déplacements clients, à revoir dans 6 mois." disabled={!canMgr} />
          <div className="field"><label>Prévention de l’usure professionnelle</label><div className="seg wrap" role="group" aria-label="Usure professionnelle">{USURE.map((l, i) => <button key={i} type="button" className={a['p:usure'] === i ? 'on' : ''} disabled={!canMgr} onClick={() => set('p:usure', i)}>{l}</button>)}</div></div>
        </section>}
        {ptype === 4 && <section className="fd-sec">
          <h4>6. Maintien dans l’emploi et fin de carrière</h4>
          <TextAI label="Conditions de maintien dans l’emploi" value={String(a['p:fin'] ?? '')} onChange={v => set('p:fin', v)} demo="Souhaite rester à temps plein jusqu’en 2028, puis réduire progressivement en transmettant le portefeuille clients." disabled={!canMgr} />
          <div className="field"><label>Aménagements de fin de carrière envisagés</label><div className="chips">{FIN.map(([k, l]) => <button key={k} type="button" className={'chip' + (a[k] ? ' on' : '')} disabled={!editable} onClick={() => set(k, !a[k])}>{l}</button>)}</div></div>
        </section>}
        {ptype === 5 && <section className="fd-sec">
          <h4>6. État des lieux des 8 dernières années</h4>
          {EDL.map(([k, l]) => <label key={k} className="fd-check"><input type="checkbox" checked={!!a[k]} disabled={!canMgr} onChange={e => set(k, e.target.checked)} /> {l}</label>)}
          {!a['p:edl:ent'] && !a['p:formation6'] ? <div className="fm-alert">Ni entretiens réguliers ni formation non obligatoire en 8 ans : Orféo, qui compte plus de 50 salariés, doit abonder le CPF de {fn} (article L6323-13).</div>
            : (!a['p:edl:ent'] || !a['p:formation6']) && <div className="fm-note">Un point à régulariser : vérifie les entretiens manquants ou propose une formation.</div>}
        </section>}
        <section className="fd-sec">
          <h4>{ptype >= 3 ? 7 : 6}. Conclusions</h4>
          <TextAI label="Actions convenues (obligatoire)" value={String(a['p:actions'] ?? '')} onChange={v => set('p:actions', v)} demo={PRO_DEMO.actions} disabled={!canMgr} />
          <p className="faint">Après les signatures, Orla dépose le compte rendu dans le coffre-fort numérique de {fn}. Prochain entretien de parcours au plus tard le {fmtDate(nextPro)}.</p>
        </section>
      </>}

      {f.tpl === 'bienetre' && <>
        <section className="fd-sec">
          <h4>{mode === 'self' ? 'Sur une échelle de 1 à 10, comment te sens-tu au travail en ce moment ?' : `Réponse de ${fn}`}</h4>
          <div className="fd-wb" role="group" aria-label="Note de bien-être">{Array.from({ length: 10 }, (_, i) => i + 1).map(n => <button key={n} type="button" className={'fd-wb-b' + (wb === n ? ' on' : '') + (n <= WB10_ALERT ? ' low' : '')} disabled={!canSelf} onClick={() => setWb(n)}>{n}</button>)}</div>
          <div className="row fd-wb-l"><small className="faint">1 · Très mal</small><small className="faint">10 · Très bien</small></div>
          {wb !== undefined && wb <= WB10_ALERT && <div className="fm-alert">{mode === 'self' ? `Avec une note de 5 ou moins, ${hrbp?.name ?? 'ton HRBP'} te contactera sous 5 jours ouvrés, en toute confidentialité. Ton manager ne voit pas ta réponse.` : `Note de ${wb}/10 : ${hrbp?.name.split(' ')[0] ?? 'le HRBP'} doit recontacter ${fn} sous 5 jours ouvrés.`}</div>}
          {mode === 'view' && f.selfStatus === 'a_faire' && <p className="faint">Pas encore de réponse.</p>}
          <TextAI label={mode === 'self' ? 'Qu’est-ce qui explique ta note ?' : 'Commentaire'} value={String(a['b:comment'] ?? '')} onChange={v => set('b:comment', v)} demo="Beaucoup de changements dans l’équipe ces derniers mois, je manque de visibilité sur mes priorités." disabled={!canSelf} />
          {mode === 'view' && wb !== undefined && wb <= WB10_ALERT && <button className="btn sm" onClick={() => act.toast(`Échange proposé à ${fn} dans ton agenda`)}>◷ Proposer un échange à {fn}</button>}
        </section>
      </>}
    </Shell>
  );
}

/** Fenêtre (depuis une liste) ou page (à côté d’Orla). Défini hors du rendu pour ne pas perdre la saisie en cours. */
function Shell({ inline, title, sub, onClose, footer, children }: { inline?: boolean; title: string; sub: string; onClose: () => void; footer: React.ReactNode; children: React.ReactNode }) {
  if (!inline) return <Modal wide title={title} sub={sub} onClose={onClose} footer={footer}>{children}</Modal>;
  return (
    <div className="card fd-page">
      <div className="fd-page-h"><div><h2>{title}</h2><p className="faint">{sub}</p></div><button className="btn ghost sm" onClick={onClose}>✕ Fermer</button></div>
      {children}
      <div className="fd-page-f">{footer}</div>
    </div>
  );
}

/** Phrase envoyée à Orla par le bouton « Remplir avec Orla » (la même marche à la voix). */
/** « de Hugo Martin », « d’Élise Morel ». */
export const deN = (n: string) => (/^[AEIOUYÉÈÊÂÎaeiouyéèêâî]/.test(n) ? 'd’' : 'de ') + n;
export function velaPhrase(f: FormInst, mode: Mode, name: string) {
  if (mode === 'self') return f.tpl === 'revue' ? 'Je veux faire mon auto-évaluation' : f.tpl === 'bienetre' ? 'Je veux répondre au questionnaire Bien-être 2026' : 'Je veux préparer mon entretien de parcours professionnel';
  return f.tpl === 'pro' ? `Aide-moi à remplir l’entretien de parcours professionnel ${deN(name)}` : `Aide-moi à remplir la revue annuelle ${deN(name)}`;
}

/** Contrôles et mise à jour à l'envoi d'un formulaire (bouton Envoyer ou « envoie » dit à Orla). Passe le workflow à l'étape suivante. */
export function finalPatch(s: S, f: FormInst, mode: 'self' | 'mgr', a: Ans, wb?: number): { err: string } | { patch: Partial<FormInst>; toast: string } {
  const people = orgPeople(s);
  const p = people.find(x => x.id === f.person), m = people.find(x => x.id === p?.managerId), hrbp = people.find(x => x.id === ROLE_PERSON.hrbp);
  const objs = formObjectives(s, f.person, f.past);
  const next = (patch: Partial<FormInst>) => FLOW[f.tpl][Math.min(flowStep({ ...f, ...patch }), FLOW[f.tpl].length - 1)];
  if (f.tpl === 'bienetre') {
    if (!wb || !String(a['b:comment'] ?? '').trim()) return { err: 'Donne une note et explique-la en quelques mots.' };
    return { patch: { ans: a, wb10: wb, selfStatus: 'termine' }, toast: wb <= WB10_ALERT ? `Merci. ${hrbp?.name.split(' ')[0] ?? 'Ton HRBP'} te contactera sous 5 jours ouvrés` : 'Merci pour ta réponse' };
  }
  if (mode === 'self') {
    const ss = scores(a, objs, 'self');
    if (f.tpl === 'revue' && (ss.objN < objs.length || ss.cmpN < COMPETENCIES.length)) return { err: 'Évalue chaque objectif et chaque compétence avant d’envoyer.' };
    if (f.tpl === 'pro' && !String(a['p:projet'] ?? '').trim()) return { err: 'Décris ton projet professionnel avant d’envoyer.' };
    const patch: Partial<FormInst> = { ans: a, selfPerf: f.tpl === 'revue' ? clamp(ss.obj * W_OBJ + ss.cmp * W_CMP || 3) : undefined, selfStrengths: String(a.selfComment ?? a['p:projet'] ?? ''), selfStatus: 'termine' };
    return { patch, toast: `Envoyé à ${m?.name ?? 'ton manager'}. Étape suivante : ${next(patch)}` };
  }
  if (f.tpl === 'revue') {
    const sc = scores(a, objs, 'mgr');
    if (sc.objN < objs.length || sc.cmpN < COMPETENCIES.length || a.global === undefined) return { err: 'Évalue chaque objectif et chaque compétence, puis retiens une note globale.' };
    if (!String(a.comment ?? '').trim()) return { err: 'Le commentaire global est obligatoire.' };
    const patch: Partial<FormInst> = { ans: a, mgrPerf: clamp(Number(a.global)), strengths: String(a.comment ?? ''), mgrStatus: 'termine' };
    return { patch, toast: `Formulaire envoyé. Étape suivante : ${next(patch)}` };
  }
  if (!a['p:info']) return { err: 'Confirme que l’information sur le CPF, la VAE et le conseil en évolution professionnelle a été donnée.' };
  if (!String(a['p:actions'] ?? '').trim()) return { err: 'Indique les actions décidées avant de clore l’entretien.' };
  const patch: Partial<FormInst> = { ans: a, mgrStatus: 'termine' };
  return { patch, toast: `Formulaire envoyé. Étape suivante : ${next(patch)}` };
}

/** Risque de départ demandé au manager dans la revue (option de l'Admin HRIS), enregistré tout de suite dans la talent review. */
function RiskAsk({ pid, edit }: { pid: string; edit: boolean }) {
  const { s, act } = useStore();
  const rk = riskOf(s.talentReview, pid);
  return (
    <div className="field" data-testid="form-risk"><label>Risque de départ <small className="faint">visible par les RH et la talent review, jamais par le collaborateur</small></label>
      <div className="seg" role="group" aria-label="Risque de départ">{([1, 2, 3] as Risk[]).map(k => <button key={k} type="button" disabled={!edit} className={rk?.level === k ? 'on' : ''} onClick={() => { act.trSetRisk(pid, k, 'Revue annuelle 2026'); act.toast(`Risque de départ ${RISK_L[k].toLowerCase()} enregistré`); }}>{RISK_L[k]}</button>)}</div>
      {rk && <small className="faint">{`Dernière évaluation le ${fmtDate(rk.date, { short: true })} (${rk.src.toLowerCase()})`}</small>}
    </div>
  );
}
