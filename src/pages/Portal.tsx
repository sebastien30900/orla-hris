import React, { useState } from 'react';
import { useStore, JOURNEH_PROFILE } from '../store';
import { Modal, Field, Empty, Logo, Avatar } from '../ui';
import { fmtDate, diffDays } from '../util';
import type { State } from '../store';
import { LEILA_UID } from '../access';
import { LANG } from '../i18n';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);

/** Espace d'arrivée : Leïla est embauchée mais pas encore arrivée, elle n'a accès qu'à « Mon arrivée ». */
export const isPre = (s: State) => s.role === 'journeh' && !!s.onboarding && s.today < s.onboarding.startDate && s.config.access.pre.on;

const WELCOME = (start: string) => L(`Leïla, toute l’équipe Produit a hâte de t’accueillir le ${fmtDate(start, { day: true })}. Ton premier jour commence à 9 h par un petit-déjeuner avec l’équipe au 12 quai Rambaud, puis Léa, ta buddy, t’aide à t’installer. D’ici là, pose tes questions à Orla quand tu veux.`, `Leïla, the whole Product team can’t wait to welcome you on ${fmtDate(start, { day: true })}. Your first day starts at 9 am with breakfast with the team at 12 quai Rambaud, then Léa, your buddy, helps you settle in. Until then, ask Orla anything you like.`);

