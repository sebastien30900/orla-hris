import { ChatApplyModal } from '../veille6';
import { isJourneyJob, leilaApplied } from '../careers';
import { SEEDED_JOBS } from '../data';
import { ThinPipeline } from '../proactive';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, Job, candsOf, fillTpl, State, ROLE_PERSON } from '../store';
import { Candidate, suggestionsFor, Suggestion, personById, Offer, CONTRACTS } from '../data';
import { OriginTag, SuggestName, LiLink, openCv } from '../sourcing';
import { AddCandButton, ConsentBox, ConsentSummary, VisibilityCard } from './CandAdd';
import { consentOf, visOf, externalFrom } from '../candidates';
import { BASE_SALARY } from '../journey';
import { Avatar, Modal, Drawer, Field, Empty, Logo } from '../ui';
import { MicButton } from '../voice';
import { structureInterview, DEMO_INTERVIEW } from '../ai';
import { fmtDate, nextBusinessDay, firstName, euros, norm } from '../util';
import { gradeOf } from '../store';
import { LANG, t as tl } from '../i18n';

export const REJECT_VU = `Bonjour {prenom},\n\nMerci pour le temps que vous nous avez consacré lors de nos échanges et pour la qualité de nos discussions.\n\nAprès réflexion, nous avons choisi de poursuivre avec une autre candidature dont l'expérience correspond plus précisément à nos besoins actuels. Cette décision a été difficile.\n\nNous gardons votre profil en tête pour nos prochaines ouvertures en produit et nous vous souhaitons pleine réussite.\n\nBien cordialement,\nCamille Laurent, recrutement Orféo`;
export const REJECT_NON_VU = `Bonjour {prenom},\n\nMerci pour l'intérêt que vous portez à Orféo et pour votre candidature au poste de product project manager.\n\nNous avons reçu de nombreuses candidatures et nous ne donnerons pas suite à la vôtre pour ce poste. Nous vous encourageons à suivre nos prochaines offres.\n\nBien cordialement,\nL'équipe recrutement Orféo`;

export function slotsFrom(today: string) {
  const d1 = nextBusinessDay(today, 1), d2 = nextBusinessDay(today, 2), d3 = nextBusinessDay(today, 3);
  return [`${fmtDate(d1, { day: true, year: false })} à 10 h 00`, `${fmtDate(d2, { day: true, year: false })} à 14 h 30`, `${fmtDate(d3, { day: true, year: false })} à 17 h 00`];
}

export function inviteBody(c: Candidate, slots: string[]) {
  return `Bonjour ${firstName(c.name)},\n\nMerci pour votre candidature au poste de product project manager chez Orféo. Votre parcours nous a beaucoup intéressés et nous aimerions échanger avec vous.\n\nVoici trois créneaux disponibles pour un premier entretien de 45 minutes en visio :\n${slots.map(s => '  ' + s).join('\n')}\n\nCliquez sur le créneau qui vous convient, l'invitation partira automatiquement.\n\nLa fourchette de rémunération du poste est de 52 à 64 k€ brut annuel. Pendant l'entretien, nous vous demanderons votre rémunération actuelle : elle alimente de façon anonyme notre étude de marché et ne sera jamais associée à votre nom.\n\nÀ bientôt,\nCamille Laurent, recrutement Orféo`;
}

/** Valeurs par défaut d'une offre : prétentions ou milieu de bande du grade, variable usuel du métier. */
export function offerDefaults(s: State, c: Candidate): Omit<Offer, 'sentAt' | 'status' | 'letter'> {
  const job = jobOf(s, c);
  const g = gradeOf(job?.grade ?? 'G9');
  const pret = Number(c.interview?.form?.pretentions) * 1000;
  if (c.id === 'cand-journeh') return { contract: 'CDI', salary: BASE_SALARY, bonus: 5, start: '2027-02-01' };
  return { contract: job?.contract ?? 'CDI', salary: pret || g?.mid || 50000, bonus: job?.id === 'job-bd' ? 20 : 10, start: '2027-02-01' };
}

export const jobOf = (s: State, c: Candidate) => c.jobId ? s.jobs.find(j => j.id === c.jobId) : (s.jobs.find(j => !SEEDED_JOBS.includes(j.id) && j.status !== 'brouillon') ?? s.jobs.find(j => !SEEDED_JOBS.includes(j.id)));

/** Lettre d'offre et mail d'accompagnement générés à partir des modèles du paramétrage. */
export function offerTexts(s: State, c: Candidate, o: Omit<Offer, 'sentAt' | 'status' | 'letter'>) {
  const job = jobOf(s, c);
  const pos = s.positions.find(p => p.id === job?.positionIds[0]);
  const mgr = personById(pos?.managerId ?? 'marc');
  const me = personById(ROLE_PERSON[s.role] === 'journeh' ? 'camille' : ROLE_PERSON[s.role]) ?? personById('camille')!;
  const v: Record<string, string> = {
    prenom: firstName(c.name), nom: c.name, poste: job?.title ?? 'Chef de produit', contrat: o.contract, salaire: euros(o.salary), bonus: String(o.bonus),
    debut: fmtDate(o.start), lieu: job?.location ?? 'Lyon', manager: mgr ? `${mgr.name}, ${mgr.title}` : 'son manager', date: fmtDate(s.today), signataire: `${me.name}, ${me.title}`,
  };
  return { letter: fillTpl(s.config.offerLetter, v), mail: fillTpl(s.config.offerMail, v) };
}

/** Parse une phrase du type « 55k, 10 % de bonus, début le 1er mars » pour préremplir une offre. */
export function parseOffer(t: string, base: Omit<Offer, 'sentAt' | 'status' | 'letter'>) {
  const o = { ...base };
  const k = t.match(/(\d{2,3}(?:[.,]\d)?)\s*(?:k|000|mille)/); if (k) o.salary = Math.round(Number(k[1].replace(',', '.')) * 1000);
  const b = t.match(/(\d{1,2})\s*(?:%|pour ?cent)/); if (b) o.bonus = Number(b[1]);
  const MONTHS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
  const d = t.match(/(\d{1,2})(?:er)?\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)(?:\s+(\d{4}))?/);
  if (d) o.start = `${d[3] ?? '2027'}-${String(MONTHS.indexOf(d[2]) + 1).padStart(2, '0')}-${d[1].padStart(2, '0')}`;
  const ct = CONTRACTS.find(x => t.includes(x.toLowerCase())); if (ct) o.contract = ct;
  return o;
}

/** Lien vers le CV d'un candidat, cliquable dans les mails d’Orla. */
export const cvLink = (c: Candidate) => `https://orla.orfeo.io/cv/${c.id}`;
const SCHOOLS = ['Master, IAE Lyon', 'Diplôme d’ingénieur, INSA Lyon', 'Master, école de commerce (Grenoble EM)', 'Licence professionnelle, Université de Nantes', 'Master, Sorbonne Université'];
const PREV = ['Chargé de projet', 'Consultant', 'Analyste', 'Chef de projet junior', 'Assistant chef de produit'];
const PREV_CO = ['Transalys', 'Novacap Conseil', 'Kerlog Systèmes', 'Brevia Software', 'Sylvane Retail'];
/** CV de démonstration, cohérent avec le profil du candidat. */
export function cvOf(c: Candidate): string[] {
  if (c.cv) return c.cv;
  if (c.id === 'cand-journeh') return ['Product owner, Kardinal, 2022 à 2026. Refonte du module de planification de tournées, 40 clients transporteurs.', 'Chef de projet produit, Hardis Group, 2020 à 2022. WMS cloud, intégrations ERP.', 'Analyste supply chain, Fnac Darty, 2018 à 2020.', 'Master Management de la supply chain, emlyon business school. Anglais C1, persan natif. SQL, Figma, discovery.'];
  const k = c.name.length + c.company.length, since = 2026 - Math.min(c.years, 4);
  return [
    `${c.current}, ${c.company}, depuis ${since}. ${c.reasons[0] ?? ''}`.trim(),
    ...(c.years > 4 ? [`${PREV[k % PREV.length]}, ${PREV_CO[k % PREV_CO.length]}, ${since - Math.min(c.years - 4, 5)} à ${since}.`] : []),
    `${SCHOOLS[k % SCHOOLS.length]}. Anglais courant. ${c.location}.`,
  ];
}

