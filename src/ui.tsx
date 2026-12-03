import React from 'react';
import { Position } from './data';
import { Mail } from './store';
import { fmtDate } from './util';

export const Avatar = ({ name, hue, size }: { name: string; hue: number; size?: 'sm' | 'lg' }) => (
  <span className={'avatar ' + (size || '')} style={{ background: `hsl(${hue} 45% 42%)` }} aria-hidden="true">
    {name.split(' ').map(s => s[0]).join('').slice(0, 2).toUpperCase()}
  </span>
);

export const Stars = ({ n }: { n: number }) => (
  <span className="stars" aria-label={`${n} étoiles sur 5`}>
    {'★★★★★'.slice(0, n)}<span className="off">{'★★★★★'.slice(0, 5 - n)}</span>
  </span>
);

export const Modal = ({ title, sub, onClose, children, footer, wide }: { title: React.ReactNode; sub?: React.ReactNode; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }) => (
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

export const MailView = ({ m, onCta }: { m: Mail; onCta?: () => void }) => (
  <div className="mail">
    <div className="mail-h">
      <div className="row" style={{ justifyContent: 'space-between' }}><b>{m.subject}</b><span className="pill">{m.kind}</span></div>
      <span className="faint">À : {m.toLabel} &lt;{m.to}&gt; · {fmtDate(m.date, { day: true })}</span>
    </div>
    <div className="mail-b">{m.body}</div>
    {m.cta && <div className="mail-cta"><button className="btn primary sm" onClick={onCta} disabled={!onCta}>{m.cta}</button></div>}
  </div>
);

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
