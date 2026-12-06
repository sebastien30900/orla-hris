// Compétences (profil, recommandations, preuves), envies d'évolution et offres de mobilité interne.
import React, { useEffect, useState } from 'react';
import { useStore, ROLE_PERSON } from '../store';
import { Avatar, Modal } from '../ui';
import { fmtDate, firstName, norm } from '../util';
import { isHR } from '../OrgChart';
import { LANG, t as tx } from '../i18n';
import { askVela } from '../askVela';
import {
  skillsOf, proofOf, levelL, suggestFor, toAdd, weight, offersFor, matchJob, openJobs, slotsFor, meetingOf, draftMotivation, personOf, strengthCandidates, proofLine,
  Level, SkillE, Proof, Match, sameSkill,
  reasonsOf, gapsOf, otherBadges, isPushed, MOB_JOB, MOB_DATE,
} from '../skills';
import './skills.css';
import { openShare, sampleJob } from '../careers';
import { BadgeChip, GrantModal } from './Recognition';

const nm = (s: ReturnType<typeof useStore>['s'], id: string) => (id === 'journeh' ? 'Leïla Karimi' : personOf(s, id)?.name ?? id);
const hueOf = (s: ReturnType<typeof useStore>['s'], id: string) => personOf(s, id)?.hue ?? 200;

/** Niveau : trois crans, lisibles d'un coup d'oeil. */
export const LevelDots = ({ l }: { l: number }) => <span className="sk-lv" title={levelL(l)} aria-label={levelL(l)}>{[1, 2, 3].map(i => <i key={i} className={i <= l ? 'on' : ''} />)}<span>{levelL(l)}</span></span>;

/** Niveau modifiable d'un toucher : chaque point fixe le niveau (simplification du 6 déc.). */
export const PickDots = ({ l, name, onPick }: { l: number; name: string; onPick: (l: Level) => void }) => (
  <span className="sk-lv pick" role="group" aria-label={`Niveau en ${name}`} data-testid="sk-pick">{([1, 2, 3] as Level[]).map(i => <button key={i} type="button" className="sk-dot" aria-label={levelL(i)} aria-pressed={i <= l} onClick={() => onPick(i)}><i className={i <= l ? 'on' : ''} /></button>)}<span>{levelL(l)}</span></span>
);

/** Preuves en pastilles : recommandations, manager, test. */
export function ProofPills({ p }: { p: Proof }) {
  return (
    <span className="sk-proofs">
      {p.endorse.length > 0 && <span className="sk-pr" title="Recommandations">{p.endorse.length} {p.endorse.length > 1 ? 'recommandations' : 'recommandation'}</span>}
      {p.mgr && <span className="sk-pr mgr">✓ Manager</span>}
      {p.test && <span className="sk-pr test" title={p.test.title}>{`✓ Test ${p.test.score} %`}</span>}
      {p.badge && !p.test && <span className="sk-pr test" title={p.badge.until ? `Valable jusqu’au ${fmtDate(p.badge.until, { short: true })}` : `Obtenu le ${fmtDate(p.badge.date, { short: true })}`}>{`${p.badge.ico} Badge ${p.badge.label}`}</span>}
      {p.review && <span className="sk-pr rev">★ Point fort</span>}
    </span>
  );
}

