// Administration : connexion par population, SSO, espace d'arrivée, identifiant unique et contrôle des doublons.
import React, { useState } from 'react';
import { useStore } from '../store';
import { askVela } from '../askVela';
import { fmtDate } from '../util';
import { LANG } from '../i18n';
import { AuthMode, MODE_L, POP_L, PROVIDER_L, PopId, dupChecks, LEILA_UID, uidOf } from '../access';
import { leilaOf } from '../journey';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
const MODES: AuthMode[] = ['sso', 'password', 'code'];

/** Aperçu de l'écran de connexion vu par une population. */
export function LoginPreview({ pop }: { pop: PopId }) {
  const { s } = useStore();
  const a = s.config.access;
  const p = a.populations.find(x => x.id === pop)!;
  const m = p.modes;
  const idL = a.password.login === 'id' ? L('Identifiant Orla', 'Orla ID') : a.password.login === 'email' ? L('Mail', 'Email') : L('Identifiant Orla ou mail', 'Orla ID or email');
  return (
    <div className="login-prev" data-testid="login-prev" data-pop={pop}>
      <div className="row" style={{ gap: 8 }}><span className="brand-mark" style={{ width: 26, height: 26 }}>O</span><b>{L('Se connecter à Orla', 'Sign in to Orla')}</b></div>
      {!p.on && <p className="faint">{L('Cette population n’a pas accès à Orla.', 'This population has no access to Orla.')}</p>}
      {p.on && m.includes('sso') && <button className="btn primary sso" disabled={!a.sso.on}>{L(`Continuer avec ${PROVIDER_L[a.sso.provider]}`, `Continue with ${PROVIDER_L[a.sso.provider]}`)}</button>}
      {p.on && m.includes('sso') && m.length > 1 && <div className="or">{pop === 'admins' ? L('ou, si le SSO ne répond pas', 'or, if SSO is down') : L('ou', 'or')}</div>}
      {p.on && m.includes('password') && <>
        <input className="input" placeholder={idL} readOnly value={pop === 'terrain' ? uidOf('terrain-1') : ''} />
        <input className="input" type="password" placeholder={L('Mot de passe', 'Password')} readOnly />
        <button className="btn">{L('Se connecter', 'Sign in')}</button>
        <button className="link" style={{ fontSize: 13 }}>{L('Première connexion ou mot de passe oublié ?', 'First sign-in or forgot your password?')}</button>
        {a.password.mfa !== 'off' && <small className="faint">{a.password.mfa === 'sms' ? L('Puis un code par SMS sur le téléphone déclaré.', 'Then a code by text message to the registered phone.') : L('Puis un code dans l’application d’authentification.', 'Then a code in the authenticator app.')}</small>}
      </>}
      {p.on && m.includes('code') && <>
        <input className="input" placeholder={L('Mail perso', 'Personal email')} readOnly />
        <button className="btn">{L('Recevoir un code', 'Get a code')}</button>
        <small className="faint">{L('Code à 6 chiffres, valable 10 minutes, sans mot de passe à retenir.', '6-digit code, valid 10 minutes, no password to remember.')}</small>
      </>}
    </div>
  );
}

