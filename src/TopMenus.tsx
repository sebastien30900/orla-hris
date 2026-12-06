// Barre du haut : cloche de notifications (mails et alertes de l'utilisateur) et roue crantée des réglages.
import { NotifPrefs } from './pages/Recognition';
import { ProxyPicker } from './Search';
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useStore, ROLE_LABEL, ROLE_PERSON, Mail } from './store';
import { Role } from './data';
import { LANG, setLang } from './i18n';
import { CUR, setCur } from './util';
import { fmtDate } from './util';
import { MailView, Modal, Avatar } from './ui';
import { replyProps } from './pages/Outbox';
import { byId } from './team';
import { Icon } from './icons';
import { canIdeas } from './ideas';

// Rendu dans le body : la barre du haut (sticky, flou) créerait sinon un bloc conteneur pour les éléments fixes.
const Pop = ({ onClose, children, label }: { onClose: () => void; children: React.ReactNode; label: string }) => {
  const top = 56;
  return createPortal(
    <>
      <div className="pop-bg" onMouseDown={onClose} />
      <div className="pop" role="dialog" aria-label={label} style={{ top }}>{children}</div>
    </>, document.getElementById('root') ?? document.body);
};

/** Ce que reçoit la personne connectée : ses notifications et les mails qui lui sont adressés. */
export function myInbox(s: ReturnType<typeof useStore>['s']) {
  const notifs = s.notifs.filter(n => n.role === s.role && n.date <= s.today);
  const mails = (s.role === 'manager' || s.role === 'journeh') ? s.mails.filter(m => m.audience === s.role && m.date <= s.today) : [];
  const items = [
    ...notifs.map(n => ({ id: n.id, date: n.date, text: n.text, unread: !n.read, kind: 'notif' as const, page: n.page })),
    ...mails.map(m => ({ id: m.id, date: m.date, text: m.subject, unread: !(s.seenMails ?? []).includes(m.id), kind: 'mail' as const, mail: m })),
  ].sort((a, b) => (a.date < b.date ? 1 : -1));
  return items;
}

export function Bell() {
  const { s, act } = useStore();
  const [open, setOpen] = useState(false);
  const [mail, setMail] = useState<Mail | null>(null);
  const items = myInbox(s);
  const unread = items.filter(i => i.unread).length;
  const cta = (m: Mail) => (s.role === 'journeh' ? () => { setMail(null); act.go('portail'); } : m.cta ? () => { setMail(null); act.go('equipe'); } : undefined);
  return (
    <div className="topmenu">
      <button className="icon-btn" onClick={() => setOpen(!open)} aria-label="Notifications" aria-expanded={open}>
        <span aria-hidden="true">🔔</span>{unread > 0 && <span className="dotc">{unread}</span>}
      </button>
      {open && (
        <Pop label="Notifications" onClose={() => setOpen(false)}>
          <div className="pop-h"><b>Notifications</b>{unread > 0 && <button className="link sm" onClick={() => act.markAllRead(items.filter(i => i.kind === 'notif').map(i => i.id), items.filter(i => i.kind === 'mail').map(i => i.id))}>Tout marquer comme lu</button>}</div>
          {!items.length && <p className="faint" style={{ padding: '8px 12px' }}>Rien de nouveau.</p>}
          <div className="pop-list">
            {items.slice(0, 20).map(i => (
              <button key={i.id} className={'pop-item' + (i.unread ? ' unread' : '')} onClick={() => {
                if (i.kind === 'mail') { act.markAllRead([], [i.id]); setMail(i.mail); setOpen(false); }
                else { act.markAllRead([i.id], []); setOpen(false); if (i.page) act.go(i.page); }
              }}>
                <span className="pop-ico" aria-hidden="true">{i.kind === 'mail' ? '✉' : '●'}</span>
                <span className="pop-t"><span>{i.text}</span><small className="faint">{fmtDate(i.date, { short: true })}{i.kind === 'mail' ? ' · Aussi envoyé par mail' : ''}</small></span>
              </button>
            ))}
          </div>
          {['hrbp', 'drh', 'recruteur', 'rh'].includes(s.role) && <div className="pop-foot"><button className="link sm" onClick={() => { setOpen(false); act.go('mails'); }}><Icon n="mail" s={15} /> Mails envoyés par Orféo</button></div>}
        </Pop>
      )}
      {mail && <Modal title={mail.subject} onClose={() => setMail(null)}><MailView m={mail} onCta={cta(mail)} {...replyProps(s, act, mail)} /></Modal>}
    </div>
  );
}


