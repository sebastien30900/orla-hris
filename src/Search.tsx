import { Icon } from './icons';
// Recherche globale : collaborateurs et actions disponibles pour le rôle courant, ou question directe à Vela.
import React, { useEffect, useRef, useState } from 'react';
import { useStore, ROLE_PERSON } from './store';
import { Avatar, Modal } from './ui';
import { orgPeople } from './OrgChart';
import type { Role } from './data';

type Act = { label: string; keys: string; roles: Role[] | 'all'; go?: [string, string?]; ask?: string };
const EMP: Role[] = ['collab', 'journeh', 'manager', 'hrbp', 'drh', 'recruteur', 'rh', 'ceo'];
const ACTIONS: Act[] = [
  { label: 'Voir mon profil', keys: 'profil mes informations données personnelles', roles: 'all', go: ['profil'] },
  { label: 'Poser des congés', keys: 'congés absence vacances rtt poser', roles: EMP, ask: 'Je veux poser des congés' },
  { label: 'Voir mon calendrier d’absences', keys: 'absences calendrier congés télétravail planning', roles: 'all', go: ['absences', 'moi'] },
  { label: 'Déclarer du télétravail', keys: 'télétravail maison home office déclarer', roles: EMP, ask: 'Je suis en télétravail vendredi' },
  { label: 'Voir qui est absent aujourd’hui', keys: 'absent absences équipe aujourd’hui télétravail présent', roles: ['manager', 'hrbp', 'drh'], ask: 'Qui est absent aujourd’hui ?' },
  { label: 'Voir le catalogue de formation', keys: 'formation catalogue e-learning cours apprendre', roles: 'all', go: ['formation', 'moi'] },
  { label: 'Mes formations obligatoires', keys: 'formation obligatoire phishing rgpd sécurité', roles: 'all', ask: 'Quelles formations sont obligatoires ?' },
  { label: 'Valider les demandes de formation', keys: 'formation validation inscription équipe', roles: ['manager'], go: ['formation', 'equipe'] },
  { label: 'Assigner une formation', keys: 'formation assigner inscrire équipe périmètre', roles: ['hrbp', 'drh'], go: ['formation', 'perimetre'] },
  { label: 'Créer une formation', keys: 'formation créer catalogue session scorm linkedin', roles: ['hrbp'], go: ['formation', 'catalogue'] },
  { label: 'Changer les couleurs et l’image d’accueil', keys: 'apparence palette couleurs image fond accueil entité', roles: ['rh'], go: ['parametrage', 'general/apparence'] },
  { label: 'Paramétrer les types d’absence', keys: 'types absence congés télétravail validation pays', roles: ['rh'], go: ['parametrage', 'absences/types'] },
  { label: 'Paramétrer les enquêtes de formation', keys: 'enquête satisfaction formation à chaud à froid', roles: ['rh'], go: ['parametrage', 'formation/enquetes'] },
  { label: 'Consulter mon solde de congés', keys: 'solde congés compteur reste', roles: EMP, ask: 'Il me reste combien de congés ?' },
  { label: 'Déclarer un déménagement', keys: 'adresse déménagement changer adresse banque iban', roles: EMP, ask: 'J’ai déménagé' },
  { label: 'Remplir mon questionnaire Bien-être 2026', keys: 'bien-être formulaire questionnaire', roles: ['collab', 'manager', 'hrbp', 'recruteur', 'drh', 'rh'], ask: 'Je veux répondre au questionnaire Bien-être 2026' },
  { label: 'Remplir mon auto-évaluation', keys: 'auto-évaluation revue annuelle entretien formulaire', roles: ['collab', 'manager', 'hrbp', 'recruteur', 'drh', 'rh'], ask: 'Je veux faire mon auto-évaluation' },
  { label: 'Remplir une revue annuelle de mon équipe', keys: 'revue annuelle évaluation équipe formulaire manager', roles: ['manager'], ask: 'Quels sont mes formulaires à remplir ?' },
  { label: 'Compléter les formulaires de mon équipe', keys: 'formulaire revue évaluation équipe', roles: ['manager'], go: ['equipe', 'forms'] },
  { label: 'Fixer un objectif', keys: 'objectif smart équipe', roles: ['manager'], go: ['equipe', 'obj'] },
  { label: 'Demander un recrutement', keys: 'recruter position poste besoin', roles: ['manager'], ask: 'Je veux recruter un product manager dans mon équipe' },
  { label: 'Voir le reporting de mon équipe', keys: 'reporting turnover effectif', roles: ['manager', 'ceo'], go: ['reporting'] },
  { label: 'Créer une position', keys: 'position poste créer', roles: ['hrbp', 'drh', 'rh'], go: ['positions'] },
  { label: 'Gérer une réorganisation', keys: 'réorganisation fusion département', roles: ['hrbp', 'drh'], go: ['scope'] },
  { label: 'Voir les formulaires de mon périmètre', keys: 'formulaire complétion notes bien-être', roles: ['hrbp', 'drh'], go: ['scope'] },
  { label: 'Exporter les événements RH', keys: 'export excel événements', roles: ['hrbp', 'drh'], go: ['scope'] },
  { label: 'Voir la compensation par job family', keys: 'salaire benchmark compensation marché', roles: ['hrbp', 'drh', 'recruteur'], go: ['benchmark'] },
  { label: 'Voir mes candidats', keys: 'candidat recrutement pipeline', roles: ['recruteur', 'hrbp', 'drh'], go: ['recrutement'] },
  { label: 'Faire une offre', keys: 'offre candidat lettre', roles: ['recruteur'], go: ['recrutement'] },
  { label: 'Exporter l’organigramme', keys: 'organigramme export powerpoint excel annuaire', roles: ['rh', 'drh', 'hrbp'], go: ['positions'] },
  { label: 'Paramétrer l’onboarding et l’offboarding', keys: 'onboarding offboarding checklist action paramétrage', roles: ['rh'], go: ['parametrage', 'onboarding/plan'] },
  { label: 'Configurer l’export paie', keys: 'paie export sftp intégration csv', roles: ['rh'], go: ['parametrage', 'integrations/liste'] },
  { label: 'Modifier un circuit de validation', keys: 'flux validation workflow approbation', roles: ['rh'], go: ['parametrage', 'flux/flows'] },
  { label: 'Ajouter un champ par pays', keys: 'champ pays personnalisé core hr', roles: ['rh'], go: ['parametrage', 'core/pays'] },
  { label: 'Modifier la lettre d’offre', keys: 'lettre offre modèle', roles: ['rh'], go: ['parametrage', 'recrutement/offre'] },
  { label: 'Gérer les rôles et les accès', keys: 'rôle accès droits sécurité périmètre', roles: ['rh'], go: ['acces'] },
  { label: 'Prendre le rôle d’un collaborateur', keys: 'proxy rôle dépanner', roles: ['rh'], ask: '' },
];
const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function useResults(q: string) {
  const { s } = useStore();
  const n = norm(q.trim());
  if (n.length < 2) return { people: [], acts: [] as Act[] };
  const people = orgPeople(s).filter(p => !(p.exitDate && p.exitDate < s.today) && (norm(p.name).includes(n) || norm(p.title).includes(n) || norm(p.dept).includes(n))).slice(0, 5);
  const words = n.split(/\s+/);
  const acts = ACTIONS.filter(a => (a.roles === 'all' || a.roles.includes(s.role)) && a.ask !== '' && words.every(w => norm(a.label + ' ' + a.keys).includes(w))).slice(0, 6);
  return { people, acts };
}