/** Fiche CV d'un candidat, ouverte depuis un lien de mail. */
export function CvSheet({ c, onClose }: { c: Candidate; onClose: () => void }) {
  const { s } = useStore();
  const f = c.interview?.form;
  return (
    <Modal wide title={`CV de ${c.name}`} sub={c.pool?.kind === 'interne' ? `${c.current} chez ${c.company} · ${c.location} · collaborateur Orféo` : `${c.current} chez ${c.company} · ${c.location} · candidature via ${c.source}`} onClose={onClose} footer={<button className="btn primary" onClick={onClose}>Fermer</button>}>
      <div className="row" style={{ gap: 12 }} data-testid="cv-sheet"><Avatar name={c.name} hue={c.hue} size="lg" /><div className="col" style={{ gap: 2 }}><b>{c.name}</b><span className="faint">{c.match} % de correspondance avec l’annonce</span>{noteOf(c) && <span className="pill num" data-testid="cand-note">{`Note d’entretien ${noteOf(c)}/5`}</span>}</div></div>
      {c.pool && <div className="callout"><span className="ico">{c.pool.kind === 'interne' ? '⇄' : '◎'}</span><div>{c.pool.kind === 'interne'
        ? `Mobilité interne : ${c.pool.job} depuis le ${fmtDate(c.pool.date)}, ${c.pool.outcome}. Parcours lu dans son dossier Orla.`
        : `Dans le vivier Orféo : candidature au poste ${c.pool.job} le ${fmtDate(c.pool.date)}, ${c.pool.outcome}. Accord pour être recontacté jusqu’au ${fmtDate(c.pool.until!)}.`}</div></div>}
      <div className="card flat col" style={{ gap: 6 }}><h4>Parcours</h4>{cvOf(c).map(l => <span key={l}>{l}</span>)}</div>
      {(f || (c.notes ?? []).length > 0) && <div className="card flat col" style={{ gap: 8 }}><h4>Comptes rendus d’entretien</h4>
        {f && <dl className="kv">{s.config.interviewFields.filter(x => f[x.id]).map(x => <React.Fragment key={x.id}><dt>{x.label}</dt><dd>{x.type === 'note' ? `${f[x.id]}/5` : f[x.id]}</dd></React.Fragment>)}</dl>}
        {(c.notes ?? []).map((n, i) => <div key={i} className="note-i"><span className="faint">{n.by} · {fmtDate(n.date, { short: true })}{n.note ? ` · ${n.note}/5` : ''}</span><p style={{ margin: '2px 0 0' }}>{n.text}</p></div>)}
      </div>}
    </Modal>
  );
}

export function managerUpdate(s: ReturnType<typeof useStore>['s'], job: Job) {
  // Rédigé dans la langue de l'interface : le texte part tel quel au hiring manager.
  const en = LANG === 'en'; const L = (fr: string, e: string) => (en ? e : fr); const T = (x: string) => (en ? tl(x) : x);
  const cands = candsOf(s, job);
  const seen = cands.filter(c => !['nouveau', 'preselection', 'refuse'].includes(c.stage) || c.interview?.form);
  const top = cands.filter(c => c.stage === 'nouveau' && c.match >= 75);
  const lines = seen.map(c => {
    const f = c.interview?.form;
    const cr = [
      f?.forces ? `${L('Points forts', 'Strengths')} : ${T(f.forces)}` : `${L('Points forts', 'Strengths')} : ${c.reasons.map(T).join(', ')}.`,
      f?.attention ? `${L('Point d’attention', 'Watch point')} : ${T(f.attention)}` : c.gaps.length ? `${L('Point d’attention', 'Watch point')} : ${c.gaps.map(T).join(', ')}.` : '',
      f?.note ? `${L('Note d’entretien', 'Interview score')} : ${f.note}/5.` : '',
      f?.pretentions ? L(`Prétentions : ${f.pretentions} k€ brut annuel.`, `Expected salary: €${f.pretentions}k gross a year.`) : '',
      ...(c.notes ?? []).map(n => `${L('Compte rendu de', 'Notes from')} ${n.by.split(' ')[0]}, ${T(fmtDate(n.date, { short: true }))} : ${T(n.text)}${n.note ? ` (${n.note}/5)` : ''}`),
    ].filter(Boolean).map(x => en ? x.replace(' : ', ': ') : x);
    return `${c.name}, ${L(`${c.current} chez ${c.company} (${c.years} ans d’expérience)`, `${T(c.current)} at ${c.company} (${c.years} years of experience)`)}\n${cr.map(x => '    ' + x).join('\n')}\n    CV${L(' : ', ': ')}${cvLink(c)}`;
  });
  const mgr = personById(s.positions.find(p => p.id === job.positionIds[0])?.managerId ?? 'marc') ?? personById('marc')!;
  const me = s.role === 'recruteur' ? 'Lucie' : 'Camille';
  const n = job.positionIds.length, pl = (k: number, w: string) => `${k} ${w}${k !== 1 ? 's' : ''}`;
  return {
    managerId: mgr.id,
    subject: L(`Recrutement ${job.title} : point d'étape du ${fmtDate(s.today, { year: false })}`, `${T(job.title)} hiring: update of ${T(fmtDate(s.today, { year: false }))}`),
    body: en
      ? `Hi ${firstName(mgr.name)},\n\nHere is where the ${T(job.title)} hiring stands (${pl(n, 'role')}, ${job.filled} filled):\n\n  ${pl(cands.length, 'application')} received on LinkedIn, Welcome to the Jungle and Indeed\n  ${pl(seen.length, 'applicant')} met in interview\n  ${pl(top.length, 'profile')} rated 4 or 5 stars still to meet\n\nApplicants met\n${lines.length ? lines.map(l => '  ' + l).join('\n\n') : '  None so far.'}\n\nOpen the CVs with the links above, then reply to this email to tell me who you want to see in the final interview.\n\n${me}`
      : `Bonjour ${firstName(mgr.name)},\n\nOù en est le recrutement ${job.title} (${n} postes, ${job.filled} pourvu${job.filled > 1 ? 's' : ''}) :\n\n  ${cands.length} candidatures reçues sur LinkedIn, Welcome to the Jungle et Indeed\n  ${seen.length} candidat${seen.length > 1 ? 's' : ''} vu${seen.length > 1 ? 's' : ''} en entretien\n  ${top.length} profils à 4 ou 5 étoiles encore à rencontrer\n\nCandidats rencontrés\n${lines.length ? lines.map(l => '  ' + l).join('\n\n') : '  Aucun pour le moment.'}\n\nOuvre les CV avec les liens ci-dessus, puis réponds directement à ce mail pour me dire qui tu souhaites rencontrer en entretien final.\n\n${me}`,
  };
}

export function Recruiting() {
  const { s } = useStore();
  const job = s.jobs.find(j => j.id === s.pageArg);
  if (job) return <JobView job={job} />;
  return <RecruitHome />;
}

