// Parcours chez Orféo, commun au dossier salarié et à la fiche synthèse du manager.
// Une revue ouvre son formulaire, une formation sa fiche ; les filtres masquent les types d'étapes.
import React, { useState } from 'react';
import { useStore, ROLE_PERSON } from './store';
import { Modal } from './ui';
import { fmtDate } from './util';
import { t as tl } from './i18n';
import { Step } from './team';
import { orgPeople } from './OrgChart';
import { formLabel } from './forms';
import { FormDoc } from './pages/FormDoc';

export const KIND_ICO: Record<Step['kind'], string> = { entree: '➜', poste: '▦', contrat: '▭', promo: '▲', mobilite: '⇄', formation: '✎', revue: '◬', objectif: '◎', rem: '€' };
export const KIND_L: Record<Step['kind'], string> = { entree: 'Entrée', poste: 'Poste', contrat: 'Contrat', promo: 'Promotion', mobilite: 'Mobilité', formation: 'Formation', revue: 'Revue', objectif: 'Réalisation', rem: 'Rémunération' };

/** Fiche d'une formation suivie : programme et compétences, déduits de l'intitulé. */
const TOPICS: [RegExp, string[], string[]][] = [
  [/feedback/i, ['Les règles d’un feedback utile : faits, impact, demande', 'Mises en situation filmées et débriefées', 'Plan d’action personnel'], ['Communication', 'Collaboration']],
  [/manag/i, ['Poser le cadre et fixer des objectifs', 'Conduire un entretien individuel', 'Déléguer et suivre', 'Gérer une situation difficile'], ['Leadership', 'Communication', 'Autonomie et responsabilité']],
  [/s[ée]curit|phishing|rgpd/i, ['Reconnaître une tentative d’hameçonnage', 'Bons réflexes sur les mots de passe et les données', 'Quiz de validation'], ['Sécurité de l’information']],
  [/pricing|vente|commercial/i, ['Modèles de prix SaaS', 'Construire une grille et la tester', 'Cas pratiques sur des offres Orféo'], ['Orientation client', 'Résolution de problèmes']],
  [/discovery|produit|design/i, ['Entretiens utilisateurs', 'Formuler et tester des hypothèses', 'Prioriser à partir des preuves'], ['Orientation client', 'Résolution de problèmes']],
];
function TrainingSheet({ x, onClose }: { x: Step; onClose: () => void }) {
  const { s } = useStore();
  const t = TOPICS.find(([re]) => re.test(x.title)) ?? [/./, ['Apports théoriques', 'Exercices pratiques', 'Évaluation de fin de formation'], ['Adaptabilité']];
  const done = x.date <= s.today;
  return (
    <Modal title={x.title.replace(/^Formation /, '').replace(/[«»]/g, '').trim()} sub={`${tl(done ? 'Suivie le' : 'Prévue le')} ${fmtDate(x.date)}${x.detail ? ' · ' + tl(x.detail) : ''}`} onClose={onClose} footer={<button className="btn primary" onClick={onClose}>Fermer</button>}>
      <div className="col" style={{ gap: 10 }}>
        <div><span className={'pill ' + (done ? 'good' : 'info')}>{done ? 'Terminée' : 'Inscrit'}</span></div>
        <div><h4>Programme</h4><ul className="tr-l">{t[1].map(l => <li key={l}>{l}</li>)}</ul></div>
        <div><h4>Compétences travaillées</h4><div className="chips">{t[2].map(c => <span key={c} className="chip on">{c}</span>)}</div></div>
        {done && <p className="faint">Attestation de fin de formation disponible dans le coffre-fort numérique.</p>}
      </div>
    </Modal>
  );
}

export function CareerList({ pid, steps }: { pid: string; steps: Step[] }) {
  const { s } = useStore();
  const kinds = (Object.keys(KIND_L) as Step['kind'][]).filter(k => steps.some(x => x.kind === k));
  const [hide, setHide] = useState<Set<Step['kind']>>(new Set());
  const [form, setForm] = useState<string | null>(null);
  const [tr, setTr] = useState<Step | null>(null);
  const formOf = (x: Step) => s.forms.find(f => f.person === pid && formLabel(f) === x.title);
  const me = ROLE_PERSON[s.role];
  const p = orgPeople(s).find(x => x.id === pid);
  const f = form ? s.forms.find(x => x.id === form) : undefined;
  const list = steps.filter(x => !hide.has(x.kind)).sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      {kinds.length > 2 && <div className="chips" style={{ marginBottom: 12 }}>{kinds.map(k => <button key={k} className={'chip' + (hide.has(k) ? '' : ' on')} onClick={() => { const n = new Set(hide); n.has(k) ? n.delete(k) : n.add(k); setHide(n); }}>{KIND_L[k]}</button>)}</div>}
      <ol className="career">
        {list.map((x, i) => {
          const fo = x.kind === 'revue' ? formOf(x) : undefined;
          const open = fo ? () => setForm(fo.id) : x.kind === 'formation' ? () => setTr(x) : undefined;
          return (
            <li key={i} className={'ck ' + x.kind + (x.date > s.today ? ' future' : '')}>
              <span className="ck-dot" aria-hidden="true">{KIND_ICO[x.kind]}</span>
              <div><span className="faint num">{fmtDate(x.date, { short: true })}{x.date > s.today ? ' · à venir' : ''}</span>
                {open ? <button className="link ck-t" onClick={open}>{x.title}</button> : <b>{x.title}</b>}
                {x.detail && <div className="faint">{x.detail}</div>}
              </div>
            </li>
          );
        })}
      </ol>
      {f && <FormDoc f={f} mode={f.past ? 'view' : f.person === me ? 'self' : p?.managerId === me ? 'mgr' : 'view'} onClose={() => setForm(null)} />}
      {tr && <TrainingSheet x={tr} onClose={() => setTr(null)} />}
    </>
  );
}
