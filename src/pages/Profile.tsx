// Dossier salarié complet en portlets (Job, Personal, Compensation, Forms, Objectives, parcours).
import { uidOf, payrollIdsOf } from '../access';
import { t } from '../i18n';
import React, { useEffect, useState } from 'react';
import { useStore } from '../store';
import { Avatar } from '../ui';
import { fmtDate, diffDays, euros } from '../util';
import { GRADES } from '../data';
import { Step } from '../team';
import { orgPeople, isHR } from '../OrgChart';
import { fullProfile, compa } from '../profile';
import { eventsOf, EvKind } from '../scope';
import { TPL_L, formLabel, FormInst } from '../forms';
import { FormDoc } from './FormDoc';
import { PublicProfile, PubCard, OrgPlace } from './PublicProfile';
import { SkillsCard, AspirationCard, OffersList } from './Skills';
import { ROLE_PERSON } from '../store';
import { CareerList } from '../Career';
import { RecognitionPortlet } from './Recognition';
import { VisPill, ParentChip, CompanyGoals, seeObj } from '../teamGoals';
import { TalentPortlet } from './TalentReview';
import { canSeeTalent, canEditRisk } from '../talentReview';
import { recentChange, fieldChanges, FieldKey, FIELD_L, VIA_L, tx, nameOf } from '../audit';
import { LANG } from '../i18n';
import { AppliedCard, appliedHist, useApplied } from '../comp/ProfileComp';
import { fmt as fmtCur } from '../comp/model';
import { useNarrow } from '../simplify';
import { profileTabsOn, WorkToolsCard } from '../veille6';
import { meOf } from '../selfservice';

const EV2STEP: Partial<Record<EvKind, Step['kind']>> = { promo: 'promo', mobilite: 'mobilite', essai: 'contrat', maternite: 'poste', paternite: 'poste', retour: 'poste', contrat: 'contrat', depart: 'poste', demission: 'poste' };

const PORTLETS = [['pub', 'Profil public'], ['skills', 'Compétences'], ['job', 'Job'], ['personal', 'Personal'], ['comp', 'Compensation'], ['forms', 'Forms'], ['obj', 'Objectives'], ['career', 'Parcours'], ['talent', 'Talent review'], ['reco', 'Reconnaissance']] as const;