export function Portal() {
  const { s, act } = useStore();
  const o = s.onboarding;
  const [modal, setModal] = useState<null | 'sign' | 'video' | 'info' | 'pres' | 'el-onboarding' | 'el-securite' | 'survey'>(null);
  if (!o) {
    return (
      <>
        <div className="page-h"><div><div className="eyebrow">Espace candidate</div><h1>Bonjour Leïla</h1></div></div>
        <Empty>Ta candidature au poste de product project manager est en cours. Les messages d’Orféo arrivent aussi sous la cloche, en haut à droite.<br /><br /><button className="btn" onClick={() => act.go('mails')}>Voir mes messages</button></Empty>
      </>
    );
  }
  const started = s.today >= o.startDate;
  const d = diffDays(o.startDate, s.today);
  const tasks: { key: string; label: string; sub: string; done: boolean; avail: boolean; open: typeof modal }[] = [
    { key: 'sign', label: 'Signer ma promesse d’embauche', sub: 'Signature électronique, 1 minute', done: !!o.esigned, avail: !!o.sent.welcome, open: 'sign' },
    { key: 'video', label: 'Découvrir Orféo en vidéo', sub: '2 minutes avec Thomas, notre CEO', done: !!o.videoSeen, avail: !!o.esigned, open: 'video' },
    { key: 'info', label: L('Compléter les informations pour mon contrat', 'Complete the information for my contract'), sub: o.info?.birth ? L(`Envoyées à l’équipe RH. Ton identifiant Orla : ${LEILA_UID}`, `Sent to the HR team. Your Orla ID: ${LEILA_UID}`) : L('Identité, date de naissance, sécurité sociale, adresse, IBAN, personnes à charge', 'Identity, date of birth, social security, address, IBAN, dependants'), done: !!o.info, avail: !!o.sent.welcome, open: 'info' },
    { key: 'pres', label: 'Présentation de l’entreprise', sub: 'Notre histoire, nos clients, l’organisation', done: !!o.presentationSeen, avail: started, open: 'pres' },
    { key: 'el1', label: 'E-learning : bienvenue chez Orféo', sub: `${o.elearning.onboarding} % · 15 min · quiz final`, done: o.elearning.onboarding >= 100, avail: started, open: 'el-onboarding' },
    { key: 'el2', label: 'E-learning : bonnes pratiques de sécurité', sub: `${o.elearning.securite} % · 10 min · obligatoire`, done: o.elearning.securite >= 100, avail: started, open: 'el-securite' },
    { key: 'survey', label: 'Questionnaire : mes 3 premiers mois', sub: '5 questions, 2 minutes', done: !!o.survey, avail: !!o.sent.survey, open: 'survey' },
  ];
  const visible = tasks.filter(t => t.avail);
  return (
    <>
      <div className="page-h">
        <div><div className="eyebrow">{started ? 'Mon espace' : 'Mon arrivée chez Orféo'}</div><h1>Bonjour Leïla</h1>
          <p className="muted">{started ? (d === 0 ? 'Bienvenue pour ton premier jour !' : 'Content de te compter parmi nous.') : `Tu arrives le ${fmtDate(o.startDate, { day: true })}, dans ${d} jours. Voici ce qui t’attend.`}</p></div>
      </div>
      {!started && !!o.sent.welcome && (
        <div className="card pre-hero" data-testid="pre-hero">
          <div className="pre-msg">
            <div className="row"><Avatar name="Marc Dubois" hue={190} /><div><b>{L('Le mot de Marc', 'A word from Marc')}</b><div className="faint">{L('Head of Product, ton manager', 'Head of Product, your manager')}</div></div></div>
            <p style={{ marginTop: 10, lineHeight: 1.6 }}>{WELCOME(o.startDate)}</p>
            <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
              <button className="btn primary sm" onClick={() => setModal('video')}>{L('▶ Regarder la vidéo de bienvenue', '▶ Watch the welcome video')}</button>
              {s.config.access.pre.publicWelcome && <button className="btn ghost sm" onClick={() => act.go('bienvenue')} data-testid="pre-public">{L('Ouvrir le lien public, sans connexion', 'Open the public link, no sign-in')}</button>}
            </div>
          </div>
          <div className="pre-access">
            <span className="pill">{L('Connectée avec', 'Signed in with')} <span data-noi18n>{JOURNEH_PROFILE.email}</span></span>
            <p className="faint" style={{ marginTop: 6 }}>{L(`Accès limité à ton arrivée, avec ton mail perso et un code reçu par mail. Le ${fmtDate(o.startDate)}, tu te connectes avec ton compte Orféo et tout Orla s’ouvre.`, `Access limited to your arrival, with your personal email and a code sent by email. On ${fmtDate(o.startDate)}, you sign in with your Orféo account and all of Orla opens.`)}</p>
          </div>
        </div>
      )}
      <div className="grid-side">
        <div className="stack">
          <div className="card">
            <div className="card-h"><h3>À faire</h3><span className="faint">{visible.filter(t => t.done).length}/{visible.length}</span></div>
            {visible.length === 0 && <p className="faint">Ton mail de bienvenue arrive bientôt.</p>}
            <div className="col">
              {visible.map(t => (
                <div key={t.key} className="row" style={{ justifyContent: 'space-between', borderTop: '1px solid var(--line)', paddingTop: 10 }}>
                  <div><b style={{ textDecoration: t.done ? 'line-through' : 'none', color: t.done ? 'var(--ink-3)' : undefined }}>{t.label}</b><div className="faint">{t.sub}</div></div>
                  {t.done ? <span className="pill good">Fait</span> : <button className="btn primary sm" onClick={() => setModal(t.open)}>Commencer</button>}
                </div>
              ))}
            </div>
          </div>
          {o.events.length > 0 && (
            <div className="card"><h3 style={{ marginBottom: 8 }}>Mes invitations</h3>{o.events.map(e => <div key={e.id}><b>{e.title}</b><div className="faint">{fmtDate(e.date, { day: true })} à {e.time} · {e.place}</div></div>)}</div>
          )}
        </div>
        <div className="stack">
          <div className="card col">
            <h3>Mon manager</h3>
            <div className="row"><Avatar name="Marc Dubois" hue={190} /><div><b>Marc Dubois</b><div className="faint">Head of Product</div></div></div>
            <h4 style={{ marginTop: 8 }}>Mon buddy</h4>
            <div className="row"><Avatar name="Léa Fontaine" hue={140} /><div><b>Léa Fontaine</b><div className="faint">Cheffe de produit senior</div></div></div>
          </div>
          <div className="card col"><h3>Une question ?</h3><p className="faint">Demande à Orla : « Combien de jours de congés j’aurai en 2027 ? » ou « Où se garer à Lyon ? »</p></div>
        </div>
      </div>

      {modal === 'sign' && <SignModal onClose={() => setModal(null)} onSigned={() => setModal('video')} />}
      {modal === 'video' && <VideoModal onClose={() => { act.updateOnb({ videoSeen: true }); setModal(null); }} />}
      {modal === 'info' && <InfoModal onClose={() => setModal(null)} />}
      {modal === 'pres' && <PresModal onClose={() => { act.updateOnb({ presentationSeen: true }); setModal(null); }} />}
      {(modal === 'el-onboarding' || modal === 'el-securite') && <ElearningModal which={modal === 'el-onboarding' ? 'onboarding' : 'securite'} onClose={() => setModal(null)} />}
      {modal === 'survey' && <SurveyModal onClose={() => setModal(null)} />}
    </>
  );
}

