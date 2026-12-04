// Comportements transverses : photo vers le profil, ouverture d'un CV depuis un mail.
import React, { useEffect, useState } from 'react';
import { useStore } from './store';
import { CvSheet } from './pages/Recruiting';
import { brandOf, applyBrand, paletteById } from './brand';
import { POOL_CANDIDATES } from './data';

/** Un clic sur une photo ouvre le profil de la personne, avant toute autre action de la ligne ou de la carte. */
export function ProfileLinks() {
  const { act } = useStore();
  useEffect(() => {
    const h = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.('[data-pid]');
      if (!el || el.closest('.rolepick, .ob-faces, .modal .person-l, .picker')) return;
      e.preventDefault(); e.stopPropagation();
      act.go('profil', el.getAttribute('data-pid')!);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('click', h, true);
    return () => window.removeEventListener('click', h, true);
  }, []);
  return null;
}

/** Fiche CV ouverte depuis un lien de mail (point d'étape au hiring manager) ou un nom de candidat, vivier compris. */
export function CvHost() {
  const { s } = useStore();
  const [id, setId] = useState<string | null>(null);
  useEffect(() => { const h = (e: Event) => setId(String((e as CustomEvent).detail)); window.addEventListener('vela-cv', h); return () => window.removeEventListener('vela-cv', h); }, []);
  const c = id ? (s.candidates.find(x => x.id === id) ?? POOL_CANDIDATES.find(x => x.id === id)) : undefined;
  return c ? <CvSheet c={c} onClose={() => setId(null)} /> : null;
}

/** Applique la palette de l'entité de la personne connectée. */
export function BrandHost() {
  const { s } = useStore();
  const b = brandOf(s);
  useEffect(() => { applyBrand(paletteById(b.palette)); }, [b.palette]);
  return null;
}