export function Settings() {
  const { s, act } = useStore();
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState(false);
  const [np, setNp] = useState(false);
  const admin = s.role === 'rh' && !s.proxyFrom;
  const me = s.role === 'journeh' ? { name: 'Leïla Karimi', hue: 12, title: 'Product project manager' } : byId(ROLE_PERSON[s.role]);
  return (
    <div className="topmenu">
      <button className="me-btn" onClick={() => setOpen(!open)} aria-label="Réglages" aria-expanded={open} title="Mon profil et mes réglages">
        {me && <Avatar name={me.name} hue={me.hue} size="sm" pid={null} />}<span className="me-n">{me?.name.split(' ')[0]}</span><Icon n="down" s={14} />
      </button>
      {open && (
        <Pop label="Réglages" onClose={() => setOpen(false)}>
          <div className="pop-h me-h">{me && <Avatar name={me.name} hue={me.hue} />}<span><b>{me?.name}</b><small className="faint">{me?.title}</small></span></div>
          <div className="pop-sec"><button className="btn sm" onClick={() => { setOpen(false); act.go('profil', s.role === 'journeh' ? 'journeh' : ROLE_PERSON[s.role]); }}>Mon profil</button></div>
          <div className="pop-sec">
            <span className="faint">Langue</span>
            <div className="seg" role="group" aria-label="Langue">{(['en', 'fr'] as const).map(l => <button key={l} className={LANG === l ? 'on' : ''} onClick={() => setLang(l)} data-noi18n>{l === 'en' ? 'English' : 'Français'}</button>)}</div>
          </div>
          <div className="pop-sec">
            <span className="faint">Devise d’affichage</span>
            <div className="seg" role="group" aria-label="Devise">{(['EUR', 'GBP'] as const).map(c => <button key={c} className={CUR === c ? 'on' : ''} onClick={() => setCur(c)} data-noi18n>{c === 'EUR' ? '€ EUR' : '£ GBP'}</button>)}</div>
          </div>
          <div className="pop-sec">
            <button className="btn sm" onClick={() => { setOpen(false); setNp(true); }}>Mes notifications</button>
            {s.config.recurring?.on && ['manager', 'hrbp', 'drh', 'ceo', 'rh', 'recruteur'].includes(s.role) && <button className="btn sm" onClick={() => { setOpen(false); act.go('rendezvous'); }} data-testid="me-rec">Mes questions récurrentes</button>}
          </div>
          {canIdeas(s.config.ideas, s.role) && <div className="pop-sec"><button className="btn sm" onClick={() => { setOpen(false); act.go('idees'); }} data-testid="me-ideas">Boîte à idées et nouveautés</button></div>}
          {admin && (
            <div className="pop-sec">
              <button className="btn sm" onClick={() => { setOpen(false); setPick(true); }}>Prendre le rôle de…</button>
              <small className="faint">Pour aider ou dépanner quelqu’un. Chaque action est tracée à ton nom.</small>
            </div>
          )}
          {s.proxyFrom && <div className="pop-sec"><button className="btn sm" onClick={() => { act.endProxy(); setOpen(false); }}>Revenir à mon compte</button></div>}
        </Pop>
      )}
      {np && <NotifPrefs onClose={() => setNp(false)} />}
      {pick && <ProxyPicker onClose={() => setPick(false)} onPick={r => { act.proxy(r); setPick(false); act.toast(`Tu agis maintenant en tant que ${ROLE_LABEL[r].split(',')[0]}`); }} />}
    </div>
  );
}

export function ProxyBanner() {
  const { s, act } = useStore();
  if (!s.proxyFrom) return null;
  const who = s.role === 'journeh' ? 'Leïla Karimi' : byId(ROLE_PERSON[s.role])?.name;
  return (
    <div className="proxy-bar" role="status">
      <span>Tu agis en tant que <b>{who}</b> (proxy). Chaque action est tracée à ton nom.</span>
      <button className="btn sm" onClick={() => act.endProxy()}>Revenir à mon compte</button>
    </div>
  );
}
