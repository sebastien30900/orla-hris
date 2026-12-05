import { createPortal } from 'react-dom';
import React from 'react';
import { Position } from './data';
import { Mail } from './store';
import { fmtDate } from './util';
import { Face } from './faces';
import { ALL } from './team';

// Partout dans l'outil, la photo d'un salarié mène à son profil (clic intercepté dans App, voir ProfileLinks).
const PID = new Map(ALL.map(p => [p.name, p.id]));
export const Avatar = ({ name, hue, size, pid }: { name: string; hue: number; size?: 'sm' | 'md' | 'lg' | 'xl'; pid?: string | null }) => {
  const id = pid === null ? undefined : pid ?? PID.get(name);
  return <span className={'avatar photo ' + (size || '') + (id ? ' av-link' : '')} data-pid={id} title={id ? `Voir le profil de ${name}` : undefined} aria-hidden="true"><Face name={name} hue={hue} /></span>;
};

export const Stars = ({ n }: { n: number }) => (
  <span className="stars" aria-label={`${n} étoiles sur 5`}>
    {'★★★★★'.slice(0, n)}<span className="off">{'★★★★★'.slice(0, 5 - n)}</span>
  </span>
);

// Rendu dans #root : une fenêtre ouverte depuis la barre du haut (sticky, floue) y serait sinon confinée.
export const Modal = (props: { title: React.ReactNode; sub?: React.ReactNode; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }) => createPortal(<ModalBox {...props} />, document.getElementById('root') ?? document.body);
const ModalBox = ({ title, sub, onClose, children, footer, wide }: { title: React.ReactNode; sub?: React.ReactNode; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }) => {
  React.useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return (
  <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div className={'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true">
      <div className="modal-h">
        <div className="col" style={{ gap: 4 }}><h2>{title}</h2>{sub && <div className="faint">{sub}</div>}</div>
        <button className="btn ghost sm" onClick={onClose} aria-label="Fermer">✕</button>
      </div>
      <div className="modal-b">{children}</div>
      {footer && <div className="modal-f">{footer}</div>}
    </div>
  </div>
  );
};

export const Drawer = ({ title, sub, onClose, children, footer }: { title: React.ReactNode; sub?: React.ReactNode; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }) => (
  <>
    <div className="drawer-bg" onMouseDown={onClose} />
    <aside className="drawer" role="dialog" aria-modal="true">
      <div className="modal-h"><div className="col" style={{ gap: 4, minWidth: 0 }}>{title}{sub && <div className="faint">{sub}</div>}</div><button className="btn ghost sm" onClick={onClose} aria-label="Fermer">✕</button></div>
      <div className="modal-b" style={{ flex: 1 }}>{children}</div>
      {footer && <div className="modal-f">{footer}</div>}
    </aside>
  </>
);

const CV_RE = /(https:\/\/vela\.orfeo\.io\/cv\/[\w-]+)/g;
/** Mail affiché dans Orla : les liens de CV ouvrent la fiche du candidat, et on peut répondre quand c'est prévu. */
export const MailView = ({ m, onCta, onReply, replyDraft }: { m: Mail; onCta?: () => void; onReply?: (text: string) => void; replyDraft?: string }) => {
  const [rep, setRep] = React.useState<string | null>(null);
  return (
    <div className="mail">
      <div className="mail-h">
        <div className="row" style={{ justifyContent: 'space-between' }}><b>{m.subject}</b><span className="pill">{m.kind}</span></div>
        <span className="faint">À : {m.toLabel} &lt;{m.to}&gt; · {fmtDate(m.date, { day: true })}</span>
      </div>
      <div className="mail-b">{m.body.split(CV_RE).map((x, i) => i % 2 ? <a key={i} href={x} className="link" onClick={e => { e.preventDefault(); window.dispatchEvent(new CustomEvent('vela-cv', { detail: x.split('/').pop() })); }}>{x}</a> : <React.Fragment key={i}>{x}</React.Fragment>)}</div>
      {m.cta && <div className="mail-cta"><button className="btn primary sm" onClick={onCta} disabled={!onCta}>{m.cta}</button></div>}
      {onReply && (rep === null
        ? <div className="mail-cta"><button className="btn sm" onClick={() => setRep(replyDraft ?? '')}>↩ Répondre</button></div>
        : <div className="mail-reply col" style={{ gap: 6 }}>
            <textarea className="input" rows={4} value={rep} onChange={e => setRep(e.target.value)} aria-label="Ta réponse" />
            <div className="row" style={{ gap: 6 }}><button className="btn primary sm" disabled={!rep.trim()} onClick={() => { onReply(rep.trim()); setRep(null); }}>Envoyer la réponse</button><button className="btn ghost sm" onClick={() => setRep(null)}>Annuler</button></div>
          </div>)}
    </div>
  );
};

export const POS_STATUS: Record<Position['status'], [string, string]> = {
  brouillon: ['Brouillon', ''],
  validation_drh: ['En validation DRH', 'warn'],
  validation_ceo: ['En validation CEO', 'warn'],
  approuvee: ['Approuvée, à pourvoir', 'info'],
  pourvue: ['Pourvue', 'good'],
  refusee: ['Refusée', 'bad'],
};

export const PosStatus = ({ s }: { s: Position['status'] }) => <span className={'pill ' + POS_STATUS[s][1]}>{POS_STATUS[s][0]}</span>;

export const ApprovalSteps = ({ p, ceo = true }: { p: Position; ceo?: boolean }) => {
  const order = ['brouillon', 'validation_drh', 'validation_ceo', 'approuvee'];
  const idx = p.status === 'pourvue' ? 4 : p.status === 'refusee' ? -1 : order.indexOf(p.status);
  const st = (i: number) => (idx > i ? 'done' : idx === i ? 'cur' : '');
  return (
    <div className="steps">
      <div className={'step ' + st(0)}><span className="dot">{idx > 0 ? '✓' : 1}</span>Création RH</div>
      <span className={'step-line ' + (idx > 1 ? 'done' : '')} />
      <div className={'step ' + st(1)}><span className="dot">{idx > 1 ? '✓' : 2}</span>DRH</div>
      <span className={'step-line ' + (idx > 2 ? 'done' : '')} />
      <div className={'step ' + (ceo ? st(2) : '')} style={ceo ? undefined : { opacity: .55 }}><span className="dot">{!ceo ? '–' : idx > 2 ? '✓' : 3}</span>{ceo ? 'CEO' : 'CEO non requis'}</div>
      <span className={'step-line ' + (idx > 2 ? 'done' : '')} />
      <div className={'step ' + (idx >= 3 ? 'done' : '')}><span className="dot">{idx >= 3 ? '✓' : 4}</span>Ouverte</div>
    </div>
  );
};

export const Field = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => (
  <div className="field"><label>{label}</label>{children}{hint && <span className="hint">{hint}</span>}</div>
);

export const Empty = ({ children }: { children: React.ReactNode }) => <div className="empty">{children}</div>;

export const Logo = ({ name }: { name: 'linkedin' | 'wttj' | 'indeed' | 'outlook' | 'gmail' | 'yousign' }) => {
  const m = { linkedin: ['in', '#0a66c2'], wttj: ['W', '#1f1f1f'], indeed: ['i', '#2557a7'], outlook: ['O', '#0f6cbd'], gmail: ['M', '#d93025'], yousign: ['Y', '#6b4eff'] }[name];
  return <span style={{ width: 22, height: 22, borderRadius: 5, background: m[1], color: '#fff', display: 'inline-grid', placeItems: 'center', fontWeight: 800, fontSize: 12, flex: 'none', fontFamily: 'Georgia, serif' }}>{m[0]}</span>;
};
