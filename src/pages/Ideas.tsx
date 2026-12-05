// Boîte à idées des clients d'Orla : idées et votes (3 par mois), roadmap publiée par l'équipe produit,
// nouveautés semaine par semaine, et suivi des bugs et idées d'Orféo. On propose une idée ou on signale un bug en le disant à Orla.
import React, { useEffect, useState } from 'react';
import { useStore } from '../store';
import { LANG } from '../i18n';
import { t as tx } from '../i18n';
import { askVela } from '../askVela';
import { fmtDate } from '../util';
import { byId } from '../team';
import { whoOf } from '../supportVoice';
import { STATUS_L, TSTATUS_L, SEV_L, MODULE_L, L2, votesOf, usedVotes, hasVoted, canIdeas, nextMonthFirst, Idea, IdeaStatus, RoadCol } from '../ideas';
import '../ideas.css';

const EN = () => LANG === 'en';
const L = (fr: string, en: string) => (EN() ? en : fr);
const mod = (m: string) => (EN() ? MODULE_L[m] ?? m : m);
const D = (iso: string) => (LANG === 'en' ? tx(fmtDate(iso, { day: true })) : fmtDate(iso, { day: true }).replace(/(^|\s)1 (?=\S+ \d{4})/, '$11er '));
const STATUS_TONE: Record<IdeaStatus, string> = { etude: '', prevue: 'info', en_cours: 'warn', livree: 'good', pas_maintenant: '' };
type Tab = 'idees' | 'roadmap' | 'nouveautes' | 'suivi';

export function VoteBox({ idea, compact }: { idea: Idea; compact?: boolean }) {
  const { s, act } = useStore();
  const me = whoOf(s.role);
  const voted = hasVoted(s.ideaVotes, me, idea.id);
  const thisMonth = s.ideaVotes.some(v => v.who === me && v.idea === idea.id && v.month === s.today.slice(0, 7));
  const n = votesOf(idea, s.ideaVotes);
  const closed = idea.status === 'livree' || idea.status === 'pas_maintenant';
  const click = () => {
    if (voted) { if (thisMonth) { act.unvoteIdea(idea.id, me); act.toast(L('Vote retiré, il t’est rendu', 'Vote removed and given back to you')); } else act.toast(L('Ce vote date d’un mois précédent, il reste acquis', 'This vote is from a previous month, it stays')); return; }
    if (!act.voteIdea(idea.id, me)) act.toast(L(`Tu as utilisé tes ${s.config.ideas.votes} votes du mois. Retire un vote pour le donner à cette idée.`, `You’ve used your ${s.config.ideas.votes} votes this month. Remove one to give it to this idea.`));
  };
  return (
    <button className={'vote' + (voted ? ' on' : '') + (compact ? ' sm' : '')} onClick={click} disabled={closed && !voted} aria-pressed={voted} aria-label={voted ? L(`Retirer mon vote, ${n} votes`, `Remove my vote, ${n} votes`) : L(`Voter, ${n} votes`, `Vote, ${n} votes`)} data-testid={`vote-${idea.id}`}>
      <span aria-hidden="true">▲</span><b className="num">{n}</b>
    </button>
  );
}

function VotesLeft() {
  const { s } = useStore();
  const me = whoOf(s.role);
  const max = s.config.ideas.votes;
  const used = usedVotes(s.ideaVotes, me, s.today);
  return (
    <div className="votes-left" data-testid="votes-left">
      <span className="vl-dots" aria-hidden="true">{Array.from({ length: max }, (_, i) => <i key={i} className={i < max - used ? 'on' : ''} />)}</span>
      <span><b>{L(`${max - used} vote${max - used > 1 ? 's' : ''} sur ${max}`, `${max - used} of ${max} votes`)}</b><small className="faint">{L(`ce mois-ci, renouvelés le ${D(nextMonthFirst(s.today))}`, `this month, renewed on ${D(nextMonthFirst(s.today))}`)}</small></span>
    </div>
  );
}

