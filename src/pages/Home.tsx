import React from 'react';
import { useStore, ROLE_PERSON, needsCeo } from '../store';
import { PEOPLE, personById, COMPANY } from '../data';
import { Avatar, PosStatus, ApprovalSteps, Empty } from '../ui';
import { fmtDate, addDays, diffDays, nextBusinessDay } from '../util';

const POSTS = [
  { who: 'sonia', when: 'il y a 2 h', text: 'Les nouveaux espaces du 3e étage à Lyon sont prêts. Merci à tous pour votre patience pendant les travaux !', img: 'linear-gradient(135deg,#3a7d74,#c9b48a)', cap: 'Lyon, 3e étage', likes: 34, comments: 6 },
  { who: 'julien', when: 'hier', text: 'Signature de Transalp Logistique, notre plus gros contrat en Italie. Bravo à toute l’équipe Sales et au Customer Success.', img: 'linear-gradient(135deg,#1d3b58,#3f8fb0)', cap: '+ 1,2 M€ d’ARR', likes: 81, comments: 19 },
  { who: 'lea', when: 'lundi', text: 'Retour du hackathon produit : 9 équipes, 3 prototypes qui partent dans la roadmap du premier trimestre.', img: '', cap: '', likes: 27, comments: 4 },
];

export function Feed() {
  return (
    <div className="stack">
      <div className="card row" style={{ gap: 12 }}>
        <Avatar name="Moi" hue={180} />
        <div className="input" style={{ flex: 1, color: 'var(--ink-3)', cursor: 'text' }}>Partager une nouvelle avec l’entreprise…</div>
        <button className="btn sm">Photo</button>
      </div>
      {POSTS.map((p, i) => {
        const a = personById(p.who)!;
        return (
          <article key={i} className="card post">
            <div className="row"><Avatar name={a.name} hue={a.hue} /><div><b>{a.name}</b><div className="faint">{a.title} · {p.when}</div></div></div>
            <p>{p.text}</p>
            {p.img && <div className="post-img" style={{ background: p.img }}>{p.cap}</div>}
            <div className="row faint" style={{ gap: 16 }}><span>♡ {p.likes}</span><span>💬 {p.comments}</span></div>
          </article>
        );
      })}
    </div>
  );
}

export function Celebrations({ today, managerId }: { today: string; managerId?: string }) {
  const team = PEOPLE.filter(p => !managerId || p.managerId === managerId);
  const items: { name: string; hue: number; what: string; date: string }[] = [];
  for (const p of team) {
    for (let k = 0; k <= 14; k++) {
      const d = addDays(today, k);
      if (p.birth && d.slice(5) === p.birth) items.push({ name: p.name, hue: p.hue, what: 'Anniversaire', date: d });
      if (p.hireDate && d.slice(5) === p.hireDate.slice(5) && d.slice(0, 4) !== p.hireDate.slice(0, 4)) items.push({ name: p.name, hue: p.hue, what: `${Number(d.slice(0, 4)) - Number(p.hireDate.slice(0, 4))} an(s) chez ${COMPANY.name}`, date: d });
    }
  }
  items.sort((a, b) => a.date.localeCompare(b.date));
  return (
    <div className="card">
      <div className="card-h"><h3>Anniversaires à venir</h3><span className="faint">14 jours</span></div>
      {items.length === 0 && <p className="faint">Aucun dans les 14 prochains jours.</p>}
      <div className="col">
        {items.map((it, i) => {
          const dd = diffDays(it.date, today);
          return (
            <div key={i} className="row" style={{ justifyContent: 'space-between' }}>
              <div className="row"><Avatar name={it.name} hue={it.hue} size="sm" /><div><b>{it.name}</b><div className="faint">{it.what}</div></div></div>
              <span className={'pill ' + (dd <= 1 ? 'warn' : '')}>{dd === 0 ? "Aujourd'hui" : dd === 1 ? 'Demain' : fmtDate(it.date, { short: true, year: false })}</span>
            </div>
          );
        })}
      </div>
      {managerId && <p className="faint" style={{ marginTop: 10 }}>Tu reçois une notification 1 jour ouvré avant. Désactivable dans tes préférences.</p>}
    </div>
  );
}