export function AccessModes() {
  const { s, act } = useStore();
  const a = s.config.access;
  const [sel, setSel] = useState<PopId>('terrain');
  const setPop = (id: PopId, patch: Partial<typeof a.populations[number]>) => act.setAccess({ populations: a.populations.map(p => (p.id === id ? { ...p, ...patch } : p)) });
  const toggle = (id: PopId, m: AuthMode) => { const p = a.populations.find(x => x.id === id)!; const next = p.modes.includes(m) ? p.modes.filter(x => x !== m) : [...p.modes, m]; if (next.length) setPop(id, { modes: next }); else act.toast(L('Il faut au moins un mode de connexion', 'At least one sign-in mode is needed')); };
  return (
    <div className="grid-side" data-testid="adm-login">
      <div className="card col">
        <h3>{L('Modes de connexion par population', 'Sign-in modes by population')}</h3>
        <p className="muted" style={{ margin: 0 }}>{L('Le SSO est le mode privilégié : une seule identité, gérée par l’IT, coupée le jour du départ. Pour ceux qui n’ont pas de compte Orféo, Orla propose un identifiant ou un mail avec mot de passe. La première connexion se fait comme un mot de passe oublié : un lien sur le mail ou le téléphone déclaré, puis la personne choisit son mot de passe.', 'SSO is the preferred mode: one identity, managed by IT, switched off on the leaving day. For people without an Orféo account, Orla offers an ID or email with a password. The first sign-in works like a forgotten password: a link to the registered email or phone, then the person sets a password.')}</p>
        {a.populations.map(p => (
          <div key={p.id} className={'adm-row' + (p.on ? '' : ' off') + (sel === p.id ? ' on' : '')} data-pop={p.id} style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
            <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
              <button className="link" style={{ textAlign: 'left' }} onClick={() => setSel(p.id)}><b>{POP_L[p.id]().name}</b>{p.count > 0 && <span className="faint"> · {p.count} {L('personnes', 'people')}</span>}</button>
              <label className="check" style={{ margin: 0 }}><input type="checkbox" checked={p.on} onChange={e => setPop(p.id, { on: e.target.checked })} aria-label={L(`Accès pour ${POP_L[p.id]().name}`, `Access for ${POP_L[p.id]().name}`)} /><span>{L('Accès', 'Access')}</span></label>
            </div>
            <small className="faint">{POP_L[p.id]().who}</small>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{MODES.map(m => <button key={m} className={'chip' + (p.modes.includes(m) ? ' on' : '')} aria-pressed={p.modes.includes(m)} data-mode={m} disabled={!p.on} onClick={() => toggle(p.id, m)}>{MODE_L[m]()}</button>)}</div>
          </div>
        ))}
        <p className="faint" style={{ margin: 0 }}>{L('À la voix : « Ajoute la connexion par code pour les techniciens d’installation » ou « Qui se connecte comment ? ».', 'By voice: “Let field installers sign in with a code” or “Who signs in how?”.')} <button className="link" onClick={() => askVela(L('Qui se connecte comment ?', 'Who signs in how?'))}>{L('Essayer', 'Try it')}</button></p>
      </div>
      <div className="stack">
        <div className="card col"><h3>{L('Ce que voit la personne', 'What the person sees')}</h3><small className="faint">{POP_L[sel]().name}</small><LoginPreview pop={sel} /></div>
        <div className="card col"><h3>{L('Mot de passe', 'Password')}</h3>
          <label className="col" style={{ gap: 2 }}><small className="faint">{L('Se connecter avec', 'Sign in with')}</small><select className="input" value={a.password.login} onChange={e => act.setAccess({ password: { ...a.password, login: e.target.value as 'both' } })}><option value="both">{L('L’identifiant Orla ou le mail', 'Orla ID or email')}</option><option value="id">{L('L’identifiant Orla seulement', 'Orla ID only')}</option><option value="email">{L('Le mail seulement', 'Email only')}</option></select></label>
          <label className="col" style={{ gap: 2 }}><small className="faint">{L('Double authentification', 'Two-factor authentication')}</small><select className="input" value={a.password.mfa} onChange={e => act.setAccess({ password: { ...a.password, mfa: e.target.value as 'sms' } })}><option value="sms">{L('Code par SMS', 'Text message code')}</option><option value="app">{L('Application d’authentification', 'Authenticator app')}</option><option value="off">{L('Désactivée', 'Off')}</option></select></label>
          <small className="faint">{L(`${a.password.minLen} caractères minimum, comparé aux mots de passe déjà divulgués. Compte bloqué 15 minutes après 5 essais.`, `${a.password.minLen} characters minimum, checked against leaked passwords. Account locked 15 minutes after 5 attempts.`)}</small>
        </div>
      </div>
    </div>
  );
}

