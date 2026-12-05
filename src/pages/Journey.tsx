// Le parcours de Leïla, étape par étape, vu par la collaboratrice, son manager, la recruteuse et les RH.
import { MOVE_L, qualifyMove } from '../moves';
import React, { useState } from 'react';
import { LANG } from '../i18n';
import { LEILA_UID, LEILA_BIRTH } from '../access';
import { useStore, State, needsCeo } from '../store';
import { Role } from '../data';
import { Avatar } from '../ui';
import { fmtDate, euros } from '../util';
import { CHAPTERS, chapterAt, playTo, leilaOf, JLens, Done, SAL2, BASE_SALARY, bonus2027 } from '../journey';
import { meOf, workdays } from '../selfservice';
import { SkillsCard, StrengthsPick, LevelDots, ProofPills } from './Skills';
import { whoKnows, matchJob, MOB_JOB, slotsFor, draftMotivation, levelL, suggestFor, reasonsOf, gapsOf } from '../skills';
import { LEILA_SKILLS } from '../journey';

type Ctx = { s: State; d: Done; act: ReturnType<typeof useStore>['act']; set: ReturnType<typeof useStore>['set'] };
type Link = { label: string; role: Role; page: string; arg?: string };
type LensView = { text: string; w?: React.ReactNode; links?: Link[] };

const LENS: { k: JLens; l: string }[] = [{ k: 'collab', l: 'Leïla' }, { k: 'manager', l: 'Son manager' }, { k: 'recruteur', l: 'La recruteuse' }, { k: 'rh', l: 'HRBP et DRH' }, { k: 'admin', l: 'Admin HRIS' }];
const lensOfRole = (r: Role): JLens => (r === 'journeh' ? 'collab' : r === 'manager' ? 'manager' : r === 'recruteur' ? 'recruteur' : r === 'rh' ? 'admin' : 'rh');
const REORG_I = CHAPTERS.findIndex(c => c.id === 'reorg');
const who = (k: JLens, i: number) => k === 'collab' ? { n: 'Leïla Karimi', r: i < 2 ? 'Candidate' : 'Collaboratrice', h: 12 } : k === 'manager' ? (i >= REORG_I ? { n: 'Claire Moreau', r: 'Manager depuis juin 2029', h: 280 } : { n: 'Marc Dubois', r: 'Head of Product', h: 210 }) : k === 'recruteur' ? { n: 'Lucie Garnier', r: 'Chargée de recrutement', h: 330 } : k === 'admin' ? { n: 'Camille Laurent', r: 'Admin HRIS', h: 190 } : { n: 'Inès Haddad', r: 'HRBP, avec Hélène Marchal, DRH', h: 300 };

export function JourneyPage() {
  const { s, act, set } = useStore();
  const [argI, argL] = (s.pageArg ?? '').split(':');
  const cur = chapterAt(s.today);
  const [sel, setSel] = useState(argI ? Number(argI) : cur);
  const [lens, setLens] = useState<JLens>((argL as JLens) || lensOfRole(s.role));
  const c = CHAPTERS[sel];
  const ctx: Ctx = { s, d: s.journey.done, act, set };
  const v = VIEWS[c.id]?.[lens]?.(ctx) ?? { text: 'Rien de particulier à cette étape pour cette personne.' };
  const W = who(lens, sel);
  const L = leilaOf(s);
  const play = () => { set(st => playTo(st, sel)); act.toast(`Démo placée au ${fmtDate(c.date)}`); };
  const open = (l: Link) => { act.setRole(l.role); setTimeout(() => act.go(l.page, l.arg), 0); };
  const state = sel < cur ? 'passee' : sel === cur ? 'en_cours' : 'a_venir';
  return (
    <>
      <div className="page-h">
        <div><div className="eyebrow">Employee journey</div><h1>Le parcours de Leïla Karimi</h1><p className="muted">De l’expression du besoin à sa réembauche à Londres, vu par chaque acteur. Choisis une étape et un point de vue.</p></div>
        <div className="jn-me"><Avatar name="Leïla Karimi" hue={12} size="lg" /><div><b>{L.title}</b><small className="faint">{L.grade} · {L.dept} · {L.location}</small><small className="faint">{({ candidat: 'Candidate', preboarding: 'Préboarding', actif: 'En poste', parti: 'Partie', alumni: 'Alumni' } as const)[L.status]} · {L.currency === '£' ? '£' + L.salary.toLocaleString('en-GB') : euros(L.salary)}</small></div></div>
      </div>
      <div className="jn">
        <ol className="jn-steps" aria-label="Étapes du parcours">
          {CHAPTERS.map((x, i) => (
            <li key={x.id}><button className={'jn-step' + (i === sel ? ' on' : '') + (i < cur ? ' past' : i === cur ? ' now' : '')} onClick={() => setSel(i)} aria-current={i === sel}>
              <span className="jn-n num">{x.n}</span><span><b>{x.short}</b><small className="faint">{fmtDate(x.date, { short: true })}</small></span>
            </button></li>
          ))}
        </ol>
        <section className="card jn-main">
          <div className="jn-h">
            <div><span className="pill accent">{c.tag}</span> <span className={'pill ' + (state === 'en_cours' ? 'good' : state === 'passee' ? '' : 'info')}>{state === 'en_cours' ? 'Étape en cours' : state === 'passee' ? 'Étape passée' : 'À venir'}</span>
              <h2>{c.n}. {c.title}</h2><p className="faint">{fmtDate(c.date, { day: true })}</p></div>
            {s.today !== c.date && <button className="btn primary" onClick={play}>▶ Jouer cette étape</button>}
          </div>
          <p className="jn-story">{c.story}</p>
          <div className="tabs jn-lens" role="tablist">{LENS.map(x => <button key={x.k} role="tab" className={'tab' + (lens === x.k ? ' active' : '')} aria-selected={lens === x.k} onClick={() => setLens(x.k)}>{x.l}</button>)}</div>
          <div className="jn-who"><Avatar name={W.n} hue={W.h} size="md" /><div><b>{W.n}</b><small className="faint">{W.r}</small></div></div>
          <p className="jn-text">{v.text}</p>
          {SAY[c.id + ':' + lens] && <p className="jn-say"><span className="ai-chip">Orla</span> À la voix : « {SAY[c.id + ':' + lens]} »</p>}
          {v.w && <div className="jn-w">{v.w}</div>}
          {!!v.links?.length && <div className="row jn-links">{v.links.map(l => <button key={l.label} className="btn sm" onClick={() => open(l)}>↗ {l.label}</button>)}</div>}
          {s.today !== c.date && sel > cur && <p className="faint" style={{ marginTop: 10, fontSize: 12.5 }}>Astuce : « Jouer cette étape » avance la date et complète les étapes précédentes pour que tout soit cohérent dans l’outil.</p>}
          <div className="row jn-nav"><button className="btn ghost sm" disabled={sel === 0} onClick={() => setSel(sel - 1)}>← Étape précédente</button><button className="btn ghost sm" disabled={sel === CHAPTERS.length - 1} onClick={() => setSel(sel + 1)}>Étape suivante →</button></div>
        </section>
      </div>
    </>
  );
}

const SAY: Record<string, string> = {
  'besoin:manager': 'Crée deux positions de product project manager dans mon équipe', 'besoin:rh': 'Valide les positions en attente', 'recrut:recruteur': 'Passe Leïla en entretien', 'onb:manager': 'Crée un petit-déjeuner d’accueil pour Leïla',
  'secu:collab': 'Lance ma formation sécurité', 'conges:collab': 'Pose-moi du 19 au 30 juillet en congés', 'conges:manager': 'Valide les congés de Leïla', 'anniv:manager': 'Envoie un kudos à Leïla',
  'revue:collab': 'Je veux faire mon auto-évaluation', 'revue:manager': 'Évalue Leïla, je lui mets 4', 'augm:manager': 'Propose 6 % d’augmentation pour Leïla', 'augm:rh': 'Valide la revue de rémunération', 'augm:collab': 'Explique-moi mon augmentation',
  'key:manager': 'Propose Leïla en key people', 'key:rh': 'Marque Leïla high potential', 'path:collab': 'Inscris-moi au parcours manager', 'path:manager': 'Valide l’inscription de Leïla au parcours',
  'skills:collab': 'Ajoute mes compétences à mon profil', 'skills:manager': 'Recommande Leïla en optimisation de tournées : ses tournées test ont réduit de 12 % les kilomètres à vide', 'skills:rh': 'Qui est expert en optimisation de tournées ?', 'skills:admin': 'Seul le manager peut recommander une compétence',
  'mobilite:collab': 'Cale un point avec mon manager pour parler de l’offre de product manager', 'mobilite:recruteur': 'Quels sont les candidats internes ?', 'mobilite:admin': 'Pousse les offres internes après 12 mois dans le poste',
  'promo:manager': 'Propose la promotion de Leïla', 'promo:rh': 'Valide la promotion de Leïla', 'move:collab': 'J’ai déménagé au 8 rue Michel Servient, 69003 Lyon', 'reorg:rh': 'Applique la réorganisation',
  'engag:collab': 'Ouvre le baromètre d’engagement', 'engag:rh': 'Planifie des stay interviews', 'depart:collab': 'Si je démissionne, combien me sera payé ?', 'rehire:recruteur': 'Recontacte Leïla', 'rehire:rh': 'Où en est Leïla ?',
  'newhr:admin': 'Donne à Sophie Arnaud les droits HRBP sur le Marketing', 'revue:admin': 'Lance la campagne d’évaluation de la performance', 'augm:admin': 'Lance la campagne de rémunération', 'reorg:admin': 'Rattache l’équipe de Marc, fusionne Marketing et Branding, puis nomme Sophie HRBP de la position de Bastien',
};

