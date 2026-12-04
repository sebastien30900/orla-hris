// Origine des profils suggérés au recruteur : vivier Orféo, mobilité interne ou LinkedIn Recruiter.
// Un candidat déjà dans la base s'ouvre sur son CV ; un profil LinkedIn s'ouvre sur sa fiche Recruiter (simulée, profils fictifs).
import React, { useEffect, useState } from 'react';
import { useStore } from './store';
import { Suggestion, SUGGESTIONS, POOL_CANDIDATES } from './data';
import { Avatar, Modal, Logo } from './ui';
import { LANG } from './i18n';

export const openCv = (candId: string) => window.dispatchEvent(new CustomEvent('vela-cv', { detail: candId }));
export const openLi = (sugId: string, jobId?: string) => window.dispatchEvent(new CustomEvent('vela-li', { detail: { id: sugId, job: jobId } }));
type St = ReturnType<typeof useStore>['s'];
/** Identifiant du candidat dans la base : vivier, interne, ou profil LinkedIn déjà exporté vers le pipeline. */
export const baseId = (s: St, p: Suggestion) => p.candId ?? (s.candidates.some(c => c.id === 'cand-' + p.id) ? 'cand-' + p.id : undefined);
export const allSuggestions = () => { const seen = new Set<string>(); return Object.values(SUGGESTIONS).flat().filter(x => !seen.has(x.id) && !!seen.add(x.id)); };
export const poolCand = (id: string) => POOL_CANDIDATES.find(c => c.id === id);

/** Étiquette d'origine d'un profil suggéré. */
export function OriginTag({ p }: { p: Suggestion }) {
  const { s } = useStore();
  if (p.origin === 'linkedin') return <><span className="pill origin-li"><Logo name="linkedin" />LinkedIn</span>{baseId(s, p) && <span className="pill">Dans le pipeline</span>}</>;
  return <span className={'pill' + (p.origin === 'interne' ? ' info' : '')}>{p.origin === 'interne' ? 'Interne' : 'Vivier Orféo'}</span>;
}

/** Nom cliquable : CV pour un profil déjà dans la base, fiche LinkedIn pour un profil sourcé. */
export function SuggestName({ p, jobId }: { p: Suggestion; jobId?: string }) {
  const { s } = useStore();
  const id = baseId(s, p);
  return (
    <button className="link name-link" data-sug={p.id} onClick={() => (id ? openCv(id) : openLi(p.id, jobId))}
      title={id ? (LANG === 'en' ? 'Open the CV' : 'Ouvrir le CV') : (LANG === 'en' ? 'Open the LinkedIn profile' : 'Ouvrir le profil LinkedIn')}>{p.name}</button>
  );
}

/** « Voir le CV » pour un candidat de la base, « Profil LinkedIn » seulement pour un profil sourcé hors de la base. */
export function LiLink({ p, jobId }: { p: Suggestion; jobId?: string }) {
  const { s } = useStore();
  const id = baseId(s, p);
  if (id) return <button className="link sm li-cv" onClick={() => openCv(id)}>Voir le CV</button>;
  return <button className="link sm li-link" onClick={() => openLi(p.id, jobId)}>Profil LinkedIn</button>;
}

/** Fiche d'un profil LinkedIn, telle que l'intégration Recruiter System Connect la remonte dans Vela. */
export function LiSheet({ p, jobId, onClose }: { p: Suggestion; jobId?: string; onClose: () => void }) {
  const { s, act } = useStore();
  const l = p.li!;
  const sent = s.linkedinSent.includes(p.id);
  const inBase = baseId(s, p);
  const job = s.jobs.find(j => j.id === jobId);
  return (
    <Modal title={<span className="row" style={{ gap: 8, flexWrap: 'nowrap', alignItems: 'center' }}><Logo name="linkedin" />{`Profil LinkedIn de ${p.name}`}</span>} sub="Remonté par l’intégration LinkedIn Recruiter" onClose={onClose}
      footer={<>
        <button className="btn ghost" onClick={onClose}>Fermer</button>
        <button className="btn" onClick={() => act.toast(`Profil de ${p.name} ouvert dans LinkedIn Recruiter`)}>Ouvrir dans LinkedIn Recruiter</button>
        {inBase ? <button className="btn" onClick={() => { onClose(); openCv(inBase); }}>Voir le CV</button>
          : job && <button className="btn" onClick={() => act.exportLi(p.id, job.id)}>Ajouter au pipeline</button>}
        {sent ? <span className="pill good">InMail envoyé</span> : <button className="btn primary" onClick={() => { act.sendInmail(p.id); onClose(); }}><Logo name="linkedin" />Envoyer un InMail</button>}
      </>}>
      <div className="li-sheet" data-testid="li-sheet">
        <div className="row" style={{ gap: 12 }}>
          <Avatar name={p.name} hue={p.hue} size="lg" />
          <div className="col" style={{ gap: 2, minWidth: 0 }}>
            <b>{p.name}</b>
            <span>{l.headline}</span>
            <span className="faint">{l.location}</span>
            <span className="faint li-url" data-noi18n>linkedin.com/in/{l.slug}</span>
          </div>
        </div>
        {l.open && <div className="row"><span className="pill good">Ouvert aux opportunités</span></div>}
        <div className="card flat col" style={{ gap: 6 }}><h4>Expérience</h4>{l.exp.map(x => <span key={x}>{x}</span>)}</div>
        <div className="row" style={{ gap: 6 }}>{l.skills.map(x => <span key={x} className="pill">{x}</span>)}</div>
        <div className="card flat col" style={{ gap: 4 }}><h4>Pourquoi Vela le propose</h4><span>{p.why}</span></div>
        {inBase && <div className="callout"><span className="ico">✓</span><div>{`${p.name} est dans le pipeline : son nom ouvre désormais son CV dans Vela.`}</div></div>}
        <p className="faint" style={{ margin: 0 }}>Vela ne copie pas LinkedIn : il affiche ce que LinkedIn Recruiter partage avec ta licence. « Ajouter au pipeline » exporte le profil vers l’annonce, et Vela informe la personne dans le mois, comme le prévoit le RGPD. Dans la démo, les profils sont fictifs et rien ne s’ouvre sur linkedin.com.</p>
      </div>
    </Modal>
  );
}

/** Ouvre la fiche LinkedIn d'un profil suggéré, depuis une liste ou depuis la voix. */
export function LiHost() {
  const [d, setD] = useState<{ id: string; job?: string } | null>(null);
  useEffect(() => { const h = (e: Event) => setD((e as CustomEvent).detail); window.addEventListener('vela-li', h); return () => window.removeEventListener('vela-li', h); }, []);
  const p = d ? allSuggestions().find(x => x.id === d.id && x.li) : undefined;
  return p ? <LiSheet p={p} jobId={d!.job} onClose={() => setD(null)} /> : null;
}
