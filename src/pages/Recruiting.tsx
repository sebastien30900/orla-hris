import React, { useEffect, useMemo, useState } from 'react';
import { useStore, Job } from '../store';
import { Candidate, LINKEDIN_SUGGESTIONS, personById } from '../data';
import { Avatar, Stars, Modal, Drawer, Field, Empty, Logo } from '../ui';
import { MicButton } from '../voice';
import { structureInterview, DEMO_INTERVIEW } from '../ai';
import { fmtDate, nextBusinessDay, firstName, euros } from '../util';
import { gradeOf } from '../store';

export const REJECT_VU = `Bonjour {prenom},\n\nMerci pour le temps que vous nous avez consacré lors de nos échanges et pour la qualité de nos discussions.\n\nAprès réflexion, nous avons choisi de poursuivre avec une autre candidature dont l'expérience correspond plus précisément à nos besoins actuels. Cette décision a été difficile.\n\nNous gardons votre profil en tête pour nos prochaines ouvertures en produit et nous vous souhaitons pleine réussite.\n\nBien cordialement,\nCamille Laurent, recrutement Orféo`;
export const REJECT_NON_VU = `Bonjour {prenom},\n\nMerci pour l'intérêt que vous portez à Orféo et pour votre candidature au poste de chef de produit.\n\nNous avons reçu de nombreuses candidatures et nous ne donnerons pas suite à la vôtre pour ce poste. Nous vous encourageons à suivre nos prochaines offres.\n\nBien cordialement,\nL'équipe recrutement Orféo`;

export function slotsFrom(today: string) {
  const d1 = nextBusinessDay(today, 1), d2 = nextBusinessDay(today, 2), d3 = nextBusinessDay(today, 3);
  return [`${fmtDate(d1, { day: true, year: false })} à 10 h 00`, `${fmtDate(d2, { day: true, year: false })} à 14 h 30`, `${fmtDate(d3, { day: true, year: false })} à 17 h 00`];
}

export function inviteBody(c: Candidate, slots: string[]) {
  return `Bonjour ${firstName(c.name)},\n\nMerci pour votre candidature au poste de chef de produit chez Orféo. Votre parcours nous a beaucoup intéressés et nous aimerions échanger avec vous.\n\nVoici trois créneaux disponibles pour un premier entretien de 45 minutes en visio :\n${slots.map(s => '  ' + s).join('\n')}\n\nCliquez sur le créneau qui vous convient, l'invitation partira automatiquement.\n\nLa fourchette de rémunération du poste est de 52 à 64 k€ brut annuel. Pendant l'entretien, nous vous demanderons votre rémunération actuelle : elle alimente de façon anonyme notre étude de marché et ne sera jamais associée à votre nom.\n\nÀ bientôt,\nCamille Laurent, recrutement Orféo`;
}

export function managerUpdate(s: ReturnType<typeof useStore>['s'], job: Job) {
  const cands = s.candidates.filter(c => s.today >= c.appliedAt);
  const seen = cands.filter(c => c.stage === 'entretien' || c.stage === 'embauche' || c.interview?.form);
  const top = cands.filter(c => c.stage === 'nouveau' && c.stars >= 4);
  const lines = seen.map(c => {
    const f = c.interview?.form;
    return `${c.name}, ${c.current} chez ${c.company} (${c.years} ans).${f?.forces ? ' Points forts : ' + f.forces : ' ' + c.reasons.join(', ') + '.'}${f?.attention ? ' Point d’attention : ' + f.attention : ''}${f?.note ? ' Note : ' + f.note + '/5.' : ''}`;
  });
  return {
    subject: `Recrutement ${job.title} : point d'étape du ${fmtDate(s.today, { year: false })}`,
    body: `Bonjour Marc,\n\nOù en est le recrutement ${job.title} (${job.positionIds.length} postes, ${job.filled} pourvu${job.filled > 1 ? 's' : ''}) :\n\n  ${cands.length} candidatures reçues sur LinkedIn, Welcome to the Jungle et Indeed\n  ${seen.length} candidat${seen.length > 1 ? 's' : ''} vu${seen.length > 1 ? 's' : ''} en entretien\n  ${top.length} profils à 4 ou 5 étoiles encore à rencontrer\n\nCandidats rencontrés\n${lines.length ? lines.map(l => '  ' + l).join('\n\n') : '  Aucun pour le moment.'}\n\nDis-moi qui tu souhaites rencontrer en entretien final.\n\nCamille`,
  };
}