// ---------- Petits composants ----------
const Done_ = ({ children }: { children: React.ReactNode }) => <div className="callout"><span className="ico">✓</span><div>{children}</div></div>;
const Seg = ({ v, n = 5, on }: { v?: number; n?: number; on: (x: number) => void }) => <div className="seg" role="group">{Array.from({ length: n }, (_, i) => i + 1).map(x => <button key={x} className={v === x ? 'on' : ''} onClick={() => on(x)}>{x}</button>)}</div>;
const Bar = ({ pc, warn }: { pc: number; warn?: boolean }) => <div className="pbar"><span style={{ width: Math.min(100, pc) + '%', background: warn ? 'var(--signal)' : undefined }} /></div>;
function Quiz({ qs, onDone, label }: { qs: [string, string[], number][]; onDone: () => void; label: string }) {
  const [i, setI] = useState(-1); const [ok, setOk] = useState(0); const [pick, setPick] = useState<number | null>(null);
  if (i < 0) return <button className="btn primary sm" onClick={() => setI(0)}>{label}</button>;
  if (i >= qs.length) return <Done_>Module terminé, {ok}/{qs.length} bonnes réponses. <button className="btn sm primary" style={{ marginLeft: 8 }} onClick={onDone}>Valider le module</button></Done_>;
  const [q, opts, good] = qs[i];
  return (
    <div className="jn-quiz"><small className="faint">Question {i + 1} sur {qs.length}</small><b>{q}</b>
      <div className="col" style={{ gap: 6 }}>{opts.map((o, k) => <button key={o} className={'jn-opt' + (pick === k ? (k === good ? ' good' : ' bad') : '')} disabled={pick !== null} onClick={() => { setPick(k); if (k === good) setOk(ok + 1); }}>{o}</button>)}</div>
      {pick !== null && <button className="btn sm primary" onClick={() => { setPick(null); setI(i + 1); }}>Suivant</button>}
    </div>
  );
}
const Letter = ({ title, rows, sign }: { title: string; rows: [string, string][]; sign: string }) => (
  <div className="jn-letter"><b>{title}</b><dl className="kv">{rows.map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>)}</dl><small className="faint">{sign}</small></div>
);

// ---------- Contenu de chaque étape ----------
const TEAM_COMP = [{ n: 'Léa Fontaine', sal: 61000, g: 'G9', mid: 58000, perf: 'Exceptionnel', p: 4 }, { n: 'Hugo Martin', sal: 52500, g: 'G9', mid: 58000, perf: 'Au-dessus des attentes', p: 5 }, { n: 'Sami Benali', sal: 47000, g: 'G8', mid: 50000, perf: 'Conforme aux attentes', p: 3 }];
/** Qualification de la promotion de Leïla : G8 vers G9, +8 %, selon la règle de l'admin. */
const promoQ = (s: { config: { moves: Parameters<typeof qualifyMove>[3] } }) => qualifyMove('G8', 'G9', 8, s.config.moves);
const MODULES = ['Posture et rôle du manager', 'Donner du feedback qui fait progresser', 'Recruter sans biais', 'Piloter avec des objectifs', 'Droit social pour managers', 'Conduire le changement'];