export function SsoSettings() {
  const { s, act } = useStore();
  const o = s.config.access.sso;
  const set = (p: Partial<typeof o>) => act.setAccess({ sso: { ...o, ...p } });
  const copy = (v: string) => { try { navigator.clipboard?.writeText(v); } catch { /* ignore */ } act.toast(L('Copié', 'Copied')); };
  const row = (k: string, v: string) => <div className="adm-row"><span>{k}</span><span className="row" style={{ gap: 6 }}><code data-noi18n>{v}</code><button className="btn sm ghost" onClick={() => copy(v)}>{L('Copier', 'Copy')}</button></span></div>;
  return (
    <div className="card col" data-testid="adm-sso">
      <h3>{L('Authentification unique (SSO)', 'Single sign-on (SSO)')}</h3>
      <p className="muted" style={{ margin: 0 }}>{L('L’IT déclare Orla comme application dans son annuaire, puis colle ici l’adresse des métadonnées. Orla lit le mail, le prénom et le nom. Avec la synchronisation SCIM, les comptes sont créés une semaine avant l’arrivée et désactivés le soir du départ, à partir des dates d’Orla.', 'IT registers Orla as an application in its directory, then pastes the metadata URL here. Orla reads the email, first name and last name. With SCIM sync, accounts are created a week before arrival and disabled on the evening of departure, based on Orla dates.')}</p>
      <label className="check"><input type="checkbox" checked={o.on} onChange={e => set({ on: e.target.checked })} /><span>{L('SSO activé', 'SSO on')}</span></label>
      <div className="grid2">
        <label className="col" style={{ gap: 2 }}><small className="faint">{L('Fournisseur d’identité', 'Identity provider')}</small><select className="input" value={o.provider} onChange={e => set({ provider: e.target.value as 'entra' })}>{Object.entries(PROVIDER_L).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="col" style={{ gap: 2 }}><small className="faint">{L('Protocole', 'Protocol')}</small><select className="input" value={o.protocol} onChange={e => set({ protocol: e.target.value as 'saml' })}><option value="saml">SAML 2.0</option><option value="oidc">OpenID Connect</option></select></label>
      </div>
      <label className="col" style={{ gap: 2 }}><small className="faint">{L('Domaines redirigés vers le SSO', 'Domains sent to SSO')}</small><input className="input" value={o.domains.join(', ')} onChange={e => set({ domains: e.target.value.split(',').map(x => x.trim()).filter(Boolean) })} /></label>
      <label className="col" style={{ gap: 2 }}><small className="faint">{o.protocol === 'saml' ? L('URL des métadonnées de l’annuaire', 'Directory metadata URL') : L('URL de découverte OpenID', 'OpenID discovery URL')}</small><input className="input" readOnly value={o.protocol === 'saml' ? 'https://login.orfeo-idp.example/federationmetadata.xml' : 'https://login.orfeo-idp.example/.well-known/openid-configuration'} /></label>
      <h4 style={{ margin: '4px 0 0' }}>{L('À donner à l’IT', 'To give to IT')}</h4>
      {o.protocol === 'saml' ? <>{row('Entity ID', 'https://orfeo.orla.io/saml')}{row(L('URL de retour (ACS)', 'Reply URL (ACS)'), 'https://orfeo.orla.io/saml/acs')}</> : row(L('URL de redirection', 'Redirect URL'), 'https://orfeo.orla.io/oidc/callback')}
      <label className="check"><input type="checkbox" checked={o.scim} onChange={e => set({ scim: e.target.checked })} /><span>{L('Synchroniser les comptes avec SCIM (création avant l’arrivée, désactivation au départ)', 'Sync accounts with SCIM (created before arrival, disabled on departure)')}</span></label>
      <div className="row" style={{ gap: 8 }}><button className="btn sm" data-testid="sso-test" onClick={() => { set({ tested: s.today }); act.toast(L('Connexion testée : mail, prénom et nom reçus', 'Sign-in tested: email, first and last name received')); }}>{L('Tester la connexion', 'Test sign-in')}</button>{o.tested && <span className="pill good">{L(`Testé le ${fmtDate(o.tested, { short: true })}`, `Tested on ${fmtDate(o.tested, { short: true })}`)}</span>}</div>
    </div>
  );
}

export function PreboardingSettings() {
  const { s, act } = useStore();
  const p = s.config.access.pre;
  const set = (x: Partial<typeof p>) => act.setAccess({ pre: { ...p, ...x } });
  return (
    <div className="card col" data-testid="adm-pre">
      <h3>{L('Espace d’arrivée (préboarding)', 'Arrival space (preboarding)')}</h3>
      <p className="muted" style={{ margin: 0 }}>{L('Entre la signature et le premier jour, le nouvel arrivant n’a pas encore de compte Orféo. Il se connecte avec son mail perso et un code à usage unique, et ne voit que son arrivée : message de bienvenue et vidéo, promesse à signer, informations pour le contrat, son manager et son buddy. Le premier jour, l’accès complet s’ouvre avec le SSO.', 'Between signature and the first day, the new joiner has no Orféo account yet. They sign in with their personal email and a one-time code, and only see their arrival: welcome message and video, offer to sign, contract information, their manager and buddy. On the first day, full access opens with SSO.')}</p>
      <label className="check"><input type="checkbox" checked={p.on} onChange={e => set({ on: e.target.checked })} /><span>{L('Espace d’arrivée à accès limité avant le premier jour', 'Limited arrival space before the first day')}<small className="faint">{L('Désactivé, le nouvel arrivant voit tout Orla dès son embauche.', 'When off, the new joiner sees all of Orla from hire.')}</small></span></label>
      <label className="check"><input type="checkbox" checked={p.publicWelcome} onChange={e => set({ publicWelcome: e.target.checked })} /><span>{L('Message et vidéo de bienvenue lisibles sans connexion', 'Welcome message and video readable without sign-in')}<small className="faint">{L('Lien personnel du mail de bienvenue, non indexé, valable jusqu’au premier jour. Pratique pour la montrer à ses proches.', 'Personal link in the welcome email, not indexed, valid until the first day. Handy to show family.')}</small></span></label>
      <label className="check"><input type="checkbox" checked={p.orla} onChange={e => set({ orla: e.target.checked })} /><span>{L('Orla répond aux questions avant l’arrivée', 'Orla answers questions before arrival')}<small className="faint">{L('Sur les politiques d’Orféo et le dossier d’arrivée seulement.', 'On Orféo policies and the arrival file only.')}</small></span></label>
      <label className="col" style={{ gap: 2 }}><small className="faint">{L('Ouverture de l’espace', 'Space opens')}</small><select className="input" value={p.openAt} onChange={e => set({ openAt: e.target.value as 'welcome' })}><option value="welcome">{L('À l’envoi du mail de bienvenue', 'When the welcome email is sent')}</option><option value="signature">{L('À la signature de la promesse', 'When the offer is signed')}</option></select></label>
      <div className="col" style={{ gap: 4 }}><b>{L('Connexion', 'Sign-in')}</b><LoginPreview pop="arrivants" /></div>
    </div>
  );
}

export function IdSettings() {
  const { s, act } = useStore();
  const ids = s.config.access.ids;
  const set = (x: Partial<typeof ids>) => act.setAccess({ ids: { ...ids, ...x } });
  const checks = dupChecks(s);
  const lei = leilaOf(s);
  return (
    <div className="card col" data-testid="adm-ids">
      <h3>{L('Identifiant unique et payroll ID', 'Unique ID and payroll ID')}</h3>
      <p className="muted" style={{ margin: 0 }}>{L('Chaque personne reçoit un identifiant Orla à sa première embauche. Il ne change jamais et n’est jamais réutilisé : départ, réembauche, changement de pays, il reste le même. Chaque contrat dans une entité a son propre payroll ID, celui que lit la paie du pays. Une mobilité internationale ajoute donc un payroll ID sans créer une deuxième personne.', 'Each person gets an Orla ID at their first hire. It never changes and is never reused: leaving, rehire, change of country, it stays the same. Each contract in an entity has its own payroll ID, the one the country payroll reads. An international move adds a payroll ID without creating a second person.')}</p>
      <div className="adm-row"><span>{L('Format', 'Format')}</span><code data-noi18n>{ids.prefix}{'0'.repeat(ids.digits - 3)}318</code></div>
      <div className="adm-row"><span>{L('Payroll ID', 'Payroll ID')}</span><span className="faint">{L('Orféo SAS : matricule à 5 chiffres · Orféo UK Ltd : UK- et 4 chiffres', 'Orféo SAS: 5-digit number · Orféo UK Ltd: UK- and 4 digits')}</span></div>
      <h4 style={{ margin: '6px 0 0' }}>{L('Contrôle des doublons', 'Duplicate check')}</h4>
      <p className="faint" style={{ margin: 0 }}>{L('À chaque embauche et à chaque ajout de candidat, Orla cherche une personne avec les mêmes prénom, nom et date de naissance, parmi les salariés, les anciens salariés et les candidats. Si elle en trouve une, elle propose de reprendre son identifiant au lieu d’en créer un nouveau.', 'At each hire and each candidate added, Orla looks for a person with the same first name, last name and date of birth among employees, former employees and candidates. If one is found, it offers to reuse their ID instead of creating a new one.')}</p>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{[L('Prénom', 'First name'), L('Nom', 'Last name'), L('Date de naissance', 'Date of birth')].map(k => <span key={k} className="pill">{k}</span>)}</div>
      <label className="check"><input type="checkbox" checked={ids.birthName} onChange={e => set({ birthName: e.target.checked })} /><span>{L('Comparer aussi le nom de naissance', 'Also compare the birth name')}<small className="faint">{L('Retrouve une personne qui a changé de nom depuis son départ.', 'Finds a person whose name changed since they left.')}</small></span></label>
      <label className="check"><input type="checkbox" checked={ids.accents} onChange={e => set({ accents: e.target.checked })} /><span>{L('Ignorer les accents, les majuscules et les tirets', 'Ignore accents, capitals and hyphens')}<small className="faint">{L('Leïla et Leila sont la même saisie.', 'Leïla and Leila count as the same entry.')}</small></span></label>
      <h4 style={{ margin: '6px 0 0' }}>{L('Derniers contrôles', 'Latest checks')}</h4>
      {checks.length === 0 && <p className="faint" style={{ margin: 0 }}>{L('Aucun contrôle pour l’instant. Le premier aura lieu quand Leïla donnera sa date de naissance dans son espace d’arrivée.', 'No check yet. The first one happens when Leïla gives her date of birth in her arrival space.')}</p>}
      {checks.map((c, i) => <div key={i} className="adm-row" data-testid="dup-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 2 }}><span><b>{c.who}</b>, {L('née le', 'born')} {fmtDate(c.birth)} <span className="faint">· {fmtDate(c.when, { short: true })}</span></span>{c.match && <small className="faint">{L(`Correspondance : ${c.match.uid}, ${c.match.past}`, `Match: ${c.match.uid}, ${c.match.past}`)}</small>}<small>{c.result}</small></div>)}
      {lei.status !== 'candidat' && <p className="faint" style={{ margin: 0 }}>{L(`Leïla Karimi : ${LEILA_UID}.`, `Leïla Karimi: ${LEILA_UID}.`)} <button className="link" onClick={() => askVela(L('Quel est l’identifiant de Leïla ?', 'What is Leïla’s ID?'))}>{L('Demander à Orla', 'Ask Orla')}</button></p>}
    </div>
  );
}
