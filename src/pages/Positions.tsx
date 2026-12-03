import React, { useMemo, useState } from 'react';
import { useStore, gradeOf, needsCeo } from '../store';
import { PEOPLE, personById, DEPARTMENTS, COST_CENTERS, JOB_FAMILIES, GRADES, CONTRACTS, COMPANY, JOB_DESC_CDP, Position } from '../data';
import { Avatar, Modal, Drawer, PosStatus, ApprovalSteps, Field } from '../ui';
import { euros, fmtDate } from '../util';

export type PosDraft = Partial<Position> & { title: string; count: number };

export const emptyDraft = (): PosDraft => ({ title: '', count: 1, jobFamily: 'Product Management', grade: 'G9', dept: 'Produit', costCenter: 'CC-410', location: 'Lyon', contract: 'CDI', managerId: 'marc', hrbpId: 'ines', compManagerId: 'marc', jobDesc: '' });

export function PositionForm({ d, setD, filledKeys = [] }: { d: PosDraft; setD: (d: PosDraft) => void; filledKeys?: string[] }) {
  const f = (k: string) => 'input' + (filledKeys.includes(k) ? ' filled' : '');
  const g = gradeOf(d.grade || 'G9');
  const up = (patch: Partial<PosDraft>) => setD({ ...d, ...patch });
  const writeDesc = () => up({ jobDesc: /produit/i.test(d.title) ? JOB_DESC_CDP : `Mission\nRejoindre l'équipe ${d.dept} d'Orféo en tant que ${d.title}.\n\nResponsabilités\nÀ préciser avec le manager.\n\nProfil recherché\nÀ préciser.` });
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="grid2">
        <Field label="Intitulé de la position"><input id="pf-title" className={f('title')} value={d.title} onChange={e => up({ title: e.target.value })} placeholder="Ex. Chef de produit" /></Field>
        <Field label="Nombre de positions identiques" hint="Une position = un siège. Elles partageront la même annonce."><input id="pf-count" type="number" min={1} max={10} className={f('count')} value={d.count} onChange={e => up({ count: Math.max(1, Number(e.target.value)) })} /></Field>
        <Field label="Job family"><select id="pf-jf" className={f('jobFamily')} value={d.jobFamily} onChange={e => up({ jobFamily: e.target.value })}>{JOB_FAMILIES.map(x => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Grade" hint={g ? `Bande salariale ${euros(g.min)} à ${euros(g.max)}, médiane ${euros(g.mid)}` : ''}><select id="pf-grade" className={f('grade')} value={d.grade} onChange={e => up({ grade: e.target.value })}>{GRADES.map(x => <option key={x.code} value={x.code}>{x.label}</option>)}</select></Field>
        <Field label="Département"><select id="pf-dept" className={f('dept')} value={d.dept} onChange={e => up({ dept: e.target.value })}>{DEPARTMENTS.map(x => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Cost center"><select id="pf-cc" className={f('costCenter')} value={d.costCenter} onChange={e => up({ costCenter: e.target.value })}>{COST_CENTERS.map(x => <option key={x.code} value={x.code}>{x.code} {x.label}</option>)}</select></Field>
        <Field label="Site"><select id="pf-loc" className={f('location')} value={d.location} onChange={e => up({ location: e.target.value })}>{COMPANY.sites.map(x => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Type de contrat"><select id="pf-ct" className={f('contract')} value={d.contract} onChange={e => up({ contract: e.target.value })}>{CONTRACTS.map(x => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Manager (position de rattachement)"><select id="pf-mgr" className={f('managerId')} value={d.managerId} onChange={e => up({ managerId: e.target.value, compManagerId: e.target.value })}>{PEOPLE.map(x => <option key={x.id} value={x.id}>{x.name}, {x.title}</option>)}</select></Field>
        <Field label="HRBP rattaché"><select id="pf-hrbp" className={f('hrbpId')} value={d.hrbpId} onChange={e => up({ hrbpId: e.target.value })}>{PEOPLE.filter(x => /HRBP/.test(x.title)).map(x => <option key={x.id} value={x.id}>{x.name}, {x.title}</option>)}</select></Field>
        <Field label="Compensation manager" hint="Par défaut, la personne qui occupe la position de manager. Recueille les propositions lors des revues de rémunération."><select id="pf-comp" className={f('compManagerId')} value={d.compManagerId} onChange={e => up({ compManagerId: e.target.value })}>{PEOPLE.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
      </div>
      <Field label="Fiche de poste" hint="Elle servira à générer l'annonce et à évaluer la correspondance des CV.">
        <textarea id="pf-desc" className={f('jobDesc')} rows={8} value={d.jobDesc} onChange={e => up({ jobDesc: e.target.value })} placeholder="Mission, responsabilités, profil recherché" />
      </Field>
      <div><button className="btn sm" onClick={writeDesc} disabled={!d.title}><span className="ai-chip">IA</span>Rédiger la fiche avec Vela</button></div>
    </div>
  );
}

function OrgChart({ highlight }: { highlight?: string }) {
  const { s, act } = useStore();
  const [open, setOpen] = useState<string[]>(['thomas', 'marc']);
  const vacantsUnder = (mid: string) => s.positions.filter(p => p.managerId === mid && !p.holderId && p.status !== 'refusee');
  const Box = ({ id }: { id: string }) => {
    const pp = personById(id)!;
    const children = PEOPLE.filter(x => x.managerId === id);
    const vac = vacantsUnder(id);
    const newHires = s.positions.filter(p => p.managerId === id && p.holderId === 'emp-journeh');
    const n = children.length + vac.length + newHires.length;
    const isOpen = open.includes(id);
    return (
      <div className="org-tree">
        <div className="orgbox row" style={{ gap: 8, width: 'fit-content', maxWidth: '100%' }}>
          <Avatar name={pp.name} hue={pp.hue} size="sm" /><div><b>{pp.name}</b><div className="faint">{pp.title}</div></div>
          {vac.length > 0 && <span className="pill warn">{vac.length} à recruter</span>}
          {n > 0 && <button className="btn ghost sm" onClick={() => setOpen(isOpen ? open.filter(x => x !== id) : [...open, id])} aria-expanded={isOpen}>{isOpen ? '−' : '+'} {n}</button>}
        </div>
        {isOpen && n > 0 && (
          <div className="org-children">
            {children.map(c => <Box key={c.id} id={c.id} />)}
            {newHires.map(p => <div key={p.id} className="orgbox row" style={{ gap: 8, borderColor: 'var(--good)', width: 'fit-content' }}><Avatar name="Journeh Karimi" hue={12} size="sm" /><div><b>Journeh Karimi</b><div className="faint">{p.title} · {s.onboarding && s.today < s.onboarding.startDate ? 'arrivée le ' + fmtDate(s.onboarding.startDate, { short: true }) : 'nouvelle arrivante'}</div></div></div>)}
            {vac.map(p => (
              <button key={p.id} className={'orgbox' + (highlight === p.id ? ' scope' : '')} style={{ borderStyle: 'dashed', borderColor: 'var(--signal)', textAlign: 'left', cursor: 'pointer', width: 'fit-content', maxWidth: '100%' }} onClick={() => act.go('positions', p.id)}>
                <span className="row" style={{ gap: 8 }}><span className="pill warn">À recruter</span><b>{p.title}</b></span><div className="faint" style={{ marginTop: 4 }}>{p.code} · {p.grade} · <PosStatus s={p.status} /></div>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };
  return <div className="card scroll-x"><Box id="thomas" /></div>;
}

export function Positions() {
  const { s, act } = useStore();
  const [tab, setTab] = useState<'liste' | 'orga'>('liste');
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<PosDraft>(emptyDraft());
  const sel = s.positions.find(p => p.id === s.pageArg);
  const canEdit = s.role === 'rh' || s.role === 'drh';

  const approvedGroups = useMemo(() => {
    const g: Record<string, Position[]> = {};
    s.positions.filter(p => p.status === 'approuvee' && !p.jobId).forEach(p => { (g[p.title] ||= []).push(p); });
    return Object.values(g);
  }, [s.positions]);

  const submit = () => { act.createPositions(draft, draft.count, true); setCreating(false); setDraft(emptyDraft()); };

  return (
    <>
      <div className="page-h">
        <div><div className="eyebrow">Core HR</div><h1>Positions et organigramme</h1><p className="muted">Une position porte le grade, l’organisation, la fiche de poste et les acteurs RH, même quand elle est vacante.</p></div>
        {canEdit && <div className="row"><button className="btn primary" onClick={() => setCreating(true)}>Créer une position</button></div>}
      </div>

      {approvedGroups.filter(g => g[0].managerId === 'marc').map(g => (
        <div key={g[0].id} className="callout" style={{ marginBottom: 16 }}>
          <span className="ico">✓</span>
          <div style={{ flex: 1 }}><b>{g.length} position{g.length > 1 ? 's' : ''} « {g[0].title} » approuvée{g.length > 1 ? 's' : ''}{needsCeo(g[0].grade, s.config) ? ' par la DRH et le CEO' : ' par la DRH (validation CEO non requise pour le grade ' + g[0].grade + ')'}.</b><div className="muted">Vela peut transformer la fiche de poste en une annonce unique pour {g.length > 1 ? `les ${g.length} postes` : 'ce poste'}, avec le modèle Orféo.</div></div>
          {(s.role === 'rh' || s.role === 'recruteur') && <button className="btn primary" onClick={() => act.createJob(g.map(p => p.id))}>Générer l’annonce</button>}
        </div>
      ))}

      <div className="tabs">
        <button className={'tab' + (tab === 'liste' ? ' active' : '')} onClick={() => setTab('liste')}>Liste des positions<span className="pill">{s.positions.length}</span></button>
        <button className={'tab' + (tab === 'orga' ? ' active' : '')} onClick={() => setTab('orga')}>Organigramme</button>
      </div>

      {tab === 'liste' ? (
        <div className="card scroll-x" style={{ padding: 0 }}>
          <table className="t resp">
            <thead><tr><th>Code</th><th>Position</th><th>Titulaire</th><th>Grade</th><th>Département</th><th>Cost center</th><th>Manager</th><th>HRBP</th><th>Statut</th></tr></thead>
            <tbody>
              {s.positions.slice().reverse().map(p => {
                const h = p.holderId === 'emp-journeh' ? 'Journeh Karimi' : personById(p.holderId)?.name;
                return (
                  <tr key={p.id} className="click" onClick={() => act.go('positions', p.id)}>
                    <td className="num faint" data-label="Code">{p.code}</td>
                    <td className="lead"><b>{p.title}</b>{p.duplicatedFrom && <div className="faint">Dupliquée de {p.duplicatedFrom}</div>}</td>
                    <td data-label="Titulaire">{h ?? <span className="pill warn">À recruter</span>}</td>
                    <td data-label="Grade">{p.grade}</td><td data-label="Département">{p.dept}</td><td className="num" data-label="Cost center">{p.costCenter}</td>
                    <td data-label="Manager">{personById(p.managerId)?.name}</td><td data-label="HRBP">{personById(p.hrbpId)?.name}</td>
                    <td data-label="Statut"><PosStatus s={p.status} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <OrgChart highlight={s.pageArg} />}

      {creating && (
        <Modal title="Nouvelle position" sub="Astuce : tu peux aussi dire « Vela, crée deux positions de chef de produit sous Marc »" onClose={() => setCreating(false)} wide
          footer={<><button className="btn ghost" onClick={() => setCreating(false)}>Annuler</button><button className="btn" onClick={() => { act.createPositions(draft, draft.count, false); setCreating(false); }}>Enregistrer en brouillon</button><button className="btn primary" disabled={!draft.title} onClick={submit}>{needsCeo(draft.grade || 'G9', s.config) ? 'Envoyer en validation (DRH puis CEO)' : 'Envoyer en validation (DRH)'}</button></>}>
          <PositionForm d={draft} setD={setDraft} />
        </Modal>
      )}

      {sel && <PositionDrawer p={sel} onClose={() => act.go('positions')} />}
    </>
  );
}

function PositionDrawer({ p, onClose }: { p: Position; onClose: () => void }) {
  const { s, act } = useStore();
  const g = gradeOf(p.grade);
  const cc = COST_CENTERS.find(c => c.code === p.costCenter);
  const canDecide = (s.role === 'drh' && p.status === 'validation_drh') || (s.role === 'ceo' && p.status === 'validation_ceo');
  const holder = p.holderId === 'emp-journeh' ? 'Journeh Karimi' : personById(p.holderId)?.name;
  return (
    <Drawer title={<><h2>{p.title}</h2><div className="row"><span className="faint num">{p.code}</span><PosStatus s={p.status} /></div></>} onClose={onClose}
      footer={<>
        {(s.role === 'rh' || s.role === 'drh') && <button className="btn" onClick={() => { act.duplicatePosition(p.id); onClose(); }}>Dupliquer</button>}
        {s.role === 'rh' && p.status === 'brouillon' && <button className="btn primary" onClick={() => act.submitPosition(p.id)}>Envoyer en validation</button>}
        {canDecide && <><button className="btn danger" onClick={() => act.decide([p.id], 'ko', 'Budget non prévu')}>Refuser</button><button className="btn primary" onClick={() => act.decide([p.id], 'ok')}>Valider</button></>}
      </>}>
      <ApprovalSteps p={p} ceo={needsCeo(p.grade, s.config)} />
      {p.approvals.length > 0 && (
        <div className="col" style={{ gap: 4 }}>
          {p.approvals.map((a, i) => <span key={i} className="faint">{a.decision === 'ok' ? '✓ Validée' : '✕ Refusée'} par {personById(a.by)?.name} ({a.role}) le {fmtDate(a.date)}{a.comment ? ` : ${a.comment}` : ''}</span>)}
        </div>
      )}
      <dl className="kv">
        <dt>Titulaire</dt><dd>{holder ?? 'Vacante'}</dd>
        <dt>Job family</dt><dd>{p.jobFamily}</dd>
        <dt>Grade</dt><dd>{g?.label} <span className="faint">({euros(g!.min)} à {euros(g!.max)})</span></dd>
        <dt>Département</dt><dd>{p.dept}</dd>
        <dt>Cost center</dt><dd>{p.costCenter} {cc?.label}</dd>
        <dt>Site</dt><dd>{p.location}</dd>
        <dt>Contrat</dt><dd>{p.contract}</dd>
        <dt>Manager</dt><dd>{personById(p.managerId)?.name}</dd>
        <dt>HRBP</dt><dd>{personById(p.hrbpId)?.name}</dd>
        <dt>Compensation manager</dt><dd>{personById(p.compManagerId)?.name}</dd>
      </dl>
      <div className="divider" />
      <h3>Fiche de poste</h3>
      <div className="mail-b" style={{ padding: 0 }}>{p.jobDesc || <span className="faint">Pas encore de fiche de poste.</span>}</div>
    </Drawer>
  );
}