export function Home() {
  const { s, act } = useStore();
  const me = personById(ROLE_PERSON[s.role]);
  const myNotifs = s.notifs.filter(n => n.role === s.role).slice().reverse();
  const approvalStatus = s.role === 'drh' ? 'validation_drh' : s.role === 'ceo' ? 'validation_ceo' : null;
  const toApprove = approvalStatus ? s.positions.filter(p => p.status === approvalStatus) : [];
  const groups = Object.values(toApprove.reduce((acc, p) => { (acc[p.title + p.createdAt] ||= []).push(p); return acc; }, {} as Record<string, typeof toApprove>));
  const inProcess = s.candidates.filter(c => c.stage === 'entretien').length;
  const openPos = s.positions.filter(p => p.status === 'approuvee').length;

  return (
    <>
      <div className="page-h">
        <div><div className="eyebrow">{fmtDate(s.today, { day: true })}</div><h1>Bonjour {me?.name.split(' ')[0]}</h1></div>
        {(s.role === 'rh' || s.role === 'drh') && (
          <div className="row">
            <span className="pill">Effectif {COMPANY.headcount}</span>
            <span className="pill info">{openPos} position{openPos > 1 ? 's' : ''} à pourvoir</span>
            <span className="pill accent">{inProcess} candidat{inProcess > 1 ? 's' : ''} en entretien</span>
          </div>
        )}
      </div>
      <div className="grid-side">
        <div className="stack">
          {approvalStatus && (
            <div className="card">
              <div className="card-h"><h3>Validations en attente</h3><span className="pill warn">{toApprove.length}</span></div>
              {groups.length === 0 && <p className="faint">Rien à valider pour le moment.</p>}
              {groups.map(g => {
                const p = g[0]; const m = personById(p.managerId)!;
                return (
                  <div key={p.id} className="col" style={{ padding: '10px 0', borderTop: '1px solid var(--line)' }}>
                    <div className="row" style={{ justifyContent: 'space-between' }}>
                      <div><b>{g.length > 1 ? `${g.length} positions · ` : ''}{p.title}</b><div className="faint">{p.dept} · {p.grade} · {p.location} · rattachement {m.name} · demandé par Camille Laurent</div></div>
                      <PosStatus s={p.status} />
                    </div>
                    <ApprovalSteps p={p} ceo={needsCeo(p.grade, s.config)} />
                    <div className="row">
                      <button className="btn primary sm" onClick={() => act.decide(g.map(x => x.id), 'ok')}>Valider {g.length > 1 ? `les ${g.length}` : ''}</button>
                      <button className="btn sm danger" onClick={() => act.decide(g.map(x => x.id), 'ko', 'Budget non prévu')}>Refuser</button>
                      <button className="btn ghost sm" onClick={() => act.go('positions', p.id)}>Voir le détail</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div className="card">
            <div className="card-h"><h3>Pour toi</h3><span className="faint">{myNotifs.length} notification{myNotifs.length > 1 ? 's' : ''}</span></div>
            {myNotifs.length === 0 ? <Empty>Tout est à jour.</Empty> : (
              <div className="col">
                {myNotifs.slice(0, 6).map(n => (
                  <button key={n.id} className="row" onClick={() => n.page && act.go(n.page)} style={{ background: 'none', border: 0, textAlign: 'left', cursor: 'pointer', padding: 0, justifyContent: 'space-between' }}>
                    <span className="row" style={{ gap: 8 }}><span style={{ color: 'var(--accent)' }}>●</span>{n.text}</span><span className="faint">{fmtDate(n.date, { short: true, year: false })}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <Feed />
        </div>
        <div className="stack">
          <Celebrations today={s.today} managerId={s.role === 'manager' ? 'marc' : undefined} />
          {s.role === 'rh' && (
            <div className="card">
              <h3 style={{ marginBottom: 10 }}>Essaie à la voix</h3>
              <div className="col faint">
                <span>« Crée deux positions de chef de produit dans l’équipe de Marc »</span>
                <span>« Passe Journeh en entretien »</span>
                <span>« Refuse poliment tous les autres candidats »</span>
                <span>« Où en est l’arrivée de Journeh ? »</span>
              </div>
            </div>
          )}
          <div className="card">
            <h3 style={{ marginBottom: 10 }}>Prochains jours fériés</h3>
            <div className="col faint"><span>25 décembre, Noël</span><span>1er janvier, Jour de l’an</span><span>26 décembre, Boxing Day (Londres)</span></div>
          </div>
        </div>
      </div>
    </>
  );
}
export { nextBusinessDay };
