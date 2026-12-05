// Mails proposés par Orla (fenêtre d'édition avant l'envoi), ton des mails et suggestions proactives dans l'Administration,
// et préférences personnelles des suggestions.
import React, { useEffect, useState } from 'react';
import { useStore } from '../store';
import { Modal, Field } from '../ui';
import { askVela } from '../askVela';
import { meOf } from '../gamification';
import { MAIL_TPLS, MailEdit, mailFor, fill, toneOf, renderTpl, DEFAULT_TONE, ToneCfg } from '../mailTone';
import { NUDGES, nudgesFor, nudgeOn, nudgeHideable, nudgeLabel, rolesLabel, pendingNudges, DEFAULT_NUDGES } from '../nudges';
import { fmtDate } from '../util';
import { LANG } from '../i18n';

/** Fenêtre d'édition d'un mail proposé par Orla : le texte par défaut vient du modèle et du ton réglés par l'Admin HRIS. */
export function MailHost() {
  const { s, act } = useStore();
  const [m, setM] = useState<MailEdit | null>(null);
  const [subject, setSubject] = useState(''); const [body, setBody] = useState('');
  useEffect(() => {
    const on = (e: Event) => { const d = (e as CustomEvent<MailEdit>).detail; const r = mailFor(s, d.tpl); setM(d); setSubject(r.subject); setBody(r.body); };
    window.addEventListener('orla-mail', on); return () => window.removeEventListener('orla-mail', on);
  }, [s]);
  if (!m) return null;
  const first = m.sender.name.split(' ')[0];
  const send = () => {
    act.pushMails(m.to.map(x => ({ to: `${(x.vars.prenom ?? '').toLowerCase()}.${(x.vars.nom ?? '').toLowerCase()}@orfeo.io`, toLabel: x.name, audience: 'collab' as const, kind: m.title ?? 'Mail', subject: fill(subject, x.vars), body: fill(body, { ...x.vars, signataire: m.sender.name, signataire_prenom: first }) })));
    act.toast(m.to.length > 1 ? `${m.to.length} mails envoyés` : 'Mail envoyé'); setM(null);
  };
  const vars = [...new Set((subject + body).match(/\{\w+\}/g) ?? [])];
  return (
    <Modal wide title={m.title ?? 'Mail'} sub={`Proposé par Orla à partir du modèle d’Orféo. Tu peux tout modifier avant l’envoi.`} onClose={() => setM(null)}
      footer={<><button className="btn ghost" onClick={() => setM(null)}>Annuler</button><button className="btn primary" onClick={send} data-testid="mail-send">{m.to.length > 1 ? `Envoyer les ${m.to.length} mails` : 'Envoyer'}</button></>}>
      <div className="col" style={{ gap: 10 }} data-testid="mail-edit">
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}><span className="faint">À :</span>{m.to.map(x => <span key={x.name} className="chip">{x.name}{x.vars.jours ? `, ${x.vars.jours} j` : ''}</span>)}</div>
        <Field label="Objet"><input className="input" value={subject} onChange={e => setSubject(e.target.value)} /></Field>
        <Field label="Message" hint={vars.length ? `${vars.join(', ')} sont remplacés pour chaque personne à l’envoi.` : undefined}><textarea className="input" rows={13} value={body} onChange={e => setBody(e.target.value)} /></Field>
        <details><summary className="faint">Aperçu pour {m.to[0].name}</summary><pre className="mail-pre">{fill(body, { ...m.to[0].vars, signataire: m.sender.name, signataire_prenom: first })}</pre></details>
      </div>
    </Modal>
  );
}