export function Recruiting() {
  const { s, act } = useStore();
  const job = s.jobs.find(j => j.id === s.pageArg) ?? s.jobs[0];
  if (!job) {
    return (
      <>
        <div className="page-h"><div><div className="eyebrow">Talent</div><h1>Recrutement</h1></div></div>
        <Empty>
          Aucune annonce en cours.<br />Les annonces naissent des positions approuvées : crée d’abord une position, fais-la valider par la DRH et le CEO, puis génère l’annonce.<br /><br />
          <button className="btn primary" onClick={() => act.go('positions')}>Aller aux positions</button>
        </Empty>
      </>
    );
  }
  return <JobView job={job} />;
}

function JobView({ job }: { job: Job }) {
  const { s, act } = useStore();
  const [tab, setTab] = useState<'annonce' | 'diffusion' | 'candidats'>(job.status === 'brouillon' ? 'annonce' : 'candidats');
  const [cand, setCand] = useState<string | null>(null);
  const [modal, setModal] = useState<null | { kind: 'invite' | 'interview' | 'hire' | 'reject' | 'update'; id?: string }>(null);
  const visible = s.candidates.filter(c => job.status !== 'brouillon' && s.today >= c.appliedAt);
  const readOnly = s.role === 'manager';

  useEffect(() => {
    const h = (e: any) => setModal(e.detail);
    window.addEventListener('vela:modal', h);
    return () => window.removeEventListener('vela:modal', h);
  }, []);

  return (
    <>
      <div className="page-h">
        <div>
          <div className="eyebrow">Recrutement</div>
          <h1>{job.title}</h1>
          <div className="row" style={{ marginTop: 6 }}>
            <span className={'pill ' + (job.status === 'publiee' ? 'good' : job.status === 'pourvue' ? 'info' : 'warn')}>{job.status === 'publiee' ? 'Annonce en ligne' : job.status === 'pourvue' ? 'Pourvue' : 'Brouillon'}</span>
            <span className="pill">{job.positionIds.length} postes · {job.filled} pourvu{job.filled > 1 ? 's' : ''}</span>
            <span className="faint">{job.location} · {job.contract} · hiring manager Marc Dubois</span>
          </div>
        </div>
        {!readOnly && job.status !== 'brouillon' && <div className="row">
          <button className="btn" onClick={() => setModal({ kind: 'update' })}>Point au hiring manager</button>
          {s.candidates.some(c => c.stage === 'embauche') && <button className="btn" onClick={() => setModal({ kind: 'reject' })}>Répondre aux autres candidats</button>}
        </div>}
      </div>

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
          ) : <Board cands={visible} onOpen={setCand} />
      )}

      {cand && <CandidateDrawer c={s.candidates.find(x => x.id === cand)!} onClose={() => setCand(null)} open={(k) => setModal({ kind: k, id: cand })} readOnly={readOnly} />}
      {modal?.kind === 'invite' && <InviteModal c={s.candidates.find(x => x.id === modal.id)!} onClose={() => setModal(null)} />}
      {modal?.kind === 'interview' && <InterviewModal c={s.candidates.find(x => x.id === modal.id)!} onClose={() => setModal(null)} />}
      {modal?.kind === 'hire' && <HireModal c={s.candidates.find(x => x.id === modal.id)!} onClose={() => setModal(null)} onHired={() => { setCand(null); setModal({ kind: 'reject' }); }} />}
      {modal?.kind === 'reject' && <RejectModal job={job} onClose={() => setModal(null)} />}
      {modal?.kind === 'update' && <UpdateModal job={job} onClose={() => setModal(null)} />}
    </>
  );
}