/** Carte « Compétences » : sur son propre profil (modifiable), sur le dossier ou le profil public d'un collègue (recommander). */
export function SkillsCard({ who, mine }: { who: string; mine: boolean }) {
  const { s, act } = useStore();
  const me = ROLE_PERSON[s.role];
  const c = s.talent.cfg;
  const list = skillsOf(s, who);
  const privateView = mine || isHR(s.role) || personOf(s, who)?.managerId === me;
  const rows = list.map(k => ({ k, p: proofOf(s, who, k.name, { review: privateView }) })).sort((a, b) => weight(b.k, b.p) - weight(a.k, a.p));
  const [open, setOpen] = useState<string | null>(null);
  const [add, setAdd] = useState(false);
  const [name, setName] = useState('');
  const [lvl, setLvl] = useState<Level>(2);
  const [endorse, setEndorse] = useState<string | null>(null);
  const sug = mine ? suggestFor(s, who) : [];
  const fromTests = mine ? toAdd(s, who) : [];
  const fn = firstName(nm(s, who));
  const canEndorse = !mine && who !== me && c.endorse && (c.colleagues || personOf(s, who)?.managerId === me);
  const save = () => { const n = name.trim(); if (!n) return; act.setSkill(who, n.charAt(0).toUpperCase() + n.slice(1), lvl); act.toast('Compétence ajoutée à ton profil'); setName(''); setAdd(false); };
  return (
    <div className="col sk" style={{ gap: 10 }} data-testid="skills">
      {fromTests.map(t => (
        <div key={t.skill} className="sk-tip" data-testid="sk-from-test">
          <span className="ai-chip">Orla</span>
          <span>{LANG === 'en' ? `Your “${tx(t.title)}” test validates ${tx(t.skill)} (${levelL(t.level).toLowerCase()}). Add it to your profile?` : `Ton test « ${t.title} » valide ${t.skill} (${levelL(t.level).toLowerCase()}). Tu l’ajoutes à ton profil ?`}</span>
          <span className="row" style={{ gap: 6 }}><button className="btn primary sm" onClick={() => { act.setSkill(who, t.skill, t.level, 'formation'); act.toast(`${t.skill} ajoutée, validée par ton test`); }}>Ajouter</button><button className="btn ghost sm" onClick={() => act.dismissSkill(who + ':' + norm(t.skill))}>Non merci</button></span>
        </div>
      ))}
      {!rows.length && <p className="faint" style={{ margin: 0 }}>{mine ? 'Tu n’as pas encore de compétences sur ton profil.' : `${fn} n’a pas encore renseigné ses compétences.`}</p>}
      {mine && !rows.length && sug.length > 0 && c.aiSuggest && (
        <div className="sk-sug" data-testid="sk-sug">
          <div><span className="ai-chip">Orla</span> {`Je te propose ces compétences, d’après ton poste${who === 'journeh' ? ' et ton CV' : ''}. Ajuste les niveaux puis valide.`}</div>
          <ul>{sug.map(x => <li key={x.name}><b>{x.name}</b><LevelDots l={x.level} /><small className="faint">{x.why}</small></li>)}</ul>
          <button className="btn primary sm" onClick={() => { act.setSkills(who, sug.map(x => ({ name: x.name, level: x.level, added: s.today, src: 'orla' }))); act.toast(`${sug.length} compétences ajoutées à ton profil`); }}>Tout ajouter</button>
        </div>
      )}
      <ul className="sk-l">
        {rows.map(({ k, p }) => {
          const isOpen = open === k.name;
          return (
            <li key={k.name} className={'sk-row' + (isOpen ? ' open' : '')}>
              <div className="sk-main">
                <button className="sk-name" onClick={() => setOpen(isOpen ? null : k.name)} aria-expanded={isOpen}>{k.name}</button>
                {mine ? (s.config.simple6?.profileTabs === 'jamais' ? <select className="input sk-sel" value={k.level} aria-label={`Niveau en ${k.name}`} onChange={e => act.setSkill(who, k.name, Number(e.target.value) as Level)}>{[1, 2, 3].map(l => <option key={l} value={l}>{levelL(l)}</option>)}</select> : <PickDots l={k.level} name={k.name} onPick={l => act.setSkill(who, k.name, l)} />) : <LevelDots l={k.level} />}
                <ProofPills p={p} />
                {canEndorse && <button className={'btn sm' + (p.endorse.some(e => e.from === me) ? ' ghost' : '')} onClick={() => setEndorse(k.name)}>{p.endorse.some(e => e.from === me) ? '✓ Recommandée' : 'Recommander'}</button>}
              </div>
              {isOpen && (
                <div className="sk-det">
                  {p.test && <div className="sk-ev test"><span>✓</span><div><b>Validée par un test</b><small className="faint">{p.test.title}, {p.test.score} % de bonnes réponses, le {fmtDate(p.test.date, { short: true })}</small></div></div>}
                  {p.review && <div className="sk-ev rev"><span>★</span><div><b>Point fort relevé par le manager</b><small className="faint">{p.review}. Visible par {mine ? 'toi' : fn}, son manager et les RH.</small></div></div>}
                  {p.endorse.slice().sort((a, b) => Number(!!b.mgr) - Number(!!a.mgr) || b.date.localeCompare(a.date)).map(e => (
                    <div key={e.id} className="sk-ev"><Avatar name={nm(s, e.from)} hue={hueOf(s, e.from)} size="sm" /><div><b>{nm(s, e.from)}{e.mgr || e.from === personOf(s, who)?.managerId ? <span className="pill accent" style={{ marginLeft: 6 }}>Manager</span> : null}</b>{e.comment ? <p>« {e.comment} »</p> : <small className="faint">A recommandé cette compétence</small>}<small className="faint">{fmtDate(e.date, { short: true })}</small></div></div>
                  ))}
                  {!p.endorse.length && !p.test && <small className="faint">{mine ? 'Pas encore de recommandation. Une formation avec test ou la recommandation de ton manager rend la compétence plus crédible.' : 'Pas encore de recommandation.'}</small>}
                  {mine && <button className="link sm" onClick={() => { act.removeSkill(who, k.name); act.toast('Compétence retirée'); }}>Retirer de mon profil</button>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {mine && (add ? (
        <div className="row sk-add" style={{ gap: 6 }}>
          <input className="input" autoFocus placeholder="Ex. Animation d’atelier" value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && save()} aria-label="Compétence" />
          <select className="input sk-sel" value={lvl} onChange={e => setLvl(Number(e.target.value) as Level)} aria-label="Niveau">{[1, 2, 3].map(l => <option key={l} value={l}>{levelL(l)}</option>)}</select>
          <button className="btn primary sm" onClick={save}>Ajouter</button><button className="btn ghost sm" onClick={() => setAdd(false)}>Annuler</button>
        </div>
      ) : <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><button className="btn sm" onClick={() => setAdd(true)}>+ Ajouter une compétence</button>{rows.length > 0 && sug.length > 0 && c.aiSuggest && <button className="btn ghost sm" onClick={() => { const x = sug[0]; act.setSkill(who, x.name, x.level, 'orla'); act.toast(`${x.name} ajoutée`); }}><span className="ai-chip">IA</span>Suggestion : {sug[0].name}</button>}<span className="faint" style={{ fontSize: 12.5 }}>Ou dis à Orla : « Ajoute SQL niveau avancé ».</span></div>)}
      <CertShelf who={who} mine={mine} />
      {endorse && <EndorseModal who={who} skill={endorse} onClose={() => setEndorse(null)} />}
    </div>
  );
}

/** Certifications et formations validées qui ne se rattachent à aucune compétence du profil (les autres badges sont des preuves sur la compétence). */
function CertShelf({ who, mine }: { who: string; mine: boolean }) {
  const { s } = useStore();
  const [grant, setGrant] = useState(false);
  if (!s.config.gamif.badges.on) return null;
  const me = ROLE_PERSON[s.role];
  const canGrant = !mine && (isHR(s.role) || personOf(s, who)?.managerId === me);
  const l = otherBadges(s, who);
  if (!l.length && !canGrant) return null;
  return (
    <div className="col" style={{ gap: 6 }} data-testid="sk-certs">
      <div className="pf-sub">Certifications et formations validées</div>
      {l.length ? <div className="badges">{l.map((b, i) => <BadgeChip key={b.def.id + i} b={b} />)}</div> : <p className="faint" style={{ margin: 0 }}>Aucune pour l’instant.</p>}
      {canGrant && <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => setGrant(true)}>Attribuer un badge</button>}
      {grant && <GrantModal pid={who} onClose={() => setGrant(false)} />}
    </div>
  );
}

/** Recommander une compétence, avec un commentaire qu'Orla aide à rendre concret. */
export function EndorseModal({ who, skill, onClose }: { who: string; skill: string; onClose: () => void }) {
  const { s, act } = useStore();
  const me = ROLE_PERSON[s.role];
  const isMgr = personOf(s, who)?.managerId === me;
  const fn = firstName(nm(s, who));
  const prev = s.talent.endorse.find(e => e.who === who && e.from === me && sameSkill(e.skill, skill));
  const [txt, setTxt] = useState(prev?.comment ?? '');
  const vague = txt.trim().length > 0 && txt.trim().length < 50;
  const send = () => { act.endorse({ who, skill, from: me, comment: txt.trim() || undefined, mgr: isMgr }); act.toast(`Recommandation publiée sur le profil de ${fn}, en ${skill}`); onClose(); };
  return (
    <Modal title={`Recommander ${fn} en ${skill}`} sub={isMgr ? 'Ta recommandation de manager apparaît en premier sur son profil.' : 'Ta recommandation est visible sur son profil public.'} onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Annuler</button><button className="btn primary" onClick={send}>Recommander</button></>}>
      <div className="field"><label>Un exemple concret (facultatif, mais c’est ce qui compte)</label><textarea className="input" rows={3} value={txt} onChange={e => setTxt(e.target.value)} placeholder={`Ce que ${fn} a fait, et ce que ça a changé`} /></div>
      <div className="sk-tip"><span className="ai-chip">Orla</span><span>{vague ? `Précise une situation : un projet, un résultat, un client. Par exemple : « ${fn} a mené seul(e) les ateliers avec trois transporteurs, la refonte a été validée en deux semaines ».` : 'Une recommandation avec un exemple pèse plus qu’une simple validation. Tu peux aussi me la dicter.'}</span></div>
    </Modal>
  );
}

/** Envies d'évolution : visibles par la personne, son manager et les RH. */
export function AspirationCard({ who, mine }: { who: string; mine: boolean }) {
  const { s, act } = useStore();
  const a = s.talent.asp[who];
  const [ed, setEd] = useState(false);
  const [txt, setTxt] = useState(a?.text ?? '');
  const fn = firstName(nm(s, who));
  return (
    <div className="col" style={{ gap: 8 }} data-testid="aspiration">
      {ed ? <>
        <textarea className="input" rows={2} value={txt} onChange={e => setTxt(e.target.value)} placeholder="Ex. Devenir product manager d’ici deux ans" aria-label="Mes envies d’évolution" />
        <div className="row" style={{ gap: 6 }}><button className="btn primary sm" onClick={() => { act.setAspiration(who, { text: txt.trim(), targets: targetsOf(txt) }); setEd(false); act.toast('Envies d’évolution enregistrées'); }}>Enregistrer</button><button className="btn ghost sm" onClick={() => setEd(false)}>Annuler</button></div>
      </> : a?.text ? <p style={{ margin: 0 }}>{`« ${a.text} »`} <small className="faint">{`mis à jour le ${fmtDate(a.date, { short: true })}`}</small></p> : <p className="faint" style={{ margin: 0 }}>{mine ? 'Dis ce que tu aimerais faire ensuite : Orla s’en sert pour te proposer des offres internes et des formations.' : `${fn} n’a pas encore partagé ses envies d’évolution.`}</p>}
      {mine && !ed && <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button className="btn sm" onClick={() => { setTxt(a?.text ?? ''); setEd(true); }}>{a?.text ? '✎ Modifier' : '+ Ajouter mes envies'}</button>
        <label className="check" style={{ margin: 0 }}><input type="checkbox" checked={a?.open ?? true} onChange={e => act.setAspiration(who, { open: e.target.checked })} /><span>Ouvert(e) aux offres internes</span></label>
      </div>}
      <small className="faint">{mine ? 'Visible par toi, ton manager et les RH, jamais sur le profil public.' : `Visible par ${fn}, son manager et les RH, jamais sur le profil public.`}</small>
    </div>
  );
}
export const targetsOf = (t: string) => { const n = norm(t); return ['product manager', 'manager', 'data', 'analyse', 'design', 'sales', 'marketing', 'lead', 'senior', 'londres'].filter(k => n.includes(k)); };

/** Offres internes qui correspondent à la personne (sur son profil). */
export function OffersList({ who }: { who: string }) {
  const { s } = useStore();
  const l = offersFor(s, who);
  const c = s.talent.cfg;
  if (!c.mobility) return null;
  if (!l.length) return <p className="faint" style={{ margin: 0 }}>Aucune offre interne ne correspond pour l’instant. Orla te prévient dès qu’une offre colle à tes compétences et à tes envies.</p>;
  return <div className="col" style={{ gap: 8 }}>{l.map(m => <OfferRow key={m.job.id} m={m} />)}</div>;
}
function OfferRow({ m }: { m: Match }) {
  return (
    <button className="mob-row" onClick={() => openOffer(m.job.id)}>
      <span className="mob-score num">{m.score} %</span>
      <span><b>{m.job.title}</b><small className="faint">{LANG === 'en' ? `${tx(m.job.location)} · ${m.job.grade} · ${m.have.length} of ${m.have.length + m.missing.length} skills${m.asp ? ' · fits your aspirations' : ''}` : `${m.job.location} · ${m.job.grade} · ${m.have.length} compétences sur ${m.have.length + m.missing.length}${m.asp ? ' · colle à tes envies' : ''}`}</small></span>
      <span className={'pill ' + (m.applied ? 'good' : 'info')}>{m.applied ? 'Candidature envoyée' : 'Voir'}</span>
    </button>
  );
}

/** Carte d'accueil : l'offre interne la plus pertinente, poussée par Orla. */
export function MobilityCard() {
  const { s } = useStore();
  const me = ROLE_PERSON[s.role];
  if (!['collab', 'journeh'].includes(s.role) || s.talent.asp[me]?.open === false) return null;
  const m = offersFor(s, me)[0];
  if (!m || m.applied || s.talent.dismissed.includes('mob:' + m.job.id)) return null;
  return (
    <section className="card mob-card" data-testid="mob-card">
      <div className="mob-card-h"><span className="ai-chip">Orla</span><b>Une offre interne pour toi</b><span className="faint">{m.score} % de correspondance</span></div>
      <h3>{m.job.title}</h3>
      <p className="muted" style={{ margin: 0 }}>{whyLine(m)}</p>
      <div className="row" style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}><button className="btn primary sm" onClick={() => openOffer(m.job.id)}>Voir l’offre</button><MaskBtn id={m.job.id} /></div>
    </section>
  );
}
function MaskBtn({ id }: { id: string }) { const { act } = useStore(); return <button className="btn ghost sm" onClick={() => act.dismissSkill('mob:' + id)}>Pas maintenant</button>; }
export function whyLine(m: Match) {
  const top = m.have.filter(h => h.proof.test || h.proof.mgr || h.level === 3).slice(0, 2).map(h => h.name);
  const yrs = m.months >= 24 ? `${Math.floor(m.months / 12)} ans` : `${m.months} mois`;
  if (LANG === 'en') return `You have ${m.have.length} of the ${m.have.length + m.missing.length} skills required${top.length ? `, including ${top.map(x => tx(x)).join(' and ')}` : ''}${m.asp ? ', and the job fits your aspirations' : ''}. You have been in your role for ${m.months >= 24 ? Math.floor(m.months / 12) + ' years' : m.months + ' months'}.`;
  return `Tu as ${m.have.length} des ${m.have.length + m.missing.length} compétences demandées${top.length ? `, dont ${top.join(' et ')}` : ''}${m.asp ? ', et le poste colle à tes envies' : ''}. Tu es dans ton poste depuis ${yrs}.`;
}
/** Détail de la correspondance : compétences, fiche de poste actuelle contre description de l'offre. */
function MatchParts({ m }: { m: Match }) {
  const en = LANG === 'en';
  return (
    <div className="mob-parts" data-testid="match-parts">
      <div><span>{en ? 'Skills' : 'Compétences'}</span><i><b style={{ width: m.skillPct + '%' }} /></i><small className="num">{m.skillPct} %</small></div>
      <div><span>{en ? 'Your job description vs this job' : 'Ta fiche de poste et l’offre'}</span><i><b style={{ width: m.desc + '%' }} /></i><small className="num">{m.desc} %</small></div>
      {m.common.length > 0 && <small className="faint">{en ? `In common: ${m.common.join(', ')}` : `En commun : ${m.common.join(', ')}`}</small>}
    </div>
  );
}

// ---------- Fenêtre de l'offre : politique, point avec le manager, candidature ----------

export const openOffer = (jobId: string) => window.dispatchEvent(new CustomEvent('vela-offer', { detail: jobId }));
export function OfferHost() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => { const h = (e: Event) => setId(String((e as CustomEvent).detail)); window.addEventListener('vela-offer', h); return () => window.removeEventListener('vela-offer', h); }, []);
  return id ? <OfferModal jobId={id} onClose={() => setId(null)} /> : null;
}

function OfferModal({ jobId, onClose }: { jobId: string; onClose: () => void }) {
  const { s, act } = useStore();
  const me = ROLE_PERSON[s.role];
  const job = openJobs(s).find(j => j.id === jobId) ?? s.jobs.find(j => j.id === jobId) ?? sampleJob(jobId);
  const [step, setStep] = useState<'offer' | 'meet' | 'apply'>('offer');
  const [slot, setSlot] = useState(0);
  const m0 = job ? matchJob(s, me, job as Parameters<typeof matchJob>[2]) : null;
  const [msg, setMsg] = useState(() => (m0 ? draftMotivation(s, me, m0) : ''));
  if (!job || !m0) return null;
  const m = m0;
  const mgrId = personOf(s, me)?.managerId;
  const mgr = mgrId ? personOf(s, mgrId) : undefined;
  const meet = meetingOf(s, me, jobId);
  const pol = s.policies.find(p => p.id === 'pol-mobilite');
  const slots = slotsFor(s);
  const full = s.jobs.find(j => j.id === jobId) ?? (sampleJob(jobId) as typeof s.jobs[number] | undefined);
  // « Pourquoi Orla te la propose » n'a de sens que si l'offre t'est poussée ; sinon (partager, recommander) on montre l'offre seule.
  const pushed = isPushed(s, me, jobId) || (me === 'journeh' && jobId === MOB_JOB.id && s.today >= MOB_DATE);
  const apply = () => {
    act.applyInternal(me, jobId, msg, m.score, reasonsOf(m), gapsOf(m));
    if (me === 'journeh') act.jdone({});
    act.toast('Candidature envoyée à Lucie, recrutement');
    onClose();
  };
  return (
    <Modal wide title={job.title} sub={`${pushed ? 'Offre interne' : 'Offre ouverte'} · ${job.location}${job.grade ? ' · ' + job.grade : ''}${job.internalOnly || jobId === 'job-pm' ? ' · réservée à l’interne pendant 3 semaines' : ''}`} onClose={onClose}
      footer={m.applied ? <button className="btn primary" onClick={onClose}>Fermer</button> : step === 'offer' ? <>
        <button className="btn ghost" onClick={onClose}>{pushed ? 'Plus tard' : 'Fermer'}</button>
        <button className="btn ghost" onClick={() => openShare(jobId)} data-testid="offer-share">Partager</button>
        {!meet && s.talent.cfg.meetFirst && mgr && <button className="btn" onClick={() => setStep('meet')}>{`Caler un point avec ${firstName(mgr.name)}`}</button>}
        <button className={'btn ' + (meet || !s.talent.cfg.meetFirst ? 'primary' : '')} onClick={() => setStep('apply')}>Postuler</button>
      </> : step === 'meet' ? <><button className="btn ghost" onClick={() => setStep('offer')}>Retour</button><button className="btn primary" onClick={() => { act.bookMobMeeting(me, mgrId!, slots[slot].iso, jobId); act.toast(`Invitation envoyée à ${firstName(mgr!.name)}`); setStep('offer'); }}>Envoyer l’invitation</button></>
        : <><button className="btn ghost" onClick={() => setStep('offer')}>Retour</button><button className="btn primary" onClick={apply}>Envoyer ma candidature</button></>}>
      {m.applied && <div className="callout" style={{ marginBottom: 12 }}><span className="ico">✓</span><span>{`Candidature envoyée le ${fmtDate(m.applied.date, { short: true })}. Lucie, recrutement, revient vers toi sous 10 jours.`}</span></div>}
      {step === 'offer' && <div className="col" style={{ gap: 14 }}>
        {pushed && <div className="mob-match" data-testid="why-pushed">
          <span className="mob-score big num">{m.score} %</span>
          <div className="col" style={{ gap: 4 }}>
            <b>Pourquoi Orla te la propose</b>
            <span className="muted">{whyLine(m)}</span>
            <MatchParts m={m} />
          </div>
        </div>}
        {pushed && <ul className="mob-req">
          {m.have.map(h => <li key={h.name} className="ok"><span>✓</span><b>{h.name}</b><LevelDots l={h.level} /><ProofPills p={h.proof} /></li>)}
          {m.missing.map(x => <li key={x}><span>○</span><b>{x}</b><small className="faint">À développer, Orla peut te proposer une formation</small></li>)}
        </ul>}
        {full?.body?.mission && <p style={{ margin: 0 }}>{full.body.mission}</p>}
        {!pushed && full?.body?.profil && <p style={{ margin: 0 }}><b>Profil recherché</b><br />{full.body.profil}</p>}
        {!full && <p style={{ margin: 0 }}>Tu prends en charge le module d’optimisation de tournées : discovery avec les transporteurs, priorisation avec la tech, lancement et adoption.</p>}
        {pol && pushed && <div className="mob-pol" data-testid="mob-policy">
          <b>Politique de mobilité d’Orféo</b>
          <ul>{pol.rules.slice(1, 4).map(r => <li key={r.fr}>{LANG === 'en' ? r.en : r.fr}</li>)}</ul>
          {meet ? <div className="callout"><span className="ico">✓</span><span>{`Point avec ${firstName(mgr?.name ?? '')} prévu le ${fmtDate(meet.slot.slice(0, 10), { day: true })} à ${meet.slot.slice(11).replace(':', ' h ').replace(' h 00', ' h')}.`}</span></div>
            : s.talent.cfg.meetFirst && mgr ? <span className="faint">{`Orla te propose d’abord un point de 30 minutes avec ${mgr.name}.`}</span> : null}
        </div>}
      </div>}
      {step === 'meet' && mgr && <div className="col" style={{ gap: 10 }}>
        <p style={{ margin: 0 }}>{`Orla a regardé l’agenda de ${firstName(mgr.name)}. Choisis un créneau de 30 minutes, l’objet reste simple : « Point sur mon évolution ».`}</p>
        <div className="col" style={{ gap: 6 }} role="radiogroup" aria-label="Créneaux">{slots.map((x, i) => <label key={x.iso} className="check"><input type="radio" name="slot" checked={slot === i} onChange={() => setSlot(i)} /><span>{fmtDate(x.iso.slice(0, 10), { day: true })}, {x.label}</span></label>)}</div>
      </div>}
      {step === 'apply' && <div className="col" style={{ gap: 10 }}>
        {!meet && s.talent.cfg.meetFirst && mgr && <div className="callout warn"><span className="ico">!</span><span>{`La politique d’Orféo demande d’en parler d’abord avec ${firstName(mgr.name)}. Tu peux quand même postuler : ${firstName(mgr.name)} sera prévenu${/e$/.test(firstName(mgr.name)) ? 'e' : ''} au plus tard au premier entretien.`}</span></div>}
        <div className="field"><label>Ton message, préparé par Orla</label><textarea className="input" rows={5} value={msg} onChange={e => setMsg(e.target.value)} /></div>
        <small className="faint">Ta candidature arrive chez Lucie avec tes compétences, leurs preuves et ton message. Ton dossier RH (rémunération, évaluations) n’est pas transmis.</small>
      </div>}
    </Modal>
  );
}

// ---------- Revue annuelle : points forts ----------

/** Le manager choisit les points forts parmi les compétences du profil ; sinon Orla en suggère d'après le poste. */
export function StrengthsPick({ who, value, onChange, dis }: { who: string; value: string[]; onChange: (v: string[]) => void; dis?: boolean }) {
  const { s } = useStore();
  const c = s.talent.cfg;
  if (!c.review) return null;
  const cands = strengthCandidates(s, who);
  const fn = firstName(nm(s, who));
  const n = c.nStrengths;
  const toggle = (x: string) => onChange(value.includes(x) ? value.filter(y => y !== x) : value.length >= n ? value : [...value, x]);
  const ai = cands.length > 0 && cands[0].ai;
  return (
    <section className="fd-sec sk-str" data-testid="strengths">
      <h4>Points forts <small className="faint">{`${value.length} sur ${n}`}</small></h4>
      <p className="faint" style={{ margin: '0 0 8px' }}>{(ai ? `${fn} n’a pas encore de compétences sur son profil : Orla en suggère d’après son poste.` : `Choisis les ${n} points forts de ${fn} parmi les compétences de son profil.`) + ` Ils apparaissent sur son profil, visibles par ${fn}, toi et les RH.`}</p>
      <div className="sk-chips">{cands.map(x => <button key={x.name} type="button" disabled={dis} className={'chip' + (value.includes(x.name) ? ' on' : '')} aria-pressed={value.includes(x.name)} onClick={() => toggle(x.name)} title={x.why}>{x.ai && <span className="ai-chip">IA</span>}{x.name}{x.level ? ` · ${levelL(x.level)}` : ''}</button>)}</div>
      {!dis && cands.length > 0 && value.length < n && <button type="button" className="btn ghost sm" style={{ marginTop: 8 }} onClick={() => onChange(cands.slice(0, n).map(x => x.name))}><span className="ai-chip">IA</span>Proposer les {n} mieux étayés</button>}
      {!ai && cands.length > 0 && <small className="faint" style={{ display: 'block', marginTop: 6 }}>{LANG === 'en' ? `Sorted by proof: ${cands.slice(0, 3).map(x => `${tx(x.name)} (${x.why.toLowerCase()})`).join(', ')}.` : `Triés par preuves : ${cands.slice(0, 3).map(x => `${x.name} (${x.why.toLowerCase()})`).join(', ')}.`}</small>}
    </section>
  );
}

// ---------- Administration ----------

export function SkillsSettings({ sec }: { sec: string }) {
  const { s, act } = useStore();
  const c = s.talent.cfg;
  const set = (p: Partial<typeof c>, msg?: string) => { act.setSkillCfg(p); if (msg) act.toast(msg); };
  if (sec === 'revue') return (
    <div className="card col" data-testid="adm-skills-review">
      <h3>Points forts dans la revue annuelle</h3>
      <p className="faint" style={{ margin: 0 }}>Le manager choisit les points forts parmi les compétences du profil. Pas de grille de compétences à maintenir : si le profil est vide, Orla propose celles du poste.</p>
      <label className="check"><input type="checkbox" checked={c.review} onChange={e => set({ review: e.target.checked }, e.target.checked ? 'Points forts ajoutés à la revue annuelle' : 'Points forts retirés de la revue annuelle')} /><span>Ajouter la question « points forts » à la revue annuelle (partie manager)</span></label>
      {c.review && <div className="row" style={{ gap: 8 }}><span>Nombre de points forts</span><select className="input" style={{ width: 'auto' }} value={c.nStrengths} onChange={e => set({ nStrengths: Number(e.target.value) })} aria-label="Nombre de points forts">{[2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}</select></div>}
      {c.review && <label className="check"><input type="checkbox" checked={c.aiSuggest} onChange={e => set({ aiSuggest: e.target.checked })} /><span>Suggestions d’Orla d’après le poste quand le profil est vide</span></label>}
    </div>
  );
  if (sec === 'mobilite') return (
    <div className="card col" data-testid="adm-skills-mob">
      <h3>Offres de mobilité interne</h3>
      <p className="faint" style={{ margin: 0 }}>Orla pousse une offre quand elle colle aux compétences et aux envies d’un collaborateur. Les règles viennent de la politique de mobilité déposée dans Politiques RH.</p>
      <label className="check"><input type="checkbox" checked={c.mobility} onChange={e => set({ mobility: e.target.checked }, e.target.checked ? 'Offres internes poussées aux collaborateurs' : 'Offres internes non poussées')} /><span>Pousser les offres internes aux collaborateurs</span></label>
      {c.mobility && <>
        <div className="row" style={{ gap: 8 }}><span>Après</span><select className="input" style={{ width: 'auto' }} value={c.minMonths} onChange={e => set({ minMonths: Number(e.target.value) }, `Offres poussées après ${e.target.value} mois dans le poste`)} aria-label="Ancienneté minimale dans le poste">{[6, 12, 18, 24, 36].map(n => <option key={n} value={n}>{n} mois</option>)}</select><span>dans le poste</span></div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><span>Pousser une offre à partir de</span><select className="input" style={{ width: 'auto' }} value={c.minScore ?? 60} onChange={e => set({ minScore: Number(e.target.value) }, `Offres poussées à partir de ${e.target.value} % de correspondance`)} aria-label="Seuil de correspondance" data-testid="mob-min">{[50, 60, 70, 80].map(n => <option key={n} value={n}>{n} %</option>)}</select><span>de correspondance</span></div>
        <small className="faint">La correspondance compte les compétences (60 %), la proximité entre la fiche de poste occupée et la description de l’offre (25 %), les envies exprimées (12 %) et la ville (3 %).</small>
        <label className="check"><input type="checkbox" checked={c.meetFirst} onChange={e => set({ meetFirst: e.target.checked })} /><span>Proposer d’abord un point avec le manager (créneau pris dans son agenda)</span></label>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><span>Prévenir le manager</span><select className="input" style={{ width: 'auto' }} value={c.notifyMgr} onChange={e => set({ notifyMgr: e.target.value as typeof c.notifyMgr })} aria-label="Quand prévenir le manager"><option value="candidature">dès la candidature</option><option value="entretien">au premier entretien</option></select></div>
      </>}
      <button className="link sm" style={{ alignSelf: 'flex-start' }} onClick={() => act.go('parametrage', 'politiques/docs')}>Voir la politique de mobilité interne</button>
    </div>
  );
  return (
    <div className="card col" data-testid="adm-skills">
      <h3>Compétences sur les profils</h3>
      <p className="faint" style={{ margin: 0 }}>Trois niveaux seulement : débutant, avancé, expert. Pas de référentiel à créer : chacun ajoute ses compétences, Orla propose celles du poste, et trois preuves les rendent crédibles.</p>
      <label className="check"><input type="checkbox" checked={c.endorse} onChange={e => set({ endorse: e.target.checked }, e.target.checked ? 'Recommandations activées' : 'Recommandations désactivées')} /><span>Recommandations de compétences, avec un commentaire</span></label>
      {c.endorse && <label className="check"><input type="checkbox" checked={c.colleagues} onChange={e => set({ colleagues: e.target.checked })} /><span>Par tous les collègues (sinon par le manager uniquement)</span></label>}
      <label className="check"><input type="checkbox" checked={c.fromTraining} onChange={e => set({ fromTraining: e.target.checked })} /><span>Une formation avec test réussi valide la compétence, ou propose de l’ajouter au profil</span></label>
      <label className="check"><input type="checkbox" checked={c.aiSuggest} onChange={e => set({ aiSuggest: e.target.checked })} /><span>Suggestions d’Orla d’après le poste et le CV</span></label>
    </div>
  );
}

/** Ligne courte pour les fiches (recrutement, Orla). */
export const skillLine = (k: SkillE, p: Proof) => `${LANG === 'en' ? tx(k.name) : k.name} (${levelL(k.level).toLowerCase()}, ${proofLine(p).toLowerCase()})`;
export const say = (t: string) => askVela(tx(t));