function SignModal({ onClose, onSigned }: { onClose: () => void; onSigned: () => void }) {
  const { s, act } = useStore();
  const o = s.onboarding!;
  const [name, setName] = useState('');
  const [ok, setOk] = useState(false);
  return (
    <Modal wide title="Promesse d’embauche" sub="Signature électronique avancée, conforme eIDAS" onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Plus tard</button><button className="btn primary" disabled={!ok || name.trim().length < 3} onClick={() => { act.sign(); onSigned(); }}><Logo name="yousign" />Signer</button></>}>
      <div className="card flat" style={{ background: 'var(--surface-2)', lineHeight: 1.7 }}>
        <b>Orféo SAS</b>, 12 quai Rambaud, 69002 Lyon, propose à <b>Madame Leïla Karimi</b> un contrat à durée indéterminée au poste de <b>product project manager</b>, statut cadre, grade G8, à compter du <b>{fmtDate(o.startDate)}</b>.<br />
        Rémunération annuelle brute : <b>{o.hr?.salary ? Number(o.hr.salary).toLocaleString('fr-FR') : '50 000'} €</b>, assortie d’un bonus cible de {o.hr?.bonus || 10} %. Forfait annuel de 218 jours. Période d’essai de 4 mois renouvelable une fois.<br />
        Lieu de travail : Lyon, avec 2 jours de télétravail par semaine.
      </div>
      <label className="check"><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} /><span>J’ai lu et j’accepte les termes de cette promesse d’embauche.</span></label>
      <Field label="Tape ton nom complet pour signer"><input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="Leïla Karimi" /></Field>
      {name && <div className="sig">{name}</div>}
    </Modal>
  );
}

function VideoModal({ onClose }: { onClose: () => void }) {
  const slides = ['Orféo, 2014 : trois ingénieurs lyonnais et un entrepôt en carton', '600 logisticiens nous font confiance dans 9 pays', '340 personnes à Lyon, Paris, Nantes et Londres', 'Notre mission : zéro kilomètre inutile', 'Bienvenue Leïla !'];
  const [i, setI] = useState(0);
  return (
    <Modal wide title="Bienvenue chez Orféo" sub="Vidéo de présentation, 2 min" onClose={onClose} footer={<button className="btn primary" onClick={onClose}>J’ai regardé la vidéo</button>}>
      <div className="video" onClick={() => setI((i + 1) % slides.length)} style={{ cursor: 'pointer' }}>
        <div className="slide" key={i}><div><div style={{ fontSize: 12, opacity: .7, letterSpacing: '.1em', textTransform: 'uppercase' }}>Thomas Bernard, CEO</div><h2 style={{ fontSize: 26, marginTop: 8, color: '#fff' }}>{slides[i]}</h2></div></div>
        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 4, background: 'rgba(255,255,255,.2)' }}><div style={{ height: 4, width: `${((i + 1) / slides.length) * 100}%`, background: '#2fb3a7' }} /></div>
      </div>
      <p className="faint">Clique sur la vidéo pour avancer.</p>
    </Modal>
  );
}