function AdTab({ job, onPublish, readOnly }: { job: Job; onPublish: () => void; readOnly: boolean }) {
  const { act } = useStore();
  const [edit, setEdit] = useState(false);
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
          <span className="ai-chip" style={{ alignSelf: 'flex-start' }}>Généré par Vela</span>
          <p className="muted">L’annonce reprend la fiche de poste de la position et le modèle commun à toutes les offres Orféo (présentation, avantages, processus). Une seule annonce couvre les {job.positionIds.length} positions.</p>
          {!readOnly && <div className="row">
            <button className="btn" onClick={() => setEdit(!edit)}>{edit ? 'Terminer' : 'Modifier'}</button>
            {job.status === 'brouillon' && <button className="btn primary" onClick={onPublish}>Choisir les canaux</button>}
          </div>}
        </div>
        <div className="card"><h4 style={{ marginBottom: 6 }}>Positions couvertes</h4><PositionsList ids={job.positionIds} /></div>
      </div>
    </div>
  );
}

function PositionsList({ ids }: { ids: string[] }) {
  const { s } = useStore();
  return <div className="col" style={{ gap: 6 }}>{ids.map(id => { const p = s.positions.find(x => x.id === id)!; return <div key={id} className="row" style={{ justifyContent: 'space-between' }}><span className="num">{p.code}</span><span className={'pill ' + (p.status === 'pourvue' ? 'good' : 'info')}>{p.status === 'pourvue' ? 'Pourvue' : 'À pourvoir'}</span></div>; })}</div>;
}