/** Panneau de résultats commun à la barre (ordinateur) et à la fenêtre (mobile). */
function Results({ q, onDone, onAsk }: { q: string; onDone: () => void; onAsk: (t: string) => void }) {
  const { act } = useStore();
  const { people, acts } = useResults(q);
  if (q.trim().length < 2) return <div className="gs-empty faint">Tape le nom d’un collègue ou ce que tu veux faire : « congés », « export paie », « objectif »…</div>;
  return (
    <div className="gs-res" role="listbox">
      {people.length > 0 && <div className="gs-h">Personnes</div>}
      {people.map(p => <button key={p.id} role="option" className="gs-i" onClick={() => { act.go('profil', p.id); onDone(); }}><Avatar name={p.name} hue={p.hue} size="sm" /><span><b>{p.name}</b><small className="faint">{p.title} · {p.dept}</small></span></button>)}
      {acts.length > 0 && <div className="gs-h">Actions</div>}
      {acts.map(a => <button key={a.label} role="option" className="gs-i" onClick={() => { if (a.go) act.go(a.go[0], a.go[1]); else if (a.ask) onAsk(a.ask); onDone(); }}><span className="gs-ico" aria-hidden="true">{a.ask ? '◉' : '→'}</span><span><b>{a.label}</b>{a.ask && <small className="faint">Avec Vela</small>}</span></button>)}
      <div className="gs-h">Vela</div>
      <button role="option" className="gs-i" onClick={() => { onAsk(q.trim()); onDone(); }}><span className="ai-orb xs" /><span><b>{`Demander à Vela : « ${q.trim()} »`}</b></span></button>
    </div>
  );
}