function InfoModal({ onClose }: { onClose: () => void }) {
  const { s, act } = useStore();
  const [v, setV] = useState<Record<string, string>>({ firstName: 'Leïla', lastName: 'Karimi', email: JOURNEH_PROFILE.email, phone: JOURNEH_PROFILE.phone });
  const [deps, setDeps] = useState<{ name: string; relation: string; birth: string }[]>([]);
  const demo = () => { setV({ ...v, birthName: 'Karimi', birth: '1993-04-17', nationality: 'Française', passport: '19AK48213', passportEnd: '2029-06-30', ssn: '2 93 04 69 123 456 78', address: '24 rue Sainte-Hélène, 69002 Lyon', iban: 'FR76 3000 4000 0312 3456 7890 143', emergency: 'Reza Karimi, frère, 06 45 12 77 90' }); setDeps([{ name: 'Leyla Karimi', relation: 'enfant', birth: '2021-09-03' }]); };
  const f = (k: string, label: string, type = 'text') => <Field label={label}><input className={'input' + (v[k] ? ' filled' : '')} type={type} value={v[k] ?? ''} onChange={e => setV({ ...v, [k]: e.target.value })} /></Field>;
  return (
    <Modal wide title={L('Informations pour mon contrat', 'Information for my contract')} sub="Nécessaires pour ton contrat et ta paie. Visibles uniquement par l’équipe RH." onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Plus tard</button><button className="btn primary" disabled={!v.ssn || !v.address || !v.birth} onClick={() => { act.updateOnb({ info: { ...v, date: s.today }, dependents: deps }); act.toast(v.birth ? L(`Informations envoyées à l’équipe RH. Aucun doublon trouvé (prénom, nom, date de naissance) : ton identifiant Orla est ${LEILA_UID}`, `Information sent to the HR team. No duplicate found (first name, last name, date of birth): your Orla ID is ${LEILA_UID}`) : 'Informations envoyées à l’équipe RH'); onClose(); }}>Envoyer</button></>}>
      <div className="callout"><span className="ico">✓</span><div>Nom, mail et téléphone sont repris de ta candidature. <button className="btn sm" onClick={demo}>Remplir avec mes informations (démo)</button></div></div>
      <h4>Identité</h4>
      <div className="grid2">{f('firstName', 'Prénom')}{f('lastName', 'Nom')}{f('birthName', 'Nom de naissance')}{f('birth', 'Date de naissance', 'date')}{f('nationality', 'Nationalité')}{f('passport', 'N° de passeport')}{f('passportEnd', 'Expiration du passeport', 'date')}{f('ssn', 'N° de sécurité sociale')}</div>
      <h4>Coordonnées</h4>
      <div className="grid2">{f('address', 'Adresse')}{f('phone', 'Téléphone')}{f('iban', 'IBAN pour le salaire')}{f('emergency', 'Contact en cas d’urgence')}</div>
      <h4>Personnes à charge</h4>
      {deps.map((d, i) => <div key={i} className="row"><span className="pill">{d.name}</span><span className="faint">{d.relation}, née le {fmtDate(d.birth)}</span></div>)}
      <div><button className="btn sm" onClick={() => setDeps([...deps, { name: 'Nouvelle personne', relation: 'enfant', birth: '2020-01-01' }])}>Ajouter une personne à charge</button></div>
    </Modal>
  );
}

function PresModal({ onClose }: { onClose: () => void }) {
  const cards = [
    ['Notre histoire', 'Créée en 2014 à Lyon, Orféo aide les logisticiens à planifier et suivre leurs livraisons. Série B en 2023.'],
    ['Nos clients', '600 logisticiens et transporteurs, de la PME régionale aux groupes européens.'],
    ['L’organisation', '8 départements. Le Produit compte 22 personnes réparties en 4 squads.'],
    ['Nos valeurs', 'Clarté, exigence bienveillante, zéro kilomètre inutile.'],
  ];
  return (
    <Modal wide title="Présentation d’Orféo" onClose={onClose} footer={<button className="btn primary" onClick={onClose}>Terminer</button>}>
      <div className="grid2">{cards.map(([t, b]) => <div key={t} className="card flat"><h3>{t}</h3><p className="muted" style={{ marginTop: 6 }}>{b}</p></div>)}</div>
    </Modal>
  );
}

