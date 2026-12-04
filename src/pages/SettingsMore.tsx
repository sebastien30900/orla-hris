// Paramétrage avancé : pipeline et modèles de recrutement, champs par pays, intégrations et export paie.
import { LANG } from '../i18n';
import React, { useState } from 'react';
import { useStore } from '../store';
import { Field } from '../ui';

const KIND_LABEL: Record<string, string> = { nouveau: 'Réception', tri: 'Tri', entretien: 'Entretien', offre: 'Offre', embauche: 'Embauche' };

export function RecruitStages() {
  const { s, act } = useStore();
  const st = s.config.recruitStages;
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'entretien' | 'tri'>('entretien');
  const set = (next: typeof st) => act.setConfig({ recruitStages: next });
  const used = (id: string) => s.candidates.some(c => c.stage === id);
  const move = (i: number, d: -1 | 1) => { const n = [...st]; [n[i], n[i + d]] = [n[i + d], n[i]]; set(n); };
  const fixed = (k: string) => k === 'nouveau' || k === 'offre' || k === 'embauche';
  return (
    <div className="card col">
      <h3>Étapes du pipeline</h3>
      <p className="faint">Renomme, réordonne ou ajoute une étape. Les étapes Réception, Offre et Embauche déclenchent des automatismes et restent en place.</p>
      {st.map((x, i) => (
        <div key={x.id} className="stage-row">
          <span className="num faint">{i + 1}</span>
          <input className="input" value={x.label} aria-label="Nom de l’étape" onChange={e => set(st.map(y => y.id === x.id ? { ...y, label: e.target.value } : y))} />
          <span className="pill">{KIND_LABEL[x.kind]}</span>
          <span className="row" style={{ gap: 2 }}>
            <button className="btn ghost sm" disabled={fixed(x.kind) || i <= 1 || fixed(st[i - 1].kind)} onClick={() => move(i, -1)} aria-label="Monter">↑</button>
            <button className="btn ghost sm" disabled={fixed(x.kind) || fixed(st[i + 1]?.kind ?? 'offre')} onClick={() => move(i, 1)} aria-label="Descendre">↓</button>
            <button className="btn ghost sm" disabled={fixed(x.kind) || used(x.id)} title={used(x.id) ? 'Des candidats sont à cette étape' : ''} onClick={() => set(st.filter(y => y.id !== x.id))} aria-label="Retirer">✕</button>
          </span>
        </div>
      ))}
      <div className="row">
        <input className="input" style={{ flex: 1, minWidth: 150 }} value={name} onChange={e => setName(e.target.value)} placeholder="Ex. Cas pratique" />
        <select className="input" style={{ width: 130 }} value={kind} onChange={e => setKind(e.target.value as any)}><option value="entretien">Entretien</option><option value="tri">Tri</option></select>
        <button className="btn sm" disabled={!name.trim()} onClick={() => { const at = st.findIndex(x => x.kind === 'offre'); const n = [...st]; n.splice(at, 0, { id: 'st' + Date.now(), label: name.trim(), kind }); set(n); setName(''); act.toast(`Étape « ${name.trim()} » ajoutée avant l’offre`); }}>Ajouter</button>
      </div>
    </div>
  );
}

const OFFER_VARS = ['prenom', 'nom', 'poste', 'contrat', 'salaire', 'bonus', 'debut', 'lieu', 'manager', 'date', 'signataire'];

export function OfferTemplates() {
  const { s, act } = useStore();
  const c = s.config;
  return (
    <div className="card col">
      <h3>Lettre d’offre</h3>
      <p className="faint">Générée quand le recruteur fait une offre, avec les valeurs saisies ou dictées. Variables disponibles :</p>
      <div className="row" style={{ gap: 4 }}>{OFFER_VARS.map(v => <code key={v} className="chip" data-noi18n>{'{' + v + '}'}</code>)}</div>
      <Field label="Modèle de lettre"><textarea className="input" rows={14} value={c.offerLetter} onChange={e => act.setConfig({ offerLetter: e.target.value })} /></Field>
      <Field label="Mail qui accompagne la lettre"><textarea className="input" rows={6} value={c.offerMail} onChange={e => act.setConfig({ offerMail: e.target.value })} /></Field>
    </div>
  );
}

export function JobBoards() {
  const { s, act } = useStore();
  const c = s.config;
  return (
    <div className="card col">
      <h3>Job boards</h3>
      <p className="faint">Canaux proposés au recruteur au moment de diffuser une annonce.</p>
      {c.jobBoards.map(b => (
        <label key={b.id} className="check" style={{ justifyContent: 'space-between' }}>
          <span className="row" style={{ gap: 8 }}><input type="checkbox" checked={b.on} onChange={e => act.setConfig({ jobBoards: c.jobBoards.map(x => x.id === b.id ? { ...x, on: e.target.checked } : x) })} /><b>{b.name}</b></span>
          <span className="faint">{b.cost}</span>
        </label>
      ))}
      <div className="card flat col" style={{ gap: 8 }}>
        <label className="check"><input type="checkbox" checked={c.multiposting.on} onChange={e => act.setConfig({ multiposting: { ...c.multiposting, on: e.target.checked } })} /><span><b>Passer par un partenaire de multiposting</b><br /><span className="faint">Une seule diffusion vers plus de 300 sites, les candidatures reviennent dans Vela.</span></span></label>
        {c.multiposting.on && <Field label="Partenaire"><select className="input" value={c.multiposting.partner} onChange={e => act.setConfig({ multiposting: { ...c.multiposting, partner: e.target.value } })}>{['Talentplug', 'Broadbean', 'Jobsoid'].map(x => <option key={x}>{x}</option>)}</select></Field>}
      </div>
    </div>
  );
}

