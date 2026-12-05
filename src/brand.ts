// Identité visuelle par entité : palette de couleurs et image de fond de l'accueil, réglées par l'Admin SIRH.
import type { State } from './store';
import { ROLE_PERSON } from './store';
import { orgPeople } from './OrgChart';

type Tone = { accent: string; soft: string; nav: string; navActive: string; navInk: string };
export type Palette = { id: string; label: string; desc: string; light: Tone; dark: Tone };

export const PALETTES: Palette[] = [
  { id: 'sarcelle', label: 'Sarcelle', desc: 'La palette Orla, sobre et lisible',
    light: { accent: '#0d6e6e', soft: '#e2f1f0', nav: '#10242b', navActive: '#1b3a42', navInk: '#c9d6d9' },
    dark: { accent: '#3fb5ad', soft: '#163a39', nav: '#0a1114', navActive: '#18292f', navInk: '#a9b9bd' } },
  { id: 'ocean', label: 'Océan', desc: 'Bleu profond, institutionnel',
    light: { accent: '#1f5fa8', soft: '#e4edf8', nav: '#0f1f33', navActive: '#1a3352', navInk: '#c7d5e6' },
    dark: { accent: '#6fa3e6', soft: '#18293f', nav: '#09121e', navActive: '#142338', navInk: '#a9bad0' } },
  { id: 'indigo', label: 'Indigo', desc: 'Violet bleuté, tech et moderne',
    light: { accent: '#3949ab', soft: '#e8eaf8', nav: '#161b3d', navActive: '#252c5c', navInk: '#cdd2ee' },
    dark: { accent: '#8c9cf0', soft: '#222a52', nav: '#0c0f22', navActive: '#1b2142', navInk: '#b3bbe0' } },
  { id: 'foret', label: 'Forêt', desc: 'Vert franc, nature et engagement',
    light: { accent: '#2e7d4f', soft: '#e3f2e8', nav: '#13261b', navActive: '#1f3d2b', navInk: '#c8dccf' },
    dark: { accent: '#5fc48a', soft: '#173323', nav: '#0b140f', navActive: '#162a1e', navInk: '#a8c4b2' } },
  { id: 'terracotta', label: 'Terracotta', desc: 'Orangé chaud, accueillant',
    light: { accent: '#b4532a', soft: '#f8e9e1', nav: '#2b1a14', navActive: '#45291f', navInk: '#e6d3ca' },
    dark: { accent: '#e98a5f', soft: '#3d2318', nav: '#150d0a', navActive: '#2a1913', navInk: '#cdb5aa' } },
  { id: 'prune', label: 'Prune', desc: 'Violet élégant, premium',
    light: { accent: '#7b3f8c', soft: '#f2e7f5', nav: '#231530', navActive: '#38224a', navInk: '#dccde6' },
    dark: { accent: '#c08ad1', soft: '#33203d', nav: '#120b18', navActive: '#24172e', navInk: '#c3b2cf' } },
];

/** Fonds proposés pour la démo, dessinés en CSS : l'admin peut aussi importer sa propre image. */
export const BACKGROUNDS: { id: string; label: string; css: string }[] = [
  { id: 'aucun', label: 'Aucun', css: '' },
  { id: 'aube', label: 'Aube', css: 'radial-gradient(120% 140% at 0% 0%, #f6d8b8 0%, transparent 55%), radial-gradient(90% 120% at 100% 100%, #9fd3cf 0%, transparent 60%), linear-gradient(120deg, #fbe9d6, #d6eeeb)' },
  { id: 'horizon', label: 'Horizon', css: 'linear-gradient(180deg, rgba(255,255,255,0) 55%, rgba(255,255,255,.35) 100%), radial-gradient(60% 90% at 78% 110%, #ffd27a 0%, transparent 60%), linear-gradient(180deg, #7fb2e5 0%, #c9def2 70%, #f3e3c3 100%)' },
  { id: 'vagues', label: 'Vagues', css: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='600' height='160' viewBox='0 0 600 160'%3E%3Cpath d='M0 90 C150 40 250 140 400 90 S550 40 600 70 V160 H0Z' fill='%23ffffff' fill-opacity='.28'/%3E%3Cpath d='M0 120 C120 80 260 160 420 115 S560 90 600 110 V160 H0Z' fill='%23ffffff' fill-opacity='.35'/%3E%3C/svg%3E") bottom/100% 70% no-repeat, linear-gradient(135deg, var(--accent) 0%, #4a9fd8 100%)` },
  { id: 'atelier', label: 'Atelier', css: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48'%3E%3Ccircle cx='24' cy='24' r='2' fill='%23ffffff' fill-opacity='.35'/%3E%3C/svg%3E"), linear-gradient(120deg, var(--nav) 0%, var(--accent) 100%)` },
];

export type EntityBrand = { palette: string; bg: string; img?: string };
export const ENTITIES = ['Orféo SAS', 'Orféo UK Ltd'] as const;
export const DEFAULT_BRAND: Record<string, EntityBrand> = { 'Orféo SAS': { palette: 'sarcelle', bg: 'aucun' }, 'Orféo UK Ltd': { palette: 'ocean', bg: 'horizon' } };

/** Entité de la personne connectée : Londres relève de la filiale britannique. */
export function entityOf(s: State): string {
  const id = ROLE_PERSON[s.role];
  const p = orgPeople(s).find(x => x.id === id);
  if (id === 'journeh' && s.journey.done.rehired) return 'Orféo UK Ltd';
  return p?.location === 'Londres' ? 'Orféo UK Ltd' : 'Orféo SAS';
}

export const brandOf = (s: State, entity = entityOf(s)): EntityBrand => s.config.brand?.[entity] ?? DEFAULT_BRAND[entity] ?? DEFAULT_BRAND['Orféo SAS'];
export const paletteById = (id: string) => PALETTES.find(p => p.id === id) ?? PALETTES[0];

/** CSS du fond : image importée, ou fond prédéfini. Vide si aucun. */
export function bgCss(b: EntityBrand): string {
  if (b.img) return `url("${b.img}") center/cover no-repeat`;
  return BACKGROUNDS.find(x => x.id === b.bg)?.css ?? '';
}

const vars = (t: Tone) => `--accent:${t.accent};--accent-soft:${t.soft};--nav:${t.nav};--nav-active:${t.navActive};--nav-ink:${t.navInk};`;

/** Applique la palette en surchargeant les variables CSS, en clair comme en sombre. */
export function applyBrand(p: Palette) {
  let el = document.getElementById('vela-brand') as HTMLStyleElement | null;
  if (!el) { el = document.createElement('style'); el.id = 'vela-brand'; document.head.appendChild(el); }
  el.textContent = `:root{${vars(p.light)}}@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){${vars(p.dark)}}}:root[data-theme="dark"]{${vars(p.dark)}}`;
}
