// Administration > Général > Idées et support : activation de la boîte à idées, rôles autorisés, votes par mois, signalement des bugs.
import React from 'react';
import { useStore } from '../store';
import { LANG } from '../i18n';
import { askVela } from '../askVela';
import { IDEA_ROLES } from '../ideas';

const EN = () => LANG === 'en';
const L = (fr: string, en: string) => (EN() ? en : fr);

export function IdeasSettings() {
  const { s, act } = useStore();
  const c = s.config.ideas;
  return (
    <div className="col" data-testid="adm-ideas">
      <div className="card col">
        <div className="card-h"><div><h3>{L('Boîte à idées', 'Idea box')}</h3><p className="faint" style={{ margin: 0 }}>{L('Les rôles autorisés consultent les idées de tous les clients d’Orla, votent, proposent des idées et voient la roadmap et les nouveautés. Les idées sont publiées sans le nom de la personne ni celui d’Orféo.', 'Allowed roles see ideas from every Orla customer, vote, suggest ideas and see the roadmap and what’s new. Ideas are published without the person’s name or Orféo’s.')}</p></div></div>
        <label className="check"><input type="checkbox" checked={c.on} onChange={e => act.setIdeasCfg({ on: e.target.checked })} data-testid="ideas-on" /><span><b>{L('Activer la boîte à idées', 'Turn on the idea box')}</b><small className="faint" style={{ display: 'block' }}>{L('Désactivée, Orla répond toujours aux questions et transmet les bugs.', 'When off, Orla still answers questions and passes on bugs.')}</small></span></label>
        <div className="scroll-x"><table className="t resp" data-testid="ideas-roles">
          <thead><tr><th>{L('Rôle', 'Role')}</th><th>{L('Accès et votes', 'Access and votes')}</th></tr></thead>
          <tbody>{IDEA_ROLES.map(([r, fr, en]) => (
            <tr key={r} data-r={r}><td className="lead">{L(fr, en)}</td>
              <td><label className="check"><input type="checkbox" disabled={!c.on} checked={c.on && c.roles.includes(r)} onChange={e => act.setIdeasCfg({ roles: e.target.checked ? [...c.roles, r] : c.roles.filter(x => x !== r) })} /><span>{c.roles.includes(r) ? L('Autorisé', 'Allowed') : L('Non, ses idées passent par l’Admin HRIS', 'No, their ideas go through the HRIS admin')}</span></label></td></tr>
          ))}</tbody>
        </table></div>
        <div className="row" style={{ gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <span>{L('Votes par personne et par mois', 'Votes per person per month')}</span>
          <select className="input" style={{ width: 90 }} value={c.votes} onChange={e => act.setIdeasCfg({ votes: Number(e.target.value) })} aria-label={L('Votes par mois', 'Votes per month')}>{[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}</select>
          <small className="faint">{L('Peu de votes obligent à choisir : le signal est plus net pour l’équipe produit.', 'Few votes force a choice: the signal is clearer for the product team.')}</small>
        </div>
      </div>
      <div className="card col">
        <div className="card-h"><div><h3>{L('Questions et bugs', 'Questions and bugs')}</h3><p className="faint" style={{ margin: 0 }}>{L('Tout le monde peut parler à Orla. Une question reçoit une réponse de l’aide, un bug devient un ticket pour l’équipe produit avec le contexte technique, jamais de donnée salarié.', 'Everyone can talk to Orla. A question gets an answer from the help centre, a bug becomes a ticket for the product team with technical context, never employee data.')}</p></div></div>
        <label className="check"><input type="checkbox" checked={c.bugs} onChange={e => act.setIdeasCfg({ bugs: e.target.checked })} data-testid="ideas-bugs" /><span><b>{L('Signaler un bug depuis Orla, pour tous les rôles', 'Report a bug from Orla, for every role')}</b><small className="faint" style={{ display: 'block' }}>{L('La personne est prévenue dans la cloche quand le bug est corrigé.', 'The person is notified in the bell when the bug is fixed.')}</small></span></label>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {[L('Ouvre la boîte à idées aux managers', 'Open the idea box to managers'), L('Montre la roadmap d’Orla', 'Show the Orla roadmap')].map(q => <button key={q} className="chip" onClick={() => askVela(q)}>{q}</button>)}
        </div>
      </div>
    </div>
  );
}