function SayIt() {
  const [v, setV] = useState('');
  const go = () => { if (!v.trim()) return; askVela(v.trim()); setV(''); };
  return (
    <div className="say-it">
      <span className="say-orb" aria-hidden="true">◉</span>
      <input className="input" value={v} onChange={e => setV(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') go(); }} placeholder={L('Une idée, un bug, une question ? Dis-le à Orla, elle s’occupe du reste', 'An idea, a bug, a question? Tell Orla, she does the rest')} data-testid="ideas-say" aria-label={L('Parler à Orla', 'Talk to Orla')} />
    </div>
  );
}

function IdeaCard({ i, hl }: { i: Idea; hl?: boolean }) {
  const { s } = useStore();
  const en = EN();
  const me = whoOf(s.role);
  const ref = React.useRef<HTMLDivElement>(null);
  useEffect(() => { if (hl) ref.current?.scrollIntoView?.({ block: 'center', behavior: 'smooth' }); }, [hl]);
  const author = i.mine ? (i.by === me ? L('Proposée par toi', 'Suggested by you') : L('Proposée par Orféo', 'Suggested by Orféo')) : L(`Demandée par ${i.companies} entreprise${i.companies > 1 ? 's' : ''}`, `Requested by ${i.companies} compan${i.companies > 1 ? 'ies' : 'y'}`);
  return (
    <div ref={ref} className={'idea' + (hl ? ' hl' : '')} data-idea={i.id}>
      <VoteBox idea={i} />
      <div className="idea-b">
        <div className="idea-t"><b>{L2(i.title, en)}</b><span className={'pill ' + STATUS_TONE[i.status]}>{L2(STATUS_L[i.status], en)}</span></div>
        <p className="muted">{L2(i.desc, en)}</p>
        <div className="idea-m faint"><span>{mod(i.module)}</span><span>{author}</span>{!!i.merged && <span>{L(`${i.merged} idées similaires regroupées`, `${i.merged} similar ideas merged`)}</span>}{hasVoted(s.ideaVotes, me, i.id) && <span className="idea-mine">{L('Ton vote', 'Your vote')}</span>}</div>
        {i.reply && <div className="idea-r"><span className="idea-r-h">{L('Équipe produit Orla', 'Orla product team')}</span>{L2(i.reply, en)}</div>}
      </div>
    </div>
  );
}

function IdeasList({ hl, initial }: { hl?: string; initial?: 'mine' }) {
  const { s } = useStore();
  const en = EN();
  const me = whoOf(s.role);
  const [sort, setSort] = useState<'top' | 'new'>('top');
  const [st, setSt] = useState<'all' | IdeaStatus | 'mine'>(initial === 'mine' ? 'mine' : 'all');
  const list = s.ideas
    .filter(i => st === 'all' ? i.status !== 'livree' : st === 'mine' ? hasVoted(s.ideaVotes, me, i.id) || i.by === me : i.status === st)
    .sort((a, b) => sort === 'top' ? votesOf(b, s.ideaVotes) - votesOf(a, s.ideaVotes) : b.created.localeCompare(a.created));
  const F: ['all' | IdeaStatus | 'mine', string, string][] = [['all', 'Ouvertes', 'Open'], ['etude', 'À l’étude', 'Under review'], ['prevue', 'Prévues', 'Planned'], ['en_cours', 'En cours', 'In progress'], ['livree', 'Livrées', 'Shipped'], ['mine', 'Mes votes et idées', 'My votes and ideas']];
  return (
    <>
      <div className="ideas-bar">
        <div className="chips" role="group" aria-label={L('Filtrer', 'Filter')}>{F.map(([k, fr, e]) => <button key={k} className={'chip' + (st === k ? ' on' : '')} onClick={() => setSt(k)} data-f={k}>{en ? e : fr}</button>)}</div>
        <div className="seg" role="group" aria-label={L('Trier', 'Sort')}><button className={sort === 'top' ? 'on' : ''} onClick={() => setSort('top')}>{L('Les plus votées', 'Most voted')}</button><button className={sort === 'new' ? 'on' : ''} onClick={() => setSort('new')}>{L('Récentes', 'Newest')}</button></div>
      </div>
      <div className="col idea-list" data-testid="idea-list">
        {list.map(i => <IdeaCard key={i.id} i={i} hl={hl === i.id} />)}
        {!list.length && <p className="faint">{st === 'mine' ? L('Aucun vote pour l’instant. Garde tes 3 votes pour ce qui compte vraiment.', 'No votes yet. Keep your 3 votes for what really matters.') : L('Aucune idée ici.', 'No ideas here.')}</p>}
      </div>
    </>
  );
}

const COLS: [RoadCol, string, string, string, string][] = [
  ['now', 'En cours', 'Now', 'En développement, mise en production sous quelques semaines', 'In development, live within weeks'],
  ['next', 'Prochainement', 'Next', 'Prévu dans les prochains mois', 'Planned for the coming months'],
  ['later', 'Plus tard', 'Later', 'Dans nos plans, date à préciser', 'In our plans, date to be set'],
];

function Roadmap() {
  const { s } = useStore();
  const en = EN();
  const items = s.roadmap.filter(r => r.published);
  return (
    <div className="road" data-testid="roadmap">
      {COLS.map(([c, fr, e, dfr, den]) => (
        <section key={c} className={'road-col ' + c}>
          <div className="road-h"><b>{en ? e : fr}</b><small className="faint">{en ? den : dfr}</small></div>
          {items.filter(r => r.col === c).map(r => { const idea = r.idea ? s.ideas.find(i => i.id === r.idea) : undefined; return (
            <div key={r.id} className="road-card" data-road={r.id}>
              <div className="row" style={{ justifyContent: 'space-between', gap: 6 }}><span className="pill">{mod(r.module)}</span><span className="faint road-when">{L2(r.when, en)}</span></div>
              <b>{L2(r.title, en)}</b>
              <p className="muted">{L2(r.desc, en)}</p>
              {idea && <div className="road-idea"><VoteBox idea={idea} compact /><span className="faint">{L(`Idée de clients, ${idea.companies} entreprises`, `Customer idea, ${idea.companies} companies`)}</span></div>}
            </div>
          ); })}
        </section>
      ))}
    </div>
  );
}

function Releases() {
  const { s } = useStore();
  const en = EN();
  const me = whoOf(s.role);
  return (
    <div className="rel" data-testid="releases">
      {s.releases.map(r => (
        <section key={r.id} className="rel-w">
          <div className="rel-h"><span className="rel-dot" aria-hidden="true" /><b>{L2(r.label, en)}</b><small className="faint">{D(r.date)}</small></div>
          <div className="rel-grid">
            {r.items.map((x, k) => (
              <div key={k} className="rel-card">
                <span className="rel-ico" aria-hidden="true">{x.ico}</span>
                <div className="col" style={{ gap: 4 }}>
                  <span className="faint rel-mod">{mod(x.module)}</span>
                  <b>{L2(x.title, en)}</b>
                  <p className="muted">{L2(x.text, en)}</p>
                  {x.idea && <span className="row" style={{ gap: 6, flexWrap: 'wrap' }}><span className="pill accent">{L(`Idée de clients, ${x.votes} votes`, `Customer idea, ${x.votes} votes`)}</span>{hasVoted(s.ideaVotes, me, x.idea) && <span className="pill good">{L('Tu avais voté', 'You voted for it')}</span>}</span>}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function Follow() {
  const { s } = useStore();
  const en = EN();
  const ours = s.tickets.filter(t => t.followers.length);
  const ideas = s.ideas.filter(i => i.mine);
  const names = (ws: string[]) => ws.map(w => w === 'journeh' ? 'Leïla' : byId(w)?.name.split(' ')[0] ?? w).join(', ');
  return (
    <div className="col" data-testid="ideas-follow">
      <section className="card col">
        <div className="card-h"><div><h3>{L('Bugs signalés par Orféo', 'Bugs reported by Orféo')}</h3><p className="faint" style={{ margin: 0 }}>{L('Chaque personne qui signale un bug à Orla est prévenue dans la cloche quand il est corrigé.', 'Everyone who reports a bug to Orla is notified in the bell when it’s fixed.')}</p></div></div>
        <div className="scroll-x"><table className="t resp">
          <thead><tr><th>{L('Ticket', 'Ticket')}</th><th>{L('Problème', 'Issue')}</th><th>{L('Gravité', 'Severity')}</th><th>{L('Statut', 'Status')}</th><th>{L('Signalé par', 'Reported by')}</th></tr></thead>
          <tbody>{ours.map(t => (
            <tr key={t.id} data-ticket={t.id}><td className="num">{t.id}</td><td className="lead">{L2(t.title, en)}<small className="faint" style={{ display: 'block' }}>{mod(t.module)}, {L(`${t.companies} client${t.companies > 1 ? 's' : ''} touché${t.companies > 1 ? 's' : ''}`, `${t.companies} customer${t.companies > 1 ? 's' : ''} affected`)}</small></td>
              <td><span className={'pill ' + (t.severity === 'bloquant' ? 'bad' : t.severity === 'genant' ? 'warn' : '')}>{L2(SEV_L[t.severity], en)}</span></td>
              <td><span className={'pill ' + (t.status === 'corrige' ? 'good' : t.status === 'prevu' ? 'info' : '')}>{L2(TSTATUS_L[t.status], en)}</span>{t.status === 'prevu' && t.fixDate && <small className="faint" style={{ display: 'block' }}>{D(t.fixDate)}</small>}</td>
              <td>{names(t.followers)}</td></tr>
          ))}</tbody>
        </table></div>
        {!ours.length && <p className="faint">{L('Aucun bug signalé.', 'No bugs reported.')}</p>}
      </section>
      <section className="card col">
        <div className="card-h"><h3>{L('Idées proposées par Orféo', 'Ideas suggested by Orféo')}</h3></div>
        <div className="col idea-list">{ideas.map(i => <IdeaCard key={i.id} i={i} />)}</div>
      </section>
    </div>
  );
}

export function IdeasPage() {
  const { s, act } = useStore();
  const arg = s.pageArg ?? '';
  const hl = arg.startsWith('idea:') ? arg.slice(5) : undefined;
  const [tab, setTab] = useState<Tab>(['roadmap', 'nouveautes', 'suivi'].includes(arg) ? arg as Tab : 'idees');
  useEffect(() => { if (['roadmap', 'nouveautes', 'suivi'].includes(arg)) setTab(arg as Tab); else if (hl || arg === 'mine') setTab('idees'); }, [arg]);
  if (!canIdeas(s.config.ideas, s.role)) return (
    <div className="card col" style={{ maxWidth: 560 }}>
      <h2>{L('Boîte à idées', 'Idea box')}</h2>
      <p className="muted">{s.config.ideas.on ? L('Chez Orféo, la boîte à idées est ouverte à certains rôles. Dis ton idée à Orla : elle la transmet à l’Admin HRIS.', 'At Orféo, the idea box is open to certain roles. Tell Orla your idea: she passes it to the HRIS admin.') : L('La boîte à idées n’est pas activée chez Orféo.', 'The idea box isn’t turned on at Orféo.')}</p>
      <button className="btn" onClick={() => act.go('accueil')}>{L('Retour à l’accueil', 'Back to home')}</button>
    </div>
  );
  const T: [Tab, string, string][] = [['idees', 'Idées', 'Ideas'], ['roadmap', 'Roadmap', 'Roadmap'], ['nouveautes', 'Nouveautés', 'What’s new'], ['suivi', 'Suivi d’Orféo', 'Orféo’s tracking']];
  return (
    <div className="ideas" data-testid="ideas-page">
      <div className="page-h"><div><div className="eyebrow">Orla</div><h1>{L('Boîte à idées', 'Idea box')}</h1><p className="muted">{L('Les idées de tous les clients d’Orla, la roadmap et les nouveautés. Trois votes par mois : garde-les pour ce qui compte vraiment.', 'Ideas from every Orla customer, the roadmap and what’s new. Three votes a month: keep them for what really matters.')}</p></div>
        <VotesLeft /></div>
      <SayIt />
      <div className="seg ideas-tabs" role="tablist" aria-label={L('Rubriques', 'Sections')}>{T.map(([k, fr, en]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)} data-tab={k}>{EN() ? en : fr}</button>)}</div>
      {tab === 'idees' && <IdeasList hl={hl} initial={arg === 'mine' ? 'mine' : undefined} />}
      {tab === 'roadmap' && <Roadmap />}
      {tab === 'nouveautes' && <Releases />}
      {tab === 'suivi' && <Follow />}
    </div>
  );
}