const VIEWS: Record<string, Partial<Record<JLens, (c: Ctx) => LensView>>> = {
  besoin: {
    manager: () => ({ text: 'Marc dit à Orla : « crée deux positions de product project manager dans mon équipe ». Orla reprend la job family, propose le grade G8, rédige la fiche de poste et envoie en validation.', links: [{ label: 'Faire la demande avec Orla (Admin HRIS)', role: 'rh', page: 'positions' }, { label: 'Mon équipe de Marc', role: 'manager', page: 'equipe' }] }),
    rh: ({ s }) => ({ text: (needsCeo('G8', s.config) ? 'Hélène valide les positions, puis Thomas, le CEO : le G8 atteint le seuil de validation du CEO.' : `Hélène valide seule : le G8 est sous le seuil de validation du CEO (${s.config.ceoGradeThreshold}).`) + ' Inès voit les positions à recruter apparaître dans l’organigramme de son périmètre.', links: [{ label: 'Valider en tant que DRH', role: 'drh', page: 'positions' }, { label: 'Mon périmètre d’Inès', role: 'hrbp', page: 'scope' }] }),
    recruteur: () => ({ text: 'Lucie est affectée aux positions dès leur création. Elles arrivent dans son onglet Recrutement, filtrées sur « Affectées à moi ».', links: [{ label: 'Recrutement de Lucie', role: 'recruteur', page: 'recrutement' }] }),
    collab: () => ({ text: 'Leïla est encore product owner chez Kardinal. Elle n’existe pas encore dans le SIRH.' }),
  },
  recrut: {
    recruteur: () => ({ text: 'Lucie transforme les positions en annonce avec le modèle Orféo et Orla, diffuse, source sur LinkedIn, trie les 20 candidatures, invite en entretien, dicte la fiche, embauche Leïla et répond aux autres.', links: [{ label: 'Ouvrir le recrutement', role: 'recruteur', page: 'recrutement' }] }),
    manager: () => ({ text: 'Marc reçoit un point d’étape de Lucie avec les meilleurs profils, rencontre Leïla en entretien et donne son avis.', links: [{ label: 'Voir côté manager', role: 'manager', page: 'recrutement' }] }),
    rh: () => ({ text: 'La rémunération actuelle et les prétentions de Leïla, saisies en entretien, alimentent le benchmark de rémunération de façon anonyme.', links: [{ label: 'Compensation', role: 'hrbp', page: 'benchmark' }] }),
    collab: () => ({ text: 'Leïla postule, choisit un créneau d’entretien dans son mail, puis reçoit sa promesse d’embauche à signer en ligne.', links: [{ label: 'Son espace candidate', role: 'journeh', page: 'portail' }] }),
  },
  onb: {
    collab: () => ({ text: 'Avant son arrivée, Leïla signe sa promesse, complète ses informations, regarde la vidéo de bienvenue. Le premier jour, ses e-learnings l’attendent.', links: [{ label: 'Mon arrivée', role: 'journeh', page: 'portail' }] }),
    manager: () => ({ text: 'Marc reçoit ses consignes et une checklist : planning de la première semaine, buddy, matériel, moment d’accueil. Il crée le petit-déjeuner d’accueil avec Orla.', links: [{ label: 'Mon équipe de Marc', role: 'manager', page: 'equipe' }] }),
    recruteur: () => ({ text: 'Lucie suit l’avancement de l’onboarding de ses recrues du trimestre : fait et reste à faire.', links: [{ label: 'Onboarding de Lucie', role: 'recruteur', page: 'onboarding' }] }),
    rh: () => ({ text: 'Inès voit l’arrivée dans les événements RH de son périmètre, l’IT reçoit la liste des arrivées automatiquement.', links: [{ label: 'Mon périmètre', role: 'hrbp', page: 'scope' }, { label: 'Onboarding', role: 'hrbp', page: 'onboarding' }] }),
  },
  secu: {
    collab: ({ d, act, set }) => ({ text: 'Le module « Reconnaître un phishing » est obligatoire dans les 15 premiers jours. Il dure 12 minutes et se termine par un quiz.', w: d.secu ? <Done_>Module validé, attestation enregistrée dans ton parcours de formation.</Done_> : <Quiz label="Commencer le module (12 min)" qs={[['Un mail de la DSI te demande ton mot de passe pour une mise à jour. Que fais-tu ?', ['Je réponds vite', 'Je le signale avec le bouton Phishing', 'Je transfère à mon équipe'], 1], ['Quel indice trahit souvent un phishing ?', ['Une adresse d’expéditeur proche mais différente', 'Un logo Orféo', 'Un mail en français'], 0], ['Tu as cliqué par erreur. Et maintenant ?', ['Rien, ce n’est pas grave', 'Je préviens l’IT tout de suite', 'J’éteins mon ordinateur et je pars'], 1]]} onDone={() => { act.jdone({ secu: true }); set(s => ({ ...s, onboarding: s.onboarding && { ...s.onboarding, elearning: { ...s.onboarding.elearning, securite: 100 } } })); act.toast('Formation sécurité validée'); }} /> }),
    manager: ({ d }) => ({ text: 'Marc voit qui, dans son équipe, n’a pas encore suivi la formation obligatoire. Une relance part automatiquement à J+10.', w: <div className="jn-list">{[['Leïla Karimi', d.secu], ['Hugo Martin', true], ['Sami Benali', true], ['Élise Morel', false]].map(([n, ok]) => <div key={String(n)} className="row" style={{ justifyContent: 'space-between' }}><span>{n}</span><span className={'pill ' + (ok ? 'good' : 'warn')}>{ok ? 'Validée' : 'À faire'}</span></div>)}</div> }),
    rh: ({ d }) => ({ text: 'Côté RH, on suit la conformité par équipe : c’est une obligation de l’entreprise, pas une option.', w: <div className="jn-list">{[['Produit', d.secu ? 96 : 92], ['Tech', 98], ['Sales', 81], ['Customer Success', 88]].map(([n, pc]) => <div key={String(n)}><div className="row" style={{ justifyContent: 'space-between' }}><span>{n}</span><b className="num">{pc} %</b></div><Bar pc={Number(pc)} warn={Number(pc) < 85} /></div>)}</div> }),
  },
  enq: {
    collab: ({ d }) => ({ text: 'Trois mois après son arrivée, Leïla reçoit un questionnaire de 5 questions. Ses réponses ne sont jamais montrées individuellement.', w: d.survey ? <Done_>Réponses envoyées. Merci Leïla.</Done_> : undefined, links: [{ label: 'Répondre dans Mon arrivée', role: 'journeh', page: 'portail' }] }),
    recruteur: () => ({ text: 'Lucie voit la synthèse des questionnaires à 3 mois sur l’ensemble de ses recrutements, uniquement à partir de 5 réponses, et des verbatims anonymisés.', links: [{ label: 'Synthèse dans Onboarding', role: 'recruteur', page: 'onboarding' }] }),
    manager: () => ({ text: 'Marc ne voit pas les réponses de Leïla. Il reçoit seulement un rappel pour faire le point de fin de période d’essai.' }),
    rh: () => ({ text: 'Inès et Hélène voient les tendances par équipe et par recruteur, avec le même seuil de confidentialité.', links: [{ label: 'Onboarding, vue RH', role: 'hrbp', page: 'onboarding' }] }),
  },
  conges: {
    collab: ({ s, d, act }) => {
      const m = meOf({ ...s, role: 'journeh' });
      const n = workdays('2027-07-19', '2027-07-30');
      const lv = s.mine.leaves.find(l => l.who === 'journeh' && l.from === '2027-07-19');
      return { text: 'Leïla dit simplement à Orla : « pose-moi du 19 au 30 juillet ». Orla compte les jours ouvrés, vérifie le solde et prépare la demande.',
        w: lv ? <Done_>Demande envoyée à Marc : {lv.days} jours de congés payés du 19 au 30 juillet. Statut : {lv.status === 'validee' ? 'validée' : lv.status === 'refusee' ? 'refusée' : 'en attente'}.</Done_>
          : <div className="jn-req"><div className="gmsg me"><div className="gbub">Pose-moi du 19 au 30 juillet</div></div><div className="gmsg vela"><span className="ai-orb xs" /><div className="gbub">Du lundi 19 au vendredi 30 juillet, cela fait {n} jours ouvrés. Il te restera {m.cp.left - n} jours de congés payés. J’envoie la demande à Marc ?</div></div>
            <button className="btn primary sm" onClick={() => { act.addLeave({ who: 'journeh', type: 'Congés payés', from: '2027-07-19', to: '2027-07-30', days: n }); act.jdone({ leaveAsked: true }); act.toast('Demande envoyée à Marc'); }}>Oui, envoyer</button></div>,
        links: [{ label: 'Le faire avec Orla', role: 'journeh', page: 'accueil' }] };
    },
    manager: ({ s, act }) => {
      const lv = s.mine.leaves.find(l => l.who === 'journeh' && l.from === '2027-07-19');
      return { text: 'Marc reçoit la demande dans ses actions à faire, avec le planning de l’équipe sur la période pour décider en un coup d’œil.',
        w: !lv ? <p className="faint">Pas encore de demande. Fais-la depuis le point de vue de Leïla.</p> : <div className="jn-req">
          <div className="row" style={{ justifyContent: 'space-between' }}><b>Leïla Karimi · 10 jours du 19 au 30 juillet</b><span className={'pill ' + (lv.status === 'validee' ? 'good' : lv.status === 'refusee' ? 'bad' : 'warn')}>{lv.status === 'validee' ? 'Validée' : lv.status === 'refusee' ? 'Refusée' : 'À valider'}</span></div>
          <div className="jn-cal">{['Léa', 'Hugo', 'Sami', 'Leïla'].map((p, k) => <div key={p} className="row"><span style={{ width: 52 }}>{p}</span><div className="jn-cal-l">{Array.from({ length: 10 }, (_, i) => <span key={i} className={(p === 'Leïla') || (p === 'Hugo' && i >= 5) ? 'off' : ''} />)}</div>{k === 1 && <small className="faint">26 au 30</small>}</div>)}</div>
          <small className="faint">Une seule autre absence sur la période, l’équipe reste couverte.</small>
          {lv.status !== 'validee' && lv.status !== 'refusee' && <div className="row"><button className="btn primary sm" onClick={() => { act.setLeave(lv.id, 'validee'); act.jdone({ leaveOk: true }); act.toast('Congés validés, Leïla est prévenue'); }}>Valider</button><button className="btn ghost sm" onClick={() => act.setLeave(lv.id, 'refusee')}>Refuser</button></div>}
        </div> };
    },
    rh: () => ({ text: 'Aucune action RH : la demande suit le circuit manager. Les compteurs et le planning se mettent à jour, et la paie reçoit l’absence à la clôture du mois.' }),
    recruteur: () => ({ text: 'Rien à faire pour Lucie à cette étape.' }),
  },
  anniv: {
    collab: ({ d }) => ({ text: 'Un an chez Orféo. Orla lui envoie son année en chiffres et l’équipe la félicite sur le fil d’actualité.', w: <div className="jn-anniv"><div className="jn-big">🎉 1 an</div><div className="jn-stats">{[['3', 'objectifs atteints'], ['2', 'formations suivies'], ['14', 'entretiens clients menés'], [d.annivKudos ? '9' : '8', 'kudos reçus']].map(([a, b]) => <div key={b}><b className="num">{a}</b><small className="faint">{b}</small></div>)}</div>{d.annivKudos && <small>Marc : « Un an déjà, merci pour la refonte du suivi des livraisons ! »</small>}</div> }),
    manager: ({ d, act }) => ({ text: 'La veille, Marc reçoit un rappel. Il peut envoyer un kudos en un clic, publié sur le fil.', w: d.annivKudos ? <Done_>Kudos publié sur le fil d’actualité.</Done_> : <button className="btn primary sm" onClick={() => { act.jdone({ annivKudos: true }); act.toast('Kudos envoyé à Leïla'); }}>Envoyer un kudos à Leïla</button> }),
    rh: () => ({ text: 'Côté RH, c’est un jalon de rétention : 92 % des recrues 2027 sont encore là après un an sur le périmètre d’Inès, contre 85 % en 2026.' }),
    recruteur: () => ({ text: 'Lucie voit que sa recrue a passé le cap d’un an, un indicateur de qualité de recrutement.' }),
  },
  revue: {
    collab: ({ d, act }) => ({ text: 'Avant la campagne, Leïla suit « Donner du feedback à son manager ». Puis elle fait son auto-évaluation et son feedback ascendant, en dictant si elle veut.',
      w: <div className="col" style={{ gap: 12 }}>
        <div><b>1. Donner du feedback à son manager (20 min)</b>{d.fbTraining ? <Done_>Module terminé.</Done_> : <div style={{ marginTop: 6 }}><Quiz label="Suivre le module" qs={[['Quelle structure aide à formuler un feedback ?', ['Situation, comportement, impact, demande', 'Compliment, critique, compliment', 'Tout dire en une fois'], 0], ['Le bon moment pour un feedback ascendant ?', ['En réunion d’équipe', 'En 1:1, au calme, sur un fait récent', 'Par mail un vendredi soir'], 1]]} onDone={() => act.jdone({ fbTraining: true })} /></div>}</div>
        <div><b>2. Auto-évaluation</b>{d.selfReview ? <Done_>Envoyée : {d.selfReview.perf}/5.</Done_> : <SelfReview onSend={(perf, text) => act.jdone({ selfReview: { perf, text } })} />}</div>
        <div><b>3. Feedback à Marc</b>{d.upward ? <Done_>Feedback envoyé.</Done_> : <Upward onSend={t => act.jdone({ upward: t })} />}</div>
      </div> }),
    manager: ({ d, act }) => ({ text: 'Marc voit l’auto-évaluation de Leïla, met sa note et ses commentaires en dictant, et reçoit son feedback ascendant.',
      w: <div className="col" style={{ gap: 10 }}>
        <div className="jn-req"><b>Auto-évaluation de Leïla</b>{d.selfReview ? <span>{d.selfReview.perf}/5 · « {d.selfReview.text} »</span> : <small className="faint">Pas encore envoyée.</small>}</div>
        <div className="jn-req"><b>Ta note</b><Seg v={d.mgrReview} on={x => act.jdone({ mgrReview: x })} />{d.selfReview && d.mgrReview && Math.abs(d.selfReview.perf - d.mgrReview) >= 2 && <div className="fm-alert">Orla : écart de 2 points avec l’auto-évaluation, prévois des exemples concrets.</div>}</div>
        <div className="jn-req"><StrengthsPick who="journeh" value={d.strengths ?? []} onChange={v => act.jdone({ strengths: v })} /></div>
        {d.upward && <div className="jn-req"><b>Feedback reçu de Leïla</b><span>« {d.upward} »</span></div>}
      </div>, links: [{ label: 'Formulaires de l’équipe', role: 'manager', page: 'equipe', arg: 'forms' }] }),
    rh: () => ({ text: 'Inès suit le taux de complétion, la répartition des notes et les écarts entre auto-évaluation et manager, par équipe.', links: [{ label: 'Formulaires du périmètre', role: 'hrbp', page: 'scope' }] }),
    recruteur: () => ({ text: 'Rien à faire pour Lucie à cette étape.' }),
  },
  augm: {
    manager: ({ d, act }) => {
      const pct = d.raiseProposed ?? 0;
      const used = (TEAM_COMP.reduce((x, p) => x + p.sal * [3, 4, 2][TEAM_COMP.indexOf(p)] / 100, 0) + SAL2 * pct / 100) / (TEAM_COMP.reduce((x, p) => x + p.sal, 0) + SAL2) * 100;
      return { text: 'Marc prépare ses propositions. Orla affiche pour chacun le compa-ratio, la performance et l’enveloppe restante (3,5 %).',
        w: <div className="col" style={{ gap: 8 }}><div className="scroll-x"><table className="t"><thead><tr><th>Personne</th><th>Salaire</th><th>Compa</th><th>Perf.</th><th>Proposition</th></tr></thead><tbody>
          {TEAM_COMP.map((p, k) => <tr key={p.n}><td>{p.n}</td><td className="num">{euros(p.sal)}</td><td className="num">{(p.sal / p.mid).toFixed(2).replace('.', ',')}</td><td>{p.perf}</td><td className="num">{[3, 4, 2][k]} %</td></tr>)}
          <tr className="hl"><td><b>Leïla Karimi</b></td><td className="num">{euros(SAL2)}</td><td className="num">1,03</td><td>Au-dessus des attentes</td><td><input type="range" min={0} max={10} value={pct} onChange={e => act.jdone({ raiseProposed: Number(e.target.value), raiseOk: false })} aria-label="Augmentation de Leïla" /> <b className="num">{pct} %</b></td></tr>
        </tbody></table></div>
        <div><div className="row" style={{ justifyContent: 'space-between' }}><span>Enveloppe utilisée</span><b className="num">{used.toFixed(1).replace('.', ',')} % sur 3,5 %</b></div><Bar pc={used / 3.5 * 100} warn={used > 3.5} /></div>
        {pct >= 8 && <div className="fm-alert">Orla : au-delà de 7 %, la validation de Hélène est obligatoire.</div>}</div> };
    },
    rh: ({ d, act }) => ({ text: 'Inès vérifie la cohérence avec le benchmark et l’équité femmes hommes, Hélène valide l’enveloppe.', w: !d.raiseProposed ? <p className="faint">En attente des propositions de Marc.</p> : d.raiseOk ? <Done_>Validé : +{d.raiseProposed} % pour Leïla, effet au 1er avril 2028.</Done_> : <div className="jn-req"><b>Proposition de Marc pour Leïla : +{d.raiseProposed} %</b><small className="faint">Nouveau salaire {euros(Math.round(SAL2 * (1 + d.raiseProposed / 100) / 100) * 100)}, compa-ratio {(SAL2 * (1 + d.raiseProposed / 100) / 50000).toFixed(2).replace('.', ',')}, dans la fourchette G8.</small><button className="btn primary sm" onClick={() => { act.jdone({ raiseOk: true }); act.toast('Revue de rémunération validée'); }}>Valider</button></div> }),
    collab: ({ d }) => ({ text: 'Leïla reçoit son courrier de révision salariale dans son coffre-fort, et Orla lui explique le calcul si elle le demande.', w: d.raiseOk ? <Letter title="Révision de ta rémunération" rows={[['Salaire de base', `${euros(SAL2)} → ${euros(Math.round(SAL2 * (1 + (d.raiseProposed ?? 6) / 100) / 100) * 100)}`], ['Augmentation', `${d.raiseProposed ?? 6} %`], ['Effet', '1er avril 2028']]} sign="Hélène Marchal, DRH" /> : <p className="faint">La revue est en cours, résultats annoncés fin mars.</p> }),
    recruteur: () => ({ text: 'Rien à faire pour Lucie à cette étape.' }),
  },
  key: {
    rh: ({ s, d, act }) => ({ text: 'En revue des talents, Inès place chaque personne dans la matrice performance et potentiel. Le flag High potential n’est visible que des RH, et se retrouve dans la revue de rémunération et les formations.',
      w: <div className="col" style={{ gap: 10 }}><div className="jn-9">{Array.from({ length: 9 }, (_, k) => { const pot = 2 - Math.floor(k / 3), perf = k % 3; const names = pot === 2 && perf === 2 ? ['Léa', ...(d.keyNom ? ['Leïla'] : [])] : pot === 1 && perf === 2 ? ['Hugo', ...(!d.keyNom ? ['Leïla'] : [])] : pot === 1 && perf === 1 ? ['Sami', 'Élise'] : pot === 2 && perf === 1 ? ['Paul'] : []; return <div key={k} className={'jn-cell' + (pot === 2 && perf === 2 ? ' top' : '')}>{names.map(n => <span key={n} className={'pill' + (n === 'Leïla' ? ' accent' : '')}>{n}</span>)}</div>; })}</div><small className="faint">Vertical : potentiel. Horizontal : performance.</small>
        <button className={'btn sm ' + (s.hipo.includes('journeh') ? '' : 'primary')} onClick={() => { act.toggleHipo('journeh'); act.jdone({ hipo: !s.hipo.includes('journeh'), keyNom: true }); }}>{s.hipo.includes('journeh') ? '★ High potential (retirer)' : 'Marquer Leïla High potential'}</button></div>,
      links: [{ label: 'Profil de Leïla (vue RH)', role: 'hrbp', page: 'profil', arg: 'journeh' }] }),
    manager: ({ d, act }) => ({ text: 'Marc propose Leïla comme key people pour sa capacité à embarquer les équipes. Il ne voit pas la décision des RH sur le flag.', w: d.keyNom ? <Done_>Nomination transmise à Inès.</Done_> : <button className="btn primary sm" onClick={() => act.jdone({ keyNom: true })}>Proposer Leïla en key people</button> }),
    collab: () => ({ text: 'Leïla ne voit rien de ce flag. Elle reçoit en revanche, quelques semaines plus tard, une invitation au parcours futurs managers.' }),
    recruteur: () => ({ text: 'Rien à faire pour Lucie à cette étape.' }),
  },
  path: {
    collab: ({ d, act }) => ({ text: 'Six modules sur six mois, un par mois, en présentiel ou à distance, avec un projet fil rouge.', w: !d.pathOn ? <button className="btn primary sm" onClick={() => act.jdone({ pathOn: true })}>M’inscrire au parcours</button> : <div className="col" style={{ gap: 6 }}>{MODULES.map((m, k) => <div key={m} className="row jn-mod"><span className={'pill ' + ((d.pathDone ?? 0) > k ? 'good' : (d.pathDone ?? 0) === k ? 'warn' : '')}>{(d.pathDone ?? 0) > k ? 'Fait' : (d.pathDone ?? 0) === k ? 'En cours' : 'À venir'}</span><span>{k + 1}. {m}</span><small className="faint">{['mai', 'juin', 'juillet', 'sept.', 'oct.', 'oct.'][k]} 2028</small></div>)}{(d.pathDone ?? 0) < 6 && <button className="btn sm" disabled={!d.pathApproved} onClick={() => act.jdone({ pathDone: (d.pathDone ?? 0) + 1 })}>{d.pathApproved ? 'Terminer le module en cours' : 'En attente de la validation de Marc'}</button>}</div> }),
    manager: ({ d, act }) => ({ text: 'Marc valide l’inscription, prise sur le budget formation, et suit la progression.', w: !d.pathOn ? <p className="faint">Leïla ne s’est pas encore inscrite.</p> : d.pathApproved ? <Done_>Inscription validée. Progression : {d.pathDone ?? 0} modules sur 6.</Done_> : <button className="btn primary sm" onClick={() => act.jdone({ pathApproved: true })}>Valider l’inscription de Leïla</button> }),
    rh: ({ d }) => ({ text: 'Le responsable formation suit la cohorte de 12 participants, tous key people ou futurs managers.', w: <div><div className="row" style={{ justifyContent: 'space-between' }}><span>Cohorte 2028</span><b className="num">{Math.round(((d.pathDone ?? 0) + 4 * 11) / 72 * 100)} %</b></div><Bar pc={((d.pathDone ?? 0) + 44) / 72 * 100} /></div> }),
    recruteur: () => ({ text: 'Lucie fait intervenir Leïla dans le module « Recruter sans biais ».' }),
  },
  promo: {
    manager: ({ s, d, act }) => ({ text: 'Marc propose la promotion de Leïla au poste de Product manager. Orla prépare le changement de position, de grade et de salaire.', w: d.promoProposed ? <Done_>Proposition envoyée à Hélène.</Done_> : <div className="confirm"><h4>Promouvoir Leïla Karimi</h4><dl className="kv"><dt>Poste</dt><dd>Product project manager → Product manager</dd><dt>Grade</dt><dd>G8 → G9</dd><dt>Salaire</dt><dd>+8 %, dans la fourchette G9</dd><dt>Effet</dt><dd>2 novembre 2028</dd><dt>Événement core HR</dt><dd>{`${MOVE_L[promoQ(s).kind]()}, qualifiée automatiquement (${promoQ(s).why})`}</dd></dl><button className="btn primary sm" onClick={() => act.jdone({ promoProposed: true })}>Envoyer en validation</button></div> }),
    rh: ({ s, d, act }) => ({ text: 'Hélène valide. Le titre, le grade et le salaire changent dans le dossier, l’organigramme et le prochain export de paie.', w: !d.promoProposed ? <p className="faint">En attente de la proposition de Marc.</p> : d.promoOk ? <Done_>{`${MOVE_L[d.promoKind ?? promoQ(s).kind]()} validée et enregistrée dans le core HR.`}</Done_> : <div className="col" style={{ gap: 6 }} data-testid="promo-qualif"><p style={{ margin: 0 }}>{`Événement core HR : ${MOVE_L[d.promoKind ?? promoQ(s).kind]()}`}<small className="faint" style={{ display: 'block' }}>{d.promoKind ? 'Requalifiée par Inès, HRBP.' : `Qualifiée automatiquement par Orla : ${promoQ(s).why}. Règle réglable dans Administration, Core HR.`}</small></p><div className="row" style={{ gap: 6 }}><button className="btn primary sm" onClick={() => { act.jdone({ promoOk: true }); act.toast('Promotion validée'); }}>Valider</button><button className="btn ghost sm" data-testid="promo-requal" onClick={() => act.jdone({ promoKind: (d.promoKind ?? promoQ(s).kind) === 'promotion' ? 'evolution' : 'promotion' })}>{(d.promoKind ?? promoQ(s).kind) === 'promotion' ? 'Requalifier en évolution' : 'Requalifier en promotion'}</button></div></div>, links: [{ label: 'Profil de Leïla', role: 'hrbp', page: 'profil', arg: 'journeh' }, { label: 'Organigramme', role: 'hrbp', page: 'scope' }] }),
    collab: ({ s, d }) => ({ text: 'Leïla reçoit son avenant à signer en ligne et une publication sur le fil d’actualité.', w: d.promoOk ? <Letter title="Avenant : ta promotion" rows={[['Nouveau poste', 'Product manager'], ['Grade', 'G9'], ['Salaire', euros(leilaOf(s).salary)], ['Effet', '2 novembre 2028']]} sign="Signature électronique en attente" /> : <p className="faint">Pas encore de décision.</p> }),
    recruteur: () => ({ text: 'La position de product project manager libérée est proposée en mobilité interne avant d’ouvrir une annonce.' }),
  },
  move: {
    collab: ({ s, d, act }) => ({ text: 'Leïla écrit à Orla : « j’ai déménagé, mets à jour mon adresse, et j’ai changé de banque ». Orla lui rappelle son jour de congé déménagement.', w: <MoveForm addr={meOf({ ...s, role: 'journeh' }).addr} done={!!d.moved} onSend={(a) => { act.setAddr('journeh', a); act.jdone({ moved: true, iban: true }); act.toast('Adresse et RIB mis à jour'); }} />, links: [{ label: 'Le faire avec Orla', role: 'journeh', page: 'accueil' }] }),
    manager: () => ({ text: 'Marc ne voit ni l’adresse ni le RIB : ce sont des données personnelles. Il valide seulement le jour de congé déménagement.' }),
    rh: () => ({ text: 'Inès ne voit pas le changement. Seul l’Admin HRIS et la paie le voient, dans l’export de paie du mois avec la transformation du RIB au format attendu.', links: [{ label: 'Paramétrage, export paie', role: 'rh', page: 'parametrage' }] }),
    recruteur: () => ({ text: 'Rien à faire pour Lucie à cette étape.' }),
  },
  reorg: {
    rh: ({ d, act }) => ({ text: 'Marc part. Inès prépare la réorganisation avec Orla : la moitié de l’équipe rejoint Léa, l’autre moitié Claire, et Produit fusionne avec Tech.', w: <div className="col" style={{ gap: 8 }}><div className="jn-req"><b>Plan</b><span>Léa Fontaine, promue Lead PM : Hugo, Sami, Paul</span><span>Claire Moreau, CPTO : Leïla, Élise, Tom</span><span>Nouveau département Product & Engineering, 1er juillet 2029</span></div>{d.reorg ? <Done_>Réorganisation appliquée. Leïla est rattachée à Claire.</Done_> : <button className="btn primary sm" onClick={() => { act.jdone({ reorg: true }); act.toast('Réorganisation appliquée'); }}>Appliquer la réorganisation</button>}</div>, links: [{ label: 'Gérer une réorganisation avec Orla', role: 'hrbp', page: 'scope' }] }),
    manager: ({ d }) => ({ text: 'Claire accueille ses nouveaux collaborateurs. Orla lui prépare un résumé de chacun : objectifs, dernière revue, formations, points d’attention.', w: d.reorg ? <div className="jn-req"><b>Fiche de reprise : Leïla Karimi</b><span>Product manager depuis novembre 2028, revue 2027 au-dessus des attentes, parcours futurs managers terminé.</span><span>Point d’attention : changement de manager après 2 ans, à accompagner.</span></div> : <p className="faint">La réorganisation n’est pas encore appliquée.</p> }),
    collab: ({ d }) => ({ text: 'Leïla est prévenue avant l’annonce officielle, avec un premier 1:1 planifié avec Claire.', w: d.reorg ? <Done_>Ta nouvelle manager est Claire Moreau. Premier 1:1 le 6 juin à 10 h.</Done_> : undefined }),
    recruteur: () => ({ text: 'Le poste de Marc n’est pas remplacé à l’identique : la réorganisation le supprime.' }),
  },
  engag: {
    collab: ({ d, act }) => ({ text: 'Chaque trimestre, un baromètre de 5 questions. Leïla est la seule à voir ses propres réponses.', w: d.pulse ? <Done_>Merci. Tes réponses : {d.pulse.join(', ')} sur 10.</Done_> : <Pulse onSend={p => act.jdone({ pulse: p })} /> }),
    rh: ({ d, act }) => ({ text: 'Inès voit l’engagement du nouveau département baisser depuis la réorganisation, uniquement en agrégé. Orla croise des signaux RH (key people, changement de manager, pas d’évolution depuis 10 mois) pour proposer des stay interviews.',
      w: <div className="col" style={{ gap: 10 }}><div className="jn-trend">{[['T3 2028', 7.6], ['T4 2028', 7.5], ['T1 2029', 7.4], ['T2 2029', 7.1], ['T3 2029', 6.3]].map(([q, v]) => <div key={String(q)}><div className="jn-trend-b" style={{ height: (Number(v) - 5) * 30 }} /><b className="num">{v}</b><small className="faint">{q}</small></div>)}</div><small className="faint">Product & Engineering, 42 réponses. Seuil de confidentialité : 5.</small>
        <div className="jn-req"><b>3 key people avec des signaux de départ</b><span>Leïla Karimi, Léa Fontaine, Malik Diallo</span>{d.stay ? <Done_>Stay interviews planifiés avec Claire et Léa.</Done_> : <button className="btn primary sm" onClick={() => act.jdone({ stay: true })}>Planifier des stay interviews</button>}</div></div>,
      links: [{ label: 'Reporting', role: 'hrbp', page: 'reporting' }] }),
    manager: () => ({ text: 'Claire voit le score de son équipe (pas les réponses) et trois actions proposées par Orla : 1:1 réguliers, clarté des priorités, visibilité sur les évolutions.' }),
    recruteur: () => ({ text: 'Rien à faire pour Lucie à cette étape.' }),
  },
  depart: {
    collab: ({ d, act }) => ({ text: 'Leïla demande d’abord à Orla, en privé, ce que représenterait son départ. Puis elle dépose sa démission, suit sa checklist de départ et répond au questionnaire.',
      w: <div className="col" style={{ gap: 10 }}>{!d.resigned ? <button className="btn primary sm" onClick={() => act.jdone({ resigned: true })}>Déposer ma démission (préavis 3 mois)</button> : <Done_>Démission enregistrée. Dernier jour le 12 avril 2030.</Done_>}
        {d.resigned && <div className="jn-req"><b>Ma checklist de départ</b>{[['laptop', 'Rendre l’ordinateur et le badge'], ['passation', 'Rédiger la passation de mes sujets'], ['acces', 'Récupérer mes documents personnels'], ['entretien', 'Entretien de départ avec Inès']].map(([k, l]) => <label key={k} className="row"><input type="checkbox" checked={!!d.offChecklist?.includes(k)} onChange={e => act.jdone({ offChecklist: e.target.checked ? [...(d.offChecklist ?? []), k] : (d.offChecklist ?? []).filter(x => x !== k) })} /> {l}</label>)}</div>}
        {d.resigned && (d.offSurvey ? <Done_>Questionnaire de départ envoyé, merci.</Done_> : <OffSurvey onSend={a => act.jdone({ offSurvey: a })} />)}</div>,
      links: [{ label: 'Simuler avec Orla', role: 'journeh', page: 'accueil' }] }),
    manager: ({ d }) => ({ text: 'Claire reçoit la démission, fixe le dernier jour, organise la passation et demande le remplacement en un message à Orla.', w: d.resigned ? <div className="jn-req"><b>Départ de Leïla Karimi, 12 avril 2030</b><span>Passation : roadmap API partenaires vers Élise, suivi clients vers Tom.</span><span>Remplacement : position POS-0290 rouverte, affectée à Lucie.</span></div> : <p className="faint">Pas de démission pour l’instant.</p> }),
    rh: ({ d }) => ({ text: 'Inès mène l’entretien de départ et marque le départ comme regretté. Les réponses au questionnaire ne sont lues qu’en agrégé.', w: <div className="col" style={{ gap: 6 }}><b>Motifs de départ, Product & Engineering, 12 mois (9 réponses)</b>{[['Projet personnel ou géographique', 33], ['Évolution de carrière', 33], ['Management et organisation', 22], ['Rémunération', 11]].map(([l, v]) => <div key={String(l)}><div className="row" style={{ justifyContent: 'space-between' }}><span>{l}</span><b className="num">{v} %</b></div><Bar pc={Number(v)} /></div>)}{d.offSurvey?.revenir === 'Oui' && <span className="pill good">Accepte d’être recontactée (vivier alumni)</span>}</div> }),
    recruteur: ({ d }) => ({ text: 'Lucie reçoit la position rouverte pour remplacer Leïla, déjà pré-remplie avec la fiche de poste.', w: d.resigned ? <Done_>POS-0290 Product manager, à recruter, affectée à Lucie.</Done_> : undefined, links: [{ label: 'Recrutement de Lucie', role: 'recruteur', page: 'recrutement' }] }),
  },
  rehire: {
    recruteur: ({ d, act }) => ({ text: 'Orféo ouvre un poste de Senior product manager à Londres. Orla propose d’abord les alumni qui ont accepté d’être recontactés.', w: <div className="col" style={{ gap: 6 }}>{[['Leïla Karimi', 'Ex Product manager, partie en 2030, départ regretté', 96], ['Théo Rousseau', 'Ex développeur, parti en 2026', 61], ['Gabriel Lefort', 'Ex data analyst, parti en 2026', 54]].map(([n, t, m]) => <div key={String(n)} className="jn-req row" style={{ justifyContent: 'space-between' }}><span><b>{n}</b> <span className="pill accent">Boomerang</span><br /><small className="faint">{t}</small></span><b className="num">{m} %</b></div>)}
      {d.rehireOffer && <div className="callout" data-testid="dup-check"><span className="ico">⚿</span><div>{LANG === 'en' ? `Duplicate check: Leïla Karimi, born ${fmtDate(LEILA_BIRTH)}. Same first name, last name and date of birth as ${LEILA_UID} (Orféo SAS, 2027 to 2030). ${d.rehired ? `ID ${LEILA_UID} kept, payroll ID UK-3104 added at Orféo UK Ltd.` : 'Orla reuses this ID instead of creating a new one and will add a payroll ID at Orféo UK Ltd.'}` : `Contrôle des doublons : Leïla Karimi, née le ${fmtDate(LEILA_BIRTH)}. Même prénom, même nom, même date de naissance que ${LEILA_UID} (Orféo SAS, 2027 à 2030). ${d.rehired ? `Identifiant ${LEILA_UID} conservé, payroll ID UK-3104 ajouté chez Orféo UK Ltd.` : 'Orla reprend cet identifiant au lieu d’en créer un nouveau et ajoutera un payroll ID chez Orféo UK Ltd.'}`}</div></div>}
      {!d.rehireOffer ? <button className="btn primary sm" onClick={() => act.jdone({ rehireOffer: true, alumni: true })}>Recontacter Leïla</button> : !d.rehired ? <button className="btn primary sm" onClick={() => { act.jdone({ rehired: true }); act.toast('Leïla réembauchée chez Orféo UK Ltd'); }}>Embaucher Leïla (Orféo UK Ltd)</button> : <Done_>Embauche confirmée, arrivée le 1er avril 2031 à Londres.</Done_>}</div> }),
    rh: () => ({ text: 'Côté RH, c’est un nouveau contrat dans une autre entité et un autre pays : contrat britannique, paie en livres, pension auto-enrolment, right to work, 25 jours d’annual leave plus les bank holidays. L’historique français reste rattaché à la même personne : même identifiant Orla (' + LEILA_UID + '), un payroll ID par entité (00655 chez Orféo SAS, UK-3104 chez Orféo UK Ltd).', links: [{ label: 'Profil de Leïla', role: 'hrbp', page: 'profil', arg: 'journeh' }] }),
    collab: ({ s, d }) => ({ text: 'Leïla retrouve son espace avec un « Welcome back », son ancien historique et son nouveau contrat.', w: d.rehired ? <Letter title="Welcome back to Orféo" rows={[['Entité', 'Orféo UK Ltd, Londres'], ['Poste', 'Senior product manager, G10'], ['Salaire', '£' + leilaOf(s).salary.toLocaleString('en-GB')], ['Congés', '25 jours plus 8 bank holidays'], ['Début', '1er avril 2031']]} sign="Thomas Bernard, CEO" /> : <p className="faint">Pas encore recontactée.</p> }),
    manager: () => ({ text: 'Claire, toujours à la tête de Product & Engineering, est hiring manager du poste à Londres et retrouve une personne qui connaît déjà le produit.' }),
  },
};