function DiffusionTab({ job, readOnly, onDone }: { job: Job; readOnly: boolean; onDone: () => void }) {
  const { s, act } = useStore();
  const [msgs, setMsgs] = useState<Record<string, string>>(() => Object.fromEntries(LINKEDIN_SUGGESTIONS.map(l => [l.id, `Bonjour ${firstName(l.name)},\n\nJe m'occupe du recrutement chez Orféo, éditeur SaaS pour les logisticiens. Votre expérience chez ${l.company} (${l.why.toLowerCase()}) correspond très bien à notre poste de chef de produit à Lyon.\n\nAuriez-vous 20 minutes cette semaine pour en parler ?\n\nCamille`])));
  const [open, setOpen] = useState<string | null>(null);
  const ch = job.channels;
  const chans: { k: keyof Job['channels']; name: string; logo: 'linkedin' | 'wttj' | 'indeed'; note: string; views: number }[] = [
    { k: 'linkedin', name: 'LinkedIn Jobs', logo: 'linkedin', note: 'Annonce sponsorisée 15 jours, ciblage Product en Auvergne-Rhône-Alpes', views: 1240 },
    { k: 'wttj', name: 'Welcome to the Jungle', logo: 'wttj', note: 'Page entreprise Orféo, rubrique Produit', views: 860 },
    { k: 'indeed', name: 'Indeed', logo: 'indeed', note: 'Diffusion gratuite, mise en avant 7 jours', views: 2110 },
  ];
  return (
    <div className="stack">
      <div className="card">
        <div className="card-h"><h3>Diffusion</h3>{job.status === 'publiee' && <span className="pill good">En ligne depuis le {fmtDate(job.publishedAt!)}</span>}</div>
        <div className="grid3">
          {chans.map(c => (
            <label key={c.k} className="card flat col" style={{ gap: 8, cursor: readOnly || job.status !== 'brouillon' ? 'default' : 'pointer', borderColor: ch[c.k] ? 'var(--accent)' : undefined }}>
              <div className="row" style={{ justifyContent: 'space-between' }}><span className="row"><Logo name={c.logo} /><b>{c.name}</b></span>
                <input type="checkbox" checked={ch[c.k]} disabled={readOnly || job.status !== 'brouillon'} onChange={e => act.updateJob(job.id, { channels: { ...ch, [c.k]: e.target.checked } })} style={{ accentColor: 'var(--accent)', width: 18, height: 18 }} /></div>
              <span className="faint">{c.note}</span>
              {job.status === 'publiee' && ch[c.k] && <span className="num faint">{c.views} vues · {s.candidates.filter(x => x.source === c.name.replace(' Jobs', '') && s.today >= x.appliedAt).length} candidatures</span>}
            </label>
          ))}
        </div>
        {!readOnly && job.status === 'brouillon' && <div className="row" style={{ marginTop: 14 }}><button className="btn primary" onClick={() => { act.publishJob(job.id); }}>Diffuser l’annonce</button><span className="faint">Publication immédiate sur les canaux cochés.</span></div>}
      </div>
      <div className="card">
        <div className="card-h"><div><h3>Profils suggérés sur LinkedIn</h3><p className="faint">Vela rapproche la fiche de poste des profils LinkedIn proches et prépare un message d’approche personnalisé.</p></div></div>
        <div className="col">
          {LINKEDIN_SUGGESTIONS.map(l => {
            const sent = s.linkedinSent.includes(l.id);
            return (
              <div key={l.id} className="col" style={{ borderTop: '1px solid var(--line)', paddingTop: 10 }}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <div className="row"><Avatar name={l.name} hue={l.hue} /><div><b>{l.name}</b><div className="faint">{l.title} chez {l.company} · {l.why}</div></div></div>
                  {sent ? <span className="pill good">Message envoyé</span> : !readOnly && <button className="btn sm" onClick={() => setOpen(open === l.id ? null : l.id)}>{open === l.id ? 'Fermer' : 'Voir le message'}</button>}
                </div>
                {open === l.id && !sent && (
                  <div className="col">
                    <textarea className="input" rows={7} value={msgs[l.id]} onChange={e => setMsgs({ ...msgs, [l.id]: e.target.value })} />
                    <div className="row"><button className="btn primary sm" onClick={() => { act.sendInmail(l.id); setOpen(null); }}><Logo name="linkedin" />Envoyer en InMail</button></div>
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

const LANES: { k: Candidate['stage']; label: string }[] = [
  { k: 'nouveau', label: 'Nouvelles' }, { k: 'entretien', label: 'Entretien' }, { k: 'embauche', label: 'Embauche' }, { k: 'refuse', label: 'Refusées' },
];

function Board({ cands, onOpen }: { cands: Candidate[]; onOpen: (id: string) => void }) {
  return (
    <>
      <p className="faint" style={{ marginBottom: 10 }}>Classement par pertinence : Vela compare chaque CV à la fiche de poste (expériences, compétences, secteur, mobilité) et attribue de 1 à 5 étoiles.</p>
      <div className="board">
        {LANES.map(l => {
          const list = cands.filter(c => c.stage === l.k).sort((a, b) => b.match - a.match);
          return (
            <div key={l.k} className="lane">
              <div className="lane-h"><span>{l.label}</span><span className="pill">{list.length}</span></div>
              {list.map(c => (
                <button key={c.id} className={'cand' + (c.id === 'cand-journeh' ? ' hl' : '')} onClick={() => onOpen(c.id)} style={{ textAlign: 'left' }}>
                  <div className="top"><Avatar name={c.name} hue={c.hue} size="sm" /><div style={{ minWidth: 0 }}><div className="nm">{c.name}</div><div className="sub">{c.current}, {c.company}</div></div></div>
                  <div className="row" style={{ justifyContent: 'space-between' }}><Stars n={c.stars} /><span className="faint num">{c.match} %</span></div>
                  {c.stage === 'entretien' && <span className="faint">{c.interview?.form ? '✓ Fiche remplie' : c.interview?.slot ? 'Entretien ' + c.interview.slot : ''}</span>}
                  {c.stage === 'refuse' && <span className="faint">{c.rejectedKind === 'vu' ? 'Refus après entretien' : 'Refus sur dossier'}</span>}
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </>
  );
}

function CandidateDrawer({ c, onClose, open, readOnly }: { c: Candidate; onClose: () => void; open: (k: 'invite' | 'interview' | 'hire') => void; readOnly: boolean }) {
  const { s } = useStore();
  const hideComp = s.role === 'recruteur';
  return (
    <Drawer title={<div className="row"><Avatar name={c.name} hue={c.hue} size="lg" /><div><h2>{c.name}</h2><div className="faint">{c.current} chez {c.company} · {c.location} · {c.years} ans d’expérience</div></div></div>} onClose={onClose}
      footer={readOnly ? undefined : <>
        {c.stage === 'nouveau' && <button className="btn primary" onClick={() => open('invite')}>Passer en entretien</button>}
        {c.stage === 'entretien' && <><button className="btn" onClick={() => open('interview')}>{c.interview?.form ? 'Modifier la fiche d’entretien' : 'Remplir la fiche d’entretien'}</button><button className="btn primary" onClick={() => open('hire')}>Embaucher</button></>}
      </>}>
      <div className="row"><Stars n={c.stars} /><span className="pill accent num">Correspondance {c.match} %</span><span className="pill">{c.source}</span><span className="faint">Candidature du {fmtDate(c.appliedAt)}</span></div>
      <div className="card flat col" style={{ gap: 6 }}>
        <h4>Pourquoi ce score</h4>
        {c.reasons.map(r => <span key={r}>✓ {r}</span>)}
        {c.gaps.map(r => <span key={r} style={{ color: 'var(--signal)' }}>! {r}</span>)}
      </div>
      {c.id === 'cand-journeh' && (
        <div className="card flat col" style={{ gap: 6 }}>
          <h4>CV</h4>
          <span>Product owner, Kardinal, 2022 à 2026. Refonte du module de planification de tournées, 40 clients transporteurs.</span>
          <span>Chef de projet produit, Hardis Group, 2020 à 2022. WMS cloud, intégrations ERP.</span>
          <span>Analyste supply chain, Fnac Darty, 2018 à 2020.</span>
          <span className="faint">Master Management de la supply chain, emlyon business school. Anglais C1, persan natif. SQL, Figma, discovery.</span>
        </div>
      )}
      {c.interview?.slot && <div className="callout"><span className="ico">◷</span><div>Entretien planifié le {c.interview.slot}, créneau choisi par {firstName(c.name)} dans l’invitation.</div></div>}
      {c.interview?.form && (
        <div className="card flat">
          <h4 style={{ marginBottom: 8 }}>Fiche d’entretien</h4>
          <dl className="kv">
            {s.config.interviewFields.map(f => <React.Fragment key={f.id}><dt>{f.label}</dt><dd>{f.type === 'note' ? <Stars n={Number(c.interview!.form![f.id]) || 0} /> : c.interview!.form![f.id] || <span className="faint">Non renseigné</span>}{c.interview!.form![f.id] && (f.id === 'pretentions' || f.id === 'remu_actuelle') ? ' k€' : c.interview!.form![f.id] && f.id === 'variable_actuel' ? ' %' : ''}</dd></React.Fragment>)}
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

function InterviewModal({ c, onClose }: { c: Candidate; onClose: () => void }) {
  const { s, act } = useStore();
  const fields = s.config.interviewFields;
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
    setVia(r.via === 'ia' ? 'Rempli par Vela à partir de ta dictée.' : 'Rempli à partir de ta dictée (mode hors ligne).');
    setBusy(false);
  };
  return (
    <Modal wide title={`Fiche d’entretien, ${c.name}`} sub="Formulaire paramétrable dans Paramétrage, rubrique Recrutement." onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Annuler</button><button className="btn primary" onClick={() => { act.saveInterview(c.id, form, tr); onClose(); }}>Enregistrer la fiche</button></>}>
      <div className="card flat col" style={{ background: 'var(--surface-2)' }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div><b>Raconte l’entretien à voix haute</b><div className="faint">Vela range ce que tu dis dans les bons champs.</div></div>
          <MicButton demoText={c.id === 'cand-journeh' ? DEMO_INTERVIEW : undefined} onText={setTr} onDone={t => structure(t)} label="Dicter mon compte rendu" />
        </div>
        <textarea className="input" rows={3} value={tr} onChange={e => setTr(e.target.value)} placeholder="Ou tape tes notes ici…" />
        <div className="row"><button className="btn sm" disabled={busy || !tr.trim()} onClick={() => structure()}><span className="ai-chip">IA</span>{busy ? 'Vela range tes notes…' : 'Remplir la fiche à partir des notes'}</button>{via && <span className="faint">{via}</span>}</div>
      </div>
      <div className="grid2">
        {fields.map(f => (
          <Field key={f.id} label={f.label}>
            {              f.type === 'note' ? (
                <div className="row">{[1, 2, 3, 4, 5].map(n => <button key={n} className={'btn sm' + (Number(form[f.id]) === n ? ' primary' : '')} onClick={() => setForm({ ...form, [f.id]: String(n) })}>{n} ★</button>)}</div>
              ) : f.type === 'nombre' ? <input className={'input' + (filled.includes(f.id) ? ' filled' : '')} type="number" value={form[f.id] ?? ''} onChange={e => setForm({ ...form, [f.id]: e.target.value })} /> :
                <textarea className={'input' + (filled.includes(f.id) ? ' filled' : '')} rows={3} value={form[f.id] ?? ''} onChange={e => setForm({ ...form, [f.id]: e.target.value })} />}
          </Field>
        ))}
      </div>
      <div className="callout"><span className="ico">€</span><div><b>Benchmark marché</b><div className="faint">La rémunération actuelle, le variable et les prétentions alimentent le benchmark d’Orféo, sans nom ni employeur. Le candidat en est informé dans le mail d’invitation.</div></div></div>
      {form.pretentions && !hideComp && <p className="faint">Prétentions de {form.pretentions} k€ : {Number(form.pretentions) * 1000 <= gradeOf('G9')!.max ? 'dans la bande du grade G9' : 'au-dessus de la bande du grade G9'} ({euros(gradeOf('G9')!.min)} à {euros(gradeOf('G9')!.max)}).</p>}
    </Modal>
  );
}

function HireModal({ c, onClose, onHired }: { c: Candidate; onClose: () => void; onHired: () => void }) {
  const { act } = useStore();
  const [start, setStart] = useState('2027-02-01');
  return (
    <Modal title={`Embaucher ${c.name}`} onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Annuler</button><button className="btn primary" onClick={() => { act.hire(c.id, start); onHired(); }}>Confirmer l’embauche</button></>}>
      <p>Marc Dubois a choisi {firstName(c.name)} après l’entretien final. Le passage en embauche déclenche le parcours d’onboarding paramétré.</p>
      <Field label="Date d’arrivée prévue" hint="Modifiable plus tard dans le core HR."><input className="input" type="date" value={start} onChange={e => setStart(e.target.value)} /></Field>
      <div className="callout"><span className="ico">➜</span><div>Ce qui va se passer : mail de bienvenue et promesse d’embauche à signer 1 jour après, demande des informations de contrat 1 mois avant l’arrivée, consignes au manager, liste à l’IT et au workplace, e-learnings le premier jour et questionnaire à 1 mois.</div></div>
    </Modal>
  );
}

function RejectModal({ job, onClose }: { job: Job; onClose: () => void }) {
  const { s, act } = useStore();
  const others = s.candidates.filter(c => s.today >= c.appliedAt && (c.stage === 'nouveau' || c.stage === 'entretien'));
  const [sel, setSel] = useState<string[]>(others.map(c => c.id));
  const [vu, setVu] = useState(REJECT_VU);
  const [nonVu, setNonVu] = useState(REJECT_NON_VU);
  const nVu = others.filter(c => sel.includes(c.id) && (c.stage === 'entretien' || c.interview?.form)).length;
  return (
    <Modal wide title="Répondre aux autres candidats" sub={`L’annonce reste ouverte : ${job.positionIds.length - job.filled} poste à pourvoir encore. Décoche ceux que tu veux garder pour le second poste.`} onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Plus tard</button><button className="btn primary" disabled={sel.length === 0} onClick={() => { act.rejectOthers(job.id, sel, vu, nonVu); onClose(); }}>Envoyer {sel.length} réponse{sel.length > 1 ? 's' : ''}</button></>}>
      <div className="callout"><span className="ico">🎙</span><div>À la voix : « Vela, refuse poliment tous les autres candidats sauf Paul Mercier ».</div></div>
      <div className="scroll-x" style={{ maxHeight: 220, overflowY: 'auto', border: '1px solid var(--line)', borderRadius: 8 }}>
        <table className="t"><tbody>
          {others.map(c => (
            <tr key={c.id}><td style={{ width: 30 }}><input type="checkbox" checked={sel.includes(c.id)} onChange={e => setSel(e.target.checked ? [...sel, c.id] : sel.filter(x => x !== c.id))} style={{ accentColor: 'var(--accent)' }} /></td>
              <td><b>{c.name}</b> <span className="faint">{c.current}</span></td><td><Stars n={c.stars} /></td>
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
    <Modal wide title="Point d’étape au hiring manager" sub="Rédigé par Vela à partir du pipeline et des fiches d’entretien." onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Annuler</button><button className="btn primary" onClick={() => { act.sendManagerUpdate(body, subject); onClose(); }}>Envoyer à Marc Dubois</button></>}>
      <Field label="Objet"><input className="input" value={subject} onChange={e => setSubject(e.target.value)} /></Field>
      <Field label="Message"><textarea className="input" rows={16} value={body} onChange={e => setBody(e.target.value)} /></Field>
    </Modal>
  );
}
export { personById };