export function GlobalSearch({ onAsk, onOpen }: { onAsk: (t: string) => void; onOpen?: () => void }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const inRef = useRef<HTMLInputElement>(null);
  useEffect(() => { const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h); }, []);
  // Ctrl K ou Cmd K place le curseur dans la recherche, depuis n'importe quelle page.
  useEffect(() => { const h = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); inRef.current?.focus(); setOpen(true); } }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, []);
  const done = () => { setOpen(false); setQ(''); inRef.current?.blur(); };
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
  return (
    <div className="gs" ref={ref} role="search">
      <span className="gs-mag gs-spark" aria-hidden="true"><Icon n="spark" s={17} /></span>
      <input ref={inRef} className="gs-in" type="search" enterKeyHint="search" value={q} onChange={e => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} placeholder="Demander à Vela ou rechercher…" aria-label="Recherche"
        onKeyDown={e => { if (e.key === 'Enter' && q.trim()) { onAsk(q.trim()); done(); } if (e.key === 'Escape') { setOpen(false); inRef.current?.blur(); } }} />
      <kbd className="gs-k" aria-hidden="true" data-noi18n>{mac ? '⌘K' : 'Ctrl K'}</kbd>
      {onOpen && <button type="button" className="gs-mic open-ai" onClick={() => { done(); onOpen(); }} aria-label="Parler à Vela" title="Parler à Vela"><Icon n="mic" s={16} w={2} /></button>}
      {open && <div className="gs-pop"><Results q={q} onDone={done} onAsk={onAsk} /></div>}
    </div>
  );
}

/** Personnes que l'admin peut incarner en démo : les personas uniquement, jamais la liste complète. */
export const PROXY_PERSONAS: Role[] = ['manager', 'collab', 'journeh', 'hrbp', 'drh', 'recruteur', 'ceo'];
export function ProxyPicker({ onPick, onClose }: { onPick: (r: Role) => void; onClose: () => void }) {
  const { s } = useStore();
  const [q, setQ] = useState('');
  const n = norm(q.trim());
  const ppl = orgPeople(s);
  const cands = PROXY_PERSONAS.filter(r => r !== 'journeh' || s.onboarding).map(r => ({ r, p: r === 'journeh' ? { name: 'Leïla Karimi', title: 'Cheffe de produit', hue: 12 } : ppl.find(x => x.id === ROLE_PERSON[r]) })).filter(x => x.p);
  const hits = n.length >= 2 ? cands.filter(x => norm(x.p!.name).includes(n) || norm(x.p!.title).includes(n)) : [];
  return (
    <Modal title="Prendre le rôle de" sub="Pour aider ou dépanner quelqu’un : tu vois l’outil exactement comme lui. Chaque action est tracée à ton nom." onClose={onClose}>
      <input className="input" autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Nom ou poste du collaborateur" aria-label="Rechercher un collaborateur" />
      {n.length < 2 ? <p className="faint">Tape au moins 2 lettres. Dans la démo, la recherche porte sur les personas : Marc, Louis, Inès, Hélène, Lucie, Thomas{s.onboarding ? ', Leïla' : ''}.</p>
        : !hits.length ? <p className="faint">Aucun collaborateur trouvé.</p>
        : <div className="col" style={{ gap: 2 }}>{hits.map(({ r, p }) => <button key={r} className="gs-i" onClick={() => onPick(r)}><Avatar name={p!.name} hue={p!.hue} size="sm" /><span><b>{p!.name}</b><small className="faint">{p!.title}</small></span></button>)}</div>}
    </Modal>
  );
}