function SelfReview({ onSend }: { onSend: (perf: number, text: string) => void }) {
  const [p, setP] = useState(4); const [t, setT] = useState('J’ai livré la refonte du suivi des livraisons et mené 14 entretiens clients.');
  return <div className="col" style={{ gap: 6, marginTop: 6 }}><Seg v={p} on={setP} /><textarea className="input" rows={2} value={t} onChange={e => setT(e.target.value)} aria-label="Auto-évaluation" /><button className="btn primary sm" onClick={() => onSend(p, t)}>Envoyer</button></div>;
}
function Upward({ onSend }: { onSend: (t: string) => void }) {
  const [t, setT] = useState('Merci pour la clarté des priorités. J’aimerais être associée plus tôt aux arbitrages, même provisoires.');
  return <div className="col" style={{ gap: 6, marginTop: 6 }}><textarea className="input" rows={2} value={t} onChange={e => setT(e.target.value)} aria-label="Feedback à Marc" /><button className="btn primary sm" onClick={() => onSend(t)}>Envoyer à Marc</button></div>;
}
function MoveForm({ addr, done, onSend }: { addr: string; done: boolean; onSend: (a: string) => void }) {
  const [a, setA] = useState('8 rue Michel Servient, 69003 Lyon'); const [iban, setIban] = useState('FR76 1027 8073 9100 0204 5670 166');
  if (done) return <Done_>Adresse mise à jour : {addr}. Nouveau RIB pris en compte pour la paie du 28. Jour de déménagement posé le 15 février.</Done_>;
  return <div className="col" style={{ gap: 6 }}><small className="faint">Adresse actuelle : {addr}</small><input className="input" value={a} onChange={e => setA(e.target.value)} aria-label="Nouvelle adresse" /><input className="input" value={iban} onChange={e => setIban(e.target.value)} aria-label="Nouvel IBAN" /><button className="btn primary sm" onClick={() => onSend(a)}>Mettre à jour (code SMS envoyé)</button></div>;
}
function Pulse({ onSend }: { onSend: (p: number[]) => void }) {
  const Q = ['Je recommanderais Orféo comme employeur', 'Je comprends les priorités de mon équipe', 'Mon manager me soutient', 'Je vois des perspectives d’évolution', 'Ma charge de travail est soutenable'];
  const [v, setV] = useState([6, 5, 6, 4, 5]);
  return <div className="col" style={{ gap: 6 }}>{Q.map((q, k) => <label key={q} className="row" style={{ justifyContent: 'space-between' }}><span>{q}</span><span className="row"><input type="range" min={0} max={10} value={v[k]} onChange={e => setV(v.map((x, i) => i === k ? Number(e.target.value) : x))} aria-label={q} /><b className="num">{v[k]}</b></span></label>)}<button className="btn primary sm" onClick={() => onSend(v)}>Envoyer</button></div>;
}
function OffSurvey({ onSend }: { onSend: (a: Record<string, string>) => void }) {
  const [r, setR] = useState('Projet personnel à l’étranger'); const [rev, setRev] = useState('Oui');
  return <div className="jn-req"><b>Questionnaire de départ</b><label className="col">Raison principale<select className="input" value={r} onChange={e => setR(e.target.value)}>{['Projet personnel à l’étranger', 'Évolution de carrière', 'Management et organisation', 'Rémunération'].map(x => <option key={x}>{x}</option>)}</select></label><label className="col">Accepterais-tu d’être recontactée pour un poste ?<select className="input" value={rev} onChange={e => setRev(e.target.value)}><option>Oui</option><option>Non</option></select></label><button className="btn primary sm" onClick={() => onSend({ raison: r, revenir: rev })}>Envoyer</button></div>;
}

