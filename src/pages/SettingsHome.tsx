// Administration > Général > Page d'accueil : liens utiles (applications de l'entreprise) et anniversaires affichés par rôle.
import React, { useState } from 'react';
import { useStore } from '../store';
import { LANG } from '../i18n';
import { BDAY_GROUPS, BdayGroup, colorFor } from '../homeConfig';
import { askVela } from '../askVela';

const EN = () => LANG === 'en';
const L = (fr: string, en: string) => (EN() ? en : fr);
const okUrl = (u: string) => /^https?:\/\/[^\s.]+\.[^\s]+$/i.test(u.trim());

export function HomeSettings() {
  const { s, act } = useStore();
  const c = s.config.home;
  const [label, setLabel] = useState(''); const [url, setUrl] = useState('');
  const add = () => {
    const l = label.trim(); const u = url.trim();
    if (!l || !okUrl(u)) { act.toast(L('Indique un nom et une adresse qui commence par https://', 'Enter a name and an address starting with https://')); return; }
    act.setHome({ links: [...c.links, { id: `l${Date.now()}`, label: l, url: u, color: colorFor(c.links.length) }] });
    act.toast(L(`Lien « ${l} » ajouté à la page d’accueil`, `“${l}” link added to the home page`)); setLabel(''); setUrl('');
  };
  const edit = (id: string, patch: { label?: string; url?: string }) => act.setHome({ links: c.links.map(x => (x.id === id ? { ...x, ...patch } : x)) });
  const move = (i: number, d: number) => { const n = [...c.links]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; act.setHome({ links: n }); };
  const del = (id: string) => { const x = c.links.find(y => y.id === id); act.setHome({ links: c.links.filter(y => y.id !== id) }); if (x) act.toast(L(`Lien « ${x.label} » retiré`, `“${x.label}” link removed`)); };
  const tog = (kind: 'perso' | 'pro', g: BdayGroup, v: boolean) => act.setHome({ [kind]: { ...c[kind], [g]: v } } as never);
  return (
    <div className="col" data-testid="adm-home">
      <div className="card col">
        <div className="card-h"><div><h3>{L('Liens utiles', 'Useful links')}</h3><p className="faint" style={{ margin: 0 }}>{L('Les applications de l’entreprise affichées dans le bloc « Liens utiles » de l’accueil, pour tout le monde. Les raccourcis personnels (profil, absences, bulletins) restent toujours là.', 'Company apps shown in the “Useful links” block of the home page, for everyone. Personal shortcuts (profile, time off, payslips) always stay.')}</p></div></div>
        <div className="col hl-list">
          {c.links.map((x, i) => (
            <div key={x.id} className="hl-row" data-link={x.label}>
              <span className="hl-ic" style={{ background: x.color }} aria-hidden="true">{x.label[0]?.toUpperCase()}</span>
              <input className="input" value={x.label} aria-label={L('Nom du lien', 'Link name')} onChange={e => edit(x.id, { label: e.target.value })} />
              <input className="input hl-url" value={x.url} aria-label={L('Adresse', 'Address')} onChange={e => edit(x.id, { url: e.target.value })} />
              <span className="row hl-act">
                <button className="btn sm ghost" onClick={() => move(i, -1)} disabled={i === 0} aria-label={L('Monter', 'Move up')}>↑</button>
                <button className="btn sm ghost" onClick={() => move(i, 1)} disabled={i === c.links.length - 1} aria-label={L('Descendre', 'Move down')}>↓</button>
                <button className="btn sm ghost" onClick={() => del(x.id)} aria-label={L(`Retirer ${x.label}`, `Remove ${x.label}`)}>✕</button>
              </span>
            </div>
          ))}
          {!c.links.length && <p className="faint">{L('Aucun lien : le bloc n’affiche que les raccourcis personnels.', 'No links: the block only shows personal shortcuts.')}</p>}
        </div>
        <div className="hl-row hl-add">
          <input className="input" placeholder={L('Nom, par exemple Payfit', 'Name, for example Payfit')} value={label} onChange={e => setLabel(e.target.value)} data-testid="hl-label" />
          <input className="input hl-url" placeholder="https://" value={url} onChange={e => setUrl(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') add(); }} data-testid="hl-url" />
          <button className="btn primary sm" onClick={add} data-testid="hl-add">{L('Ajouter', 'Add')}</button>
        </div>
      </div>

      <div className="card col">
        <div className="card-h"><div><h3>{L('Anniversaires sur l’accueil', 'Birthdays on the home page')}</h3><p className="faint" style={{ margin: 0 }}>{L('Choisis qui voit les anniversaires de naissance et d’entreprise de ses collègues. Une date de naissance est une donnée personnelle : beaucoup d’entreprises ne l’affichent qu’aux managers, ou pas du tout.', 'Choose who sees colleagues’ birthdays and work anniversaries. A date of birth is personal data: many companies only show it to managers, or not at all.')}</p></div></div>
        <div className="scroll-x">
          <table className="t resp" data-testid="hl-bday">
            <thead><tr><th>{L('Rôle', 'Role')}</th><th>{L('Anniversaire de naissance', 'Birthday')}</th><th>{L('Anniversaire d’entreprise', 'Work anniversary')}</th></tr></thead>
            <tbody>
              {BDAY_GROUPS.map(([g, fr, en]) => (
                <tr key={g} data-g={g}>
                  <td className="lead">{L(fr, en)}</td>
                  <td data-label={L('Naissance', 'Birthday')}><label className="check"><input type="checkbox" data-k="perso" checked={c.perso[g]} onChange={e => tog('perso', g, e.target.checked)} /><span>{c.perso[g] ? L('Affiché', 'Shown') : L('Masqué', 'Hidden')}</span></label></td>
                  <td data-label={L('Entreprise', 'Work')}><label className="check"><input type="checkbox" data-k="pro" checked={c.pro[g]} onChange={e => tog('pro', g, e.target.checked)} /><span>{c.pro[g] ? L('Affiché', 'Shown') : L('Masqué', 'Hidden')}</span></label></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="faint" style={{ margin: 0 }}>{L('Quand les deux sont masqués pour un rôle, le bloc Anniversaires disparaît de son accueil.', 'When both are hidden for a role, the Birthdays block disappears from their home page.')}</p>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {[L('Masque les anniversaires de naissance pour les collaborateurs', 'Hide birthdays for employees'), L('Ajoute le lien Payfit https://payfit.com', 'Add the Payfit link https://payfit.com')].map(q => <button key={q} className="chip" onClick={() => askVela(q)}>{q}</button>)}
        </div>
      </div>
    </div>
  );
}