const COUNTRIES = ['France', 'Royaume-Uni', 'Espagne'];

export function CountryFields() {
  const { s, act } = useStore();
  const f = s.config.countryFields;
  const [cty, setCty] = useState('France');
  const [nf, setNf] = useState({ label: '', type: 'texte' as 'texte' | 'liste' | 'date' | 'nombre', options: '', required: false, sensitive: false });
  const list = f.filter(x => x.country === cty);
  return (
    <div className="card col">
      <h3>Champs spécifiques par pays</h3>
      <p className="faint">Affichés sur le profil des salariés du pays et demandés dans le préboarding. Un champ sensible n’est visible que des RH et de la paie.</p>
      <div className="seg" role="group" aria-label="Pays">{COUNTRIES.map(x => <button key={x} className={cty === x ? 'on' : ''} onClick={() => setCty(x)}>{x}</button>)}</div>
      {!list.length && <p className="faint">Aucun champ propre à ce pays pour l’instant.</p>}
      {list.map(x => (
        <div key={x.id} className="stage-row">
          <span><b>{x.label}</b>{x.options && <small className="faint"> · {x.options}</small>}</span>
          <span className="pill">{x.type}</span>
          <span className="row" style={{ gap: 4 }}>{x.required && <span className="pill info">Obligatoire</span>}{x.sensitive && <span className="pill warn">Sensible</span>}</span>
          <button className="btn ghost sm" onClick={() => act.setConfig({ countryFields: f.filter(y => y.id !== x.id) })} aria-label="Retirer">✕</button>
        </div>
      ))}
      <div className="col" style={{ gap: 8, borderTop: '1px solid var(--line)', paddingTop: 10 }}>
        <div className="row">
          <input className="input" style={{ flex: 1, minWidth: 150 }} value={nf.label} onChange={e => setNf({ ...nf, label: e.target.value })} placeholder={cty === 'Espagne' ? 'Ex. Número de afiliación' : 'Nom du champ'} />
          <select className="input" style={{ width: 110 }} value={nf.type} onChange={e => setNf({ ...nf, type: e.target.value as any })}><option value="texte">Texte</option><option value="liste">Liste</option><option value="date">Date</option><option value="nombre">Nombre</option></select>
        </div>
        {nf.type === 'liste' && <input className="input" value={nf.options} onChange={e => setNf({ ...nf, options: e.target.value })} placeholder="Valeurs séparées par des virgules" />}
        <div className="row">
          <label className="check"><input type="checkbox" checked={nf.required} onChange={e => setNf({ ...nf, required: e.target.checked })} /><span>Obligatoire</span></label>
          <label className="check"><input type="checkbox" checked={nf.sensitive} onChange={e => setNf({ ...nf, sensitive: e.target.checked })} /><span>Sensible</span></label>
          <button className="btn sm" disabled={!nf.label.trim()} onClick={() => { act.setConfig({ countryFields: [...f, { id: 'cf' + Date.now(), country: cty, ...nf, label: nf.label.trim() }] }); setNf({ label: '', type: 'texte', options: '', required: false, sensitive: false }); act.toast('Champ ajouté'); }}>Ajouter le champ</button>
        </div>
      </div>
    </div>
  );
}

// ---------- Intégrations ----------

const SAMPLE = [
  { matricule: '00412', nom: 'Fontaine', prenom: 'Léa', entree: '2022-03-14', contrat: 'CDI', site: 'Lyon', salaire: 62000 },
  { matricule: '00538', nom: 'Martin', prenom: 'Hugo', entree: '2023-12-04', contrat: 'CDI', site: 'Paris', salaire: 55000 },
  { matricule: '00601', nom: 'Benali', prenom: 'Sami', entree: '2024-09-02', contrat: 'CDI', site: 'Lyon', salaire: 49000 },
  { matricule: '00655', nom: 'Karimi', prenom: 'Leïla', entree: '2027-02-01', contrat: 'CDI', site: 'Lyon', salaire: 50000 },
];
/** Points relevés par le contrôle Vela avant l'envoi à la paie (données fictives cohérentes avec la démo). */
export const PAY_CHECKS = [
  { id: 'rib', who: 'Leïla Karimi', what: 'Nouveau RIB saisi il y a 2 jours, pas encore confirmé par la salariée', why: 'Un changement de banque non confirmé est la première source de virement rejeté.', fix: 'Demander la confirmation', done: 'Confirmation demandée à Leïla, le RIB partira une fois validé' },
  { id: 'bande', who: 'Hugo Martin', what: 'Salaire annuel de 55 000 € au dessus du maximum de sa bande G6 (52 000 €)', why: 'Écart de 6 % sans justification enregistrée dans l’historique.', fix: 'Marquer comme justifié', done: 'Justification ajoutée : rétention validée par la DRH en novembre' },
  { id: 'prorata', who: 'Sami Benali', what: 'Bonus calculé sur 12 mois au salaire actuel alors que le salaire a changé le 1er juillet', why: 'Le prorata sur les deux salaires donne 4 180 € au lieu de 4 410 €.', fix: 'Recalculer au prorata', done: 'Bonus recalculé au prorata des deux salaires : 4 180 €' },
];