// ---------- Scénario parallèle : l'Admin HRIS ----------
const MKT = ['Bastien Leroy', 'Louis Perrin'];
const BRD = ['Zoé Martin', 'Nina Roux', 'Yanis Petit'];
function AdminStep({ n, title, rows, done, doneText, label, onGo }: { n?: number; title: string; rows: [string, string][]; done?: boolean; doneText: string; label: string; onGo: () => void }) {
  return (
    <div className="jn-req">
      <b>{n ? n + '. ' : ''}{title}</b>
      <dl className="kv">{rows.map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>)}</dl>
      {done ? <Done_>{doneText}</Done_> : <button className="btn primary sm" onClick={onGo}>{label}</button>}
    </div>
  );
}
const Scope = ({ title, names, faint }: { title: string; names: string[]; faint?: boolean }) => (
  <div className="jn-req" style={faint ? { opacity: .65 } : undefined}><b>{title} · {names.length} personnes</b><div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>{names.map(x => <span key={x} className="pill">{x}</span>)}</div></div>
);
const BonusCalc = () => {
  const b = bonus2027();
  return (
    <div className="jn-req"><b>Bonus 2027 de Leïla, au prorata de ses deux salaires</b>
      <dl className="kv">
        <dt>1er février au 30 avril</dt><dd>{euros(BASE_SALARY)} × 3/12 = {euros(BASE_SALARY * 3 / 12)}</dd>
        <dt>1er mai au 31 décembre</dt><dd>{euros(SAL2)} × 8/12 = {euros(Math.round(SAL2 * 8 / 12))}</dd>
        <dt>Base de référence</dt><dd>{euros(b.base)}</dd>
        <dt>Cible 5 %</dt><dd>{euros(b.target)}</dd>
        <dt>Atteinte</dt><dd>110 % (objectifs et résultat Orféo)</dd>
        <dt>Bonus versé</dt><dd><b>{euros(b.paid)}</b>, en mars 2028</dd>
      </dl>
      <small className="faint">Changement de salaire au 1er mai 2027, fin de période d’essai. Orla découpe l’année automatiquement à partir de l’historique du dossier.</small>
    </div>
  );
};

