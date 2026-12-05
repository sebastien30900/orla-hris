import React, { useState } from 'react';
import { useStore, Mail } from '../store';
import { MailView, Empty } from '../ui';
import { fmtDate } from '../util';

/** Le hiring manager répond au point d'étape directement depuis le mail ; la réponse part à l'expéditeur. */
export function replyProps(s: ReturnType<typeof useStore>['s'], act: ReturnType<typeof useStore>['act'], m: Mail) {
  if (s.role !== 'manager' || m.kind !== 'Point recrutement') return {};
  const from = /\n(Lucie)\s*$/.test(m.body) ? 'lucie' : 'camille';
  const who = m.body.match(/\n([^\n]+), [^\n]+ chez /)?.[1];
  return {
    replyDraft: `Merci ${from === 'lucie' ? 'Lucie' : 'Camille'}. ${who ? `Je souhaite rencontrer ${who} en entretien final, la semaine prochaine si possible.` : 'Je regarde les profils et je reviens vers toi.'}`,
    onReply: (t: string) => { act.sendMail([from], 'RE : ' + m.subject, t, 'Réponse du hiring manager'); act.toast(`Réponse envoyée à ${from === 'lucie' ? 'Lucie' : 'Camille'}`); },
  };
}

export function Outbox() {
  const { s, act } = useStore();
  const mine = s.mails.filter(m => s.role === 'rh' || s.role === 'drh' || s.role === 'recruteur' ? true : s.role === 'manager' ? m.audience === 'manager' : s.role === 'journeh' ? m.audience === 'journeh' : false).slice().reverse();
  // Regroupe les envois en masse
  const items: { key: string; mails: Mail[] }[] = [];
  for (const m of mine) {
    const ex = m.batch && items.find(i => i.key === m.batch);
    if (ex) ex.mails.push(m); else items.push({ key: m.batch || m.id, mails: [m] });
  }
  const [sel, setSel] = useState<string | null>(null);
  const cur = items.find(i => i.key === sel) ?? items[0];
  const [idx, setIdx] = useState(0);
  const title = s.role === 'journeh' || s.role === 'manager' ? 'Mes messages' : "Boîte d'envoi";
  const cta = (m: Mail) => {
    if (m.batch?.startsWith('consent-') && s.candidates.find(c => c.id === m.batch!.slice(8))?.consent?.status === 'attente') return () => act.consentAnswer(m.batch!.slice(8), true);
    if (s.role === 'journeh' && m.audience === 'journeh') return () => act.go('portail');
    if (s.role === 'manager' && m.audience === 'manager' && m.cta) return () => act.go('equipe');
    return undefined;
  };
  return (
    <>
      <div className="page-h"><div><div className="eyebrow">Communication</div><h1>{title}</h1><p className="muted">{s.role === 'rh' ? 'Tous les mails envoyés par Orla et par les automatisations. Les modèles se règlent dans le paramétrage.' : 'Les messages qu’Orféo t’a envoyés.'}</p></div></div>
      {items.length === 0 ? <Empty>Aucun message pour le moment.</Empty> : (
        <div className="grid-side" style={{ gridTemplateColumns: '340px minmax(0,1fr)' }}>
          <div className="card" style={{ padding: 6 }}>
            {items.map(it => {
              const m = it.mails[0];
              return (
                <button key={it.key} onClick={() => { setSel(it.key); setIdx(0); }} className="col" style={{ gap: 2, width: '100%', textAlign: 'left', padding: 10, border: 0, borderRadius: 8, cursor: 'pointer', background: cur?.key === it.key ? 'var(--accent-soft)' : 'none' }}>
                  <span className="row" style={{ justifyContent: 'space-between' }}><b style={{ fontSize: 13 }}>{it.mails.length > 1 ? `${it.mails.length} destinataires` : m.toLabel}</b><span className="faint">{fmtDate(m.date, { short: true, year: false })}</span></span>
                  <span style={{ fontSize: 13 }}>{m.subject}</span>
                  <span className="faint">{m.kind}</span>
                </button>
              );
            })}
          </div>
          {cur && (
            <div className="col">
              {cur.mails.length > 1 && (
                <div className="row">{cur.mails.slice(0, 30).map((m, i) => <button key={m.id} className="chip" style={i === idx ? { borderColor: 'var(--accent)', color: 'var(--ink)' } : {}} onClick={() => setIdx(i)}>{m.toLabel}{m.kind.startsWith('Refus') ? (m.kind.includes('entretien') ? ' · vu' : '') : ''}</button>)}</div>
              )}
              <MailView m={cur.mails[Math.min(idx, cur.mails.length - 1)]} onCta={cta(cur.mails[Math.min(idx, cur.mails.length - 1)])} {...replyProps(s, act, cur.mails[Math.min(idx, cur.mails.length - 1)])} />
            </div>
          )}
        </div>
      )}
    </>
  );
}