function ElearningModal({ which, onClose }: { which: 'onboarding' | 'securite'; onClose: () => void }) {
  const { s, act } = useStore();
  const o = s.onboarding!;
  const pct = o.elearning[which];
  const [answer, setAnswer] = useState<number | null>(null);
  const course = which === 'onboarding'
    ? { title: 'Bienvenue chez Orféo', chapters: ['Notre métier en 5 minutes', 'Les outils du quotidien', 'Qui fait quoi'], q: 'Combien de logisticiens utilisent Orféo ?', opts: ['60', '600', '6 000'], ok: 1 }
    : { title: 'Bonnes pratiques de sécurité', chapters: ['Mots de passe et double authentification', 'Reconnaître un hameçonnage', 'Données clients et RGPD'], q: 'Un mail du « CEO » te demande un virement urgent. Que fais-tu ?', opts: ['Je fais le virement', 'Je signale le mail à l’IT', 'Je réponds pour vérifier'], ok: 1 };
  const step = Math.min(3, Math.floor(pct / 25));
  const setPct = (n: number) => act.updateOnb({ elearning: { ...o.elearning, [which]: n } });
  return (
    <Modal title={course.title} sub="Module SCORM généré par Orla à partir des documents internes" onClose={onClose}
      footer={pct >= 100 ? <button className="btn primary" onClick={onClose}>Terminer</button> : step < 3 ? <button className="btn primary" onClick={() => setPct(pct + 25)}>Chapitre suivant</button> : <button className="btn primary" disabled={answer === null} onClick={() => { if (answer === course.ok) { setPct(100); act.toast('Module validé, bravo !'); } else act.toast('Pas tout à fait, réessaie'); }}>Valider ma réponse</button>}>
      <div className="progress"><i style={{ width: `${pct}%` }} /></div>
      {pct >= 100 ? <div className="callout"><span className="ico">✓</span><div>Module terminé. Il apparaît dans ton historique de formation.</div></div> : step < 3 ? (
        <div className="card flat"><span className="faint">Chapitre {step + 1} sur 3</span><h3 style={{ marginTop: 4 }}>{course.chapters[step]}</h3><p className="muted" style={{ marginTop: 6 }}>Contenu interactif du chapitre : une courte vidéo, deux cartes à retourner et un exemple tiré du quotidien d’Orféo.</p></div>
      ) : (
        <div className="col"><b>Quiz : {course.q}</b>{course.opts.map((x, i) => <label key={x} className="check"><input type="radio" name="q" checked={answer === i} onChange={() => setAnswer(i)} /><span>{x}</span></label>)}</div>
      )}
    </Modal>
  );
}

function SurveyModal({ onClose }: { onClose: () => void }) {
  const { s, act } = useStore();
  const qs = s.config.surveyQuestions;
  const [a, setA] = useState<Record<number, string>>({});
  return (
    <Modal title="Mes trois premiers mois chez Orféo" sub="Tes réponses aident à améliorer l’accueil des prochains arrivants." onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Plus tard</button><button className="btn primary" onClick={() => { act.updateOnb({ survey: a }); act.toast('Merci pour tes réponses !'); onClose(); }}>Envoyer</button></>}>
      {qs.map((q, i) => (
        <Field key={i} label={`${i + 1}. ${q.q}`}>
          {q.type === 'note' ? <div className="row">{[1, 2, 3, 4, 5].map(n => <button key={n} className={'btn sm' + (a[i] === String(n) ? ' primary' : '')} onClick={() => setA({ ...a, [i]: String(n) })}>{n}</button>)}</div>
            : q.type === 'choix' ? <div className="row">{q.options!.map(op => <button key={op} className={'btn sm' + (a[i] === op ? ' primary' : '')} onClick={() => setA({ ...a, [i]: op })}>{op}</button>)}</div>
              : <textarea className="input" rows={3} value={a[i] ?? ''} onChange={e => setA({ ...a, [i]: e.target.value })} />}
        </Field>
      ))}
    </Modal>
  );
}