/** Accueil du recrutement : positions validées à recruter et offres en cours. */
function RecruitHome() {
  const { s, act } = useStore();
  const me = s.role === 'recruteur' ? 'lucie' : s.role === 'rh' ? 'camille' : null;
  const [mine, setMine] = useState(!!me && s.role === 'recruteur');
  const toRecruit = s.positions.filter(p => p.status === 'approuvee' && !p.holderId && !p.jobId && (!mine || p.recruiterId === me));
  const groups: Record<string, typeof toRecruit> = {};
  toRecruit.forEach(p => { (groups[p.title + '|' + p.managerId] ||= []).push(p); });
  const jobs = s.jobs.filter(j => !mine || j.positionIds.some(id => s.positions.find(p => p.id === id)?.recruiterId === me));
  const canAct = s.role === 'rh' || s.role === 'recruteur' || s.role === 'drh';
  const pending = s.positions.filter(p => (p.status === 'validation_drh' || p.status === 'validation_ceo') && (!mine || p.recruiterId === me));
  return (
    <>
      <div className="page-h">
        <div><div className="eyebrow">Talent</div><h1>Recrutement</h1><p className="muted">Les positions validées arrivent ici, affectées à leur recruteur. Orla transforme une position en offre à partir du modèle d’annonce Orféo.</p></div>
        {me && <div className="seg" role="group" aria-label="Filtre"><button className={mine ? 'on' : ''} onClick={() => setMine(true)}>Affectées à moi</button><button className={!mine ? 'on' : ''} onClick={() => setMine(false)}>Toutes</button></div>}
      </div>
      <section className="card">
        <div className="card-h"><h3>To be recruited <span className="todo-n" style={{ marginLeft: 6 }}>{toRecruit.length}</span></h3><span className="faint">Positions validées, sans offre</span></div>
        {!toRecruit.length ? <p className="faint">Aucune position validée en attente d’offre{mine ? ' sur ton périmètre' : ''}.{pending.length ? ` ${pending.length} position(s) en cours de validation.` : ''}</p> : (
          <div className="scroll-x"><table className="t resp">
            <thead><tr><th>Position</th><th>Manager</th><th>Grade et site</th><th>Recruteur</th><th>Ouverte le</th><th></th></tr></thead>
            <tbody>{Object.values(groups).map(g => { const p = g[0]; const m = personById(p.managerId); const r = personById(p.recruiterId); return (
              <tr key={p.id}>
                <td className="lead"><b>{g.length > 1 ? `${g.length} × ` : ''}{p.title}</b><div className="faint">{g.map(x => x.code).join(', ')}{p.leadership && (s.role === 'rh' || s.role === 'drh') ? ' · Leadership' : ''}</div></td>
                <td data-label="Manager">{m && <span className="row" style={{ gap: 6 }}><Avatar name={m.name} hue={m.hue} size="sm" />{m.name}</span>}</td>
                <td data-label="Grade et site">{p.grade} · {p.location} · {p.contract}</td>
                <td data-label="Recruteur">{r ? r.name : <span className="pill warn">À affecter</span>}</td>
                <td data-label="Ouverte le">{fmtDate(p.createdAt, { short: true })}</td>
                <td data-label="">{canAct && <button className="btn sm primary" onClick={() => act.createJob(g.map(x => x.id))}><span className="ai-chip">IA</span>Créer l’offre avec Orla</button>}</td>
              </tr>
            ); })}</tbody>
          </table></div>
        )}
      </section>
      <section className="card">
        <div className="card-h"><h3>Offres</h3><span className="faint">{jobs.length} offre(s)</span></div>
        {!jobs.length ? <p className="faint">Aucune offre pour l’instant. Crée la première depuis une position ci-dessus.</p> : (
          <div className="jobs-l">{jobs.map(j => { const n = j.status === 'brouillon' ? 0 : candsOf(s, j).length; const r = personById(s.positions.find(p => p.id === j.positionIds[0])?.recruiterId); return (
            <button key={j.id} className="job-row" onClick={() => act.go('recrutement', j.id)}>
              <span><b>{j.title}</b><small className="faint">{j.location} · {j.contract} · {j.grade} · {j.positionIds.length} poste(s), {j.filled} pourvu(s){r ? ` · ${r.name}` : ''}</small></span>
              <span className={'pill ' + (j.status === 'publiee' ? 'good' : j.status === 'pourvue' ? 'info' : 'warn')}>{j.status === 'publiee' ? 'En ligne' : j.status === 'pourvue' ? 'Pourvue' : 'Brouillon'}</span>
              <span className="faint num">{n} candidature(s)</span>
            </button>
          ); })}</div>
        )}
      </section>
      {canAct && <ConsentSummary />}
    </>
  );
}

function JobView({ job }: { job: Job }) {
  const { s, act } = useStore();
  const [tab, setTab] = useState<'annonce' | 'diffusion' | 'candidats'>(job.status === 'brouillon' ? 'annonce' : 'candidats');
  const [cand, setCand] = useState<string | null>(null);
  const [modal, setModal] = useState<null | { kind: ModalKind | 'reject' | 'update'; id?: string }>(null);
  const visible = job.status === 'brouillon' ? [] : candsOf(s, job);
  const mgr = personById(s.positions.find(p => p.id === job.positionIds[0])?.managerId ?? 'marc');
  const readOnly = s.role === 'manager';
  /** Glisser-déposer : les étapes qui demandent une action (invitation, offre, embauche, refus) ouvrent leur fenêtre. */
  const dropTo = (id: string, stage: string) => {
    const c = s.candidates.find(x => x.id === id); if (!c || c.stage === stage) return;
    act.markSeen(id);
    const l = lanes(s).find(x => x.k === stage);
    if (l?.kind === 'entretien' && stage === 'entretien') return setModal({ kind: 'invite', id });
    if (l?.kind === 'offre') return setModal({ kind: 'offer', id });
    if (l?.kind === 'embauche') return setModal({ kind: 'hire', id });
    if (stage === 'refuse') return setModal({ kind: 'refuse', id });
    act.moveStage(id, stage);
  };

  useEffect(() => {
    const h = (e: any) => setModal(e.detail);
    window.addEventListener('vela:modal', h);
    return () => window.removeEventListener('vela:modal', h);
  }, []);

  return (
    <>
      <div className="page-h">
        <div>
          <button className="btn ghost sm" onClick={() => act.go('recrutement')} style={{ marginBottom: 6 }}>← Toutes les positions et offres</button>
          <div className="eyebrow">Recrutement</div>
          <h1>{job.title}</h1>
          <div className="row" style={{ marginTop: 6 }}>
            <span className={'pill ' + (job.status === 'publiee' ? 'good' : job.status === 'pourvue' ? 'info' : 'warn')}>{job.status === 'publiee' ? 'Annonce en ligne' : job.status === 'pourvue' ? 'Pourvue' : 'Brouillon'}</span>
            <span className="pill">{job.positionIds.length} postes · {job.filled} pourvu{job.filled > 1 ? 's' : ''}</span>
            <span className="faint">{job.location} · {job.contract} · hiring manager {mgr?.name}</span>
          </div>
        </div>
        {!readOnly && job.status !== 'brouillon' && <div className="row">
          <AddCandButton job={job} />
          <button className="btn" onClick={() => setModal({ kind: 'update' })}>Point au hiring manager</button>
          {visible.some(c => c.stage === 'embauche') && <button className="btn" onClick={() => setModal({ kind: 'reject' })}>Répondre aux autres candidats</button>}
        </div>}
      </div>

      {!readOnly && <ThinPipeline job={job} />}
      <div className="tabs">
        <button className={'tab' + (tab === 'annonce' ? ' active' : '')} onClick={() => setTab('annonce')}>Annonce</button>
        <button className={'tab' + (tab === 'diffusion' ? ' active' : '')} onClick={() => setTab('diffusion')}>Diffusion et sourcing</button>
        <button className={'tab' + (tab === 'candidats' ? ' active' : '')} onClick={() => setTab('candidats')}>Candidatures<span className="pill">{visible.length}</span></button>
      </div>

      {tab === 'annonce' && <AdTab job={job} onPublish={() => setTab('diffusion')} readOnly={readOnly} />}
      {tab === 'diffusion' && <DiffusionTab job={job} readOnly={readOnly} onDone={() => setTab('candidats')} />}
      {tab === 'candidats' && (
        job.status === 'brouillon' ? <Empty>L’annonce n’est pas encore diffusée.</Empty> :
          visible.length === 0 ? (
            <Empty>
              Annonce en ligne depuis le {fmtDate(job.publishedAt!)}. Les premières candidatures arrivent en général sous 4 à 6 jours.<br /><br />
              <button className="btn primary" onClick={() => act.setDate('2026-12-10')}>Avancer au 10 décembre</button>
            </Empty>
          ) : <Board cands={visible} onOpen={setCand} onDrop={readOnly ? undefined : dropTo} />
      )}

      {cand && <CandidateDrawer c={s.candidates.find(x => x.id === cand)!} onClose={() => setCand(null)} open={(k) => setModal({ kind: k, id: cand })} readOnly={readOnly} />}
      {modal?.kind === 'invite' && <InviteModal c={s.candidates.find(x => x.id === modal.id)!} onClose={() => setModal(null)} />}
      {modal?.kind === 'interview' && <InterviewModal c={s.candidates.find(x => x.id === modal.id)!} onClose={() => setModal(null)} />}
      {modal?.kind === 'note' && <NoteModal c={s.candidates.find(x => x.id === modal.id)!} onClose={() => setModal(null)} />}
      {modal?.kind === 'offer' && <OfferModal c={s.candidates.find(x => x.id === modal.id)!} onClose={() => setModal(null)} />}
      {modal?.kind === 'refuse' && <RefuseOne c={s.candidates.find(x => x.id === modal.id)!} job={job} onClose={() => { setModal(null); setCand(null); }} />}
      {modal?.kind === 'hire' && <HireModal c={s.candidates.find(x => x.id === modal.id)!} onClose={() => setModal(null)} onHired={() => { setCand(null); setModal(job.positionIds.length > 1 || job.id !== 'job-bd' ? { kind: 'reject' } : null); }} />}
      {modal?.kind === 'reject' && <RejectModal job={job} onClose={() => setModal(null)} />}
      {modal?.kind === 'update' && <UpdateModal job={job} onClose={() => setModal(null)} />}
    </>
  );
}

