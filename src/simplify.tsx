// Simplifications de l'expérience (validées le 4 déc. 2026) : onglets Talent, en-têtes courts, persona de démo.
import React, { useEffect, useState } from 'react';
import { isLeilaCandidate, journeyOfferOpen } from './careers';
import { useStore, ROLE_LABEL, ROLE_PERSON, State } from './store';
import { addDays } from './util';
import { Role } from './data';
import { Avatar } from './ui';
import { byId } from './team';

/** Vrai sous 900 px : la navigation latérale laisse place à la barre du bas. */
export function useNarrow() {
  const q = '(max-width: 900px)';
  const [n, setN] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => { const m = window.matchMedia(q); const h = () => setN(m.matches); m.addEventListener('change', h); return () => m.removeEventListener('change', h); }, []);
  return n;
}

/** Libellé de Leïla dans le sélecteur : il suit son parcours (nouvelle arrivante les six premiers mois). */
const leilaLabel = (s: State) => { if (isLeilaCandidate(s) || !s.onboarding) return 'Leïla, candidate'; const d = s.journey.done; const st = s.onboarding?.startDate; if (d.rehired) return 'Leïla, réembauchée à Londres'; if (d.resigned && s.today > '2030-04-12') return 'Leïla, ancienne collaboratrice'; if (d.promoOk) return 'Leïla, product manager'; if (st && s.today < addDays(st, 183)) return 'Leïla, nouvelle arrivante'; return 'Leïla, collaboratrice'; };

/** Choix de la persona de démo : un outil de présentation, rangé dans le bloc « Mode démo » (en haut sur mobile). */
export function DemoPersona({ compact }: { compact?: boolean }) {
  const { s, act } = useStore();
  const me = s.role === 'journeh' ? { name: 'Leïla Karimi', hue: 12 } : byId(ROLE_PERSON[s.role]);
  return (
    <label className={'rolepick' + (compact ? ' compact' : '')} title="Mode démo : voir l’outil en tant que">
      {me && <Avatar name={me.name} hue={me.hue} size="sm" pid={null} />}
      {compact && <span className="demo-tag" aria-hidden="true">Démo</span>}
      <select value={s.role} onChange={e => act.setRole(e.target.value as Role)} aria-label="Voir l'outil en tant que">
        {(Object.keys(ROLE_LABEL) as Role[]).filter(r => r !== 'journeh' || s.onboarding || s.role === 'journeh' || journeyOfferOpen(s)).map(r => <option key={r} value={r}>{r === 'journeh' ? leilaLabel(s) : ROLE_LABEL[r]}</option>)}
      </select>
    </label>
  );
}

/** Talent : recrutement, onboarding et formation réunis sous une seule entrée de navigation. */
export function TalentTabs() {
  const { s, act } = useStore();
  const tabs: [string, string][] = [['recrutement', 'Recrutement'], ['onboarding', 'Onboarding'], ['formation', 'Formation'], ['talentreview', 'Talent review']];
  return (
    <div className="talent-tabs" role="tablist" aria-label="Talent">
      {tabs.map(([id, l]) => <button key={id} role="tab" aria-selected={s.page === id} className={s.page === id ? 'on' : ''} onClick={() => act.go(id)}>{l}</button>)}
    </div>
  );
}

/**
 * En-têtes de page courts : le surtitre disparaît et la phrase d'explication se replie derrière un « ? ».
 * Les lignes courtes (périmètre, effectif) restent affichées : ce sont des données, pas de l'aide.
 */
export function HelpHeaders() {
  const { s } = useStore();
  useEffect(() => {
    const run = () => {
      document.querySelectorAll<HTMLElement>('main.content .page-h').forEach(ph => {
        const p = ph.querySelector<HTMLElement>(':scope > div > p.muted');
        const h1 = ph.querySelector<HTMLElement>('h1');
        if (!p || !h1) return;
        const long = (p.textContent ?? '').length > 70;
        p.classList.toggle('help-text', long);
        let b = h1.querySelector<HTMLButtonElement>('.help-q');
        if (long && !b) {
          b = document.createElement('button');
          b.className = 'help-q'; b.type = 'button'; b.setAttribute('aria-label', 'Afficher l’aide de la page'); b.setAttribute('data-noi18n', '');
          b.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17v.5"/></svg>';
          b.onclick = () => ph.classList.toggle('show-help');
          h1.appendChild(b);
        } else if (!long && b) b.remove();
      });
    };
    run();
    const root = document.querySelector('main.content');
    if (!root) return;
    const mo = new MutationObserver(() => { mo.disconnect(); run(); mo.observe(root, { childList: true, subtree: true, characterData: true }); });
    mo.observe(root, { childList: true, subtree: true, characterData: true });
    return () => mo.disconnect();
  }, [s.page, s.pageArg, s.role]);
  return null;
}