/** Administration > Général > Ton des mails : un réglage commun à tous les mails proposés par Orla, et les modèles par défaut. */
export function ToneSettings() {
  const { s, act } = useStore();
  const c = toneOf(s);
  const [sel, setSel] = useState(MAIL_TPLS[0].id);
  const set = (p: Partial<ToneCfg>) => act.setConfig({ tone: { ...c, ...p } } as never);
  const tpl = MAIL_TPLS.find(x => x.id === sel)!;
  const over = s.config.mailTpls?.[sel];
  const r = renderTpl(tpl, c, over);
  const edit = (p: { subject?: string; body?: string }) => act.setConfig({ mailTpls: { ...s.config.mailTpls, [sel]: { ...over, ...p } } } as never);
  const reset = () => { const n = { ...s.config.mailTpls }; delete n[sel]; act.setConfig({ mailTpls: n } as never); act.toast('Modèle d’Orla rétabli'); };
  const ex = { prenom: 'Léa', nom: 'Fontaine', jours: '9', formation: 'Reconnaître un phishing', date: fmtDate('2027-02-01'), auteur: 'Hugo Martin', message: 'Merci pour la démo Transalp', signataire: 'Marc Dubois', signataire_prenom: 'Marc' };
  return (
    <div className="col" data-testid="adm-tone">
      <div className="card col">
        <div className="card-h"><div><h3>Ton des mails</h3><p className="faint" style={{ margin: 0 }}>Un seul réglage pour tous les mails et notifications proposés par Orla : managers, RH, nouveaux arrivants. Chacun peut encore modifier un mail avant de l’envoyer.</p></div></div>
        <div className="grid2">
          <Field label="Adresse"><div className="row" style={{ gap: 6 }}><button className={'btn sm' + (c.tu ? ' primary' : '')} onClick={() => set({ tu: true })}>Tutoiement</button><button className={'btn sm' + (!c.tu ? ' primary' : '')} onClick={() => set({ tu: false })}>Vouvoiement</button></div></Field>
          <Field label="Le destinataire est salué par"><select className="input" value={c.address} onChange={e => set({ address: e.target.value as ToneCfg['address'] })}><option value="prenom">Son prénom</option><option value="prenom_nom">Son prénom et son nom</option></select></Field>
          <Field label="Formule d’ouverture"><input className="input" value={c.hello} onChange={e => set({ hello: e.target.value })} /></Field>
          <Field label="Formule de fin"><input className="input" value={c.bye} onChange={e => set({ bye: e.target.value })} /></Field>
          <Field label="Signature"><select className="input" value={c.sign} onChange={e => set({ sign: e.target.value as ToneCfg['sign'] })}><option value="prenom">Prénom de l’expéditeur</option><option value="prenom_nom">Prénom et nom de l’expéditeur</option><option value="equipe">L’équipe RH d’Orféo</option></select></Field>
          <Field label="Nom donné aux collaborateurs" hint="Par exemple Orféens, collègues, équipiers."><input className="input" value={c.staff} onChange={e => set({ staff: e.target.value })} /></Field>
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {['Passe tous les mails au vouvoiement', 'Appelle les collaborateurs les Orféens', 'Termine les mails par Bien à vous'].map(q => <button key={q} className="chip" onClick={() => askVela(q)}>{q}</button>)}
          {JSON.stringify(c) !== JSON.stringify(DEFAULT_TONE) && <button className="btn ghost sm" onClick={() => set(DEFAULT_TONE)}>Revenir au ton par défaut</button>}
        </div>
      </div>
      <div className="card col">
        <div className="card-h"><div><h3>Mails par défaut</h3><p className="faint" style={{ margin: 0 }}>Rédigés par Orla, modifiables ici pour tout le monde. Entre crochets, [forme tutoiement|forme vouvoiement] : Orla choisit selon le ton. {'{salut}'} et {'{fin}'} reprennent les formules ci-dessus.</p></div></div>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{MAIL_TPLS.map(x => <button key={x.id} className={'btn sm' + (sel === x.id ? ' primary' : '')} onClick={() => setSel(x.id)}>{x.label}{s.config.mailTpls?.[x.id] ? ' ✎' : ''}</button>)}</div>
        <p className="faint" style={{ margin: 0 }}>De : {tpl.from} · À : {tpl.to}{over ? ' · modifié à la main' : ''}</p>
        <div className="grid2">
          <div className="col" style={{ gap: 8 }}>
            <Field label="Objet"><input className="input" value={over?.subject ?? (LANG === 'en' && tpl.subjectEn ? tpl.subjectEn : tpl.subject)} onChange={e => edit({ subject: e.target.value })} /></Field>
            <Field label="Modèle"><textarea className="input" rows={11} value={over?.body ?? (LANG === 'en' && tpl.bodyEn ? tpl.bodyEn : tpl.body)} onChange={e => edit({ body: e.target.value })} /></Field>
            {over && <button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={reset}>Rétablir le texte d’Orla</button>}
          </div>
          <div className="col" style={{ gap: 6 }}><b>Aperçu</b><div className="mail-prev"><b>{fill(r.subject, ex)}</b><pre className="mail-pre">{fill(r.body, ex)}</pre></div></div>
        </div>
      </div>
    </div>
  );
}

