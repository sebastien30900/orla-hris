// Outil de démo uniquement (maquette) : ne fait pas partie du produit Orla ni du backlog.
// Plein écran pour présenter la démo (6 déc. 2026) : API Fullscreen du navigateur, avec un repli
// quand le cadre qui affiche la maquette ou le téléphone la refuse (iPhone : pas de plein écran hors vidéo).
import React, { useEffect, useState } from 'react';
import { useStore } from './store';
import { LANG } from './i18n';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
type FsDoc = Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => Promise<void> };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
const isFull = () => !!(document.fullscreenElement || (document as FsDoc).webkitFullscreenElement);
const isIPhone = () => /iPhone|iPod/.test(navigator.userAgent);

/** Bascule le plein écran. Renvoie un message à afficher si le navigateur refuse. */
export async function toggleFullscreen(): Promise<{ ok: boolean; msg?: string }> {
  const d = document as FsDoc; const el = document.documentElement as FsEl;
  try {
    if (isFull()) { await (d.exitFullscreen ? d.exitFullscreen() : d.webkitExitFullscreen?.()); return { ok: true }; }
    const req = el.requestFullscreen ? el.requestFullscreen.bind(el) : el.webkitRequestFullscreen?.bind(el);
    if (!req || (document as Document & { fullscreenEnabled?: boolean }).fullscreenEnabled === false) throw new Error('off');
    await req();
    return { ok: true };
  } catch {
    if (isIPhone()) return { ok: false, msg: L('Sur iPhone, Safari n’autorise pas le plein écran d’une page : tourne le téléphone à l’horizontale, ou Partager puis « Sur l’écran d’accueil » pour l’ouvrir sans barre.', 'On iPhone, Safari does not allow full screen for a page: turn the phone sideways, or Share then “Add to Home Screen” to open it without bars.') };
    return { ok: false, msg: L('Le cadre qui affiche la maquette bloque le plein écran : utilise le bouton d’agrandissement de la page, ou la touche F11 sur PC.', 'The frame showing the mockup blocks full screen: use the page’s expand button, or F11 on a PC.') };
  }
}

export function FullscreenButton({ compact, onDone }: { compact?: boolean; onDone?: () => void }) {
  const { act } = useStore();
  const [on, setOn] = useState(isFull());
  useEffect(() => { const h = () => setOn(isFull()); document.addEventListener('fullscreenchange', h); document.addEventListener('webkitfullscreenchange', h); return () => { document.removeEventListener('fullscreenchange', h); document.removeEventListener('webkitfullscreenchange', h); }; }, []);
  const label = on ? L('Quitter le plein écran', 'Exit full screen') : L('Plein écran', 'Full screen');
  return (
    <button className={compact ? 'icon-btn fs-btn' : 'nav-item fs-btn'} title={label} aria-label={label} data-testid="fullscreen"
      onClick={async () => { const r = await toggleFullscreen(); onDone?.(); if (!r.ok && r.msg) act.toast(r.msg); }}>
      <span className="ico" aria-hidden="true">{on ? '⤡' : '⤢'}</span>{!compact && label}
    </button>
  );
}