function AdTab({ job, onPublish, readOnly }: { job: Job; onPublish: () => void; readOnly: boolean }) {
  const { s, act } = useStore();
  const [edit, setEdit] = useState(false);
  const [site, setSite] = useState(false);
  const b = job.body;
  const g = gradeOf(job.grade)!;
  return (
    <div className="grid-side">
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ background: 'linear-gradient(120deg,#0d6e6e,#173c45)', color: '#fff', padding: '22px 24px' }}>
          <div style={{ fontSize: 12, opacity: .8, letterSpacing: '.08em', textTransform: 'uppercase' }}>Orféo recrute · {job.positionIds.length} postes</div>
          <h2 style={{ fontSize: 24, marginTop: 4 }}>{job.title} (H/F)</h2>
          <div style={{ opacity: .85, marginTop: 4 }}>{job.location} · {job.contract} · {Math.round(g.min / 1000)} à {Math.round(g.max / 1000)} k€ brut annuel · télétravail partiel</div>
        </div>
        <div style={{ padding: 24 }} className="col">
          {edit ? (
            <>
              <Field label="L’entreprise"><textarea className="input" rows={3} value={b.intro} onChange={e => act.updateJob(job.id, { body: { ...b, intro: e.target.value } })} /></Field>
              <Field label="Le poste"><textarea className="input" rows={8} value={b.mission} onChange={e => act.updateJob(job.id, { body: { ...b, mission: e.target.value } })} /></Field>
              <Field label="Le profil"><textarea className="input" rows={5} value={b.profil} onChange={e => act.updateJob(job.id, { body: { ...b, profil: e.target.value } })} /></Field>
            </>
          ) : (
            <>
              <h3>L’entreprise</h3><p style={{ whiteSpace: 'pre-wrap' }}>{b.intro}</p>
              <h3>Le poste</h3><p style={{ whiteSpace: 'pre-wrap' }}>{b.mission}</p>
              <h3>Le profil</h3><p style={{ whiteSpace: 'pre-wrap' }}>{b.profil}</p>
              <h3>Ce que nous offrons</h3><ul style={{ margin: 0, paddingLeft: 18 }}>{b.perks.map(x => <li key={x}>{x}</li>)}</ul>
              <h3>Le processus</h3><ol style={{ margin: 0, paddingLeft: 18 }}>{b.process.map(x => <li key={x}>{x}</li>)}</ol>
            </>
          )}
        </div>
      </div>
      <div className="stack">
        <div className="card col">
          <span className="ai-chip" style={{ alignSelf: 'flex-start' }}>Généré par Orla</span>
          <p className="muted">L’annonce reprend la fiche de poste de la position et le modèle commun à toutes les offres Orféo (présentation, avantages, processus). Une seule annonce couvre les {job.positionIds.length} positions.</p>
          {!readOnly && <div className="row">
            <button className="btn" onClick={() => setEdit(!edit)}>{edit ? 'Terminer' : 'Modifier'}</button>
            {job.status === 'brouillon' && <button className="btn primary" onClick={onPublish}>Choisir les canaux</button>}
          </div>}
          {job.status === 'publiee' && s.config.chatApply?.on && <button className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => setSite(true)} data-testid="ca-open"><span className="ai-chip">IA</span>Candidater avec Orla, vu par le candidat</button>}
          {job.status === 'publiee' && s.config.careers?.on !== false && <button className="btn ghost" style={{ alignSelf: 'flex-start' }} onClick={() => act.go('carriere')} data-testid="cr-open">Voir l’offre sur le site carrière</button>}
        </div>
        {site && <ChatApplyModal job={job} leila={isJourneyJob(job) && !leilaApplied(s)} onClose={() => setSite(false)} />}
        <VisibilityCard job={job} readOnly={readOnly} />
        <div className="card"><h4 style={{ marginBottom: 6 }}>Positions couvertes</h4><PositionsList ids={job.positionIds} /></div>
      </div>
    </div>
  );
}

function PositionsList({ ids }: { ids: string[] }) {
  const { s } = useStore();
  return <div className="col" style={{ gap: 6 }}>{ids.map(id => { const p = s.positions.find(x => x.id === id)!; return <div key={id} className="row" style={{ justifyContent: 'space-between' }}><span className="num">{p.code}</span><span className={'pill ' + (p.status === 'pourvue' ? 'good' : 'info')}>{p.status === 'pourvue' ? 'Pourvue' : 'À pourvoir'}</span></div>; })}</div>;
}

/** Message d'approche prêt à envoyer, dans la langue de l'interface : InMail pour LinkedIn, mail pour le vivier et l'interne. */
function approachMsg(l: Suggestion, job: Job) {
  const fn = firstName(l.name), jt = (LANG === 'en' ? tl(job.title) : job.title).toLowerCase(), loc = job.location;
  if (LANG === 'en') return l.origin === 'linkedin'
    ? `Hello ${fn},\n\nI look after hiring at Orféo, a SaaS publisher for logistics companies. Your experience at ${l.company} (${tl(l.why).toLowerCase()}) is a very good match for our ${jt} role in ${loc}.\n\nWould you have 20 minutes this week to talk about it?\n\nCamille`
    : l.origin === 'interne' ? `Hi ${fn},\n\nYou mentioned joining the Product team during your annual review: we are opening a ${jt} role in ${loc} and your profile looks very close.\n\nShall we talk for 20 minutes this week?\n\nCamille`
    : `Hello ${fn},\n\nWe met when you applied to Orféo and we kept a very good memory of our conversations. We are now opening a ${jt} role in ${loc} that could interest you.\n\nWould you have 20 minutes this week to talk about it?\n\nCamille`;
  return l.origin === 'linkedin'
    ? `Bonjour ${fn},\n\nJe m'occupe du recrutement chez Orféo, éditeur SaaS pour les logisticiens. Votre expérience chez ${l.company} (${l.why.toLowerCase()}) correspond très bien à notre poste de ${jt} à ${loc}.\n\nAuriez-vous 20 minutes cette semaine pour en parler ?\n\nCamille`
    : l.origin === 'interne' ? `Bonjour ${fn},\n\nTu avais parlé de rejoindre le Produit lors de ton entretien annuel : nous ouvrons un poste de ${jt} à ${loc} et ton profil nous semble très proche.\n\nVeux-tu qu’on en parle 20 minutes cette semaine ?\n\nCamille`
    : `Bonjour ${fn},\n\nNous nous étions rencontrés lors de votre candidature chez Orféo et nous avions gardé un très bon souvenir de nos échanges. Nous ouvrons aujourd’hui un poste de ${jt} à ${loc} qui pourrait vous intéresser.\n\nAuriez-vous 20 minutes cette semaine pour en parler ?\n\nCamille`;
}