/** Message de bienvenue public : lien du mail de bienvenue, lisible sans connexion, puis connexion par code sur le mail perso. */
export function PublicWelcome() {
  const { s, act } = useStore();
  const o = s.onboarding;
  const cfg = s.config.access;
  const start = o?.startDate ?? '2027-02-01';
  const [step, setStep] = useState<'msg' | 'login' | 'code'>(cfg.pre.publicWelcome ? 'msg' : 'login');
  const [mail, setMail] = useState(JOURNEH_PROFILE.email);
  const [code, setCode] = useState('');
  const [play, setPlay] = useState(false);
  const enter = () => { act.setRole('journeh'); act.go('portail'); act.toast(L(`Connectée avec ${mail}`, `Signed in with ${mail}`)); };
  return (
    <div className="pub-welcome" data-testid="pub-welcome" data-step={step}>
      <div className="pub-top"><span className="brand-mark">O</span><b>Orféo</b><span className="faint">{step === 'msg' ? L('Lien personnel, sans connexion', 'Personal link, no sign-in') : L('Espace d’arrivée', 'Arrival space')}</span>
        <button className="btn ghost sm" style={{ marginLeft: 'auto' }} onClick={() => act.go(s.from && s.from !== 'bienvenue' ? s.from : 'accueil')}>{L('Quitter l’aperçu', 'Leave preview')}</button></div>
      {step === 'msg' && <div className="pub-card">
        <div className="eyebrow">{L('Bienvenue chez Orféo', 'Welcome to Orféo')}</div>
        <h1>{L('Bonjour Leïla', 'Hello Leïla')}</h1>
        {play ? <VideoPlayer /> : <button className="video" style={{ cursor: 'pointer', border: 0, width: '100%' }} onClick={() => setPlay(true)} aria-label={L('Lire la vidéo', 'Play the video')} data-testid="pub-play"><div><div style={{ fontSize: 40 }}>▶</div><div style={{ opacity: .8 }}>{L('Thomas Bernard, CEO, et l’équipe Produit · 2 min', 'Thomas Bernard, CEO, and the Product team · 2 min')}</div></div></button>}
        <div className="row" style={{ marginTop: 14 }}><Avatar name="Marc Dubois" hue={190} /><div><b>Marc Dubois</b><div className="faint">{L('Head of Product, ton manager', 'Head of Product, your manager')}</div></div></div>
        <p style={{ lineHeight: 1.6 }}>{WELCOME(start)}</p>
        <div className="callout"><span className="ico">✍</span><div>{L('Pour signer ta promesse d’embauche et donner les informations de ton contrat, connecte-toi à ton espace d’arrivée avec ton mail perso. Pas de mot de passe à créer.', 'To sign your offer letter and give your contract information, sign in to your arrival space with your personal email. No password to create.')}</div></div>
        <button className="btn primary" data-testid="pub-login" onClick={() => setStep('login')}>{L('Accéder à mon espace d’arrivée', 'Go to my arrival space')}</button>
      </div>}
      {step === 'login' && <div className="pub-card narrow">
        <h2>{L('Ton espace d’arrivée', 'Your arrival space')}</h2>
        <p className="faint">{L('Indique le mail que tu as donné pendant ton recrutement. Tu reçois un code à usage unique.', 'Enter the email you gave during hiring. You get a one-time code.')}</p>
        <Field label={L('Mail perso', 'Personal email')}><input className="input" value={mail} onChange={e => setMail(e.target.value)} data-noi18n /></Field>
        <button className="btn primary" data-testid="pub-send" disabled={!mail.includes('@')} onClick={() => setStep('code')}>{L('Recevoir mon code', 'Get my code')}</button>
      </div>}
      {step === 'code' && <div className="pub-card narrow">
        <h2>{L('Code envoyé', 'Code sent')}</h2>
        <p className="faint">{L(`Un code à 6 chiffres vient d’être envoyé à ${mail}. Il est valable 10 minutes.`, `A 6-digit code was just sent to ${mail}. It is valid for 10 minutes.`)}</p>
        <Field label={L('Code', 'Code')}><input className="input" inputMode="numeric" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" /></Field>
        <div className="row"><button className="btn sm ghost" data-testid="pub-demo-code" onClick={() => setCode('482913')}>{L('Démo : code reçu par mail', 'Demo: code received by email')}</button></div>
        <button className="btn primary" data-testid="pub-enter" disabled={code.length < 6} onClick={enter}>{L('Me connecter', 'Sign in')}</button>
      </div>}
      <p className="faint pub-foot">{L(`Lien valable jusqu’au ${fmtDate(start)}. À partir de ton premier jour, tu te connectes avec ton compte Orféo.`, `Link valid until ${fmtDate(start)}. From your first day, you sign in with your Orféo account.`)}</p>
    </div>
  );
}

function VideoPlayer() {
  const slides = ['Orféo, 2014 : trois ingénieurs lyonnais et un entrepôt en carton', '600 logisticiens nous font confiance dans 9 pays', '340 personnes à Lyon, Paris, Nantes et Londres', 'Notre mission : zéro kilomètre inutile', 'Bienvenue Leïla !'];
  const [i, setI] = useState(0);
  return (
    <div className="video" onClick={() => setI((i + 1) % slides.length)} style={{ cursor: 'pointer' }}>
      <div className="slide" key={i}><div><div style={{ fontSize: 12, opacity: .7, letterSpacing: '.1em', textTransform: 'uppercase' }}>Thomas Bernard, CEO</div><h2 style={{ fontSize: 24, marginTop: 8, color: '#fff' }}>{slides[i]}</h2></div></div>
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 4, background: 'rgba(255,255,255,.2)' }}><div style={{ height: 4, width: `${((i + 1) / slides.length) * 100}%`, background: '#2fb3a7' }} /></div>
    </div>
  );
}