VIEWS.skills = {
  collab: ({ s, d, act }) => ({ text: 'Leïla ouvre son profil. Orla lui propose cinq compétences d’après son poste et son CV, chacune avec un niveau (débutant, avancé, expert) : elle valide en un geste. Elle ajoute son envie d’évolution, puis suit l’e-learning « Mener un entretien de découverte client » : son test valide Discovery produit et lui propose d’ajouter Animation d’atelier.',
    w: <div className="col" style={{ gap: 12 }}>
      <div className="jn-req"><b>1. Mes compétences, proposées par Orla</b>{s.talent.skills.journeh?.length ? <Done_>{`${s.talent.skills.journeh.length} compétences sur son profil.`}</Done_> : <><ul className="pub-l" style={{ margin: 0 }}>{suggestFor(s, 'journeh').map(x => <li key={x.name}><b>{x.name}</b> <LevelDots l={x.level} /> <small className="faint">{x.why}</small></li>)}</ul><button className="btn primary sm" onClick={() => act.setSkills('journeh', LEILA_SKILLS.map(([name, level]) => ({ name, level, added: s.today, src: 'orla' })))}>Tout ajouter à mon profil</button></>}</div>
      <div className="jn-req"><b>2. Mon envie d’évolution</b>{s.talent.asp.journeh ? <Done_>« {s.talent.asp.journeh.text} », visible par Marc et les RH seulement.</Done_> : <button className="btn sm" onClick={() => act.setAspiration('journeh', { text: 'Devenir product manager d’ici deux ans', targets: ['product manager'], open: true })}>Enregistrer : « Devenir product manager d’ici deux ans »</button>}</div>
      <div className="jn-req"><b>3. E-learning avec test : Mener un entretien de découverte client</b>{d.testDone || s.learning.enroll.some(e => e.who === 'journeh' && e.course === 'entretien' && e.status === 'termine') ? <Done_>Test réussi à 100 %.</Done_> : <button className="btn sm" onClick={() => { act.completeCourse('entretien', 'journeh', 100); act.jdone({ testDone: true }); }}>Passer le test (3 questions)</button>}</div>
      {!!s.talent.skills.journeh?.length && <SkillsCard who="journeh" mine />}
    </div>, links: [{ label: 'Profil de Leïla', role: 'journeh', page: 'profil' }] }),
  manager: ({ s }) => {
    const done = s.talent.endorse.find(e => e.who === 'journeh' && e.from === 'marc');
    return { text: 'Marc recommande Leïla sur une compétence, avec un exemple concret. Sa recommandation de manager passe en tête sur le profil et pèse plus que les autres. Il peut la dicter à Orla.',
      w: !s.talent.skills.journeh?.length ? <p className="faint">Leïla n’a pas encore rempli ses compétences.</p> : done ? <Done_>Recommandée en {done.skill}{done.comment ? ` : « ${done.comment} »` : ''}</Done_> : <EndorseBtn />,
      links: [{ label: 'Profil de Leïla', role: 'manager', page: 'profil', arg: 'journeh' }] };
  },
  rh: ({ s }) => ({ text: 'Pour un projet client, Inès demande à Orla qui maîtrise l’optimisation de tournées. Orla classe les personnes par niveau et par preuves : recommandations, manager, test.',
    w: <div className="col" style={{ gap: 6 }}>{whoKnows(s, 'Optimisation de tournées').slice(0, 3).map(x => <div key={x.p.id} className="row" style={{ gap: 8, flexWrap: 'wrap' }}><Avatar name={x.p.name} hue={x.p.hue} size="sm" /><b>{x.p.name}</b><LevelDots l={x.k.level} /><ProofPills p={x.proof} /></div>)}</div> }),
  recruteur: () => ({ text: 'Avant d’ouvrir une annonce, Lucie peut chercher en interne par compétence : les compétences validées par un test ou par un manager remontent en premier.' }),
  admin: () => ({ text: 'Rien à construire avant de démarrer : pas de référentiel de compétences. Camille choisit seulement qui peut recommander et si un test de formation valide une compétence.', links: [{ label: 'Administration, compétences', role: 'rh', page: 'parametrage', arg: 'competences/profil' }] }),
};
function EndorseBtn() {
  const { act } = useStore();
  return <div className="confirm"><h4>Recommander Leïla en Optimisation de tournées</h4><p style={{ margin: '4px 0 8px' }}>« Ses tournées test chez deux transporteurs ont réduit de 12 % les kilomètres à vide. »</p><button className="btn primary sm" onClick={() => { act.endorse({ who: 'journeh', skill: 'Optimisation de tournées', from: 'marc', mgr: true, comment: 'Ses tournées test chez deux transporteurs ont réduit de 12 % les kilomètres à vide.' }); act.toast('Recommandation publiée sur le profil de Leïla, en Optimisation de tournées'); }}>Recommander</button></div>;
}
VIEWS.mobilite = {
  collab: ({ s, act }) => {
    const m = matchJob(s, 'journeh', MOB_JOB);
    const meet = s.talent.meetings.find(x => x.who === 'journeh');
    const reasons = reasonsOf(m);
    return { text: 'Dix-neuf mois après son arrivée (la règle d’Orféo est 18 mois), Orla pousse à Leïla un poste de Product manager ouvert d’abord en interne. Ses compétences et son envie correspondent. La politique de mobilité lui demande d’en parler d’abord à Marc : Orla lui cale un créneau. Elle postule ensuite avec un message préparé par Orla.',
      w: <div className="col" style={{ gap: 10 }}>
        <div className="jn-req"><b>{`${MOB_JOB.title} · ${m.score} % de correspondance`}</b><div className="col" style={{ gap: 4 }}>{m.have.map(h => <div key={h.name} className="row" style={{ gap: 8, flexWrap: 'wrap' }}><span>✓ {h.name}</span><ProofPills p={h.proof} /></div>)}</div>{m.asp && <small className="faint">{`Colle à son envie : « ${s.talent.asp.journeh?.text} »`}</small>}</div>
        <div className="jn-req"><b>1. Parler d’abord à Marc (politique de mobilité, art. 3)</b>{meet ? <Done_>{`Point avec Marc le ${fmtDate(meet.slot.slice(0, 10), { day: true })} à ${meet.slot.slice(11).replace(':', ' h ').replace(' h 00', ' h')}.`}</Done_> : <button className="btn sm" onClick={() => act.bookMobMeeting('journeh', 'marc', slotsFor(s)[0].iso, 'job-pm')}>Caler un point de 30 minutes avec Marc</button>}</div>
        <div className="jn-req"><b>2. Postuler</b>{m.applied ? <Done_>{`Candidature envoyée à Lucie le ${fmtDate(m.applied.date, { short: true })}.`}</Done_> : <button className="btn primary sm" onClick={() => { act.applyInternal('journeh', 'job-pm', draftMotivation(s, 'journeh', m), m.score, reasons, gapsOf(m)); act.toast('Candidature envoyée à Lucie'); }}>Postuler avec le message d’Orla</button>}</div>
      </div>, links: [{ label: 'Accueil de Leïla', role: 'journeh', page: 'accueil' }] };
  },
  manager: ({ s }) => ({ text: 'Marc reçoit l’invitation au point. Il est aussi le manager du poste : le point sert à préparer la candidature. La politique lui interdit de bloquer une candidature interne et lui laisse 2 mois pour organiser la passation.', w: s.talent.meetings.some(x => x.who === 'journeh') ? <Done_>Point accepté. Orla lui a préparé un résumé : compétences de Leïla, recommandations, parcours futurs managers terminé.</Done_> : <p className="faint">Leïla n’a pas encore demandé de point.</p> }),
  recruteur: ({ s }) => { const c = s.candidates.find(x => x.id === 'cand-int-journeh-job-pm'); return { text: 'Lucie reçoit la candidature interne dans son pipeline, marquée « Candidature interne », avec les compétences, leurs preuves et le message de Leïla. Le dossier RH (salaire, évaluations) n’est pas transmis. Elle la traite en priorité pendant les 3 semaines réservées à l’interne.', w: c ? <Done_>Leïla Karimi est dans le pipeline « {MOB_JOB.title} », {c.match} % de correspondance.</Done_> : <p className="faint">Pas encore de candidature.</p>, links: [{ label: 'Recrutement', role: 'recruteur', page: 'recrutement', arg: 'job-pm' }] }; },
  rh: () => ({ text: 'Inès suit les candidatures internes de son périmètre et la part des postes pourvus en interne, un indicateur que les DRH regardent de près.' }),
  admin: () => ({ text: 'Camille a réglé une seule fois la règle d’ancienneté (18 mois dans le poste) et déposé la politique de mobilité, qu’Orla lit pour guider les collaborateurs.', links: [{ label: 'Administration, mobilité interne', role: 'rh', page: 'parametrage', arg: 'competences/mobilite' }] }),
};

