// Portraits illustrés générés à partir des traits de chaque personne fictive (aucune vraie photo).
import React from 'react';

type Hair = 'short' | 'side' | 'curly' | 'bun' | 'long' | 'bob' | 'pixie' | 'bald' | 'waves' | 'afro';
type T = { skin: number; hair: Hair; hc: number; glasses?: boolean; beard?: boolean; age?: 'y' | 'm' | 's' };

const SKIN = ['#f7d7bf', '#efc3a0', '#dca57e', '#bf8358', '#93603e', '#6c452b'];
const HAIRC = ['#231813', '#45291c', '#6e4428', '#9b5530', '#d2ac69', '#a7a39e', '#e3e0da'];

// Traits des personnes de la démo (choisis pour la variété).
const TRAITS: Record<string, T> = {
  'Thomas Bernard': { skin: 1, hair: 'side', hc: 5, glasses: true, age: 's' },
  'Hélène Marchal': { skin: 0, hair: 'bob', hc: 5, glasses: true, age: 's' },
  'Camille Laurent': { skin: 1, hair: 'long', hc: 2 },
  'Lucie Garnier': { skin: 0, hair: 'waves', hc: 4, age: 'y' },
  'Inès Haddad': { skin: 2, hair: 'long', hc: 0 },
  'Romain Giraud': { skin: 1, hair: 'short', hc: 1, beard: true },
  'Nadia Ferrand': { skin: 3, hair: 'bun', hc: 0, glasses: true, age: 'm' },
  'Marc Dubois': { skin: 1, hair: 'short', hc: 2, beard: true, age: 'm' },
  'Léa Fontaine': { skin: 0, hair: 'bun', hc: 3 },
  'Hugo Martin': { skin: 0, hair: 'side', hc: 4, age: 'y' },
  'Sami Benali': { skin: 2, hair: 'curly', hc: 0, beard: true, age: 'y' },
  'Kevin Lambert': { skin: 1, hair: 'bald', hc: 2, glasses: true, beard: true, age: 'm' },
  'Sonia Petit': { skin: 1, hair: 'pixie', hc: 1, age: 'm' },
  'Claire Moreau': { skin: 0, hair: 'bob', hc: 4, age: 'm' },
  'Julien Roux': { skin: 0, hair: 'short', hc: 3, age: 'm' },
  'Paul Mercier': { skin: 0, hair: 'short', hc: 2, glasses: true, age: 'y' },
  'Élise Morel': { skin: 0, hair: 'long', hc: 3, glasses: true, age: 'y' },
  'Yanis Haddou': { skin: 2, hair: 'short', hc: 0, beard: true },
  'Chloé Garnier': { skin: 0, hair: 'pixie', hc: 4, age: 'y' },
  'Ethan Clarke': { skin: 5, hair: 'afro', hc: 0, beard: true },
  'Manon Faure': { skin: 1, hair: 'waves', hc: 1, age: 'y' },
  'Oscar Lambert': { skin: 0, hair: 'curly', hc: 3, glasses: true },
  'Jade Mercier': { skin: 4, hair: 'afro', hc: 0, age: 'y' },
  'Leïla Karimi': { skin: 2, hair: 'long', hc: 1 },
  'Nora Benhamou': { skin: 2, hair: 'waves', hc: 0 },
  'Ana Costa': { skin: 2, hair: 'bun', hc: 1, age: 'y' },
  'Sarah Lemaire': { skin: 0, hair: 'long', hc: 4, glasses: true },
  'Théo Rousseau': { skin: 0, hair: 'curly', hc: 2, age: 'y' },
  'Malik Diallo': { skin: 5, hair: 'short', hc: 0, beard: true },
  'Lucas Petitjean': { skin: 1, hair: 'side', hc: 1, glasses: true, age: 'y' },
  'Gabriel Fontan': { skin: 1, hair: 'short', hc: 1, beard: true },
};

const FEM = /^(hélène|camille|lucie|inès|nadia|léa|sonia|claire|élise|chloé|manon|jade|journeh|leïla|leila|amélie|sofia|lina|mathilde|julie|romane|nora|ana|sarah|ines|marie|emma|alice|zoé|agathe|clara|anna|laura|inès|chloe|elise)$/i;

/** Prénom féminin, pour accorder les messages de Vela. */
export const isFem = (first: string) => FEM.test(first);

const h = (s: string) => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; };

function traitsOf(name: string): T {
  if (TRAITS[name]) return TRAITS[name];
  const n = h(name), fem = FEM.test(name.split(' ')[0]);
  const fh: Hair[] = ['long', 'bob', 'bun', 'waves', 'pixie', 'afro'], mh: Hair[] = ['short', 'side', 'curly', 'bald', 'short'];
  const skin = [0, 0, 1, 1, 2, 3, 4, 5][n % 8];
  return { skin, hair: (fem ? fh : mh)[(n >>> 3) % (fem ? fh.length : mh.length)], hc: skin >= 4 ? 0 : (n >>> 6) % 5, glasses: (n >>> 9) % 4 === 0, beard: !fem && (n >>> 11) % 3 === 0 };
}

function shade(hex: string, k: number) {
  const v = parseInt(hex.slice(1), 16); const f = (c: number) => Math.max(0, Math.min(255, Math.round(c * k)));
  return '#' + [f(v >> 16), f((v >> 8) & 255), f(v & 255)].map(c => c.toString(16).padStart(2, '0')).join('');
}

