import React, { useRef, useState } from 'react';
import { startDictation, dictationReady } from './claude';

/** Bouton micro réutilisable. onText reçoit le texte complet (final + partiel en cours). */
export function MicButton({ onText, onDone, demoText, label = 'Dicter', className = 'btn voice' }: { onText: (t: string) => void; onDone?: (t: string) => void; demoText?: string; label?: string; className?: string }) {
  const [on, setOn] = useState(false);
  const [msg, setMsg] = useState('');
  const stopRef = useRef<null | (() => Promise<void>)>(null);
  const acc = useRef('');

  const click = async () => {
    if (on) { setOn(false); await stopRef.current?.(); onDone?.(acc.current); return; }
    if (!dictationReady()) {
      if (demoText) {
        // Mode démo : on simule une dictée mot à mot
        setOn(true); acc.current = '';
        const words = demoText.split(' ');
        for (let i = 0; i < words.length; i++) {
          await new Promise(r => setTimeout(r, 45));
          acc.current = words.slice(0, i + 1).join(' ');
          onText(acc.current);
        }
        setOn(false); onDone?.(acc.current);
        setMsg('Dictée simulée : la dictée réelle fonctionne dans Chrome ou dans l’app Claude.');
      } else setMsg('Dictée indisponible ici : ouvre la maquette dans Chrome ou dans l’app Claude.');
      return;
    }
    acc.current = '';
    let finals = '';
    const stop = startDictation({
      partial: t => { acc.current = (finals + ' ' + t).trim(); onText(acc.current); },
      final: t => { finals = (finals + ' ' + t).trim(); acc.current = finals; onText(finals); },
      state: st => {
        if (st === 'listening') setOn(true);
        if (st === 'idle') { setOn(false); onDone?.(acc.current); }
        if (st.startsWith('error')) { setOn(false); setMsg(st.includes('not_granted') ? 'Micro refusé : tu peux taper le texte.' : 'La dictée n’a pas démarré, réessaie.'); }
      },
    });
    stopRef.current = stop;
    setOn(true);
  };

  return (
    <span className="col" style={{ gap: 4, alignItems: 'flex-start' }}>
      <button type="button" className={className + (on ? ' on' : '')} onClick={click} aria-pressed={on}>
        <span aria-hidden="true">{on ? '■' : '🎙'}</span>{on ? 'Arrêter' : label}
      </button>
      {msg && <span className="faint">{msg}</span>}
    </span>
  );
}
