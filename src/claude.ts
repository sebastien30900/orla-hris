import { LANG } from './i18n';
// Accès aux capacités du viewer claude.ai (IA, dictée, voix). Tout est optionnel :
// hors claude.ai, la maquette bascule sur un mode scénarisé.

declare global {
  interface Window { claude?: { use: (name: string) => Promise<any> } }
}

const cache: Record<string, Promise<any>> = {};
export function cap(name: 'sample' | 'dictation' | 'tts' | 'downloads'): Promise<any> {
  if (!cache[name]) {
    cache[name] = new Promise(resolve => {
      const tryUse = (left: number) => {
        if (window.claude?.use) { window.claude.use(name).then(resolve, () => resolve(null)); return; }
        if (left <= 0) { resolve(null); return; }
        setTimeout(() => tryUse(left - 1), 200);
      };
      tryUse(15);
    });
  }
  return cache[name];
}

// Préchargement non bloquant
export function warmup() { cap('sample'); cap('dictation'); cap('tts'); }

let dictationApi: any = null;
let H: { partial: (t: string) => void; final: (t: string) => void; state: (st: string) => void } | null = null;
cap('dictation').then(d => {
  dictationApi = d;
  if (!d) return;
  try {
    d.onPartial(({ text }: any) => H?.partial(text));
    d.onFinal(({ text }: any) => H?.final(text));
    d.onState(({ state }: any) => H?.state(state));
  } catch { /* ignore */ }
});
export const dictationReady = () => !!dictationApi;

/** Démarre la dictée. Doit être appelé directement dans un clic. */
export function startDictation(handlers: { partial: (t: string) => void; final: (t: string) => void; state: (st: string) => void }): (() => Promise<void>) | null {
  const d = dictationApi;
  if (!d) return null;
  H = handlers;
  d.start().catch((e: any) => handlers.state('error:' + (e?.code || 'unknown')));
  return async () => { try { await d.stop(); } catch { /* ignore */ } };
}

let ttsApi: any = null;
cap('tts').then(t => { ttsApi = t; });
export function speak(text: string) {
  if (!ttsApi) return;
  ttsApi.speak(text.slice(0, 1900), { language: LANG }).catch(() => {});
}
export function stopSpeaking() { try { ttsApi?.stop(); } catch { /* ignore */ } }
export const ttsReady = () => !!ttsApi;