export function Face({ name, hue }: { name: string; hue: number }) {
  const t = traitsOf(name);
  const skin = SKIN[t.skin], sk2 = shade(skin, 0.86), hc = HAIRC[t.age === 's' && t.hc < 5 ? 5 : t.hc];
  const shirt = `hsl(${hue} 42% 42%)`, bg = `hsl(${(hue + 30) % 360} 45% 86%)`;
  const back = t.hair === 'long' ? <path d="M17 30c0-12 6-19 15-19s15 7 15 19v22H17z" fill={hc} />
    : t.hair === 'waves' ? <path d="M16 31c0-12 6-20 16-20s16 8 16 20c0 7 2 12 3 17-6 2-12 1-14-3H27c-2 4-8 5-14 3 2-5 3-10 3-17z" fill={hc} />
    : t.hair === 'bob' ? <path d="M17 31c0-12 6-19 15-19s15 7 15 19v9c-3 2-6 2-8 1V30H25v11c-2 1-5 1-8-1z" fill={hc} />
    : t.hair === 'afro' ? <circle cx="32" cy="24" r="17" fill={hc} />
    : t.hair === 'bun' ? <circle cx="32" cy="10" r="6" fill={hc} /> : null;
  const front = {
    short: <path d="M20 27c0-10 5-15 12-15s12 5 12 15c-2-4-5-7-12-7s-10 3-12 7z" fill={hc} />,
    side: <path d="M20 28c-1-11 5-16 13-16 7 0 12 5 11 15-4-3-9-7-16-6-3 1-6 3-8 7z" fill={hc} />,
    curly: <g fill={hc}>{[[22, 20], [27, 15], [33, 14], [39, 16], [43, 22], [20, 26], [44, 27], [30, 18], [36, 19]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={5} />)}</g>,
    bun: <path d="M20 29c0-11 5-16 12-16s12 5 12 16c-3-6-7-9-12-9s-9 3-12 9z" fill={hc} />,
    long: <path d="M20 30c0-11 5-17 12-17s12 6 12 17c-4-5-9-9-14-9-4 2-7 5-10 9z" fill={hc} />,
    waves: <path d="M20 30c0-11 5-17 12-17s12 6 12 17c-3-6-6-8-9-8-5 0-10 3-15 8z" fill={hc} />,
    bob: <path d="M20 31c0-11 5-17 12-17s12 6 12 17c-5-3-9-8-12-9-3 1-7 6-12 9z" fill={hc} />,
    pixie: <path d="M20 28c0-10 5-15 12-15s12 4 12 12c-4-1-8-4-11-7-2 4-7 8-13 10z" fill={hc} />,
    bald: <path d="M20 31c0-3 0-5 1-7 1 2 1 4 1 7zm24 0c0-3 0-5-1-7-1 2-1 4-1 7z" fill={hc} />,
    afro: <path d="M20 27c1-8 5-12 12-12s11 4 12 12c-3-3-7-5-12-5s-9 2-12 5z" fill={hc} />,
  }[t.hair];
  return (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true" style={{ display: 'block' }}>
      <rect width="64" height="64" fill={bg} />
      {back}
      <path d="M6 64c2-11 12-17 26-17s24 6 26 17z" fill={shirt} />
      <path d="M26 47l6 6 6-6" fill="none" stroke={shade('#ffffff', 0.92)} strokeWidth="2" opacity=".55" />
      <rect x="27" y="37" width="10" height="11" rx="4" fill={sk2} />
      <ellipse cx="20.5" cy="31" rx="2.2" ry="3" fill={sk2} /><ellipse cx="43.5" cy="31" rx="2.2" ry="3" fill={sk2} />
      <ellipse cx="32" cy="29" rx="11.5" ry="13.5" fill={skin} />
      {t.beard && <path d="M20.8 31c1 8 5 12.5 11.2 12.5S42.2 39 43.2 31c-1 3-2 5-4 6-2-1-4-1.5-7-1.5s-5 .5-7 1.5c-2-1-3-3-4.4-6z" fill={hc} opacity=".9" />}
      {front}
      <path d="M25.5 26.3q2.2-1.2 4.2 0M34.3 26.3q2.2-1.2 4.2 0" stroke={shade(hc, 0.9)} strokeWidth="1.1" fill="none" strokeLinecap="round" />
      <circle cx="27.6" cy="29.6" r="1.25" fill="#2a1d18" /><circle cx="36.4" cy="29.6" r="1.25" fill="#2a1d18" />
      {t.glasses && <g fill="none" stroke="#2d2a2a" strokeWidth="1"><rect x="23.6" y="26.6" width="7.6" height="5.8" rx="2.4" /><rect x="32.8" y="26.6" width="7.6" height="5.8" rx="2.4" /><path d="M31.2 29h1.6" /></g>}
      <path d="M31.4 31.5q.6 2.4-.8 3.2" stroke={shade(skin, 0.75)} strokeWidth=".9" fill="none" strokeLinecap="round" />
      <path d="M28.4 36.2q3.6 2.6 7.2 0" stroke={t.beard ? '#5a2f2a' : '#9c4a43'} strokeWidth="1.2" fill="none" strokeLinecap="round" />
      {t.age === 's' && <path d="M24.5 33.5q1 1.2 2.3 1.4M39.5 33.5q-1 1.2-2.3 1.4" stroke={shade(skin, 0.8)} strokeWidth=".6" fill="none" />}
    </svg>
  );
}