export function ProfilePage() {
  const { s, act } = useStore();
  const people = orgPeople(s);
  const selfId = s.role === 'collab' ? 'louis' : s.role === 'journeh' ? 'journeh' : undefined;
  const p = people.find(x => x.id === (s.pageArg ?? selfId));
  const mine = !!selfId && p?.id === selfId;
  // Retour vers la page d'où l'on vient (fil d'actualité, formulaire, équipe…), sinon vers la liste habituelle du rôle.
  const BACK_L: Record<string, string> = { scope: 'Mon périmètre', equipe: 'Mon équipe', orga: 'Organigramme', positions: 'Positions', accueil: 'Accueil', formulaire: 'Formulaire', reporting: 'Reporting', recrutement: 'Recrutements', objectifs: 'Objectifs' };
  const dflt = s.role === 'hrbp' || s.role === 'drh' ? 'scope' : s.role === 'manager' ? 'equipe' : s.role === 'recruteur' || s.role === 'journeh' || s.role === 'collab' ? 'orga' : 'positions';
  const fromOk = !!s.from && s.from !== 'profil' && !!BACK_L[s.from];
  const back = fromOk ? s.from! : dflt;
  const backArg = fromOk ? s.fromArg : undefined;
  const backL = BACK_L[back] ?? 'Retour';
  const [openF, setOpenF] = useState<string | null>(null);
  const [hist, setHist] = useState<{ f?: FieldKey } | null>(null);
  useEffect(() => { const h = (e: Event) => setHist({ f: (e as CustomEvent).detail?.f }); window.addEventListener('orla-field-history', h); return () => window.removeEventListener('orla-field-history', h); }, []);
  const applied = useApplied(s.pageArg ?? selfId ?? '');
  const narrow = useNarrow();
  const [ptab, setPtab] = useState('ess');
  useEffect(() => setPtab('ess'), [s.pageArg]);
  if (!p) return <><button className="btn ghost sm" onClick={() => act.go(back, backArg)}>← {backL}</button><p className="faint">Dossier introuvable.</p></>;
  // Dossier complet : RH, direction, la personne elle-même et sa ligne managériale. Sinon, profil public.
  const me = ROLE_PERSON[s.role];
  const inLine = (() => { let x = people.find(y => y.id === p.managerId); for (let i = 0; x && i < 10; i++) { if (x.id === me) return true; x = people.find(y => y.id === x!.managerId); } return false; })();
  if (!(isHR(s.role) || s.role === 'ceo' || mine || inLine)) return <PublicProfile p={p} back={() => act.go(back, backArg)} backL={backL} />;
  const F = fullProfile(p, s);
  const fo = openF ? s.forms.find(x => x.id === openF) : undefined;
  const modeOf = (f: FormInst) => f.past ? 'view' as const : f.person === me ? 'self' as const : p.managerId === me ? 'mgr' as const : 'view' as const;
  const hr = isHR(s.role) || mine;
  const canPay = hr || s.role === 'ceo';
  const mgr = people.find(x => x.id === p.managerId);
  const ten = p.hireDate ? diffDays(s.today, p.hireDate) : 0;
  const tenTxt = ten < 0 ? `arrive dans ${-ten} jours` : `${Math.floor(ten / 365.25)} an(s) et ${Math.floor((ten % 365.25) / 30.44)} mois`;
  const g = GRADES.find(x => x.code === F.grade);
  const cr = compa(F.salary, F.grade);
  const tabbed = profileTabsOn(s, narrow);
  const jump = (id: string) => document.getElementById('pl-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <>
      <button className="btn ghost sm" onClick={() => act.go(back, backArg)} style={{ marginBottom: 10 }}>← {backL}</button>
      <div className="card pf-h">
        <Avatar name={p.name} hue={p.hue} size="xl" />
        <div className="pf-id">
          <div className="eyebrow">Dossier salarié</div>
          <h1>{p.name}</h1>
          <div className="muted">{p.title} · {p.dept} · {p.location}</div>
          <div className="pf-meta">
            <span>Manager : {mgr ? <button className="link" onClick={() => act.go('profil', mgr.id)}>{mgr.name}</button> : 'n/a'}<Chg f="manager" pid={p.id} /></span>
            <span>Chez Orféo depuis {p.hireDate ? fmtDate(p.hireDate) : 'n/a'} ({tenTxt})</span>
            <span>{p.id}@orfeo.io</span>
          </div>
          {isHR(s.role) && (
            <div className="pf-flags">
              <button className={'flag' + (s.leaders.includes(p.id) ? ' on' : '')} onClick={() => { act.toggleLeader(p.id); act.toast(s.leaders.includes(p.id) ? 'Flag Leadership position retiré' : 'Position flaggée Leadership'); }}>◆ Leadership position</button>
              <button className={'flag hipo' + (s.hipo.includes(p.id) ? ' on' : '')} onClick={() => { act.toggleHipo(p.id); act.toast(s.hipo.includes(p.id) ? 'Flag High potential retiré' : 'Flag High potential ajouté'); }}>★ High potential</button>
              <span className="faint" style={{ fontSize: 12 }}>Visible uniquement par les RH. Repris dans la revue de rémunération, la talent review et la formation.</span>
            </div>
          )}
        </div>
        <div className="pf-act">
          <button className="btn sm" onClick={() => act.toast('Orla résume le dossier : parcours, rémunération, points d’attention')}><span className="ai-chip">IA</span>Résumer le dossier</button>
          <button className="btn sm ghost" onClick={() => setHist({})} data-testid="pf-hist">Historique</button>
          <button className="btn sm" onClick={() => act.toast('Formulaire de changement envoyé au manager pour validation')}>Demander un changement</button>
        </div>
      </div>

      <nav className={'pf-nav' + (tabbed ? ' tabs6' : '')} aria-label="Portlets">{tabbed && <button className={'chip' + (ptab === 'ess' ? ' on' : '')} onClick={() => setPtab('ess')} data-testid="pf-tab-ess">L’essentiel</button>}{PORTLETS.filter(([id]) => id !== 'talent' || canSeeTalent(s, p.id, me) || canEditRisk(s, p.id, me)).map(([id, l]) => <button key={id} className={'chip' + (tabbed && ptab === id ? ' on' : '')} data-testid={'pf-tab-' + id} onClick={() => (tabbed ? setPtab(id) : jump(id))}>{l}</button>)}</nav>

      {tabbed && ptab === 'ess' && (
        <section className="card col" data-testid="pf-ess">
          <h3>L’essentiel</h3>
          <div className="pf-ess">
            <div className="pf-k"><small className="faint">Poste</small><b>{t(p.title)}</b><small className="faint">{p.dept} · {p.location}</small></div>
            <div className="pf-k"><small className="faint">Manager</small><b>{mgr ? mgr.name : 'n/a'}</b><small className="faint">{tenTxt}</small></div>
            {mine ? <div className="pf-k"><small className="faint">Congés payés</small><b className="num">{`${meOf(s).cp.left} ${LANG === 'en' ? 'd' : 'j'}`}</b><small className="faint">{LANG === 'en' ? `RTT: ${meOf(s).rtt.left} d` : `RTT : ${meOf(s).rtt.left} j`}</small></div> : <div className="pf-k"><small className="faint">Contrat</small><b>{F.contract}</b><small className="faint">{F.fte}</small></div>}
            <div className="pf-k"><small className="faint">À faire</small><b className="num">{s.forms.filter(f => f.person === p.id && !f.past && (mine ? f.selfStatus !== 'termine' : f.mgrStatus !== 'termine')).length}</b><small className="faint">formulaire(s) en cours</small></div>
          </div>
          <small className="faint">Pour modifier, ouvre une rubrique et touche ✎, ou dis à Orla : « change mon numéro de téléphone ».</small>
        </section>
      )}
      {tabbed && ptab !== 'ess' && <style>{`.pf-grid.tabbed > *:not(#pl-${ptab}) { display: none; } .pf-grid.tabbed { grid-template-columns: 1fr; }`}</style>}

      <div className={'pf-grid' + (tabbed ? ' tabbed' : '')} style={tabbed && ptab === 'ess' ? { display: 'none' } : undefined}>
        <Portlet id="pub" title="Profil public" ico="◉">
          <PubCard p={p} editable={mine} />
          <div className="pf-sub">Dans l’organigramme</div>
          <OrgPlace p={p} />
        </Portlet>

        <Portlet id="skills" title="Compétences" ico="✦">
          <SkillsCard who={p.id} mine={mine} />
          <div className="pf-sub">{mine ? 'Mes envies d’évolution' : 'Envies d’évolution'}</div>
          <AspirationCard who={p.id} mine={mine} />
          {mine && s.talent.cfg.mobility && <><div className="pf-sub">Offres internes pour toi</div><OffersList who={p.id} /></>}
          {mine && s.config.workEvidence?.on && <><div className="pf-sub">Mes outils reliés</div><WorkToolsCard who={p.id} /></>}
        </Portlet>

        <Portlet id="job" title="Job" ico="▦">
          <KV k="Position" v={`${F.position} · ${t(p.title)}`} f="title" pid={p.id} />
          <KV k="Grade" v={g ? g.label : F.grade} f="grade" pid={p.id} />
          <KV k="Job family" v={F.family} />
          <KV k="Département" v={p.dept} f="dept" pid={p.id} />
          <KV k="Cost center" v={F.costCenter} f="costCenter" pid={p.id} />
          <KV k="Site" v={p.location} />
          <KV k="Contrat" v={`${F.contract} depuis le ${fmtDate(F.contractSince)}`} />
          <KV k="Temps de travail" v={`${F.fte}, ${t(F.work)}`} f="work" pid={p.id} />
          <KV k="Dans le poste depuis" v={fmtDate(F.roleSince)} />
          {F.probationEnd && <KV k="Fin de période d’essai" v={fmtDate(F.probationEnd)} tone="warn" />}
          {hr && <KV k="Identifiant Orla" v={<span data-testid="pf-uid" data-noi18n>{uidOf(p.id)}</span>} />}
          {hr && <KV k="Payroll ID" v={<span data-testid="pf-payroll">{payrollIdsOf(p.id, p.location, p.id === 'journeh' ? { rehired: s.journey.done.rehired, lastDay: s.journey.done.resigned ? '2030-04-12' : undefined } : undefined).map(x => `${x.id} (${x.entity}${x.to ? (LANG === 'en' ? ', until ' : ', jusqu’au ') + fmtDate(x.to) : ''})`).join(' · ')}</span>} />}
          {hr && <KV k="Leadership position" v={s.leaders.includes(p.id) ? 'Oui' : 'Non'} />}
        </Portlet>

        <Portlet id="personal" title="Personal" ico="◉">
          {hr ? <>
            <KV k="Date de naissance" v={fmtDate(F.birthDate)} />
            <KV k="Nationalité" v={F.nationality} />
            <KV k="Situation familiale" v={F.familyStatus} f="familyStatus" pid={p.id} />
            <KV k="Ville de résidence" v={F.city} f="city" pid={p.id} />
            <KV k="Téléphone" v={F.phone} f="phone" pid={p.id} />
            <KV k="Contact d’urgence" v={F.emergency} f="emergency" pid={p.id} />
            <KV k="Langues" v={F.languages} />
            <KV k="Diplôme" v={F.degree} />
            {(() => { const cty = p.location === 'Londres' ? 'Royaume-Uni' : 'France'; const fs = s.config.countryFields.filter(f => f.country === cty); return fs.length > 0 && <>
              <div className="pf-sub">Spécifique {cty === 'France' ? 'France' : 'Royaume-Uni'}</div>
              {fs.map(f => <KV key={f.id} k={f.label} v={COUNTRY_DEMO[f.id] ?? <span className="faint">À compléter</span>} />)}
            </>; })()}
          </> : <p className="faint">Données personnelles visibles par les RH uniquement.</p>}
        </Portlet>

        <Portlet id="comp" title="Compensation" ico="€">
          {canPay ? <>
            <div className="pf-pay">
              <div><span className="fact-l">Salaire de base</span><b className="num">{applied && applied.date <= s.today ? fmtCur(applied.to, applied.cur) : euros(F.salary)}</b><small className="faint">brut annuel</small></div>
              <div><span className="fact-l">Bonus cible</span><b className="num">{F.bonus} %</b><small className="faint">{euros(F.salary * F.bonus / 100)}</small></div>
              <div><span className="fact-l">Compa-ratio</span><b className={'num ' + (cr && cr < 0.95 ? 'warn-t' : '')}>{cr ? cr.toFixed(2).replace('.', ',') : 'n/a'}</b><small className="faint">vs médiane {F.grade}</small></div>
            </div>
            {g && (
              <div className="band" aria-label="Position dans la bande salariale">
                <div className="band-bar"><span className="band-mid" style={{ left: '50%' }} /><span className="band-dot" style={{ left: `${Math.max(0, Math.min(100, ((F.salary - g.min) / (g.max - g.min)) * 100))}%` }} /></div>
                <div className="band-l faint"><span>{euros(g.min)}</span><span>médiane {euros(g.mid)}</span><span>{euros(g.max)}</span></div>
              </div>
            )}
            <table className="t" style={{ marginTop: 10 }}>
              <thead><tr><th>Date</th><th>Salaire de base</th><th>Motif</th></tr></thead>
              <tbody>{([...appliedHist(applied, s.today).filter(x => !F.history.some(h => h.date === x.date)), ...F.history] as { date: string; base: number; reason: string; future?: boolean; edited?: boolean; cur?: 'EUR' | 'GBP' }[]).map(h => <tr key={h.date}><td>{fmtDate(h.date, { short: true })}</td><td className="num">{h.cur ? (h.future ? <span className="faint">{fmtCur(h.base, h.cur)}</span> : fmtCur(h.base, h.cur)) : euros(h.base)}</td><td>{h.reason}{h.future && <> <span className="pill info">À venir</span></>}{h.edited && <> <span className="pill">Corrigé</span></>}</td></tr>)}</tbody>
            </table>
            <AppliedCard pid={p.id} />
            <button className="link" style={{ marginTop: 8 }} onClick={() => act.go('benchmark')}>Comparer au marché dans le benchmark</button>
          </> : <p className="faint">Rémunération visible par les RH et le compensation manager.</p>}
        </Portlet>

        <Portlet id="forms" title="Forms" ico="▭">
          <ul className="pf-forms">
            {s.forms.filter(f => f.person === p.id && f.tpl !== 'upward' && (f.tpl !== 'bienetre' || ['rh', 'hrbp', 'drh'].includes(s.role) || mine)).sort((a, b) => (a.past ? 1 : 0) - (b.past ? 1 : 0) || b.due.localeCompare(a.due)).map(f => {
              const done = f.selfStatus === 'termine' && (f.tpl === 'bienetre' || f.mgrStatus === 'termine');
              return (
                <li key={f.id}>
                  <span className={'pill ' + (done ? 'good' : 'warn')}>{done ? 'Terminé' : 'En cours'}</span>
                  <div><button className="link" onClick={() => setOpenF(f.id)}>{formLabel(f)}</button><small className="faint">{f.past ? `Signé le ${fmtDate(f.signed ?? f.due, { short: true })}${f.mgrPerf ? ` · note manager ${f.mgrPerf}/5` : ''}` : f.tpl === 'bienetre' ? (f.wb10 ? `Bien-être ${f.wb10}/10` : 'Pas encore de réponse') : f.tpl === 'pro' ? `Préparation ${f.selfStatus === 'termine' ? 'faite' : 'à faire'} · entretien ${f.mgrStatus === 'termine' ? 'fait' : 'à faire'}` : `Auto-évaluation ${f.selfPerf ? f.selfPerf + '/5' : f.selfStatus === 'termine' ? 'faite' : 'à faire'} · manager ${f.mgrPerf ? f.mgrPerf + '/5' : 'à faire'}`}</small></div>
                </li>
              );
            })}
            {F.forms.filter(f => !s.forms.some(x => x.person === p.id && formLabel(x) === f.name) && !/^Revue annuelle|^Entretien de parcours|^Demande de mobilité/.test(f.name)).map(f => (
              <li key={f.name}>
                <span className={'pill ' + (f.status === 'done' ? 'good' : f.status === 'late' ? 'bad' : f.status === 'todo' ? 'warn' : '')}>{f.status === 'done' ? 'Terminé' : f.status === 'late' ? 'En retard' : f.status === 'todo' ? 'À faire' : 'Disponible'}</span>
                <div>{/Attestation/.test(f.name) ? <button className="link" onClick={() => act.toast('Attestation employeur générée, signée et déposée dans le coffre-fort numérique')}>{f.name}</button> : <b>{f.name}</b>}{(f.date || f.note) && <small className="faint">{f.date ? (f.status === 'done' ? 'Signé le ' : 'Échéance ') + fmtDate(f.date, { short: true }) : ''}{f.date && f.note ? ' · ' : ''}{f.note}</small>}</div>
              </li>
            ))}
          </ul>
        </Portlet>

        <TalentPortlet pid={p.id} />

        <Portlet id="obj" title="Objectives" ico="◎">
          <ul className="pf-obj">
            {p.id === ROLE_PERSON[s.role] && <li className="cg-li"><CompanyGoals /></li>}
            {!(s.objectives[p.id] ?? []).some(o => o.active) && <li className="faint">Aucun objectif actif.</li>}
            {(s.objectives[p.id] ?? []).filter(o => o.active && seeObj(s, p.id, o)).map(o => (
              <li key={o.id}>
                <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}><b>{o.title}</b><span className="row" style={{ gap: 6 }}><VisPill vis={o.vis} /><span className={'pill ' + (o.progress >= 100 ? 'good' : diffDays(s.today, o.setAt) > 730 ? 'bad' : '')}>{o.progress >= 100 ? 'Atteint' : diffDays(s.today, o.setAt) > 730 ? 'Plus de 24 mois' : 'En cours'}</span></span></div>
                {o.parent && <ParentChip id={o.parent} />}
                <div className="pbar"><span style={{ width: o.progress + '%' }} /></div>
                <small className="faint">Poids {o.weight} % · {o.progress} % · échéance {fmtDate(o.due, { short: true })}{o.comments.length ? ` · ${o.comments.length} commentaire(s)` : ''}</small>
              </li>
            ))}
          </ul>
        </Portlet>

        <Portlet id="career" title="Parcours chez Orféo" ico="⇄">
          <CareerList pid={p.id} steps={[...F.timeline, ...eventsOf(s).filter(e => e.who === p.id && EV2STEP[e.kind] && !F.timeline.some(t => t.date === e.date)).map(e => ({ date: e.date, kind: EV2STEP[e.kind]!, title: e.title, detail: e.detail }))]} />
        </Portlet>
        <Portlet id="reco" title="Reconnaissance" ico="✦">
          <RecognitionPortlet pid={p.id} mine={mine} canGrant={isHR(s.role) || p.managerId === me} />
        </Portlet>
      </div>
      {fo && <FormDoc f={fo} mode={modeOf(fo)} onClose={() => setOpenF(null)} />}
      {hist && <FieldHistory pid={p.id} f={hist.f} hr={hr} pay={canPay} close={() => setHist(null)} />}
    </>
  );
}