VIEWS.newhr = {
  admin: ({ d, act }) => ({ text: 'Sophie Arnaud arrive aux RH. Camille lui crée un rôle HRBP avec un périmètre organisationnel : le département Marketing seulement. Elle peut le faire à la voix, Orla demande ce qui manque (rôle, périmètre, exceptions).',
    w: <div className="col" style={{ gap: 10 }}>
      <AdminStep title="Accès de Sophie Arnaud" rows={[['Rôle', 'HRBP'], ['Périmètre', 'Organisationnel : département Marketing'], ['Modules', 'Dossiers, absences, formulaires, rapports'], ['Rémunération', 'Visible, seuil de 10 personnes pour les agrégats']]} done={d.sophieMkt} doneText="Accès créé, Sophie est notifiée." label="Créer l’accès" onGo={() => { act.jdone({ sophieMkt: true }); act.toast('Accès de Sophie créé'); }} />
      {d.sophieMkt && <Scope title="Ce que voit Sophie" names={MKT} />}
    </div>, links: [{ label: 'Sécurité et rôles', role: 'rh', page: 'acces' }] }),
  rh: () => ({ text: 'Inès accueille Sophie et lui transmet ses dossiers en cours sur le Marketing.' }),
  manager: () => ({ text: 'Bastien Leroy, Head of Marketing, voit apparaître Sophie comme sa HRBP dans son espace.' }),
  collab: () => ({ text: 'Rien ne change pour Leïla, qui n’est pas dans le périmètre de Sophie.' }),
  recruteur: () => ({ text: 'Lucie ajoute Sophie aux validations des recrutements Marketing.' }),
};
VIEWS.revue.admin = ({ d, act }) => ({ text: 'Camille lance la campagne annuelle : population, calendrier, formulaire et e-learning préalable. Tout le reste (relances, rappels aux managers, tableaux de suivi) est automatique.',
  w: <AdminStep title="Revue annuelle 2027" rows={[['Population', 'CDI et CDD présents au 31 décembre 2027, 318 personnes'], ['Prérequis', 'E-learning « Donner du feedback à son manager »'], ['Calendrier', 'Auto-évaluation 1 au 15 février, manager 15 au 28 février, calibration en mars'], ['Formulaire', 'Objectifs, note, bien-être, feedback ascendant']]} done={d.evalCampaign} doneText="318 formulaires créés, collaborateurs et managers notifiés." label="Lancer la campagne" onGo={() => { act.jdone({ evalCampaign: true }); act.toast('Campagne d’évaluation lancée'); }} />,
  links: [{ label: 'Suivi des campagnes', role: 'rh', page: 'reporting' }] });