const FIELDS: Record<string, string> = { matricule: 'Matricule', nom: 'Nom', prenom: 'Prénom', entree: 'Date d’entrée', contrat: 'Contrat', site: 'Site', salaire: 'Salaire annuel' };
const TRANSFORMS: Record<string, string> = {
  aucune: 'Aucune', majuscules: 'Majuscules', minuscules: 'Minuscules', sans_accents: 'Sans accents', date_jjmmaaaa: 'Date JJ/MM/AAAA', date_aaaammjj: 'Date AAAAMMJJ',
  code_contrat: 'Table : contrat vers code paie', code_site: 'Table : site vers établissement', mensuel_2dec: 'Annuel ÷ 12, 2 décimales', zero_6: 'Compléter à 6 chiffres',
};
const MAP_CONTRAT: Record<string, string> = { CDI: '01', CDD: '02', Alternance: '03', Stage: '29' };
const MAP_SITE: Record<string, string> = { Lyon: 'ETB-LYO', Paris: 'ETB-PAR', Nantes: 'ETB-NAN', Londres: 'UK-LON' };

function applyT(v: string, t: string) {
  switch (t) {
    case 'majuscules': return v.toUpperCase();
    case 'minuscules': return v.toLowerCase();
    case 'sans_accents': return v.normalize('NFD').replace(/[̀-ͯ]/g, '');
    case 'date_jjmmaaaa': { const [y, m, d] = v.split('-'); return d ? `${d}/${m}/${y}` : v; }
    case 'date_aaaammjj': return v.replace(/-/g, '');
    case 'code_contrat': return MAP_CONTRAT[v] ?? v;
    case 'code_site': return MAP_SITE[v] ?? v;
    case 'mensuel_2dec': return (Number(v) / 12).toFixed(2).replace('.', ',');
    case 'zero_6': return v.padStart(6, '0');
    default: return v;
  }
}

type Row = { id: string; name: string; cat: string; how: string; on: boolean; last: string; kind: 'flux' | 'connecteur' };
export function Integrations() {
  const { s, act } = useStore();
  const ex = s.config.payrollExport;
  const mp = s.config.multiposting;
  const [open, setOpen] = useState<Row | null>(null);
  const [testing, setTesting] = useState<string | null>(null);
  const rows: Row[] = [
    { id: 'paie-fr', name: ex.name, cat: 'Paie', how: ex.dest.kind === 'api' ? 'Envoi par API REST' : `Fichier ${ex.format.toUpperCase()} déposé sur SFTP, ${ex.schedule.freq === 'mensuelle' ? `le ${ex.day} du mois` : ex.schedule.freq}`, on: ex.on, last: '20 nov., 312 lignes', kind: 'flux' },
    { id: 'paie-uk', name: 'Paie Royaume-Uni', cat: 'Paie', how: 'API REST du prestataire, envoi à chaque changement', on: true, last: 'Aujourd’hui, 3 changements', kind: 'flux' },
    { id: 'entra', name: 'Microsoft Entra ID', cat: 'Comptes et SSO', how: 'Création et désactivation des comptes, connexion unique', on: true, last: 'Aujourd’hui', kind: 'connecteur' },
    { id: 'outlook', name: 'Outlook et Microsoft 365', cat: 'Agenda et mails', how: 'Créneaux d’entretien et invitations', on: true, last: 'Aujourd’hui', kind: 'connecteur' },
    { id: 'google', name: 'Google Agenda', cat: 'Agenda et mails', how: 'Alternative à Outlook', on: false, last: 'Jamais', kind: 'connecteur' },
    { id: 'yousign', name: 'Yousign', cat: 'Signature électronique', how: 'Lettres d’offre, promesses et avenants', on: true, last: '1er déc.', kind: 'connecteur' },
    ...s.config.jobBoards.filter(b => b.on).map(b => ({ id: 'jb-' + b.name, name: b.name, cat: 'Job board', how: 'Diffusion des annonces et retour des candidatures', on: true, last: 'Aujourd’hui', kind: 'connecteur' as const })),
    { id: 'li-rsc', name: 'LinkedIn Recruiter', cat: 'Sourcing', how: 'Recruiter System Connect : profils suggérés, fiche LinkedIn, InMails et export vers le pipeline', on: true, last: 'Aujourd’hui, 6 profils', kind: 'connecteur' },
    { id: 'mp', name: mp.partner, cat: 'Multiposting', how: 'Diffusion vers les sites partenaires', on: mp.on, last: mp.on ? 'Aujourd’hui' : 'Inactif', kind: 'connecteur' },
    { id: 'slack', name: 'Slack', cat: 'Notifications', how: 'Rappels et validations dans Slack', on: true, last: 'Aujourd’hui', kind: 'connecteur' },
  ];
  const test = (r: Row) => { setTesting(r.id); setTimeout(() => { setTesting(null); act.toast(r.on ? `Test réussi pour ${r.name} : connexion établie, ${r.kind === 'flux' ? '312 lignes générées, fichier valide' : 'droits vérifiés'} en 1,2 s` : `${r.name} est inactive : active-la avant de tester`); }, 900); };
  if (open) return open.id === 'paie-fr' || open.id === 'paie-uk' ? <FlowWizard api={open.id === 'paie-uk'} onClose={() => setOpen(null)} /> : <ConnectorConfig r={open} onClose={() => setOpen(null)} />;
  return (
    <div className="stack">
      <div className="card">
        <div className="card-h"><div><h3>Toutes les intégrations</h3><p className="faint">Flux entrants et sortants de Vela. Chaque exécution est journalisée.</p></div><button className="btn sm primary" onClick={() => setOpen(rows[0])}>+ Nouveau flux</button></div>
        <div className="scroll-x"><table className="t resp">
          <thead><tr><th>Intégration</th><th>Type</th><th>Fonctionnement</th><th>Dernière exécution</th><th>État</th><th></th></tr></thead>
          <tbody>{rows.map(r => (
            <tr key={r.id}>
              <td className="lead"><b>{r.name}</b></td>
              <td data-label="Type">{r.cat}</td>
              <td data-label="Fonctionnement">{r.how}</td>
              <td data-label="Dernière exécution">{r.last}</td>
              <td data-label="État"><span className={'pill ' + (r.on ? 'good' : '')}>{r.on ? 'Active' : 'Inactive'}</span></td>
              <td data-label=""><span className="row" style={{ gap: 6, flexWrap: 'nowrap' }}><button className="btn sm primary" onClick={() => setOpen(r)}>Configurer</button><button className="btn sm" disabled={testing === r.id} onClick={() => test(r)}>{testing === r.id ? 'Test…' : 'Tester'}</button></span></td>
            </tr>
          ))}</tbody>
        </table></div>
      </div>
    </div>
  );
}