const COUNTRY_DEMO: Record<string, string> = { nir: '2 92 •• •• ••• ••• 78', mutuelle: 'Adhérent', nino: 'QQ •• •• •• C', rtw: '10 janv. 2026', pension: 'Enrolled' };

const Portlet = ({ id, title, ico, children }: { id: string; title: string; ico: string; children: React.ReactNode }) => (
  <section className="card portlet" id={'pl-' + id}>
    <div className="portlet-h"><h3><span className="portlet-i" aria-hidden="true">{ico}</span>{title}</h3><button className="btn ghost sm" aria-label={'Modifier ' + title} title="Modifier">✎</button></div>
    <div className="portlet-b">{children}</div>
  </section>
);
const KV = ({ k, v, tone, f, pid }: { k: string; v: React.ReactNode; tone?: string; f?: FieldKey; pid?: string }) => <div className="kv"><span>{k}</span><b className={tone ? tone + '-t' : ''}>{v}{f && pid && <Chg f={f} pid={pid} />}</b></div>;

const LL = (fr: string, en: string) => (LANG === 'en' ? en : fr);
const PERSONAL: FieldKey[] = ['city', 'phone', 'familyStatus', 'emergency'];
/** Repère discret sur un champ modifié récemment : ancienne valeur, date et auteur au survol ou au toucher. */
function Chg({ f, pid }: { f: FieldKey; pid: string }) {
  const { s } = useStore();
  const [o, setO] = useState(false);
  const ch = recentChange(s, pid, f);
  if (!ch) return null;
  const by = `${nameOf(s, ch.who)}${ch.via === 'orla' ? LL(' avec Orla', ' with Orla') : ''}`;
  return (
    <span className={'chg-w' + (o ? ' open' : '')} onMouseLeave={() => setO(false)}>
      <button type="button" className="chg" aria-expanded={o} aria-label={LL(`${tx(FIELD_L[f])} modifié le ${fmtDate(ch.date)}, voir l’ancienne valeur`, `${tx(FIELD_L[f])} changed on ${fmtDate(ch.date)}, see the previous value`)} onClick={e => { e.stopPropagation(); setO(!o); }} data-chg={f} />
      <span className="chg-pop" role="tooltip">
        <span className="faint">{LL('Avant', 'Before')}</span><s>{tx(ch.before)}</s>
        <small className="faint">{fmtDate(ch.date, { short: true })} · {by}</small>
        <button type="button" className="link" onClick={() => window.dispatchEvent(new CustomEvent('orla-field-history', { detail: { pid, f } }))}>{LL('Historique du champ', 'Field history')}</button>
      </span>
    </span>
  );
}

