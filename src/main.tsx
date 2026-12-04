import React, { useEffect, useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { StoreProvider } from './store';
import { App } from './App';
import { LANG, onLang, startI18n } from './i18n';
import { CUR, onCur } from './util';

const root = document.getElementById('root')!;
function Root() {
  const [lang, setL] = useState(LANG);
  const [cur, setC] = useState(CUR);
  useEffect(() => onLang(setL), []);
  useEffect(() => onCur(setC), []);
  useLayoutEffect(() => { startI18n(root); }, [lang]);
  return <StoreProvider><App key={lang + cur} /></StoreProvider>;
}
createRoot(root).render(<Root />);
