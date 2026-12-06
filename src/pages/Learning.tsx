// Formation : catalogue et parcours de chacun, validations du manager, pilotage du périmètre RH, gestion du catalogue (rôle Admin learning).
import { RhythmCard } from './Recognition';
import { skillsOf, sameSkill, courseLevel, levelL, Level } from '../skills';
import React, { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store';
import { Avatar, Modal, Field } from '../ui';
import { fmtDate, norm, uid, addDays } from '../util';
import { t as tl } from '../i18n';
import { orgPeople } from '../OrgChart';
import { reportsOf, Mini, PROFILES } from '../team';
import { Course, Enroll, Format, Session, FORMAT_L, ENROLL_L, THEMES } from '../catalog';
import { meId, courseOf, enrollOf, ACTIVE, mandatoryStatus, scopePeople, doneCount, seatsLeft, sessionOf, isLearningAdmin } from '../learning';

const FORMAT_ICO: Record<Format, string> = { elearning: '▶', presentiel: '◎', distanciel: '◉', parcours: '☰', linkedin: 'in' };
const VALID_TXT = { aucune: 'Inscription libre', manager: 'Validation du manager', manager_rh: 'Validation manager puis RH' };
const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`;
const P = (s: ReturnType<typeof useStore>['s'], id: string) => orgPeople(s).find(p => p.id === id);

export function LearningPage() {
  const { s, act } = useStore();
  const [arg, sub] = (s.pageArg ?? '').split(':');
  const tabs: [string, string][] = s.role === 'hrbp' ? [['perimetre', 'Mon périmètre'], ['moi', 'Pour moi'], ['catalogue', 'Gestion du catalogue']]
    : s.role === 'drh' ? [['perimetre', 'Toute l’entreprise'], ['moi', 'Pour moi']]
      : s.role === 'manager' ? [['moi', 'Pour moi'], ['equipe', 'Mon équipe']] : [['moi', 'Pour moi']];
  const tab = tabs.some(t => t[0] === arg) ? arg : ['c', 'play'].includes(arg) ? 'moi' : arg === 'edit' ? 'catalogue' : tabs[0][0];
  const [open, setOpen] = useState<string | null>(arg === 'c' ? sub : null);
  const [play, setPlay] = useState<string | null>(arg === 'play' ? sub : null);
  useEffect(() => { if (arg === 'c') setOpen(sub); if (arg === 'play') setPlay(sub); }, [s.pageArg]);
  return (
    <>
      <div className="page-h"><div><div className="eyebrow">Formation</div><h1>{tab === 'moi' ? 'Ma formation' : tab === 'equipe' ? 'Formation de l’équipe' : tab === 'catalogue' ? 'Gestion du catalogue' : 'Formation du périmètre'}</h1>
        <p className="muted">{tab === 'moi' ? 'Ton catalogue, tes formations en cours et ton historique. Demande à Orla : « inscris-moi à la formation prise de parole ».' : tab === 'catalogue' ? 'Créer, publier et animer les formations. Rôle Admin learning, attribué dans Rôles et accès.' : 'Qui suit quoi, les validations et les inscriptions à piloter.'}</p></div></div>
      {tabs.length > 1 && <div className="tabs" role="tablist">{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={'tab' + (tab === k ? ' active' : '')} onClick={() => act.go('formation', k)}>{l}</button>)}</div>}
      {tab === 'moi' && <MyLearning onOpen={setOpen} onPlay={setPlay} />}
      {tab === 'equipe' && <TeamLearning people={reportsOf(meId(s), false).filter(p => !p.hireDate || p.hireDate <= s.today)} />}
      {tab === 'perimetre' && <ScopeLearning />}
      {tab === 'catalogue' && isLearningAdmin(s) && <CatalogAdmin edit={arg === 'edit' ? sub : undefined} />}
      {open && <CourseSheet id={open} onClose={() => setOpen(null)} onPlay={id => { setOpen(null); setPlay(id); }} />}
      {play && <Player id={play} onClose={() => setPlay(null)} />}
    </>
  );
}

// ---------- Couverture d'une formation (image importée, sinon dégradé) ----------
export const Cover = ({ c, small }: { c: Course; small?: boolean }) => (
  <div className={'lc-cover' + (small ? ' sm' : '')} style={c.img ? { backgroundImage: `url("${c.img}")` } : { background: `linear-gradient(135deg, hsl(${c.hue} 55% 42%), hsl(${(c.hue + 40) % 360} 60% 62%))` }}>
    <span className="lc-fmt" aria-hidden="true">{FORMAT_ICO[c.format]}</span>
    <span className="lc-dur">{c.duration}</span>
  </div>
);

// ---------- Pour moi ----------
function MyLearning({ onOpen, onPlay }: { onOpen: (id: string) => void; onPlay: (id: string) => void }) {
  const { s } = useStore();
  const me = meId(s);
  const mine = enrollOf(s, me);
  const [q, setQ] = useState('');
  const [theme, setTheme] = useState('');
  const [fmt, setFmt] = useState('');
  const pub = s.learning.courses.filter(c => c.status === 'publie');
  const todo = mine.filter(e => e.status === 'a_faire');
  const going = mine.filter(e => e.status === 'en_cours');
  const booked = mine.filter(e => ['inscrit', 'en_attente', 'liste'].includes(e.status));
  const done = mine.filter(e => e.status === 'termine');
  const hist = PROFILES[me]?.timeline.filter(x => x.kind === 'formation') ?? [];
  const list = pub.filter(c => (!theme || c.theme === theme) && (!fmt || c.format === fmt) && (!q || norm(c.title + ' ' + c.desc + ' ' + c.skills.map(x => x.name).join(' ')).includes(norm(q))));
  const active = mine.filter(e => ACTIVE.includes(e.status));
  return (
    <>
      <div className="lc-glance">
        <Tile n={todo.length} l="À faire" sub={todo[0] ? `${tl(courseOf(s, todo[0].course)?.title.split(',')[0] ?? '')}${courseOf(s, todo[0].course)?.due ? tl(`, avant le ${fmtDate(courseOf(s, todo[0].course)!.due!, { short: true })}`) : ''}` : 'Rien d’obligatoire en attente'} tone={todo.length ? 'warn' : ''} />
        <Tile n={going.length} l="En cours" sub={going[0] ? `${tl(courseOf(s, going[0].course)?.title ?? '')}, ${going[0].progress ?? 0} %` : 'Aucune formation commencée'} />
        <Tile n={booked.length} l="Inscriptions" sub={booked[0] ? `${tl(courseOf(s, booked[0].course)?.title ?? '')}, ${tl(ENROLL_L[booked[0].status][0]).toLowerCase()}` : 'Aucune session à venir'} />
        <Tile n={done.length + hist.filter(h => h.date >= '2026-01-01').length} l="Suivies en 2026" sub={`${done.length + hist.length} au total dans ton historique`} tone="good" />
      </div>

      <RhythmCard />

      {active.length > 0 && <section className="card" style={{ marginBottom: 16 }}>
        <div className="card-h"><h3>Mes formations en cours</h3><span className="faint">{plural(active.length, 'formation')}</span></div>
        <div className="lc-row">{active.map(e => { const c = courseOf(s, e.course)!; const ses = sessionOf(c, e.session); return (
          <div key={e.id} className="lc-mine">
            <Cover c={c} small />
            <div className="lc-mine-b"><b>{c.title}</b>
              <small className="faint">{ses ? `${tl(fmtDate(ses.date, { day: true }))}, ${tl(ses.place)}` : FORMAT_L[c.format]}{c.mandatory ? ' · obligatoire' : ''}</small>
              {e.status === 'en_cours' && <div className="progress"><i style={{ width: `${e.progress ?? 0}%` }} /></div>}
              <div className="row" style={{ gap: 6, justifyContent: 'space-between' }}><span className={'pill ' + ENROLL_L[e.status][1]}>{ENROLL_L[e.status][0]}</span>
                {['a_faire', 'en_cours'].includes(e.status) && c.format !== 'linkedin' ? <button className="btn sm primary" onClick={() => onPlay(c.id)}>{e.status === 'a_faire' ? 'Commencer' : 'Continuer'}</button> : <button className="btn sm" onClick={() => onOpen(c.id)}>Voir</button>}</div>
            </div>
          </div>
        ); })}</div>
      </section>}

      <section className="card" style={{ marginBottom: 16 }}>
        <div className="card-h"><h3>Catalogue</h3><span className="faint">{plural(list.length, 'formation')}</span></div>
        <div className="lc-filters">
          <input className="input" value={q} onChange={e => setQ(e.target.value)} placeholder="Rechercher une formation, une compétence…" aria-label="Rechercher une formation" />
          <select className="input" value={fmt} onChange={e => setFmt(e.target.value)} aria-label="Format"><option value="">Tous les formats</option>{(Object.keys(FORMAT_L) as Format[]).map(f => <option key={f} value={f}>{FORMAT_L[f]}</option>)}</select>
        </div>
        <div className="chips" style={{ marginBottom: 12 }}><button className={'chip' + (!theme ? ' on' : '')} onClick={() => setTheme('')}>Tous les thèmes</button>{THEMES.map(t => <button key={t} className={'chip' + (theme === t ? ' on' : '')} onClick={() => setTheme(theme === t ? '' : t)}>{t}</button>)}</div>
        <div className="lc-grid">{list.map(c => { const e = mine.find(x => x.course === c.id); return (
          <button key={c.id} className="lc-card" onClick={() => onOpen(c.id)}>
            <Cover c={c} />
            <div className="lc-b">
              <div className="lc-tags">{c.mandatory && <span className="pill warn">Obligatoire</span>}{c.isNew && <span className="pill accent">Nouveau</span>}{e && <span className={'pill ' + ENROLL_L[e.status][1]}>{ENROLL_L[e.status][0]}</span>}</div>
              <b>{c.title}</b>
              <small className="faint">{FORMAT_L[c.format]} · {c.theme}</small>
              <small className="faint">{c.rating ? `★ ${String(c.rating).replace('.', ',')} · ` : ''}{c.learners} apprenants{c.validation !== 'aucune' ? ' · sur validation' : ''}</small>
            </div>
          </button>
        ); })}</div>
      </section>

      <section className="card">
        <div className="card-h"><h3>Mon historique</h3><span className="faint">Attestations dans le coffre-fort numérique</span></div>
        {!done.length && !hist.length ? <p className="faint">Ton historique apparaîtra ici après ta première formation.</p> :
          <ul className="lc-hist">
            {done.map(e => { const c = courseOf(s, e.course)!; return <li key={e.id}><span className="lc-dot good" aria-hidden="true">✓</span><span><b>{c.title}</b><small className="faint">{FORMAT_L[c.format]} · terminée le {fmtDate(e.done ?? e.date, { short: true })}{e.score !== undefined ? ` · quiz ${e.score} %` : ''}</small></span><button className="btn ghost sm" onClick={() => onOpen(c.id)}>Revoir</button></li>; })}
            {hist.map(h => <li key={h.title + h.date}><span className="lc-dot" aria-hidden="true">✓</span><span><b>{h.title.replace(/^Formation /, '').replace(/[«»]/g, '').trim()}</b><small className="faint">{h.detail} · {fmtDate(h.date, { short: true })}</small></span></li>)}
          </ul>}
      </section>
    </>
  );
}

const Tile = ({ n, l, sub, tone }: { n: number; l: string; sub: string; tone?: string }) => (
  <div className={'card lc-tile ' + (tone ?? '')}><b className="num">{n}</b><span>{l}</span><small className="faint">{sub}</small></div>
);

// ---------- Fiche d'une formation ----------
function CourseSheet({ id, onClose, onPlay }: { id: string; onClose: () => void; onPlay: (id: string) => void }) {
  const { s, act } = useStore();
  const c = courseOf(s, id);
  const me = meId(s);
  const e = c && enrollOf(s, me).find(x => x.course === c.id);
  const upcoming = c?.sessions?.filter(x => x.date >= s.today) ?? [];
  const [ses, setSes] = useState(e?.session ?? upcoming.find(x => x.taken < x.seats)?.id ?? upcoming[0]?.id);
  if (!c) return null;
  const mgr = P(s, P(s, me)?.managerId ?? '');
  const full = ses ? seatsLeft(c, ses) === 0 : false;
  const selfPaced = ['elearning', 'parcours', 'linkedin'].includes(c.format) && !c.sessions?.length;
  const register = () => {
    const st = act.enroll(c.id, me, { session: ses });
    act.toast(st === 'en_attente' ? `Demande envoyée à ${mgr?.name ?? 'ton manager'}${c.validation === 'manager_rh' ? ', puis aux RH' : ''}` : st === 'liste' ? 'Session complète : tu es en liste d’attente, tu seras prévenu dès qu’une place se libère' : st === 'en_cours' ? 'C’est parti !' : 'Inscription confirmée, invitation ajoutée à ton agenda');
    if (st === 'en_cours' && c.format !== 'linkedin') onPlay(c.id);
  };
  const cta = !e || ['annule', 'refuse'].includes(e.status)
    ? (selfPaced ? (c.format === 'linkedin' ? <button className="btn primary" onClick={() => { register(); act.toast('LinkedIn Learning s’ouvre dans un nouvel onglet, ta progression remontera dans Orla'); }}>Ouvrir dans LinkedIn Learning</button> : <button className="btn primary" onClick={register}>Commencer</button>)
      : <button className="btn primary" onClick={register} disabled={!ses}>{full ? 'Rejoindre la liste d’attente' : c.validation !== 'aucune' ? 'Demander l’inscription' : 'S’inscrire'}</button>)
    : ['a_faire', 'en_cours'].includes(e.status) && c.format !== 'linkedin' ? <button className="btn primary" onClick={() => onPlay(c.id)}>{e.status === 'a_faire' ? 'Commencer' : 'Continuer'}</button>
      : ['inscrit', 'en_attente', 'liste'].includes(e.status) ? <button className="btn" onClick={() => { act.cancelEnroll(e.id, 'Demande du collaborateur'); act.toast('Inscription annulée'); onClose(); }}>Annuler mon inscription</button> : null;
  return (
    <Modal wide title={c.title} sub={`${tl(FORMAT_L[c.format])} · ${tl(c.duration)} · ${tl(c.theme)}`} onClose={onClose} footer={<><button className="btn ghost" onClick={onClose}>Fermer</button>{cta}</>}>
      <div className="lc-sheet">
        <Cover c={c} />
        <div className="col" style={{ gap: 10 }}>
          {e && <div><span className={'pill ' + ENROLL_L[e.status][1]}>{ENROLL_L[e.status][0]}</span>{e.status === 'termine' && <span className="faint"> le {fmtDate(e.done ?? e.date, { short: true })}</span>}</div>}
          <p>{c.desc}</p>
          <div className="kv"><span className="faint">Compétences développées</span><div className="chips">{c.skills.map(k => <span key={k.name} className="chip">{k.name} · {k.level}</span>)}</div></div>
          {c.prereq.length > 0 && <div className="kv"><span className="faint">Prérequis</span><span>{c.prereq.join(', ')}</span></div>}
          <div className="kv"><span className="faint">Inscription</span><span>{VALID_TXT[c.validation]}{c.cost ? ` · ${c.cost}` : ''}</span></div>
          <div className="kv"><span className="faint">Animée par</span><span>{c.trainers.length ? c.trainers.join(', ') : c.provider}</span></div>
          {c.modules && <div className="kv"><span className="faint">Programme</span><ol className="lc-mods">{c.modules.map(m => <li key={m}>{m}</li>)}</ol></div>}
          {c.source === 'scorm' && <div className="kv"><span className="faint">Contenu</span><span>Package SCORM {c.scorm}, lu directement dans Orla</span></div>}
        </div>
      </div>
      {!!c.sessions?.length && <div className="lc-sessions" role="radiogroup" aria-label="Sessions">
        <h4>Sessions</h4>
        {c.sessions.map(x => { const left = x.seats - x.taken; return (
          <label key={x.id} className={'lc-ses' + (ses === x.id ? ' on' : '') + (x.date < s.today ? ' past' : '')}>
            <input type="radio" name="ses" checked={ses === x.id} onChange={() => setSes(x.id)} disabled={x.date < s.today || (!!e && !['annule', 'refuse'].includes(e.status))} />
            <span><b>{fmtDate(x.date, { day: true })}</b><small className="faint">{x.time} · {x.place}</small></span>
            <span className={'pill ' + (left <= 0 ? 'bad' : left <= 2 ? 'warn' : 'good')}>{left <= 0 ? 'Complet, liste d’attente' : (left > 1 ? `${left} places restantes` : '1 place restante')}</span>
          </label>
        ); })}
      </div>}
    </Modal>
  );
}

/** Après un test réussi : la compétence déjà sur le profil est validée, une nouvelle est proposée. */
function SkillOutcome({ course }: { course: string }) {
  const { s, act } = useStore();
  const me = meId(s);
  const c = courseOf(s, course)!;
  if (!s.talent.cfg.fromTraining) return null;
  const mine = skillsOf(s, me);
  return (
    <div className="sk-out" data-testid="skill-outcome">
      {c.skills.map(k => {
        const has = mine.find(x => sameSkill(x.name, k.name));
        const lvl = courseLevel(k.level);
        return <div key={k.name} className="sk-tip">{has ? <><span className="sk-pr test">✓ Test</span><span><b>{has.name}</b> est maintenant validée par un test sur ton profil{has.level < lvl ? `, et passe au niveau ${levelL(lvl).toLowerCase()}` : ''}.</span>{has.level < lvl && <UpLevel name={has.name} l={lvl} />}</>
          : <><span className="ai-chip">Orla</span><span><b>{k.name}</b> n’est pas sur ton profil. Tu l’ajoutes, niveau {levelL(lvl).toLowerCase()}, validée par ce test ?</span><button className="btn primary sm" onClick={() => { act.setSkill(me, k.name, lvl, 'formation'); act.toast(`${k.name} ajoutée à ton profil`); }}>Ajouter à mon profil</button></>}</div>;
      })}
    </div>
  );
}
function UpLevel({ name, l }: { name: string; l: Level }) { const { s, act } = useStore(); useEffect(() => { act.setSkill(meId(s), name, l, 'formation'); }, []); return null; }

// ---------- Lecteur e-learning : présentation, vidéo, quiz, avis ----------
export function Player({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, act } = useStore();
  const c = courseOf(s, id)!;
  const me = meId(s);
  const e0 = enrollOf(s, me).find(x => x.course === id);
  const steps = c.modules ? ['Présentation', ...c.modules, 'Terminé'] : ['Présentation', 'Vidéo', ...(c.quiz?.length ? ['Quiz'] : []), 'Terminé'];
  const start = c.modules && e0?.progress ? Math.min(steps.length - 2, Math.round((e0.progress / 100) * c.modules.length) + 1) : 0;
  const [i, setI] = useState(start);
  const [vid, setVid] = useState(0);
  const [ans, setAns] = useState<Record<number, number>>({});
  const [checked, setChecked] = useState(false);
  const [stars, setStars] = useState(0);
  useEffect(() => { if (!e0 || ['annule', 'refuse', 'termine'].includes(e0.status)) act.enroll(id, me); }, []);
  useEffect(() => { if (!vid || vid >= 100) return; const t = setTimeout(() => setVid(v => Math.min(100, v + 10)), 160); return () => clearTimeout(t); }, [vid]);
  const e = enrollOf(s, me).find(x => x.course === id);
  const score = c.quiz ? Math.round((c.quiz.filter((q, k) => ans[k] === q.answer).length / c.quiz.length) * 100) : 100;
  const pass = score >= 60;
  const cur = steps[i];
  const progress = Math.round((i / (steps.length - 1)) * 100);
  const next = () => {
    const n = i + 1; setI(n);
    if (e) act.setEnroll(e.id, steps[n] === 'Terminé' ? { status: 'termine', done: s.today, progress: 100, score: c.quiz ? score : undefined } : { status: 'en_cours', progress: Math.max(e.progress ?? 0, Math.round((n / (steps.length - 1)) * 100)) });
    if (steps[n] === 'Terminé') act.toast('Formation terminée, elle apparaît dans ton historique');
  };
  return (
    <Modal wide title={c.title} sub={`${c.duration} · étape ${i + 1} sur ${steps.length}`} onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>{cur === 'Terminé' ? 'Fermer' : 'Reprendre plus tard'}</button>
        {cur === 'Quiz' && !checked ? <button className="btn primary" disabled={Object.keys(ans).length < (c.quiz?.length ?? 0)} onClick={() => setChecked(true)}>Valider mes réponses</button>
          : cur === 'Quiz' && !pass ? <button className="btn primary" onClick={() => { setAns({}); setChecked(false); }}>Recommencer le quiz</button>
            : cur !== 'Terminé' ? <button className="btn primary" disabled={cur === 'Vidéo' && vid < 100} onClick={next}>{i === steps.length - 2 ? 'Terminer' : 'Suivant'}</button>
              : <button className="btn primary" disabled={!stars} onClick={() => { if (e) act.setEnroll(e.id, { rating: stars }); act.toast('Merci pour ton avis'); onClose(); }}>Envoyer mon avis</button>}</>}>
      <div className="lp-steps" aria-hidden="true">{steps.map((x, k) => <span key={k} className={k < i ? 'done' : k === i ? 'on' : ''} />)}</div>
      <div className="progress" style={{ marginBottom: 14 }}><i style={{ width: `${progress}%` }} /></div>
      {cur === 'Présentation' && <div className="col" style={{ gap: 10 }}>
        <Cover c={c} />
        <p>{c.desc}</p>
        <div className="kv"><span className="faint">À la fin, tu sauras</span><span>{c.skills.map(k => `${tl(k.name)} (${tl(k.level).toLowerCase()})`).join(', ')}</span></div>
        {c.source === 'scorm' && <p className="faint">Module SCORM {c.scorm}, ta progression est enregistrée automatiquement.</p>}
      </div>}
      {cur === 'Vidéo' && <div className="lp-video">
        <div className="lp-screen" style={{ background: `linear-gradient(135deg, hsl(${c.hue} 45% 25%), hsl(${(c.hue + 40) % 360} 50% 40%))` }}>
          {vid === 0 ? <button className="lp-play" onClick={() => setVid(1)} aria-label="Lancer la vidéo">▶</button> : <span className="lp-cap">{vid < 100 ? c.video?.title : 'Vidéo terminée'}</span>}
        </div>
        <div className="progress"><i style={{ width: `${vid}%` }} /></div>
        <small className="faint">{c.video?.title} · {c.video?.length}</small>
      </div>}
      {cur === 'Quiz' && c.quiz && <div className="col" style={{ gap: 14 }}>
        {c.quiz.map((q, k) => (
          <fieldset key={k} className="lp-q"><legend><b>{k + 1}. {q.q}</b></legend>
            {q.options.map((o, j) => <label key={j} className={'check' + (checked ? (j === q.answer ? ' good' : ans[k] === j ? ' bad' : '') : '')}><input type="radio" name={'q' + k} checked={ans[k] === j} disabled={checked} onChange={() => setAns({ ...ans, [k]: j })} /><span>{o}</span></label>)}
          </fieldset>
        ))}
        {checked && <div className={'callout' + (pass ? '' : ' warn')}><span className="ico">{pass ? '✓' : '!'}</span><span>{pass ? `Bravo, ${score} % de bonnes réponses.` : `${score} % de bonnes réponses. Il en faut 60 % pour valider : relis les réponses en vert et recommence.`}</span></div>}
      </div>}
      {c.modules && c.modules.includes(cur) && <div className="col" style={{ gap: 10 }}>
        <h3>{cur}</h3>
        <p className="muted">Module {c.modules.indexOf(cur) + 1} sur {c.modules.length}, environ 15 minutes : une courte vidéo, un exemple tiré du quotidien d’Orféo et un exercice.</p>
        <div className="lp-screen sm" style={{ background: `linear-gradient(135deg, hsl(${c.hue} 45% 25%), hsl(${(c.hue + 40) % 360} 50% 40%))` }}><span className="lp-cap">{cur}</span></div>
      </div>}
      {cur === 'Terminé' && <div className="col" style={{ gap: 12, alignItems: 'center', textAlign: 'center' }}>
        <div className="lp-done" aria-hidden="true">✓</div>
        <h3>Formation terminée</h3>
        <p className="muted">{c.quiz ? `Score au quiz : ${score} %. ` : ''}Ton attestation est dans le coffre-fort numérique{c.mandatory ? ' et ton manager voit que le module obligatoire est fait' : ''}.</p>
        {c.quiz && pass && <SkillOutcome course={c.id} />}
        {c.surveyHot && <><b>{s.config.surveyHot[0]}</b><div className="lp-stars" role="radiogroup" aria-label="Ton avis">{[1, 2, 3, 4, 5].map(n => <button key={n} className={n <= stars ? 'on' : ''} onClick={() => setStars(n)} aria-label={`${n} sur 5`}>★</button>)}</div></>}
      </div>}
    </Modal>
  );
}

// ---------- Manager ----------
function TeamLearning({ people }: { people: Mini[] }) {
  const { s, act } = useStore();
  const [assign, setAssign] = useState(false);
  const ids = new Set(people.map(p => p.id));
  const pending = s.learning.enroll.filter(e => ids.has(e.who) && e.status === 'en_attente');
  const phishing = courseOf(s, 'phishing')!;
  const decide = (e: Enroll, ok: boolean) => { act.decideEnroll(e.id, ok); const p = P(s, e.who)!; act.toast(ok ? `Inscription de ${p.name.split(' ')[0]} validée${courseOf(s, e.course)?.validation === 'manager_rh' ? ', transmise aux RH' : ''}` : `Demande refusée, ${p.name.split(' ')[0]} est prévenu${/e$|a$/.test(p.name.split(' ')[0]) ? 'e' : ''}`); };
  return (
    <>
      <section className="card" style={{ marginBottom: 16 }}>
        <div className="card-h"><h3>À valider <span className="todo-n" style={{ marginLeft: 6 }}>{pending.length}</span></h3><span className="faint">Demandes d’inscription de ton équipe</span></div>
        {!pending.length ? <p className="faint">Aucune demande en attente.</p> : <ul className="abs-list">{pending.map(e => { const c = courseOf(s, e.course)!; const p = P(s, e.who)!; const ses = sessionOf(c, e.session); return (
          <li key={e.id}><Avatar name={p.name} hue={p.hue} size="sm" />
            <span><b>{p.name.split(' ')[0]} · {c.title}</b><small className="faint">{ses ? `${tl(fmtDate(ses.date, { day: true }))}, ${tl(ses.place)}` : FORMAT_L[c.format]}{c.cost ? ` · ${c.cost}` : ''}{ses && seatsLeft(c, ses.id) === 0 ? ' · session complète' : ''}</small></span>
            <span className="row" style={{ gap: 6 }}><button className="btn sm primary" onClick={() => decide(e, true)} aria-label={`Valider la formation de ${p.name}`}>✓</button><button className="btn sm danger" onClick={() => decide(e, false)} aria-label={`Refuser la formation de ${p.name}`}>✕</button></span></li>
        ); })}</ul>}
      </section>
      <section className="card">
        <div className="card-h"><h3>Suivi de l’équipe</h3><button className="btn sm" onClick={() => setAssign(true)}>Assigner une formation</button></div>
        <PeopleTable people={people} phishing={phishing} />
      </section>
      {assign && <AssignModal people={people} onClose={() => setAssign(false)} />}
    </>
  );
}

function PeopleTable({ people, phishing, cancel }: { people: Mini[]; phishing: Course; cancel?: (e: Enroll) => void }) {
  const { s } = useStore();
  return (
    <div className="scroll-x"><table className="t resp">
      <thead><tr><th>Collaborateur</th><th>Obligatoire 2026</th><th>En cours et inscriptions</th><th>Terminées en 2026</th></tr></thead>
      <tbody>{people.map(p => { const st = mandatoryStatus(s, p.id, phishing); const act = enrollOf(s, p.id).filter(e => ACTIVE.includes(e.status) && e.course !== 'phishing'); return (
        <tr key={p.id}>
          <td className="lead"><span className="person-l"><Avatar name={p.name} hue={p.hue} size="sm" /><span><b>{p.name}</b><small>{p.title}</small></span></span></td>
          <td data-label="Obligatoire 2026"><span className={'pill ' + ENROLL_L[st][1]}>{ENROLL_L[st][0]}</span></td>
          <td data-label="En cours">{!act.length ? <span className="faint">Aucune</span> : act.map(e => <div key={e.id} className="lc-line"><span>{courseOf(s, e.course)?.title}</span> <span className={'pill ' + ENROLL_L[e.status][1]}>{ENROLL_L[e.status][0]}</span>{cancel && ['inscrit', 'liste', 'en_attente', 'a_faire'].includes(e.status) && <button className="btn ghost sm" onClick={() => cancel(e)}>Annuler</button>}</div>)}</td>
          <td data-label="Terminées" className="num">{doneCount(s, p.id)}</td>
        </tr>
      ); })}</tbody>
    </table></div>
  );
}

// ---------- HRBP et DRH ----------
function ScopeLearning() {
  const { s, act } = useStore();
  const people = scopePeople(s);
  const [assign, setAssign] = useState(false);
  const [cancel, setCancel] = useState<Enroll | null>(null);
  const [reason, setReason] = useState('Arrêt maladie');
  const [dept, setDept] = useState('');
  const phishing = courseOf(s, 'phishing')!;
  const shown = people.filter(p => !dept || p.dept === dept);
  const st = people.map(p => mandatoryStatus(s, p.id, phishing));
  const rate = Math.round((st.filter(x => x === 'termine').length / Math.max(1, st.length)) * 100);
  const ids = new Set(people.map(p => p.id));
  const going = s.learning.enroll.filter(e => ids.has(e.who) && e.status === 'en_cours').length + Math.round(people.length * 0.12);
  const done = people.reduce((a, p) => a + doneCount(s, p.id), 0);
  const upcoming = s.learning.enroll.filter(e => ids.has(e.who) && ['inscrit', 'liste', 'en_attente'].includes(e.status));
  const depts = [...new Set(people.map(p => p.dept))];
  const doCancel = () => { if (!cancel) return; const who = act.cancelEnroll(cancel.id, reason); const p = P(s, cancel.who)!; act.toast(`Participation de ${p.name.split(' ')[0]} annulée (${reason.toLowerCase()})${who ? `. La place revient à ${P(s, who)?.name.split(' ')[0]}, en liste d’attente` : ''}`); setCancel(null); };
  return (
    <>
      <div className="lc-glance">
        <Tile n={done} l="Formations terminées en 2026" sub={`${plural(people.length, 'personne')} dans le périmètre`} tone="good" />
        <Tile n={going} l="En cours" sub="E-learnings et parcours commencés" />
        <Tile n={rate} l="% module obligatoire fait" sub={`Phishing 2026, échéance ${fmtDate(phishing.due!, { short: true })}`} tone={rate < 80 ? 'warn' : 'good'} />
        <Tile n={upcoming.length} l="Inscriptions à venir" sub={`${upcoming.filter(e => e.status === 'liste').length} en liste d’attente`} />
      </div>
      <section className="card" style={{ marginBottom: 16 }}>
        <div className="card-h"><h3>Module obligatoire par département</h3><span className="faint">Relance automatique 7 jours avant l’échéance</span></div>
        {depts.map(d => { const l = people.filter(p => p.dept === d); const ok = l.filter(p => mandatoryStatus(s, p.id, phishing) === 'termine').length; return (
          <div key={d} className="lc-bar"><span>{d}</span><div className="progress"><i style={{ width: `${(ok / l.length) * 100}%` }} /></div><span className="num faint">{ok}/{l.length}</span></div>
        ); })}
      </section>
      <section className="card">
        <div className="card-h"><h3>Collaborateurs</h3>
          <span className="row" style={{ gap: 8 }}><select className="input" value={dept} onChange={e => setDept(e.target.value)} aria-label="Département"><option value="">Tous les départements</option>{depts.map(d => <option key={d}>{d}</option>)}</select>
            <button className="btn sm primary" onClick={() => setAssign(true)}>Assigner une formation</button></span></div>
        <PeopleTable people={shown} phishing={phishing} cancel={setCancel} />
      </section>
      {assign && <AssignModal people={people} onClose={() => setAssign(false)} />}
      {cancel && <Modal title="Annuler une participation" sub={`${P(s, cancel.who)?.name} · ${courseOf(s, cancel.course)?.title}`} onClose={() => setCancel(null)}
        footer={<><button className="btn ghost" onClick={() => setCancel(null)}>Retour</button><button className="btn danger" onClick={doCancel}>Annuler la participation</button></>}>
        <Field label="Motif"><select className="input" value={reason} onChange={e => setReason(e.target.value)}>{['Arrêt maladie', 'Demande du collaborateur', 'Changement de poste', 'Contrainte de planning', 'Départ de l’entreprise'].map(r => <option key={r}>{r}</option>)}</select></Field>
        <p className="faint">Le collaborateur et son manager sont prévenus. S’il y a une liste d’attente, la place est proposée à la personne suivante.</p>
      </Modal>}
    </>
  );
}

function AssignModal({ people, onClose }: { people: Mini[]; onClose: () => void }) {
  const { s, act } = useStore();
  const pub = s.learning.courses.filter(c => c.status === 'publie');
  const [cid, setCid] = useState(pub[0].id);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [q, setQ] = useState('');
  const c = courseOf(s, cid)!;
  const up = c.sessions?.filter(x => x.date >= s.today) ?? [];
  const [ses, setSes] = useState<string | undefined>(up[0]?.id);
  const me = P(s, meId(s));
  const go = () => { sel.forEach(id => act.enroll(cid, id, { session: ses, by: me?.name ?? 'RH' })); act.toast(`${c.title} assignée à ${sel.size} personne${sel.size > 1 ? 's' : ''}, invitation envoyée`); onClose(); };
  const list = people.filter(p => !q || norm(p.name + ' ' + p.title).includes(norm(q)));
  return (
    <Modal wide title="Assigner une formation" sub="L’inscription est faite directement, sans validation, et la personne est prévenue." onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Annuler</button><button className="btn primary" disabled={!sel.size} onClick={go}>Assigner à {plural(sel.size, 'personne')}</button></>}>
      <div className="grid2">
        <Field label="Formation"><select className="input" value={cid} onChange={e => { setCid(e.target.value); setSes(courseOf(s, e.target.value)?.sessions?.find(x => x.date >= s.today)?.id); }}>{pub.map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</select></Field>
        {up.length > 0 ? <Field label="Session"><select className="input" value={ses} onChange={e => setSes(e.target.value)}>{up.map(x => <option key={x.id} value={x.id}>{fmtDate(x.date, { short: true })}, {x.place} ({Math.max(0, x.seats - x.taken)} places)</option>)}</select></Field> : <Field label="Format"><input className="input" readOnly value={`${FORMAT_L[c.format]}, ${c.duration}`} /></Field>}
      </div>
      <input className="input" value={q} onChange={e => setQ(e.target.value)} placeholder="Filtrer les personnes" aria-label="Filtrer les personnes" />
      <div className="lc-pick">{list.map(p => <label key={p.id} className="check"><input type="checkbox" checked={sel.has(p.id)} onChange={() => { const n = new Set(sel); n.has(p.id) ? n.delete(p.id) : n.add(p.id); setSel(n); }} /><span>{p.name} <small className="faint">{p.title}</small></span></label>)}</div>
    </Modal>
  );
}

// ---------- Gestion du catalogue (Admin learning) ----------
const ST_L = { publie: ['Publiée', 'good'], brouillon: ['Brouillon', ''], relecture: ['En relecture', 'warn'] } as const;

function CatalogAdmin({ edit }: { edit?: string }) {
  const { s, act } = useStore();
  const [ed, setEd] = useState<string | null>(edit ?? null);
  useEffect(() => { if (edit) setEd(edit); }, [edit]);
  const n = (c: Course) => s.learning.enroll.filter(e => e.course === c.id && e.status !== 'annule').length;
  return (
    <>
      <section className="card" style={{ marginBottom: 16 }}>
        <div className="card-h"><h3>Formations</h3><button className="btn sm primary" onClick={() => setEd('new')}>＋ Créer une formation</button></div>
        <div className="scroll-x"><table className="t resp">
          <thead><tr><th>Formation</th><th>Format</th><th>Statut</th><th>Sessions</th><th>Inscrits</th><th></th></tr></thead>
          <tbody>{s.learning.courses.map(c => (
            <tr key={c.id}>
              <td className="lead"><span className="person-l"><Cover c={c} small /><span><b>{c.title}</b><small>{c.theme}{c.mandatory ? (c.due ? ` · obligatoire, avant le ${fmtDate(c.due, { short: true })}` : ' · obligatoire') : ''}</small></span></span></td>
              <td data-label="Format">{FORMAT_L[c.format]}{c.source === 'scorm' ? ', SCORM' : ''}</td>
              <td data-label="Statut"><span className={'pill ' + ST_L[c.status][1]}>{ST_L[c.status][0]}</span>{c.contributor && c.status === 'relecture' && <div className="faint">Contribution de {P(s, c.contributor)?.name.split(' ')[0]}</div>}</td>
              <td data-label="Sessions" className="num">{c.sessions?.length ?? 0}</td>
              <td data-label="Inscrits" className="num">{n(c)}</td>
              <td data-label="Actions"><span className="row" style={{ gap: 6 }}><button className="btn sm" onClick={() => setEd(c.id)}>Modifier</button>{c.status !== 'publie' ? <button className="btn sm primary" onClick={() => { act.saveCourse({ ...c, status: 'publie' }); act.toast(`« ${c.title} » est publiée au catalogue`); }}>Publier</button> : <button className="btn ghost sm" onClick={() => { act.saveCourse({ ...c, status: 'brouillon' }); act.toast('Formation retirée du catalogue'); }}>Dépublier</button>}</span></td>
            </tr>
          ))}</tbody>
        </table></div>
      </section>
      <section className="card">
        <div className="card-h"><h3>Enquêtes de satisfaction</h3><span className="faint">Modèles gérés par l’Admin SIRH</span></div>
        <p className="muted">À chaud, {s.config.surveyHotDays} jour après la formation, au collaborateur : {s.config.surveyHot.length} questions. À froid, {s.config.surveyColdMonths} mois après, au collaborateur et au manager selon le réglage de chaque formation. Les résultats remontent dans la fiche de la formation.</p>
      </section>
      {ed && <CourseEditor id={ed === 'new' ? undefined : ed} onClose={() => { setEd(null); if (edit) act.go('formation', 'catalogue'); }} />}
    </>
  );
}

const LI_SUGG = [{ t: 'Les fondamentaux de la gestion de projet', d: '1 h 45' }, { t: 'Animer une réunion efficace', d: '52 min' }, { t: 'Excel : tableaux croisés dynamiques', d: '1 h 20' }];

export function blankCourse(): Course {
  return { id: uid('c'), title: '', theme: THEMES[0], format: 'presentiel', duration: '1 jour', hue: Math.floor(Math.random() * 360), desc: '', skills: [], prereq: [], validation: 'manager', status: 'brouillon', source: 'vela', provider: 'Interne', trainers: [], sessions: [], learners: 0, surveyHot: true, surveyCold: ['collab'], isNew: true };
}

function CourseEditor({ id, onClose }: { id?: string; onClose: () => void }) {
  const { s, act } = useStore();
  const [c, setC] = useState<Course>(() => { const x = id && courseOf(s, id); return x ? { ...x, sessions: x.sessions?.map(y => ({ ...y })) } : blankCourse(); });
  const up = (p: Partial<Course>) => setC({ ...c, ...p });
  const [skill, setSkill] = useState(''); const [lvl, setLvl] = useState('Pratique'); const [pre, setPre] = useState('');
  const [trainer, setTrainer] = useState(''); const [contrib, setContrib] = useState('lea');
  const [ns, setNs] = useState<Session>({ id: '', date: '2027-02-15', time: '09:00 à 17:30', place: 'Lyon, La Sucrière', seats: 12, taken: 0 });
  const self = ['elearning', 'parcours', 'linkedin'].includes(c.format);
  const file = (f: File | undefined, k: 'img' | 'scorm') => { if (!f) return; if (k === 'scorm') { up({ scorm: f.name, source: 'scorm' }); act.toast(`Package ${f.name} importé, ${Math.round(f.size / 1024)} Ko`); return; } const r = new FileReader(); r.onload = () => up({ img: String(r.result) }); r.readAsDataURL(f); };
  const save = (status: Course['status']) => { act.saveCourse({ ...c, status, title: c.title || 'Nouvelle formation' }); act.toast(status === 'publie' ? `« ${c.title || 'Nouvelle formation'} » est publiée au catalogue` : status === 'relecture' ? `${P(s, contrib)?.name.split(' ')[0]} est invitée à compléter le contenu` : 'Brouillon enregistré'); onClose(); };
  return (
    <Modal wide title={id ? 'Modifier la formation' : 'Créer une formation'} sub="Brouillon visible de toi seul tant qu’il n’est pas publié." onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Annuler</button><button className="btn" onClick={() => save('brouillon')}>Enregistrer le brouillon</button><button className="btn primary" disabled={!c.title} onClick={() => save('publie')}>Publier au catalogue</button></>}>
      <div className="ce">
        <section><h4>1. Description</h4>
          <Field label="Titre"><input className="input" value={c.title} onChange={e => up({ title: e.target.value })} placeholder="Ex. Négocier avec un client grand compte" /></Field>
          <div className="grid2">
            <Field label="Thème"><select className="input" value={c.theme} onChange={e => up({ theme: e.target.value })}>{THEMES.map(t => <option key={t}>{t}</option>)}</select></Field>
            <Field label="Durée"><input className="input" value={c.duration} onChange={e => up({ duration: e.target.value })} /></Field>
          </div>
          <Field label="Descriptif"><textarea className="input" rows={3} value={c.desc} onChange={e => up({ desc: e.target.value })} placeholder="Objectifs, public, déroulé" /></Field>
          <div className="ce-img"><Cover c={c} small /><label className="btn sm">Importer une image<input type="file" accept="image/*" hidden onChange={e => file(e.target.files?.[0], 'img')} /></label><small className="faint">Format paysage 16:9, 1200 × 675 px conseillé</small></div>
        </section>
        <section><h4>2. Format et contenu</h4>
          <div className="seg wrap" role="group" aria-label="Format">{(Object.keys(FORMAT_L) as Format[]).map(f => <button key={f} className={c.format === f ? 'on' : ''} onClick={() => up({ format: f, source: f === 'linkedin' ? 'linkedin' : c.source === 'linkedin' ? 'vela' : c.source })}>{FORMAT_L[f]}</button>)}</div>
          {c.format === 'elearning' && <>
            <div className="seg" role="group" aria-label="Source du contenu">{([['vela', 'Contenu créé dans Orla'], ['scorm', 'Package SCORM']] as const).map(([k, l]) => <button key={k} className={c.source === k ? 'on' : ''} onClick={() => up({ source: k })}>{l}</button>)}</div>
            {c.source === 'scorm' ? <div className="ce-img"><label className="btn sm">Importer un package SCORM (.zip)<input type="file" accept=".zip" hidden onChange={e => file(e.target.files?.[0], 'scorm')} /></label><span className="faint">{c.scorm ?? 'SCORM 1.2 et 2004 acceptés'}</span></div>
              : <p className="faint">Trois étapes : présentation, vidéo, quiz. Orla peut générer le quiz à partir du descriptif.</p>}
          </>}
          {c.format === 'linkedin' && <><Field label="Lien LinkedIn Learning"><input className="input" value={c.url ?? ''} onChange={e => up({ url: e.target.value })} placeholder="https://www.linkedin.com/learning/…" /></Field>
            <div className="chips">{LI_SUGG.map(x => <button key={x.t} className="chip" onClick={() => up({ title: c.title || x.t, duration: x.d, url: 'https://www.linkedin.com/learning/', provider: 'LinkedIn Learning' })}>{x.t} · {x.d}</button>)}</div>
            <p className="faint">La progression et la complétion remontent automatiquement par l’intégration LinkedIn Learning.</p></>}
          {!self && <div className="col" style={{ gap: 8 }}>
            <b>Sessions</b>
            {(c.sessions ?? []).map((x, k) => <div key={x.id} className="adm-row"><span>{fmtDate(x.date, { day: true })}, {x.time} · {x.place}</span><span className="row"><span className="pill">{x.seats} places</span><button className="btn ghost sm" onClick={() => up({ sessions: c.sessions!.filter((_, j) => j !== k) })} aria-label="Retirer la session">✕</button></span></div>)}
            <div className="ce-ses">
              <input className="input" type="date" value={ns.date} onChange={e => setNs({ ...ns, date: e.target.value })} aria-label="Date" />
              <input className="input" value={ns.time} onChange={e => setNs({ ...ns, time: e.target.value })} aria-label="Horaires" />
              <input className="input" value={ns.place} onChange={e => setNs({ ...ns, place: e.target.value })} aria-label={c.format === 'distanciel' ? 'Lien' : 'Lieu'} />
              <input className="input" type="number" min={1} value={ns.seats} onChange={e => setNs({ ...ns, seats: Number(e.target.value) })} aria-label="Places" />
              <button className="btn sm" onClick={() => up({ sessions: [...(c.sessions ?? []), { ...ns, id: uid('s') }] })}>Ajouter la session</button>
            </div>
          </div>}
        </section>
        <section><h4>3. Inscription</h4>
          <div className="seg wrap" role="group" aria-label="Circuit d’inscription">{(['aucune', 'manager', 'manager_rh'] as const).map(k => <button key={k} className={c.validation === k ? 'on' : ''} onClick={() => up({ validation: k })}>{VALID_TXT[k]}</button>)}</div>
          <label className="check"><input type="checkbox" checked={!!c.mandatory} onChange={e => up({ mandatory: e.target.checked, due: e.target.checked ? c.due ?? addDays(s.today, 60) : c.due })} /><span>Formation obligatoire, assignée automatiquement à tous</span></label>
          {c.mandatory && <div className="row" style={{ gap: 8, flexWrap: 'wrap' }} data-testid="ce-due"><span>Échéance</span><input className="input" type="date" style={{ width: 'auto' }} value={c.due ?? ''} onChange={e => up({ due: e.target.value || undefined })} aria-label="Échéance" /><small className="faint">Visible dans « À faire » de chacun, relance 7 jours avant, retard signalé au manager.</small></div>}
          <p className="faint">Quand une session est complète, les inscriptions passent en liste d’attente et la première personne récupère la place libérée.</p>
        </section>
        <section><h4>4. Compétences et prérequis</h4>
          <div className="chips">{c.skills.map((k, j) => <span key={k.name} className="chip on">{k.name} · {k.level}<button className="x" onClick={() => up({ skills: c.skills.filter((_, i) => i !== j) })} aria-label={`Retirer ${k.name}`}>✕</button></span>)}</div>
          <div className="row"><input className="input" style={{ flex: 1 }} value={skill} onChange={e => setSkill(e.target.value)} placeholder="Compétence développée" aria-label="Compétence" /><select className="input" style={{ width: 130 }} value={lvl} onChange={e => setLvl(e.target.value)} aria-label="Niveau atteint">{['Découverte', 'Pratique', 'Maîtrise'].map(l => <option key={l}>{l}</option>)}</select><button className="btn sm" disabled={!skill} onClick={() => { up({ skills: [...c.skills, { name: skill, level: lvl }] }); setSkill(''); }}>Ajouter</button></div>
          <div className="chips">{c.prereq.map((k, j) => <span key={k} className="chip">{k}<button className="x" onClick={() => up({ prereq: c.prereq.filter((_, i) => i !== j) })} aria-label={`Retirer ${k}`}>✕</button></span>)}</div>
          <div className="row"><input className="input" style={{ flex: 1 }} value={pre} onChange={e => setPre(e.target.value)} placeholder="Prérequis" aria-label="Prérequis" /><button className="btn sm" disabled={!pre} onClick={() => { up({ prereq: [...c.prereq, pre] }); setPre(''); }}>Ajouter</button></div>
        </section>
        <section><h4>5. Formateurs et contributeurs</h4>
          <div className="chips">{c.trainers.map((k, j) => <span key={k} className="chip">{k}<button className="x" onClick={() => up({ trainers: c.trainers.filter((_, i) => i !== j) })} aria-label={`Retirer ${k}`}>✕</button></span>)}</div>
          <div className="row"><input className="input" style={{ flex: 1 }} value={trainer} onChange={e => setTrainer(e.target.value)} placeholder="Formateur externe : nom et adresse mail" aria-label="Formateur" /><button className="btn sm" disabled={!trainer} onClick={() => { up({ trainers: [...c.trainers, trainer] }); setTrainer(''); }}>Inviter</button></div>
          <div className="row"><select className="input" style={{ flex: 1 }} value={contrib} onChange={e => setContrib(e.target.value)} aria-label="Collaborateur contributeur">{orgPeople(s).filter(p => ['Produit', 'Tech', 'RH', 'IT'].includes(p.dept)).map(p => <option key={p.id} value={p.id}>{p.name}, {p.title}</option>)}</select><button className="btn sm" onClick={() => { setC({ ...c, contributor: contrib }); act.saveCourse({ ...c, contributor: contrib, status: 'relecture', title: c.title || 'Nouvelle formation' }); act.toast(`${P(s, contrib)?.name.split(' ')[0]} est invité${/e$|a$/.test(P(s, contrib)?.name.split(' ')[0] ?? '') ? 'e' : ''} à compléter le contenu`); onClose(); }}>Demander une contribution</button></div>
          <p className="faint">Les formateurs externes reçoivent un accès limité à cette formation pour déposer leurs supports.</p>
        </section>
        <section><h4>6. Enquêtes de satisfaction</h4>
          <label className="check"><input type="checkbox" checked={c.surveyHot} onChange={e => up({ surveyHot: e.target.checked })} /><span>À chaud, {s.config.surveyHotDays} jour après, au collaborateur</span></label>
          <label className="check"><input type="checkbox" checked={c.surveyCold.includes('collab')} onChange={e => up({ surveyCold: e.target.checked ? [...c.surveyCold, 'collab'] : c.surveyCold.filter(x => x !== 'collab') })} /><span>À froid, {s.config.surveyColdMonths} mois après, au collaborateur</span></label>
          <label className="check"><input type="checkbox" checked={c.surveyCold.includes('manager')} onChange={e => up({ surveyCold: e.target.checked ? [...c.surveyCold, 'manager'] : c.surveyCold.filter(x => x !== 'manager') })} /><span>À froid, {s.config.surveyColdMonths} mois après, au manager</span></label>
        </section>
      </div>
    </Modal>
  );
}

export function useLearningCounts() {
  const { s } = useStore();
  return useMemo(() => s.learning.enroll.filter(e => e.who === meId(s) && e.status === 'a_faire').length, [s.learning.enroll, s.role]);
}