/** Historique daté des champs du dossier, à la demande (bouton Historique, repère d'un champ ou Orla). */
function FieldHistory({ pid, f, hr, pay, close }: { pid: string; f?: FieldKey; hr: boolean; pay: boolean; close: () => void }) {
  const { s } = useStore();
  const [only, setOnly] = useState<FieldKey | undefined>(f);
  const ok = (k: FieldKey) => (!PERSONAL.includes(k) || hr) && (k !== 'salary' || pay);
  const rows = fieldChanges(s, pid).filter(x => ok(x.f) && (!only || x.f === only));
  return (
    <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
      <div className="modal" role="dialog" aria-label={LL('Historique des modifications', 'Change history')} data-testid="field-hist">
        <div className="modal-h"><div><h3>{only ? tx(FIELD_L[only]) : LL('Historique des modifications', 'Change history')}</h3><p className="faint" style={{ margin: 0 }}>{nameOf(s, pid)}</p></div><button className="btn ghost sm" onClick={close} aria-label={LL('Fermer', 'Close')}>✕</button></div>
        <div className="modal-b">
          {only && <button className="btn sm ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setOnly(undefined)}>{LL('Voir tous les champs', 'See all fields')}</button>}
          {!rows.length && <p className="faint">{LL('Aucune modification enregistrée sur ces champs depuis l’arrivée.', 'No change recorded on these fields since joining.')}</p>}
          <ul className="fh-list">{rows.map((x, i) => (
            <li key={i}><div className="fh-top"><b>{tx(FIELD_L[x.f])}</b><small className="faint">{fmtDate(x.date)}</small></div>
              <div className="fh-val"><s className="faint">{tx(x.before)}</s><span aria-hidden="true">→</span><span>{tx(x.after)}</span></div>
              <small className="faint">{nameOf(s, x.who)} · {tx(VIA_L[x.via])}{x.src ? ` · ${tx(x.src)}` : ''}</small></li>
          ))}</ul>
          <p className="faint" style={{ margin: 0 }}>{LL('Chaque ligne vient du journal d’audit et ne peut pas être modifiée.', 'Each line comes from the audit log and cannot be edited.')}</p>
        </div>
      </div>
    </div>
  );
}