const STEPS = ['Options', 'Colonnes et transformations', 'Filtres et tri', 'Destination', 'Planification', 'Revue et test'];
const SOURCES: Record<string, string> = { actifs: 'Salariés actifs et sortis du mois', mouvements: 'Mouvements du mois (entrées, sorties, changements)', absences: 'Absences validées du mois' };

/** Assistant de configuration d'un flux sortant, en 6 étapes, sur le modèle des centres d'intégration des grandes suites SIRH. */
function FlowWizard({ api, onClose }: { api: boolean; onClose: () => void }) {
  const { s, act } = useStore();
  const ex = s.config.payrollExport;
  const set = (patch: Partial<typeof ex>) => act.setConfig({ payrollExport: { ...ex, ...patch } });
  const [step, setStep] = useState(0);
  const [run, setRun] = useState<string[] | null>(null);
  const [conn, setConn] = useState<'' | 'ok' | 'busy'>('');
  const [fixed, setFixed] = useState<string[]>([]);
  const pc = ex.precheck ?? { on: false, block: false };
  const open = pc.on ? PAY_CHECKS.filter(c => !fixed.includes(c.id)) : [];
  const cols = ex.columns;
  const setCol = (i: number, patch: Partial<typeof cols[number]>) => set({ columns: cols.map((c, j) => j === i ? { ...c, ...patch } : c) });
  const move = (i: number, d: number) => { const n = [...cols]; const [c] = n.splice(i, 1); n.splice(Math.max(0, Math.min(n.length, i + d)), 0, c); set({ columns: n }); };
  const val = (r: typeof SAMPLE[number], c: typeof cols[number]) => applyT(c.fields.map(f => String((r as any)[f] ?? '')).join(c.sep), c.transform);
  const sample = SAMPLE.filter(r => ex.filters.exits || r.matricule !== '00655').sort((a, b) => ex.filters.sort === 'nom' ? a.nom.localeCompare(b.nom) : a.matricule.localeCompare(b.matricule));
  const csv = [...(ex.header ? [cols.map(c => c.header).join(ex.sep)] : []), ...sample.map(r => cols.map(c => val(r, c)).join(ex.sep))].join('\n');
  const fileName = ex.file.replace('{AAAAMM}', s.today.slice(0, 7).replace('-', ''));
  const d = { ...ex.dest, kind: api ? 'api' as const : ex.dest.kind };
  const setD = (patch: Partial<typeof ex.dest>) => set({ dest: { ...ex.dest, ...patch } });
  const testConn = () => { setConn('busy'); setTimeout(() => { setConn('ok'); act.toast(d.kind === 'api' ? 'Jeton OAuth obtenu, API joignable (200 OK)' : `Connexion SFTP établie sur ${ex.host}:${d.port}, dossier ${ex.path} accessible en écriture`); }, 800); };
  const execute = () => {
    const lines = ['Connexion à la source Vela', ...(pc.on ? [open.length ? `Contrôle Vela : ${PAY_CHECKS.length} points relevés, ${PAY_CHECKS.length - open.length} corrigés, ${open.length} envoyés en l’état` : `Contrôle Vela : ${PAY_CHECKS.length} points relevés et corrigés, aucune anomalie restante`] : []), `Extraction : ${sample.length} salariés (${SOURCES[ex.source]})`, `Transformation : ${cols.length} colonnes, ${cols.filter(c => c.transform !== 'aucune').length} transformations`, d.kind === 'api' ? `Envoi à ${d.url} : ${sample.length} enregistrements acceptés` : (d.pgp ? `Chiffrement PGP puis dépôt du fichier ${fileName} sur ${ex.host}${ex.path}` : `Dépôt du fichier ${fileName} sur ${ex.host}${ex.path}`), 'Accusé de réception enregistré dans le journal'];
    setRun([]); lines.forEach((l, i) => setTimeout(() => setRun(x => [...(x ?? []), l]), 400 * (i + 1)));
  };
  return (
    <div className="card col">
      <div className="card-h"><div><button className="link sm" onClick={onClose}>← Intégrations</button><h3>{api ? 'Paie Royaume-Uni' : ex.name}</h3><p className="faint">Flux sortant · {api ? 'API REST' : 'fichier sur SFTP'} · {ex.on ? 'actif' : 'inactif'}</p></div></div>
      <div className="wz-steps" role="tablist">{STEPS.map((l, i) => <button key={l} role="tab" aria-selected={step === i} className={'wz-st' + (i === step ? ' on' : i < step ? ' done' : '')} onClick={() => setStep(i)}><span className="fd-dot">{i < step ? '✓' : i + 1}</span><span>{l}</span></button>)}</div>

      {step === 0 && <div className="grid2">
        <Field label="Nom du flux"><input className="input" value={ex.name} onChange={e => set({ name: e.target.value })} /></Field>
        <Field label="Données source"><select className="input" value={ex.source} onChange={e => set({ source: e.target.value })}>{Object.entries(SOURCES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="Format"><select className="input" value={api ? 'json' : ex.format} disabled={api} onChange={e => set({ format: e.target.value })}><option value="csv">CSV</option><option value="xlsx">Excel</option><option value="txt">Texte à largeur fixe</option><option value="json">JSON (API)</option></select></Field>
        <Field label="Encodage"><select className="input" value={ex.encoding} onChange={e => set({ encoding: e.target.value })}><option>UTF-8</option><option>ISO-8859-1</option></select></Field>
        <Field label="Séparateur"><select className="input" value={ex.sep} onChange={e => set({ sep: e.target.value })}><option value=";">Point-virgule</option><option value=",">Virgule</option><option value={'\t'}>Tabulation</option></select></Field>
        <Field label="Ligne d’en-tête"><label className="check"><input type="checkbox" checked={ex.header} onChange={e => set({ header: e.target.checked })} /><span>Inclure les noms de colonnes</span></label></Field>
        <Field label="Contrôle Vela avant envoi" hint="Optionnel. Avant chaque envoi, Vela vérifie les données qui partent en paie (RIB non confirmés, salaires hors bande, prorata, entrées sans contrat signé) et propose la correction.">
          <label className="check"><input type="checkbox" checked={pc.on} onChange={e => set({ precheck: { ...pc, on: e.target.checked } })} /><span>Contrôler les données avant chaque envoi</span></label>
          {pc.on && <label className="check"><input type="checkbox" checked={pc.block} onChange={e => set({ precheck: { ...pc, block: e.target.checked } })} /><span>Bloquer l’envoi tant qu’un point n’est pas traité</span></label>}
        </Field>
      </div>}

      {step === 1 && <>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}><p className="faint" style={{ margin: 0 }}>Une ligne par colonne du fichier : choisis les champs Vela, concatène-les, puis applique une transformation (format, table de correspondance, calcul).</p><button className="btn sm" onClick={() => act.toast('Modèle du prestataire lu : 6 colonnes reconnues et reliées aux champs Vela')}>⤒ Importer le modèle de fichier du prestataire</button></div>
        <div className="col" style={{ gap: 8 }}>
          {cols.map((c, i) => (
            <div key={i} className="exp-col">
              <input className="input" value={c.header} aria-label="En-tête" onChange={e => setCol(i, { header: e.target.value })} data-noi18n />
              <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
                {c.fields.map((f, k) => <button key={k} className="chip" onClick={() => setCol(i, { fields: c.fields.filter((_, z) => z !== k) })} title="Retirer">{FIELDS[f]} ✕</button>)}
                <select className="input sm" value="" aria-label="Ajouter un champ" onChange={e => e.target.value && setCol(i, { fields: [...c.fields, e.target.value] })}><option value="">+ champ</option>{Object.entries(FIELDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                {c.fields.length > 1 && <input className="input sm" style={{ width: 70 }} value={c.sep} aria-label="Séparateur de concaténation" placeholder="sép." onChange={e => setCol(i, { sep: e.target.value })} />}
              </div>
              <select className="input" value={c.transform} aria-label="Transformation" onChange={e => setCol(i, { transform: e.target.value })}>{Object.entries(TRANSFORMS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              <span className="row" style={{ gap: 2 }}><button className="btn ghost sm" disabled={!i} onClick={() => move(i, -1)} aria-label="Monter">↑</button><button className="btn ghost sm" disabled={i === cols.length - 1} onClick={() => move(i, 1)} aria-label="Descendre">↓</button><button className="btn ghost sm" onClick={() => set({ columns: cols.filter((_, j) => j !== i) })} aria-label="Retirer la colonne">✕</button></span>
            </div>
          ))}
          <div><button className="btn sm" onClick={() => set({ columns: [...cols, { header: 'NOUVELLE_COLONNE', fields: ['nom'], sep: '', transform: 'aucune' }] })}>+ Ajouter une colonne</button></div>
        </div>
        <h4>Aperçu</h4>
        <div className="scroll-x"><table className="t"><thead><tr>{cols.map((c, i) => <th key={i} data-noi18n>{c.header}</th>)}</tr></thead><tbody>{sample.map(r => <tr key={r.matricule}>{cols.map((c, i) => <td key={i} className="num" data-noi18n>{val(r, c)}</td>)}</tr>)}</tbody></table></div>
      </>}

      {step === 2 && <div className="grid2">
        <Field label="Pays"><select className="input" value={ex.filters.country} onChange={e => set({ filters: { ...ex.filters, country: e.target.value } })}><option>France</option><option>Royaume-Uni</option><option>Tous</option></select></Field>
        <Field label="Trier par"><select className="input" value={ex.filters.sort} onChange={e => set({ filters: { ...ex.filters, sort: e.target.value } })}><option value="matricule">Matricule</option><option value="nom">Nom</option></select></Field>
        <Field label="Population"><label className="check"><input type="checkbox" checked={ex.filters.exits} onChange={e => set({ filters: { ...ex.filters, exits: e.target.checked } })} /><span>Inclure les entrées futures et les sortis du mois</span></label></Field>
        <Field label="Mode" hint="Le prestataire reçoit seulement ce qui a changé depuis le dernier envoi réussi."><label className="check"><input type="checkbox" checked={ex.filters.delta} onChange={e => set({ filters: { ...ex.filters, delta: e.target.checked } })} /><span>Uniquement les changements (delta)</span></label></Field>
        <p className="faint" style={{ gridColumn: '1 / -1' }}>Avec ces filtres : {sample.length} salariés dans l’échantillon de test.</p>
      </div>}

      {step === 3 && <>
        {!api && <div className="seg" role="group" aria-label="Destination">{([['sftp', 'Serveur SFTP'], ['api', 'API REST'], ['mail', 'E-mail sécurisé']] as const).map(([k, l]) => <button key={k} className={d.kind === k ? 'on' : ''} onClick={() => setD({ kind: k })}>{l}</button>)}</div>}
        {d.kind === 'sftp' && <div className="grid2">
          <Field label="Serveur"><input className="input" value={ex.host} onChange={e => set({ host: e.target.value })} data-noi18n /></Field>
          <Field label="Port"><input className="input num" type="number" value={d.port} onChange={e => setD({ port: Number(e.target.value) })} /></Field>
          <Field label="Identifiant"><input className="input" value={d.user} onChange={e => setD({ user: e.target.value })} data-noi18n /></Field>
          <Field label="Authentification"><select className="input" value={d.auth} onChange={e => setD({ auth: e.target.value as 'cle' | 'mdp' })}><option value="cle">Clé SSH</option><option value="mdp">Mot de passe</option></select></Field>
          <Field label={d.auth === 'cle' ? 'Clé privée SSH' : 'Mot de passe'} hint="Stocké chiffré dans le coffre de Vela, jamais affiché."><input className="input" type="password" value="••••••••••••" readOnly /></Field>
          <Field label="Dossier de dépôt"><input className="input" value={ex.path} onChange={e => set({ path: e.target.value })} data-noi18n /></Field>
          <Field label="Nom du fichier" hint="{AAAAMM} est remplacé par le mois traité."><input className="input" value={ex.file} onChange={e => set({ file: e.target.value })} data-noi18n /></Field>
          <Field label="Chiffrement PGP"><label className="check"><input type="checkbox" checked={d.pgp} onChange={e => setD({ pgp: e.target.checked })} /><span>Chiffrer avec la clé publique {d.pgpKey}</span></label></Field>
        </div>}
        {d.kind === 'api' && <div className="grid2">
          <Field label="URL de l’API"><input className="input" value={d.url} onChange={e => setD({ url: e.target.value })} data-noi18n /></Field>
          <Field label="Authentification"><select className="input" value={d.authApi} onChange={e => setD({ authApi: e.target.value as 'oauth' | 'apikey' })}><option value="oauth">OAuth 2.0 (client credentials)</option><option value="apikey">Clé d’API dans l’en-tête</option></select></Field>
          {d.authApi === 'oauth' ? <>
            <Field label="Client ID"><input className="input" value={d.clientId} onChange={e => setD({ clientId: e.target.value })} data-noi18n /></Field>
            <Field label="Client secret" hint="Stocké chiffré dans le coffre de Vela."><input className="input" type="password" value="••••••••••••" readOnly /></Field>
            <Field label="URL du jeton"><input className="input" value={d.tokenUrl} onChange={e => setD({ tokenUrl: e.target.value })} data-noi18n /></Field>
          </> : <Field label="Clé d’API (en-tête X-API-Key)" hint="Stockée chiffrée dans le coffre de Vela."><input className="input" type="password" value="••••••••••••" readOnly /></Field>}
        </div>}
        {d.kind === 'mail' && <Field label="Destinataire" hint="Fichier protégé par mot de passe, envoyé séparément par SMS."><input className="input" defaultValue="paie@partenaire.fr" data-noi18n /></Field>}
        <div className="row"><button className="btn" disabled={conn === 'busy'} onClick={testConn}>{conn === 'busy' ? 'Test en cours…' : 'Tester la connexion'}</button>{conn === 'ok' && <span className="pill good">Connexion réussie</span>}</div>
      </>}

      {step === 4 && <div className="grid2">
        <Field label="Fréquence"><select className="input" value={ex.schedule.freq} onChange={e => set({ schedule: { ...ex.schedule, freq: e.target.value as any } })}><option value="unique">Une seule fois</option><option value="quotidienne">Tous les jours</option><option value="hebdomadaire">Toutes les semaines</option><option value="mensuelle">Tous les mois</option></select></Field>
        {ex.schedule.freq === 'mensuelle' && <Field label="Jour du mois"><input className="input num" type="number" min={1} max={28} value={ex.day} onChange={e => set({ day: Number(e.target.value) })} /></Field>}
        <Field label="Heure"><input className="input" type="time" value={ex.schedule.hour} onChange={e => set({ schedule: { ...ex.schedule, hour: e.target.value } })} /></Field>
        <Field label="Alerte en cas d’échec"><input className="input" value={ex.schedule.notify} onChange={e => set({ schedule: { ...ex.schedule, notify: e.target.value } })} data-noi18n /></Field>
        <Field label="Activation"><label className="check"><input type="checkbox" checked={ex.on} onChange={e => set({ on: e.target.checked })} /><span>Flux actif</span></label></Field>
      </div>}

      {step === 5 && <>
        <dl className="kv">
          <dt>Source</dt><dd>{SOURCES[ex.source]}, {ex.filters.country}{ex.filters.delta ? ', changements uniquement' : ''}</dd>
          <dt>Fichier</dt><dd>{api ? 'JSON' : `${ex.format.toUpperCase()}, ${ex.encoding}, ${cols.length} colonnes`}</dd>
          <dt>Destination</dt><dd>{d.kind === 'api' ? d.url : d.kind === 'sftp' ? `${ex.host}:${d.port}${ex.path}${fileName}${d.pgp ? ', chiffré PGP' : ''}` : 'E-mail sécurisé'}</dd>
          <dt>Contrôle Vela</dt><dd>{pc.on ? (pc.block ? 'Avant chaque envoi, envoi bloqué si un point reste ouvert' : 'Avant chaque envoi, points signalés sans bloquer') : 'Désactivé'}</dd>
          <dt>Planification</dt><dd>{ex.schedule.freq === 'mensuelle' ? `Le ${ex.day} de chaque mois` : ex.schedule.freq === 'quotidienne' ? 'Tous les jours' : ex.schedule.freq === 'hebdomadaire' ? 'Toutes les semaines' : 'Une seule fois'} à {ex.schedule.hour}, alerte à {ex.schedule.notify}</dd>
        </dl>
        {pc.on && <div className="card paycheck">
          <div className="card-h"><div><h4 style={{ margin: 0 }}>Contrôle Vela avant envoi</h4><p className="faint" style={{ margin: 0 }}>{open.length ? `${open.length} point${open.length > 1 ? 's' : ''} à regarder sur ${PAY_CHECKS.length} relevés dans ce mois de paie.` : 'Tout est en ordre, le fichier peut partir.'}</p></div>{open.length > 1 && <button className="btn sm" onClick={() => { setFixed(PAY_CHECKS.map(c => c.id)); act.toast('Corrections appliquées, chacune est tracée dans l’historique'); }}>Tout corriger</button>}</div>
          <ul className="paycheck-l">{PAY_CHECKS.map(c => { const ok = fixed.includes(c.id); return (
            <li key={c.id} className={ok ? 'ok' : ''}>
              <div><b>{c.who}</b> · {ok ? c.done : c.what}{!ok && <div className="faint">{c.why}</div>}</div>
              {ok ? <span className="pill good">Corrigé</span> : <button className="btn sm primary" onClick={() => { setFixed([...fixed, c.id]); act.toast(c.done); }}>{c.fix}</button>}
            </li>); })}</ul>
        </div>}
        {!api && <pre className="letter" data-noi18n>{csv}</pre>}
        {run && <ul className="wz-log">{run.map((l, i) => <li key={i}>✓ {l}</li>)}{run.length < (pc.on ? 6 : 5) && <li className="faint">…</li>}</ul>}
        {pc.on && pc.block && open.length > 0 && <p className="faint">L’envoi reste bloqué tant que les points du contrôle Vela ne sont pas traités.</p>}
        <div className="row"><button className="btn" disabled={pc.on && pc.block && open.length > 0} onClick={execute}>Exécuter un test</button><button className="btn primary" onClick={() => { set({ on: true }); act.toast('Flux enregistré et activé'); onClose(); }}>Enregistrer et activer</button></div>
      </>}

      <div className="row" style={{ justifyContent: 'space-between', borderTop: '1px solid var(--line)', paddingTop: 10 }}>
        <button className="btn" disabled={!step} onClick={() => setStep(step - 1)}>Précédent</button>
        {step < STEPS.length - 1 && <button className="btn primary" onClick={() => setStep(step + 1)}>Suivant : {STEPS[step + 1]}</button>}
      </div>
    </div>
  );
}

const SYNC: Record<string, string[]> = {
  entra: ['Création des comptes à l’embauche', 'Mise à jour du poste et du manager', 'Désactivation le dernier jour', 'Connexion unique (SSO)'],
  outlook: ['Lecture des disponibilités', 'Création des invitations', 'Envoi des mails au nom de l’utilisateur'],
  google: ['Lecture des disponibilités', 'Création des invitations', 'Envoi des mails au nom de l’utilisateur'],
  yousign: ['Lettres d’offre', 'Promesses d’embauche', 'Avenants', 'Comptes rendus d’entretien'],
  slack: ['Rappels des actions à faire', 'Validations en un clic', 'Messages de bienvenue'],
  'li-rsc': ['Profils suggérés pour chaque annonce', 'Indicateur « déjà dans Vela » dans LinkedIn Recruiter', 'Fiche du profil LinkedIn dans Vela', 'Historique des InMails', 'Export d’un profil vers le pipeline en un clic'],
};
/** Configuration d'un connecteur : authentification, objets synchronisés, fréquence. */
function ConnectorConfig({ r, onClose }: { r: Row; onClose: () => void }) {
  const { act } = useStore();
  const items = SYNC[r.id] ?? ['Publication des annonces', 'Retour des candidatures', 'Statut des candidatures'];
  const [on, setOn] = useState<Set<string>>(new Set(items.slice(0, 3)));
  return (
    <div className="card col">
      <div className="card-h"><div><button className="link sm" onClick={onClose}>← Intégrations</button><h3>{r.name}</h3><p className="faint">{r.cat} · {r.how}</p></div></div>
      {r.id === 'li-rsc' && <div className="callout" data-testid="li-rsc"><span className="ico">in</span><div>Intégration officielle de LinkedIn, sans extraction de profils. Elle demande une licence LinkedIn Recruiter (Corporate, pas Recruiter Lite) : l’administrateur du contrat Recruiter active Vela comme partenaire. Les candidats déjà dans Vela, vivier compris, sont signalés dans Recruiter et s’ouvrent sur leur CV dans Vela, sans lien LinkedIn. Les autres profils gardent un lien vers leur fiche LinkedIn.</div></div>}
      <h4>1. Connexion</h4>
      <div className="grid2">
        {r.id === 'li-rsc'
          ? <><Field label="Méthode"><select className="input" defaultValue="rsc"><option value="rsc">Recruiter System Connect, activé dans LinkedIn Recruiter</option></select></Field>
            <Field label="Contrat Recruiter"><input className="input" defaultValue={LANG === 'en' ? 'Orféo, 3 Recruiter Corporate licences' : 'Orféo, 3 licences Recruiter Corporate'} /></Field></>
          : <><Field label="Méthode"><select className="input" defaultValue="oauth"><option value="oauth">OAuth 2.0, compte administrateur</option><option value="apikey">Clé d’API</option></select></Field>
            <Field label="Compte connecté"><input className="input" defaultValue="admin-sirh@orfeo.io" data-noi18n /></Field></>}
        <Field label="Secret" hint="Stocké chiffré dans le coffre de Vela."><input className="input" type="password" value="••••••••••••" readOnly /></Field>
      </div>
      <h4>2. Ce qui est synchronisé</h4>
      <div className="col" style={{ gap: 6 }}>{items.map(i => <label key={i} className="check"><input type="checkbox" checked={on.has(i)} onChange={() => { const n = new Set(on); n.has(i) ? n.delete(i) : n.add(i); setOn(n); }} /><span>{i}</span></label>)}</div>
      <h4>3. Fréquence</h4>
      <div className="seg" role="group" aria-label="Fréquence"><button className="on">En temps réel</button><button>Toutes les heures</button><button>Chaque nuit</button></div>
      <div className="row"><button className="btn" onClick={() => act.toast(`Connexion à ${r.name} vérifiée`)}>Tester la connexion</button><button className="btn primary" onClick={() => { act.toast('Configuration enregistrée'); onClose(); }}>Enregistrer</button></div>
    </div>
  );
}