VIEWS.augm.admin = ({ d, act }) => ({ text: 'Camille lance la revue de rémunération : enveloppe, règles de validation et calcul des bonus. Le bonus est calculé au prorata des salaires de l’année, à partir de l’historique du dossier.',
  w: <div className="col" style={{ gap: 10 }}>
    <AdminStep title="Revue de rémunération 2028" rows={[['Budget augmentations', '3,5 % de la masse salariale'], ['Validation', 'Manager, puis HRBP, DRH au-delà de 7 %, CEO à partir du grade G12'], ['Bonus 2027', 'Cible par grade, au prorata du temps de présence et des salaires'], ['Effet', 'Augmentations au 1er avril, bonus versé en mars']]} done={d.compCampaign} doneText="Campagne lancée, les managers voient leurs enveloppes." label="Lancer la campagne" onGo={() => { act.jdone({ compCampaign: true }); act.toast('Campagne de rémunération lancée'); }} />
    <BonusCalc />
  </div> });
VIEWS.reorg.admin = ({ d, act }) => ({ text: 'Camille applique la réorganisation en trois gestes : les rattachements de l’équipe de Marc, la fusion Marketing et Branding sous Bastien, puis la nomination de Sophie comme HRBP de la position de Bastien. Son périmètre suit la position : elle voit tout le nouveau pôle, et suivra les prochaines évolutions sans action de l’admin.',
  w: <div className="col" style={{ gap: 10 }}>
    <AdminStep n={1} title="Rattacher l’équipe de Marc" rows={[['Vers Claire Moreau', 'Leïla Karimi, Élise Morel, Tom Becker'], ['Vers Léa Fontaine', 'Hugo Martin, Sami Benali, Paul Mercier'], ['Effet', '4 juin 2029']]} done={d.teamMoved} doneText="Rattachements appliqués. Leïla est rattachée à Claire." label="Appliquer" onGo={() => { act.jdone({ teamMoved: true }); act.toast('Rattachements appliqués'); }} />
    <AdminStep n={2} title="Fusionner Marketing et Branding" rows={[['Nouveau pôle', 'Marketing & Branding'], ['Responsable', 'Bastien Leroy, position POS-0402'], ['Rattachements', 'Zoé Martin et son équipe passent sous Bastien'], ['Effet', '1er juillet 2029']]} done={d.mktMerge} doneText="Pôle Marketing & Branding créé." label="Appliquer" onGo={() => { act.jdone({ mktMerge: true }); act.toast('Fusion appliquée'); }} />
    <AdminStep n={3} title="Nommer Sophie HRBP de la position de Bastien" rows={[['Position', 'POS-0402 Head of Marketing & Branding'], ['Périmètre', 'Hiérarchique : toute la ligne sous la position'], ['Remplace', 'Périmètre organisationnel Marketing']]} done={d.sophiePos} doneText="Sophie voit tout le pôle, et suivra automatiquement ses évolutions." label="Nommer" onGo={() => { act.jdone({ sophiePos: true, sophieMkt: true }); act.toast('Sophie nommée HRBP de POS-0402'); }} />
    <div className="row" style={{ gap: 10, flexWrap: 'wrap', alignItems: 'stretch' }}>
      <Scope title="Sophie avant" names={MKT} faint={d.sophiePos} />
      {d.sophiePos && <Scope title="Sophie après" names={[...MKT, ...BRD]} />}
    </div>
  </div>, links: [{ label: 'Organigramme', role: 'rh', page: 'orga' }] });
for (const id of ['besoin', 'recrut', 'onb', 'secu', 'enq', 'conges', 'anniv', 'key', 'path', 'promo', 'engag', 'depart', 'rehire']) VIEWS[id] && !VIEWS[id].admin && (VIEWS[id].admin = () => ({ text: 'Rien de particulier pour l’Admin HRIS : les règles, workflows et accès déjà paramétrés font le travail.' }));
VIEWS.move.admin = () => ({ text: 'Camille voit passer le changement d’adresse et de RIB dans l’export de paie du mois, avec la transformation du RIB au format attendu par le prestataire.', links: [{ label: 'Paramétrage, export paie', role: 'rh', page: 'parametrage' }] });