function DiffusionTab({ job, readOnly, onDone }: { job: Job; readOnly: boolean; onDone: () => void }) {
  const { s, act } = useStore();
  const sugg = suggestionsFor(job.id);
  const [msgs, setMsgs] = useState<Record<string, string>>(() => Object.fromEntries(sugg.map(l => [l.id, approachMsg(l, job)])));
  const [open, setOpen] = useState<string | null>(null);
  const vis = visOf(job);
  const ch = vis === 'interne' ? { linkedin: false, wttj: false, indeed: false } : job.channels;
  const chans: { k: keyof Job['channels']; name: string; logo: 'linkedin' | 'wttj' | 'indeed'; note: string; views: number }[] = [
    { k: 'linkedin', name: 'LinkedIn Jobs', logo: 'linkedin', note: 'Annonce sponsorisée 15 jours, ciblage Product en Auvergne-Rhône-Alpes', views: 1240 },
    { k: 'wttj', name: 'Welcome to the Jungle', logo: 'wttj', note: 'Page entreprise Orféo, rubrique Produit', views: 860 },
    { k: 'indeed', name: 'Indeed', logo: 'indeed', note: 'Diffusion gratuite, mise en avant 7 jours', views: 2110 },
  ];
  return (
    <div className="stack">
      <div className="card">
        <div className="card-h"><h3>Diffusion</h3>{job.status === 'publiee' && <span className="pill good">En ligne depuis le {fmtDate(job.publishedAt!)}</span>}</div>
        {vis !== 'externe' && <div className="callout" style={{ marginBottom: 12 }} data-testid="vis-note"><span className="ico">⇄</span><div>{vis === 'interne'
          ? 'Offre réservée aux collaborateurs : publiée dans Offres ouvertes et poussée à ceux dont les compétences correspondent. Aucun job board, pas de cooptation de personnes extérieures.'
          : job.status === 'publiee' ? `Interne d’abord : les job boards cochés partent le ${fmtDate(externalFrom(job)!, { day: true })}, la cooptation s’ouvre le même jour.` : `Interne d’abord pendant ${job.internalDays ?? 15} jours, puis les job boards cochés.`}</div></div>}
        <div className="grid3">
          {chans.map(c => (
            <label key={c.k} className="card flat col" style={{ gap: 8, cursor: readOnly || job.status !== 'brouillon' ? 'default' : 'pointer', borderColor: ch[c.k] ? 'var(--accent)' : undefined }}>
              <div className="row" style={{ justifyContent: 'space-between' }}><span className="row"><Logo name={c.logo} /><b>{c.name}</b></span>
                <input type="checkbox" checked={ch[c.k]} disabled={readOnly || job.status !== 'brouillon' || vis === 'interne'} onChange={e => act.updateJob(job.id, { channels: { ...ch, [c.k]: e.target.checked } })} style={{ accentColor: 'var(--accent)', width: 18, height: 18 }} /></div>
              <span className="faint">{c.note}</span>
              {job.status === 'publiee' && ch[c.k] && <span className="num faint">{c.views} vues · {candsOf(s, job).filter(x => x.source === c.name.replace(' Jobs', '')).length} candidatures</span>}
            </label>
          ))}
        </div>
        {(() => { const extra = s.config.jobBoards.filter(b => b.on && !['linkedin', 'wttj', 'indeed'].includes(b.id)); const mp = s.config.multiposting; return (extra.length > 0 || mp.on) && (
          <p className="faint" style={{ marginTop: 10 }}>{extra.length > 0 && <>Aussi activés dans le paramétrage : {extra.map(b => b.name).join(', ')}. </>}{mp.on && <>Multiposting via {mp.partner} : l’annonce part aussi sur les sites partenaires et les candidatures reviennent ici.</>}</p>
        ); })()}
        {!readOnly && job.status === 'brouillon' && <div className="row" style={{ marginTop: 14 }}><button className="btn primary" onClick={() => { act.publishJob(job.id); }}>{vis === 'interne' ? 'Publier en interne' : 'Diffuser l’annonce'}</button><span className="faint">Publication immédiate sur les canaux cochés.</span></div>}
      </div>
      <div className="card" data-testid="suggested">
        <div className="card-h"><div><h3>Profils suggérés</h3><p className="faint">Orla cherche d’abord dans le vivier Orféo (anciens candidats qui ont accepté d’être recontactés) et parmi les collaborateurs, puis sur LinkedIn via l’intégration LinkedIn Recruiter. Clique sur un nom pour ouvrir le CV, ou le profil LinkedIn pour un profil hors de la base.</p></div></div>
        <div className="col">
          {sugg.map(l => {
            const sent = s.linkedinSent.includes(l.id);
            return (
              <div key={l.id} className="col sug-row" data-origin={l.origin} style={{ borderTop: '1px solid var(--line)', paddingTop: 10 }}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <div className="row" style={{ minWidth: 0 }}><Avatar name={l.name} hue={l.hue} /><div style={{ minWidth: 0 }}><span className="row" style={{ gap: 6 }}><SuggestName p={l} jobId={job.id} /><OriginTag p={l} /></span><div className="faint">{`${l.title} chez ${l.company} · ${l.why}`}</div><LiLink p={l} jobId={job.id} /></div></div>
                  {sent ? <span className="pill good">Message envoyé</span> : !readOnly && <button className="btn sm" onClick={() => setOpen(open === l.id ? null : l.id)}>{open === l.id ? 'Fermer' : 'Voir le message'}</button>}
                </div>
                {open === l.id && !sent && (
                  <div className="col">
                    <textarea className="input" rows={7} value={msgs[l.id]} onChange={e => setMsgs({ ...msgs, [l.id]: e.target.value })} />
                    <div className="row">{l.origin === 'linkedin'
                      ? <button className="btn primary sm" onClick={() => { act.sendInmail(l.id); setOpen(null); }}><Logo name="linkedin" />Envoyer en InMail</button>
                      : <button className="btn primary sm" onClick={() => { act.sendInmail(l.id, 'mail'); setOpen(null); }}>Envoyer par mail</button>}</div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {job.status === 'publiee' && <div><button className="btn" onClick={onDone}>Voir les candidatures</button></div>}
    </div>
  );
}

type ModalKind = 'invite' | 'interview' | 'hire' | 'note' | 'offer' | 'refuse';

/** Étapes du pipeline issues du paramétrage, plus la colonne des refus. */
export function lanes(s: State) {
  return [...s.config.recruitStages.map(x => ({ k: x.id, label: x.label, kind: x.kind })), { k: 'refuse', label: 'Refusés', kind: 'refuse' as const }];
}

/** Numéro fictif d'un candidat, dans la plage réservée à la fiction (06 39 98). */
export const phoneOf = (c: { id: string }) => { let h = 0; for (const ch of c.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const n = String(h % 10000).padStart(4, '0'); return `06 39 98 ${n.slice(0, 2)} ${n.slice(2)}`; };
export const telOf = (c: { id: string }) => 'tel:+33' + phoneOf(c).replace(/\s/g, '').slice(1);

function Board({ cands, onOpen, onDrop }: { cands: Candidate[]; onOpen: (id: string) => void; onDrop?: (id: string, stage: string) => void }) {
  const { s, act } = useStore();
  const LANES = lanes(s);
  const [over, setOver] = useState<string | null>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const timer = useRef<number>();
  // Survoler une carte un instant la marque comme vue, comme un mail lu.
  const hover = (id: string) => { window.clearTimeout(timer.current); if (!s.seenCands.includes(id)) timer.current = window.setTimeout(() => act.markSeen(id), 700); };
  const unseen = cands.filter(c => !s.seenCands.includes(c.id) && c.stage !== 'refuse').length;
  return (
    <>
      <p className="faint" style={{ marginBottom: 10 }}>Classement par pertinence : Orla compare chaque CV à la fiche de poste (expériences, compétences, secteur, mobilité) et donne un pourcentage de correspondance. La note vient après l’entretien.{onDrop ? ' Glisse une carte vers une autre colonne pour changer d’étape.' : ''}{unseen ? <> <b className="unseen-n" data-noi18n>{LANG === 'en' ? `${unseen} unseen` : `${unseen} non ${unseen > 1 ? 'vus' : 'vu'}`}</b></> : null}</p>
      <div className="board">
        {LANES.map(l => {
          const list = cands.filter(c => c.stage === l.k).sort((a, b) => Number(s.seenCands.includes(a.id)) - Number(s.seenCands.includes(b.id)) || b.match - a.match);
          const nNew = list.filter(c => !s.seenCands.includes(c.id)).length;
          return (
            <div key={l.k} className={'lane' + (over === l.k && drag ? ' drop' : '')}
              onDragOver={onDrop ? e => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (over !== l.k) setOver(l.k); } : undefined}
              onDragLeave={onDrop ? e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); } : undefined}
              onDrop={onDrop ? e => { e.preventDefault(); const id = e.dataTransfer.getData('text/plain') || drag; setOver(null); setDrag(null); if (id) onDrop(id, l.k); } : undefined}>
              <div className="lane-h"><span>{l.label}</span><span className="pill">{list.length}</span></div>
              {nNew > 0 && l.k !== 'refuse' && <div className="lane-new"><span className="dot-new" aria-hidden="true" /><span data-noi18n>{LANG === 'en' ? `${nNew} unseen` : `${nNew} non ${nNew > 1 ? 'vus' : 'vu'}`}</span></div>}
              {list.map(c => { const isNew = !s.seenCands.includes(c.id); return (
                <button key={c.id} className={'cand' + (c.id === 'cand-journeh' ? ' hl' : '') + (isNew ? ' unseen' : '') + (drag === c.id ? ' dragging' : '')} onClick={() => { act.markSeen(c.id); onOpen(c.id); }} style={{ textAlign: 'left' }}
                  onMouseEnter={() => hover(c.id)} onMouseLeave={() => window.clearTimeout(timer.current)}
                  draggable={!!onDrop} onDragStart={e => { e.dataTransfer.setData('text/plain', c.id); e.dataTransfer.effectAllowed = 'move'; setDrag(c.id); }} onDragEnd={() => { setDrag(null); setOver(null); }}
                  aria-label={`${c.name}${isNew ? (LANG === 'en' ? ', unseen' : ', non vu') : ''}`}>
                  <div className="top"><Avatar name={c.name} hue={c.hue} size="sm" /><div style={{ minWidth: 0 }}><div className="nm">{isNew && <span className="dot-new" aria-hidden="true" />}{c.name}</div><div className="sub">{c.current}, {c.company}</div></div></div>
                  <div className="row" style={{ justifyContent: 'space-between' }}><span className="pill accent num" data-testid="cand-match">{`${c.match} % match`}</span>{noteOf(c) && <span className="faint num">{`Entretien ${noteOf(c)}/5`}</span>}</div>
                  {c.internal && <span className="pill accent" style={{ alignSelf: 'flex-start' }}>Candidature interne</span>}
                  {c.referral && <span className="pill accent" style={{ alignSelf: 'flex-start' }}>Cooptation</span>}
                  {consentOf(s, c) === 'attente' && <span className="pill warn" style={{ alignSelf: 'flex-start' }}>Accord RGPD en attente</span>}
                  {c.stage === 'entretien' && <span className="faint">{c.interview?.form || c.notes?.some(n => n.stage === 'entretien') ? '✓ Compte rendu' : c.interview?.slot ? 'Entretien ' + c.interview.slot : ''}</span>}
                  {c.stage !== 'entretien' && c.stage !== 'refuse' && c.notes?.some(n => n.stage === c.stage) && <span className="faint">✓ Compte rendu</span>}
                  {c.stage === 'offre' && c.offer && <span className="faint num">{euros(c.offer.salary)} + {c.offer.bonus} %</span>}
                  {c.stage === 'refuse' && <span className="faint">{c.rejectedKind === 'vu' ? 'Refus après entretien' : 'Refus sur dossier'}</span>}
                </button>
              ); })}
            </div>
          );
        })}
      </div>
    </>
  );
}

function CandidateDrawer({ c, onClose, open, readOnly }: { c: Candidate; onClose: () => void; open: (k: ModalKind) => void; readOnly: boolean }) {
  const { s, act } = useStore();
  const hideComp = s.role === 'recruteur';
  const L = lanes(s);
  const i = L.findIndex(l => l.k === c.stage);
  const cur = L[i];
  const next = L.slice(i + 1).find(l => l.kind !== 'refuse');
  const label = (id: string) => L.find(l => l.k === id)?.label ?? id;
  const kind = cur?.kind;
  // Action principale selon la nature de l'étape suivante.
  const nextBtn = !next ? null
    : next.kind === 'entretien' && next.k === 'entretien' ? <button className="btn primary" onClick={() => open('invite')}>Passer en {next.label.toLowerCase()}</button>
    : next.kind === 'offre' ? <button className="btn primary" onClick={() => open('offer')}>Faire une offre</button>
    : next.kind === 'embauche' ? <button className="btn primary" onClick={() => open('hire')}>{kind === 'offre' ? 'Offre acceptée : embaucher' : 'Embaucher'}</button>
    : <button className="btn primary" onClick={() => act.moveStage(c.id, next.k)}>{next.kind === 'tri' ? 'Présélectionner' : `Passer en ${next.label.toLowerCase()}`}</button>;
  const notes = c.notes ?? [];
  React.useEffect(() => { if (!s.seenCands.includes(c.id)) act.markSeen(c.id); }, [c.id]);
  return (
    <Drawer title={<div className="row"><Avatar name={c.name} hue={c.hue} size="lg" /><div><h2><button className="link name-link" onClick={() => openCv(c.id)} title={LANG === 'en' ? 'Open the CV' : 'Ouvrir le CV'}>{c.name}</button></h2><div className="faint">{c.current} chez {c.company} · {c.location} · {c.years} ans d’expérience</div></div></div>} onClose={onClose}
      footer={readOnly || c.stage === 'embauche' || c.stage === 'refuse' ? undefined : <>
        {kind === 'nouveau' && <button className="btn" onClick={() => open('invite')}>Passer en entretien RH</button>}
        {c.stage === 'entretien' ? <button className="btn" onClick={() => open('interview')}>{c.interview?.form ? 'Modifier la fiche d’entretien' : 'Remplir la fiche d’entretien'}</button>
          : kind !== 'nouveau' && kind !== 'offre' && <button className="btn" onClick={() => open('note')}>Ajouter un compte rendu</button>}
        {kind === 'entretien' && next?.kind !== 'offre' && <button className="btn" onClick={() => open('offer')}>Faire une offre</button>}
        {nextBtn}
        <button className="btn ghost" onClick={() => open('refuse')}>Refuser</button>
      </>}>
      <div className="row cand-contact">
        <span className="faint">Téléphone</span> <span className="num" data-noi18n>{phoneOf(c)}</span>
        <a className="btn sm" href={telOf(c)}>Appeler</a>
        {!readOnly && <button className="btn sm ghost" onClick={() => { act.markSeen(c.id, false); onClose(); }}>Marquer comme non vu</button>}
      </div>
      <div className="row"><span className="pill info">{label(c.stage)}</span><span className="pill accent num">Correspondance {c.match} %</span>{noteOf(c) && <span className="pill num">{`Note d’entretien ${noteOf(c)}/5`}</span>}<span className="pill">{c.source}</span><span className="faint">Candidature du {fmtDate(c.appliedAt)}</span></div>
      {c.internal && <InternalBox c={c} />}
      <ConsentBox c={c} />
      <div className="stepper" aria-label="Étapes">{L.filter(l => l.kind !== 'refuse').map((l, j) => <span key={l.k} className={'st' + (l.k === c.stage ? ' on' : j < i && c.stage !== 'refuse' ? ' done' : '')}>{l.label}</span>)}</div>
      {c.offer && (
        <div className="card flat col" style={{ gap: 6 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}><h4>Offre</h4><span className={'pill ' + (c.offer.status === 'acceptee' ? 'good' : 'warn')}>{c.offer.status === 'acceptee' ? 'Acceptée' : `Envoyée le ${fmtDate(c.offer.sentAt, { short: true })}`}</span></div>
          <dl className="kv">
            <dt>Contrat</dt><dd>{c.offer.contract}</dd>
            {<><dt>Fixe</dt><dd className="num">{euros(c.offer.salary)} brut annuel</dd><dt>Variable</dt><dd className="num">{c.offer.bonus} % du fixe</dd></>}
            <dt>Arrivée</dt><dd>{fmtDate(c.offer.start)}</dd>
          </dl>
          {c.offer.letter && <details><summary className="link sm">Voir la lettre d’offre</summary><pre className="letter">{c.offer.letter}</pre></details>}
        </div>
      )}
      {notes.length > 0 && (
        <div className="card flat col" style={{ gap: 10 }}>
          <h4>Comptes rendus</h4>
          {notes.map((n, j) => <div key={j} className="note-i"><div className="row" style={{ justifyContent: 'space-between' }}><span className="pill">{label(n.stage)}</span><span className="faint">{n.by} · {fmtDate(n.date, { short: true })}{n.note ? ` · ${n.note}/5` : ''}</span></div><p>{n.text}</p></div>)}
        </div>
      )}
      <div className="card flat col" style={{ gap: 6 }}>
        <h4>Pourquoi ce score</h4>
        {c.reasons.map(r => <span key={r}>✓ {r}</span>)}
        {c.gaps.map(r => <span key={r} style={{ color: 'var(--signal)' }}>! {r}</span>)}
      </div>
      <div className="card flat col" style={{ gap: 6 }}>
        <h4>CV</h4>
        {cvOf(c).map(l => <span key={l}>{l}</span>)}
      </div>
      {c.interview?.slot && <div className="callout"><span className="ico">◷</span><div>Entretien planifié le {c.interview.slot}, créneau choisi par {firstName(c.name)} dans l’invitation.</div></div>}
      {c.interview?.form && (
        <div className="card flat">
          <h4 style={{ marginBottom: 8 }}>Fiche d’entretien</h4>
          <dl className="kv">
            {s.config.interviewFields.filter(f => f.on !== false || c.interview!.form![f.id]).map(f => <React.Fragment key={f.id}><dt>{f.label}</dt><dd>{f.type === 'note' ? (c.interview!.form![f.id] ? `${c.interview!.form![f.id]}/5` : <span className="faint">Non renseigné</span>) : c.interview!.form![f.id] || <span className="faint">Non renseigné</span>}{c.interview!.form![f.id] && (f.id === 'pretentions' || f.id === 'remu_actuelle') ? ' k€' : c.interview!.form![f.id] && f.id === 'variable_actuel' ? ' %' : ''}</dd></React.Fragment>)}
          </dl>
        </div>
      )}
    </Drawer>
  );
}

function InviteModal({ c, onClose }: { c: Candidate; onClose: () => void }) {
  const { s, act } = useStore();
  const [prov, setProv] = useState<'outlook' | 'gmail'>('outlook');
  const slots = slotsFrom(s.today);
  const [body, setBody] = useState(inviteBody(c, slots));
  return (
    <Modal title={`Inviter ${c.name} en entretien`} sub="Les créneaux sont lus dans ton agenda, en évitant tes réunions." onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Annuler</button><button className="btn primary" onClick={() => { act.moveToInterview(c.id, slots, body); onClose(); }}>Envoyer et passer en entretien</button></>}>
      <div className="row">
        <span className="faint">Agenda connecté :</span>
        <button className={'btn sm' + (prov === 'outlook' ? ' primary' : '')} onClick={() => setProv('outlook')}><Logo name="outlook" />Outlook</button>
        <button className={'btn sm' + (prov === 'gmail' ? ' primary' : '')} onClick={() => setProv('gmail')}><Logo name="gmail" />Google Agenda</button>
      </div>
      <div className="grid3">{slots.map(sl => <div key={sl} className="card flat" style={{ padding: 10, textAlign: 'center' }}><b>{sl}</b><div className="faint">45 min · visio</div></div>)}</div>
      <Field label="Mail au candidat"><textarea className="input" rows={12} value={body} onChange={e => setBody(e.target.value)} /></Field>
    </Modal>
  );
}

/** Note d'entretien : n'existe qu'une fois le candidat vu. Avant, seul le pourcentage de correspondance s'affiche. */
export const noteOf = (c: Candidate) => c.interview?.form?.note || '';

function InterviewModal({ c, onClose }: { c: Candidate; onClose: () => void }) {
  const { s, act } = useStore();
  const fields = s.config.interviewFields.filter(f => f.on !== false);
  const [form, setForm] = useState<Record<string, string>>(c.interview?.form ?? {});
  const [tr, setTr] = useState(c.interview?.transcript ?? '');
  const [busy, setBusy] = useState(false);
  const [filled, setFilled] = useState<string[]>([]);
  const [via, setVia] = useState('');
  const hideComp = s.role === 'recruteur';
  const structure = async (text = tr) => {
    if (!text.trim()) return;
    setBusy(true);
    const r = await structureInterview(text, fields);
    setForm(f => ({ ...f, ...Object.fromEntries(Object.entries(r.values).filter(([, v]) => v)) }));
    setFilled(Object.keys(r.values).filter(k => r.values[k]));
    setVia(r.via === 'ia' ? 'Rempli par Orla à partir de ta dictée.' : 'Rempli à partir de ta dictée (mode hors ligne).');
    setBusy(false);
  };
  return (
    <Modal wide title={`Fiche d’entretien, ${c.name}`} sub="Formulaire paramétrable dans Paramétrage, rubrique Recrutement." onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Annuler</button><button className="btn primary" onClick={() => { act.saveInterview(c.id, form, tr); onClose(); }}>Enregistrer la fiche</button></>}>
      <div className="card flat col" style={{ background: 'var(--surface-2)' }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div><b>Raconte l’entretien à voix haute</b><div className="faint">Orla range ce que tu dis dans les bons champs.</div></div>
          <MicButton demoText={c.id === 'cand-journeh' ? DEMO_INTERVIEW : undefined} onText={setTr} onDone={t => structure(t)} label="Dicter mon compte rendu" />
        </div>
        <textarea className="input" rows={3} value={tr} onChange={e => setTr(e.target.value)} placeholder="Ou tape tes notes ici…" />
        <div className="row"><button className="btn sm" disabled={busy || !tr.trim()} onClick={() => structure()}><span className="ai-chip">IA</span>{busy ? 'Orla range tes notes…' : 'Remplir la fiche à partir des notes'}</button>{via && <span className="faint">{via}</span>}</div>
      </div>
      <div className="grid2">
        {fields.map(f => (
          <Field key={f.id} label={f.label}>
            {              f.type === 'note' ? (
                <div className="row">{[1, 2, 3, 4, 5].map(n => <button key={n} className={'btn sm' + (Number(form[f.id]) === n ? ' primary' : '')} onClick={() => setForm({ ...form, [f.id]: String(n) })}>{n}</button>)}</div>
              ) : f.type === 'liste' ? (
                <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>{(f.options ?? []).map(o => <button key={o} className={'btn sm' + (form[f.id] === o ? ' primary' : '')} onClick={() => setForm({ ...form, [f.id]: o })}>{o}</button>)}{f.id === 'fourchette' && <small className="faint" style={{ width: '100%' }}>{`Fourchette annoncée : ${euros(gradeOf('G9')!.min)} à ${euros(gradeOf('G9')!.max)}`}</small>}</div>
              ) : f.type === 'nombre' ? <input className={'input' + (filled.includes(f.id) ? ' filled' : '')} type="number" value={form[f.id] ?? ''} onChange={e => setForm({ ...form, [f.id]: e.target.value })} /> :
                <textarea className={'input' + (filled.includes(f.id) ? ' filled' : '')} rows={3} value={form[f.id] ?? ''} onChange={e => setForm({ ...form, [f.id]: e.target.value })} />}
          </Field>
        ))}
      </div>
      <div className="callout"><span className="ico">€</span><div><b>Benchmark marché</b><div className="faint">{fields.some(f => f.id === 'pretentions') ? 'La rémunération actuelle, le variable et les prétentions alimentent le benchmark d’Orféo, sans nom ni employeur. Le candidat en est informé dans le mail d’invitation.' : 'La rémunération actuelle et le variable alimentent le benchmark d’Orféo, sans nom ni employeur. Le candidat en est informé dans le mail d’invitation.'}</div></div></div>
      {form.pretentions && !hideComp && <p className="faint">Prétentions de {form.pretentions} k€ : {Number(form.pretentions) * 1000 <= gradeOf('G9')!.max ? 'dans la bande du grade G9' : 'au-dessus de la bande du grade G9'} ({euros(gradeOf('G9')!.min)} à {euros(gradeOf('G9')!.max)}).</p>}
    </Modal>
  );
}

function HireModal({ c, onClose, onHired }: { c: Candidate; onClose: () => void; onHired: () => void }) {
  const { s, act } = useStore();
  const [start, setStart] = useState(c.offer?.start ?? '2027-02-01');
  const mgr = personById(s.positions.find(p => p.id === jobOf(s, c)?.positionIds[0])?.managerId ?? 'marc');
  return (
    <Modal title={`Embaucher ${c.name}`} onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Annuler</button><button className="btn primary" onClick={() => { act.hire(c.id, start); onHired(); }}>Confirmer l’embauche</button></>}>
      <p>{c.offer ? `${firstName(c.name)} a signé sa lettre d’offre.` : `${mgr?.name} a choisi ${firstName(c.name)} après l’entretien final.`} Le passage en embauche déclenche le parcours d’onboarding paramétré{c.offer ? ', avec le contrat, le fixe et le variable de l’offre' : ''}.</p>
      <Field label="Date d’arrivée prévue" hint="Modifiable plus tard dans le core HR."><input className="input" type="date" value={start} onChange={e => setStart(e.target.value)} /></Field>
      <div className="callout"><span className="ico">➜</span><div>Ce qui va se passer : mail de bienvenue et promesse d’embauche à signer 1 jour après, demande des informations de contrat 1 mois avant l’arrivée, consignes au manager, liste à l’IT et au workplace, e-learnings le premier jour et questionnaire à 3 mois.</div></div>
    </Modal>
  );
}

function RejectModal({ job, onClose }: { job: Job; onClose: () => void }) {
  const { s, act } = useStore();
  const others = candsOf(s, job).filter(c => !['offre', 'embauche', 'refuse'].includes(c.stage));
  const [sel, setSel] = useState<string[]>(others.map(c => c.id));
  const [vu, setVu] = useState(REJECT_VU);
  const [nonVu, setNonVu] = useState(REJECT_NON_VU);
  const nVu = others.filter(c => sel.includes(c.id) && (!['nouveau', 'preselection'].includes(c.stage) || c.interview?.form)).length;
  return (
    <Modal wide title="Répondre aux autres candidats" sub={`L’annonce reste ouverte : ${job.positionIds.length - job.filled} poste à pourvoir encore. Décoche ceux que tu veux garder pour le second poste.`} onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Plus tard</button><button className="btn primary" disabled={sel.length === 0} onClick={() => { act.rejectOthers(job.id, sel, vu, nonVu); onClose(); }}>Envoyer {sel.length} réponse{sel.length > 1 ? 's' : ''}</button></>}>
      <div className="callout"><span className="ico">🎙</span><div>À la voix : « Orla, refuse poliment tous les autres candidats sauf Paul Mercier ».</div></div>
      <div className="scroll-x" style={{ maxHeight: 220, overflowY: 'auto', border: '1px solid var(--line)', borderRadius: 8 }}>
        <table className="t"><tbody>
          {others.map(c => (
            <tr key={c.id}><td style={{ width: 30 }}><input type="checkbox" checked={sel.includes(c.id)} onChange={e => setSel(e.target.checked ? [...sel, c.id] : sel.filter(x => x !== c.id))} style={{ accentColor: 'var(--accent)' }} /></td>
              <td><button className="link name-link" onClick={() => openCv(c.id)}>{c.name}</button> <span className="faint">{c.current}</span></td><td className="num">{`${c.match} %`}{noteOf(c) ? <small className="faint" style={{ display: 'block' }}>{`Entretien ${noteOf(c)}/5`}</small> : null}</td>
              <td><span className={'pill ' + (c.stage === 'entretien' ? 'warn' : '')}>{c.stage === 'entretien' ? 'Vu en entretien' : 'Non rencontré'}</span></td></tr>
          ))}
        </tbody></table>
      </div>
      <div className="grid2">
        <Field label={`Candidats vus en entretien (${nVu})`}><textarea className="input" rows={11} value={vu} onChange={e => setVu(e.target.value)} /></Field>
        <Field label={`Candidats non rencontrés (${sel.length - nVu})`}><textarea className="input" rows={11} value={nonVu} onChange={e => setNonVu(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

function UpdateModal({ job, onClose }: { job: Job; onClose: () => void }) {
  const { s, act } = useStore();
  const init = useMemo(() => managerUpdate(s, job), []);
  const [subject, setSubject] = useState(init.subject);
  const [body, setBody] = useState(init.body);
  return (
    <Modal wide title="Point d’étape au hiring manager" sub="Rédigé par Orla à partir du pipeline et des fiches d’entretien." onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Annuler</button><button className="btn primary" onClick={() => { act.sendManagerUpdate(body, subject, init.managerId); onClose(); }}>{`Envoyer à ${personById(init.managerId)?.name}`}</button></>}>
      <Field label="Objet"><input className="input" value={subject} onChange={e => setSubject(e.target.value)} /></Field>
      <Field label="Message"><textarea className="input" rows={16} value={body} onChange={e => setBody(e.target.value)} /></Field>
    </Modal>
  );
}

/** Compte rendu d'une étape (présélection, entretien manager, étape ajoutée), dictable. */
function NoteModal({ c, onClose }: { c: Candidate; onClose: () => void }) {
  const { s, act } = useStore();
  const st = lanes(s).find(l => l.k === c.stage);
  const [text, setText] = useState('');
  const [note, setNote] = useState(0);
  const demo = c.stage === 'entretien2' ? `Très bon échange avec ${firstName(c.name)}. Mise en situation réussie, bonne compréhension de nos clients. Je suis favorable pour lui faire une offre.` : `Profil cohérent avec le poste, ${firstName(c.name)} est disponible rapidement. À rencontrer.`;
  return (
    <Modal title={`Compte rendu, ${st?.label ?? c.stage}`} sub={`${c.name}. Rattaché à l’étape et visible des recruteurs et du hiring manager.`} onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Annuler</button><button className="btn primary" disabled={!text.trim()} onClick={() => { act.addNote(c.id, c.stage, text.trim(), note || undefined); onClose(); }}>Enregistrer le compte rendu</button></>}>
      <div className="row" style={{ justifyContent: 'space-between' }}><span className="faint">Dicte ou tape ton compte rendu.</span><MicButton demoText={demo} onText={setText} onDone={setText} label="Dicter" /></div>
      <textarea className="input" rows={6} value={text} onChange={e => setText(e.target.value)} placeholder="Points forts, points d’attention, avis" />
      <Field label="Note de l’entretien, sur 5"><div className="row">{[1, 2, 3, 4, 5].map(n => <button key={n} className={'btn sm' + (note === n ? ' primary' : '')} onClick={() => setNote(n)}>{n}</button>)}</div></Field>
    </Modal>
  );
}

/** Offre : contrat, fixe, variable, arrivée. La lettre est générée depuis le modèle du paramétrage et reste modifiable. */
function OfferModal({ c, onClose }: { c: Candidate; onClose: () => void }) {
  const { s, act } = useStore();
  const [o, setO] = useState(() => offerDefaults(s, c));
  const [said, setSaid] = useState('');
  const [edited, setEdited] = useState<string | null>(null);
  const tx = offerTexts(s, c, o);
  const letter = edited ?? tx.letter;
  const job = jobOf(s, c);
  const g = gradeOf(job?.grade ?? 'G9');
  const hideComp = false;
  const demo = `Fais une offre à ${firstName(c.name)} à ${Math.round((o.salary + 2000) / 1000)}k, ${o.bonus} % de bonus, début le 1er mars`;
  return (
    <Modal wide title={`Faire une offre à ${c.name}`} sub="La lettre d’offre est générée à partir du modèle Orféo (Paramétrage, Recrutement) puis envoyée au candidat pour signature électronique." onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Annuler</button><button className="btn primary" onClick={() => { act.makeOffer(c.id, { ...o, letter }, tx.mail); onClose(); }}>Envoyer l’offre au candidat</button></>}>
      <div className="card flat col" style={{ background: 'var(--surface-2)' }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div><b>Dis-le à Orla</b><div className="faint">Par exemple : « 55k, 10 % de bonus, début le 1er mars ».</div></div>
          <MicButton demoText={demo} onText={setSaid} onDone={t => { setSaid(t); setO(parseOffer(norm(t), o)); setEdited(null); }} label="Dicter l’offre" />
        </div>
        {said && <span className="faint">« {said} »</span>}
      </div>
      <div className="grid2">
        <Field label="Type de contrat"><select className="input" value={o.contract} onChange={e => { setO({ ...o, contract: e.target.value }); setEdited(null); }}>{CONTRACTS.map(x => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Date d’arrivée"><input className="input" type="date" value={o.start} onChange={e => { setO({ ...o, start: e.target.value }); setEdited(null); }} /></Field>
        {!hideComp && <Field label="Fixe brut annuel (€)" hint={g ? `Bande ${g.code} : ${euros(g.min)} à ${euros(g.max)}${c.interview?.form?.pretentions ? `, prétentions ${c.interview.form.pretentions} k€` : ''}` : undefined}><input className="input num" type="number" step={500} value={o.salary} onChange={e => { setO({ ...o, salary: Number(e.target.value) }); setEdited(null); }} /></Field>}
        <Field label="Variable cible (% du fixe)"><input className="input num" type="number" min={0} max={100} value={o.bonus} onChange={e => { setO({ ...o, bonus: Number(e.target.value) }); setEdited(null); }} /></Field>
      </div>
      {g && o.salary > g.max && <div className="callout warn"><span className="ico">!</span><div>Le fixe dépasse la bande du grade {g.code}. Une validation C&B sera demandée avant l’envoi.</div></div>}
      <Field label="Lettre d’offre"><textarea className="input" rows={14} value={letter} onChange={e => setEdited(e.target.value)} /></Field>
    </Modal>
  );
}

function RefuseOne({ c, job, onClose }: { c: Candidate; job: Job; onClose: () => void }) {
  const { act } = useStore();
  const vu = !['nouveau', 'preselection'].includes(c.stage) || !!c.interview?.form;
  const [body, setBody] = useState((vu ? REJECT_VU : REJECT_NON_VU).replace(/\{prenom\}/g, firstName(c.name)).replace('product project manager', job.title.toLowerCase()));
  return (
    <Modal title={`Refuser ${c.name}`} sub={vu ? 'Mail personnalisé : candidat rencontré.' : 'Mail standard : candidat non rencontré.'} onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Annuler</button><button className="btn primary" onClick={() => { act.rejectOthers(job.id, [c.id], body, body); onClose(); }}>Envoyer le refus</button></>}>
      <textarea className="input" rows={12} value={body} onChange={e => setBody(e.target.value)} />
    </Modal>
  );
}
export { personById };

/** Candidature interne : compétences et preuves, message, point avec le manager. Le dossier RH n'est pas transmis. */
function InternalBox({ c }: { c: Candidate }) {
  const { s } = useStore();
  const meet = s.talent.meetings.find(m => m.who === c.internal);
  return (
    <div className="card flat col" style={{ gap: 6 }} data-testid="internal-box">
      <h4>Candidature interne</h4>
      <ul className="pub-l" style={{ margin: 0 }}>{c.reasons.map(r => <li key={r}>{r}</li>)}{c.gaps.map(g => <li key={g} className="faint">{g}</li>)}</ul>
      {c.cv?.[0] && <p style={{ margin: 0 }}>« {c.cv[0]} »</p>}
      <small className="faint">{`${meet ? `Point avec son manager le ${fmtDate(meet.slot.slice(0, 10), { short: true })}, comme le prévoit la politique de mobilité. ` : ''}Son manager est prévenu au plus tard au premier entretien. Rémunération et évaluations ne sont pas transmises.`}</small>
    </div>
  );
}
