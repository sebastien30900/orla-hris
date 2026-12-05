// Administration > Intégrations : API ouverte. Toutes les données d'Orla sont exportables par une API REST documentée,
// avec des clés à droits limités, des webhooks et un export complet. Pas d'enfermement chez l'éditeur.
import React, { useState } from 'react';
import { useStore } from '../store';
import { LANG } from '../i18n';
import { API_DOMAINS, newLast4 } from '../apiConfig';
import { fmtDate } from '../util';
import { askVela } from '../askVela';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);

export function ApiOpen() {
  const { s, act } = useStore();
  const c = s.config.api;
  const [name, setName] = useState(''); const [scope, setScope] = useState<'lecture' | 'ecriture'>('lecture');
  const create = () => {
    const n = name.trim() || L('Nouvelle clé', 'New key');
    act.setApi({ keys: [...c.keys, { id: `k${Date.now()}`, name: n, scope, created: s.today, last4: newLast4(c.keys.length + n.length) }] });
    act.toast(L(`Clé « ${n} » créée. Elle n’est affichée qu’une fois : copie-la maintenant.`, `“${n}” key created. It is shown only once: copy it now.`)); setName('');
  };
  return (
    <div className="card col" data-testid="api-open">
      <div className="card-h"><div><h3>{L('API ouverte et export des données', 'Open API and data export')}</h3><p className="faint" style={{ margin: 0 }}>{L('Toutes les données stockées dans Orla sont lisibles par une API REST documentée, avec les mêmes droits qu’à l’écran. Vos données restent les vôtres : export complet à tout moment, sans frais.', 'Every piece of data stored in Orla can be read through a documented REST API, with the same rights as on screen. Your data stays yours: full export at any time, at no cost.')}</p></div>
        <span className="row" style={{ gap: 6 }}><button className="btn sm" onClick={() => act.toast(L('Documentation ouverte : developers.orla.app (OpenAPI 3.1)', 'Docs opened: developers.orla.app (OpenAPI 3.1)'))}>{L('Documentation', 'Docs')}</button><button className="btn sm primary" data-testid="api-export" onClick={() => act.toast(L('Export complet lancé : un fichier par domaine (CSV et Parquet), prêt dans 5 minutes. Lien envoyé par mail.', 'Full export started: one file per domain (CSV and Parquet), ready in 5 minutes. Link sent by email.'))}>{L('Exporter toutes les données', 'Export all data')}</button></span></div>
      <div className="scroll-x"><table className="t resp" data-testid="api-domains">
        <thead><tr><th>{L('Domaine', 'Domain')}</th><th>Endpoint</th><th>{L('Contenu', 'Content')}</th></tr></thead>
        <tbody>{API_DOMAINS.map(([ep, fr, en, what, whatEn]) => <tr key={ep}><td className="lead">{L(fr, en)}</td><td data-label="Endpoint"><code>{ep}</code></td><td data-label={L('Contenu', 'Content')}>{L(what, whatEn)}</td></tr>)}</tbody>
      </table></div>
      <h4 style={{ margin: '6px 0 0' }}>{L('Clés d’API', 'API keys')}</h4>
      <div className="col" style={{ gap: 6 }}>
        {c.keys.map(k => (
          <div key={k.id} className="row api-key" data-key={k.name} style={{ justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <span><b>{k.name}</b> <span className={'pill ' + (k.scope === 'lecture' ? 'info' : 'warn')}>{k.scope === 'lecture' ? L('Lecture seule', 'Read only') : L('Lecture et écriture', 'Read and write')}</span><br /><small className="faint">{`orla_live_••••${k.last4} · ${L('créée le', 'created on')} ${fmtDate(k.created)}`}</small></span>
            <button className="btn sm ghost" onClick={() => { act.setApi({ keys: c.keys.filter(x => x.id !== k.id) }); act.toast(L(`Clé « ${k.name} » révoquée`, `“${k.name}” key revoked`)); }}>{L('Révoquer', 'Revoke')}</button>
          </div>
        ))}
      </div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <input className="input" style={{ flex: '1 1 200px' }} placeholder={L('Nom de la clé, par exemple Power BI', 'Key name, for example Power BI')} value={name} onChange={e => setName(e.target.value)} data-testid="api-name" />
        <select className="input" style={{ width: 'auto' }} value={scope} onChange={e => setScope(e.target.value as 'lecture' | 'ecriture')} aria-label={L('Droits', 'Rights')}><option value="lecture">{L('Lecture seule', 'Read only')}</option><option value="ecriture">{L('Lecture et écriture', 'Read and write')}</option></select>
        <button className="btn sm primary" onClick={create} data-testid="api-create">{L('Créer une clé', 'Create a key')}</button>
      </div>
      <label className="check"><input type="checkbox" checked={c.webhooks} onChange={e => act.setApi({ webhooks: e.target.checked })} /><span>{L('Webhooks : prévenir vos outils à chaque changement (arrivée, départ, mobilité, salaire)', 'Webhooks: notify your tools on every change (hire, leave, move, salary)')}</span></label>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        {[L('Crée une clé API en lecture seule pour Power BI', 'Create a read-only API key for Power BI'), L('Exporte toutes les données', 'Export all data')].map(q => <button key={q} className="chip" onClick={() => askVela(q)}>{q}</button>)}
      </div>
    </div>
  );
}