/** Administration > Actions RH > Suggestions d'Orla : types d'alertes poussés aux utilisateurs. */
export function NudgeSettings() {
  const { s, act } = useStore();
  const pend = pendingNudges(s);
  const st = (id: string) => s.config.nudges?.[id] ?? DEFAULT_NUDGES[id];
  const hidden = (id: string) => Object.values(s.prefs).filter(p => (p.nudgeOff ?? []).includes(id)).length;
  const list = NUDGES.filter(n => st(n.id).status !== 'propose');
  return (
    <div className="col" data-testid="adm-nudges">
      {!!pend.length && <div className="card col insight">
        <div className="card-h"><div><h3>Orla propose {pend.length} nouveaux types d’alertes</h3><p className="faint" style={{ margin: 0 }}>Repérés dans les données et l’usage d’Orféo. Rien n’est montré aux utilisateurs tant que tu n’as pas décidé.</p></div></div>
        {pend.map(n => (
          <div key={n.id} className="nd-prop" data-nudge={n.id}>
            <div><b>{nudgeLabel(n)}</b> <span className="faint">· pour : {rolesLabel(n)} · proposé le {fmtDate(n.orla!.date)}</span><p style={{ margin: '4px 0' }}>{LANG === 'en' ? n.orla!.whyEn : n.orla!.whyFr}</p><p className="faint" style={{ margin: 0 }}>Exemple : « {LANG === 'en' ? n.exEn : n.exFr} »</p></div>
            <div className="row" style={{ gap: 6 }}><button className="btn sm primary" onClick={() => { act.setNudge(n.id, { on: true, status: 'ok' }); act.toast(`« ${nudgeLabel(n)} » sera affiché dès demain matin`); }}>Afficher</button><button className="btn sm ghost" onClick={() => { act.setNudge(n.id, { on: false, status: 'refuse' }); act.toast('Proposition refusée'); }}>Refuser</button></div>
          </div>
        ))}
      </div>}
      <div className="card col">
        <div className="card-h"><div><h3>Suggestions d’Orla</h3><p className="faint" style={{ margin: 0 }}>Les alertes qu’Orla pousse sur l’accueil et dans son panneau, calculées chaque matin sur les données que chacun a le droit de voir. Une alerte obligatoire ne peut pas être masquée par l’utilisateur.</p></div></div>
        <div className="scroll-x">
          <table className="t resp">
            <thead><tr><th>Type d’alerte</th><th>Pour</th><th>Affichée</th><th>Masquable par l’utilisateur</th><th>Masquée par</th></tr></thead>
            <tbody>
              {list.map(n => { const c = st(n.id); return (
                <tr key={n.id} data-nudge={n.id}>
                  <td className="lead">{nudgeLabel(n)}<small className="faint" style={{ display: 'block' }}>{LANG === 'en' ? n.exEn : n.exFr}{n.orla ? ' · proposé par Orla' : ''}</small></td>
                  <td data-label="Pour">{rolesLabel(n)}</td>
                  <td data-label="Affichée"><label className="check"><input type="checkbox" checked={c.on} onChange={e => act.setNudge(n.id, { on: e.target.checked, status: 'ok' })} /><span>{c.on ? 'Oui' : 'Non'}</span></label></td>
                  <td data-label="Masquable"><label className="check"><input type="checkbox" checked={c.hide} disabled={!c.on} onChange={e => act.setNudge(n.id, { hide: e.target.checked })} /><span>{c.hide ? 'Oui' : 'Obligatoire'}</span></label></td>
                  <td data-label="Masquée par">{hidden(n.id) ? `${hidden(n.id)} personne${hidden(n.id) > 1 ? 's' : ''}` : 'Personne'}</td>
                </tr>); })}
            </tbody>
          </table>
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>{['Quelles nouvelles suggestions Orla propose ?', 'Affiche la suggestion point individuel aux managers', 'Rends l’alerte congés à solder obligatoire'].map(q => <button key={q} className="chip" onClick={() => askVela(q)}>{q}</button>)}</div>
      </div>
    </div>
  );
}

/** Mes notifications : les types d'alertes que la personne voit, et ceux qu'elle a masqués. */
export function NudgePrefs() {
  const { s, act } = useStore();
  const me = meOf(s);
  const off = s.prefs[me]?.nudgeOff ?? [];
  const list = nudgesFor(s.role).filter(n => nudgeOn(s, n.id));
  if (!list.length) return null;
  return (
    <>
      <h4 style={{ margin: '6px 0 0' }}>Alertes proposées par Orla</h4>
      {list.map(n => nudgeHideable(s, n.id)
        ? <label key={n.id} className="check" data-nudge={n.id}><input type="checkbox" checked={!off.includes(n.id)} onChange={e => act.setPrefs(me, { nudgeOff: e.target.checked ? off.filter(x => x !== n.id) : [...off, n.id] })} /><span>{nudgeLabel(n)}</span></label>
        : <label key={n.id} className="check" data-nudge={n.id}><input type="checkbox" checked disabled /><span>{nudgeLabel(n)} <small className="faint">(obligatoire)</small></span></label>)}
    </>
  );
}
