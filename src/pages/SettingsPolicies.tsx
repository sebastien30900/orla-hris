// Administration > Politiques RH : documents lus par Vela, écarts avec le paramétrage, questions sans réponse.
import React, { useRef, useState } from 'react';
import { useStore } from '../store';
import { LANG, t as tl } from '../i18n';
import { fmtDate } from '../util';
import { PolicyDoc, PolicyRule, policyGaps, polTitle, ruleText, PolicyGap, GUARDS, CONTEXT_ATTRS, THEMES, themeDocs, offersOf } from '../policies';

const en = () => LANG === 'en';
const Lg = (fr: string, e: string) => (en() ? e : fr);
const dt = (d: string) => (en() ? tl(fmtDate(d)) : fmtDate(d));
const CTRY: Record<PolicyDoc['country'], [string, string]> = { FR: ['France', 'France'], UK: ['Royaume-Uni', 'United Kingdom'], all: ['Toutes les entités', 'All entities'] };

/** Règles repérées dans un document déposé, selon son sujet (démo). */
function readRules(name: string): Pick<PolicyDoc, 'rules' | 'body' | 'titleEn' | 'country'> {
  const n = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (/frais|deplacement|voyage|travel|expense/.test(n)) return {
    titleEn: 'Travel and expenses policy', country: 'all',
    body: "Voyages et notes de frais : repas en déplacement remboursé jusqu'à 25 € en France et 35 £ au Royaume-Uni, sur justificatif. Train en seconde classe pour un trajet de moins de 3 heures, avion au-delà avec l'accord du manager. Hôtel jusqu'à 160 € la nuit à Paris et à Londres, 120 € ailleurs. Notes de frais saisies dans le mois, remboursées avec la paie suivante.",
    rules: [
      { fr: 'Repas en déplacement : 25 € en France, 35 £ au Royaume-Uni, sur justificatif', en: 'Meals when travelling: €25 in France, £35 in the UK, with a receipt', ref: 'art. 2', keys: '(repas|dejeuner|diner|restaurant|manger|meal|lunch|dinner)' },
      { fr: 'Train en seconde classe sous 3 heures de trajet, avion au-delà avec l’accord du manager', en: 'Second class train under 3 hours, plane beyond that with the manager’s approval', ref: 'art. 3', keys: '(train|avion|\\bvol\\b|billet|premiere classe|plane|flight|ticket)' },
      { fr: 'Hôtel : 160 € la nuit à Paris et à Londres, 120 € ailleurs', en: 'Hotel: €160 a night in Paris and London, €120 elsewhere', ref: 'art. 4', keys: '(hotel|nuit|hebergement|dormir|accommodation)' },
      { fr: 'Notes de frais saisies dans le mois, remboursées avec la paie suivante', en: 'Expense claims filed within the month, refunded with the next payslip', ref: 'art. 6', keys: '(note de frais|notes de frais|rembourse quand|delai de remboursement|expense)' },
    ] };
  return { titleEn: name, country: 'all', body: '', rules: [{ fr: 'Document indexé : Vela s’en sert pour répondre, en citant la page', en: 'Document indexed: Vela uses it to answer, quoting the page' }] };
}

export function PolicyDocs() {
  const { s, act } = useStore();
  const [open, setOpen] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const gaps = policyGaps(s);
  const add = (f: File) => {
    const title = f.name.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').trim();
    const id = 'pol-up-' + Date.now();
    act.addPolicy({ id, title, titleEn: title, country: 'all', updated: s.today, pages: Math.max(1, Math.round(f.size / 3000)), owner: 'Admin SIRH', answers: true, config: true, audience: 'tous', status: 'lecture', links: [title], rules: [], body: '', uses: 0, file: f.name, added: true });
    setOpen(id);
    setTimeout(() => {
      const r = readRules(title);
      act.updatePolicy(id, { ...r, status: 'lu' });
      act.toast(Lg(`${title} : lu par Vela, ${r.rules.length} règle${r.rules.length > 1 ? 's' : ''} repérée${r.rules.length > 1 ? 's' : ''}. Vela s’en sert dès maintenant pour répondre.`, `${title}: read by Vela, ${r.rules.length} rule${r.rules.length > 1 ? 's' : ''} found. Vela uses it to answer from now on.`));
    }, 1600);
  };
  const st = (d: PolicyDoc, r: PolicyRule) => gaps.find(g => g.doc.id === d.id && g.rule === r);
  const nGap = gaps.filter(g => !g.ok).length;
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="card col">
        <div className="card-h"><h3>Documents de politique RH</h3>
          <span className="row" style={{ gap: 8 }}>
            <input ref={file} type="file" accept=".pdf,.doc,.docx,.md,.txt" hidden data-testid="policy-file" onChange={e => { const f = e.target.files?.[0]; if (f) add(f); e.target.value = ''; }} />
            <button className="btn primary sm" onClick={() => file.current?.click()}>＋ Ajouter un document</button>
          </span>
        </div>
        <p className="muted">Vela lit ces documents pour répondre aux questions des collaborateurs en citant la source, et pour vérifier que le paramétrage de l’outil les respecte. PDF, Word ou texte.</p>
        <div className="pol-stats" data-noi18n>
          <span><b className="num">{s.policies.length}</b>{Lg('documents', 'documents')}</span>
          <span><b className="num">{s.policies.reduce((a, d) => a + d.uses, 0)}</b>{Lg('réponses citant une politique ce mois-ci', 'answers quoting a policy this month')}</span>
          <button className={'link' + (nGap ? ' warn' : '')} onClick={() => act.go('parametrage', 'politiques/ecarts')}><b className="num">{nGap}</b>{Lg(`écart${nGap > 1 ? 's' : ''} avec le paramétrage`, `gap${nGap > 1 ? 's' : ''} with the settings`)}</button>
          <button className="link" onClick={() => act.go('parametrage', 'politiques/questions')}><b className="num">{s.policyQs.filter(q => !q.answer).length}</b>{Lg('questions sans réponse', 'unanswered questions')}</button>
        </div>
      </div>
      {s.policies.map(d => {
        const dg = gaps.filter(g => g.doc.id === d.id && !g.ok).length;
        const isOpen = open === d.id;
        return (
          <section key={d.id} className="card pol-doc" data-testid="policy-doc">
            <div className="pol-head">
              <span className="pol-ico" aria-hidden="true">§</span>
              <button className="pol-t" onClick={() => setOpen(isOpen ? null : d.id)} aria-expanded={isOpen}>
                <b data-noi18n>{polTitle(d)}</b>
                <small className="faint" data-noi18n>{CTRY[d.country][en() ? 1 : 0]} · {d.pages} {Lg('pages', 'pages')} · {Lg(`version du ${dt(d.updated)}`, `version of ${dt(d.updated)}`)} · {tl(d.owner)}</small>
              </button>
              <span className="row pol-pills" style={{ gap: 6 }}>
                {d.status === 'lecture' ? <span className="pill info">Lecture en cours…</span> : <span className="pill good">Lu par Vela</span>}
                {dg > 0 && <span className="pill warn" data-noi18n>{Lg(`${dg} écart${dg > 1 ? 's' : ''}`, `${dg} gap${dg > 1 ? 's' : ''}`)}</span>}
              </span>
            </div>
            <div className="pol-opts">
              <label className="check"><input type="checkbox" checked={d.answers} onChange={e => act.updatePolicy(d.id, { answers: e.target.checked })} /><span>Répond aux collaborateurs</span></label>
              <label className="check"><input type="checkbox" checked={d.config} onChange={e => act.updatePolicy(d.id, { config: e.target.checked })} /><span>Guide le paramétrage</span></label>
              <label className="row" style={{ gap: 6 }}><span className="faint">Visible par</span>
                <select className="input sm" value={d.audience} onChange={e => act.updatePolicy(d.id, { audience: e.target.value as PolicyDoc['audience'] })}>
                  <option value="tous">Tous les collaborateurs</option><option value="managers">Managers</option><option value="rh">RH seulement</option>
                </select></label>
              {d.uses > 0 && <span className="faint" data-noi18n>{Lg(`${d.uses} réponses ce mois-ci`, `${d.uses} answers this month`)}</span>}
              <button className="link" onClick={() => setOpen(isOpen ? null : d.id)}>{isOpen ? 'Masquer' : 'Ce que Vela en retient'}</button>
              {d.added && <button className="link danger" onClick={() => act.removePolicy(d.id)}>Retirer</button>}
            </div>
            {isOpen && (
              <ul className="pol-rules">
                {d.status === 'lecture' && <li className="faint">Vela lit le document…</li>}
                {d.rules.map((r, i) => { const g = st(d, r); return (
                  <li key={i}>
                    <span data-noi18n>{ruleText(r)}{r.ref && <small className="faint"> ({r.ref})</small>}</span>
                    {g && (g.ok ? <span className="pill good" data-noi18n>{g.expected ? Lg('Conforme au paramétrage', 'Matches the settings') : g.current}</span>
                      : <span className="pill warn" data-noi18n>{Lg(`Paramétré : ${g.current}`, `Set to: ${g.current}`)}</span>)}
                  </li>
                ); })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

const gapLine = (g: PolicyGap) => Lg(`Politique : ${g.expected}. Paramétré : ${g.current}.`, `Policy: ${g.expected}. Settings: ${g.current}.`);

export function PolicyGaps() {
  const { s, act } = useStore();
  const all = policyGaps(s);
  const bad = all.filter(g => !g.ok), good = all.filter(g => g.ok);
  const fix = (l: PolicyGap[]) => { const c = s.config; const patch = l.reduce((p, g) => { const x = g.patch?.({ ...c, ...p }) ?? {}; return { ...p, ...x }; }, {} as Partial<typeof c>); act.setConfig(patch); act.toast(Lg(`Paramétrage aligné sur les politiques RH (${l.length} règle${l.length > 1 ? 's' : ''})`, `Settings aligned with the HR policies (${l.length} rule${l.length > 1 ? 's' : ''})`)); };
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="card col" data-testid="policy-gaps">
        <div className="card-h"><h3>Écarts entre les politiques et le paramétrage</h3>{bad.length > 1 && <button className="btn primary sm" onClick={() => fix(bad)}>Tout aligner</button>}</div>
        <p className="muted">Vela compare chaque règle chiffrée des politiques au paramétrage. Tant qu’un écart existe, les collaborateurs reçoivent la réponse du paramétrage : à aligner, ou à corriger dans la politique.</p>
        {!bad.length && <p className="pol-ok" data-noi18n>{Lg(`Aucun écart : les ${good.length} règles vérifiées sont respectées.`, `No gap: all ${good.length} checked rules are met.`)}</p>}
        {bad.map((g, i) => (
          <div key={i} className="pol-gap">
            <div className="col" style={{ gap: 2 }}>
              <b data-noi18n>{ruleText(g.rule)}</b>
              <small className="faint" data-noi18n>{polTitle(g.doc)}{g.rule.ref ? `, ${g.rule.ref}` : ''} · {gapLine(g)}</small>
            </div>
            <span className="row" style={{ gap: 6 }}>
              {g.where && <button className="btn ghost sm" onClick={() => act.go('parametrage', g.where)}>Voir le réglage</button>}
              <button className="btn sm" onClick={() => fix([g])}>Aligner</button>
            </span>
          </div>
        ))}
      </div>
      <div className="card col">
        <div className="card-h"><h3>Règles respectées</h3><span className="faint" data-noi18n>{good.length}</span></div>
        {good.map((g, i) => <div key={i} className="adm-row"><span data-noi18n>{ruleText(g.rule)} <small className="faint">({polTitle(g.doc)})</small></span><span className="pill good" data-noi18n>{g.expected ? Lg('Conforme', 'Compliant') : g.current}</span></div>)}
      </div>
    </div>
  );
}

export function PolicyQuestions() {
  const { s, act } = useStore();
  const [edit, setEdit] = useState<string | null>(null);
  const [txt, setTxt] = useState('');
  const open = s.policyQs.filter(q => !q.answer), done = s.policyQs.filter(q => q.answer);
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="card col" data-testid="policy-questions">
        <div className="card-h"><h3>Questions sans réponse</h3><span className="faint" data-noi18n>{open.length}</span></div>
        <p className="muted">Questions posées à Vela qu’aucune politique ne couvre. Une réponse publiée ici sert aussitôt aux suivants, et montre ce qu’il manque dans les documents.</p>
        {!open.length && <p className="faint">Toutes les questions ont une réponse.</p>}
        {open.map(q => (
          <div key={q.id} className="pol-q">
            <div className="col" style={{ gap: 2, flex: 1 }}>
              <b>« {q.q} »</b>
              <small className="faint" data-noi18n>{tl(q.who)} · {dt(q.at)}{q.n > 1 ? Lg(` · posée ${q.n} fois`, ` · asked ${q.n} times`) : ''}</small>
              {edit === q.id && (
                <div className="col" style={{ gap: 6, marginTop: 6 }}>
                  <textarea className="input" rows={3} value={txt} onChange={e => setTxt(e.target.value)} placeholder="Réponse des RH, en une ou deux phrases" aria-label="Réponse" />
                  <span className="row" style={{ gap: 6 }}><button className="btn primary sm" disabled={!txt.trim()} onClick={() => { act.answerPolicyQ(q.id, txt.trim()); setEdit(null); setTxt(''); act.toast(Lg('Réponse publiée : Vela l’utilise dès maintenant', 'Answer published: Vela uses it from now on')); }}>Publier la réponse</button><button className="btn ghost sm" onClick={() => setEdit(null)}>Annuler</button></span>
                </div>
              )}
            </div>
            {edit !== q.id && <button className="btn sm" onClick={() => { setEdit(q.id); setTxt(''); }}>Répondre</button>}
          </div>
        ))}
      </div>
      {done.length > 0 && (
        <div className="card col">
          <div className="card-h"><h3>Réponses publiées</h3><span className="faint" data-noi18n>{done.length}</span></div>
          {done.map(q => <div key={q.id} className="pol-q"><div className="col" style={{ gap: 2 }}><b data-noi18n>« {q.q} »</b><span data-noi18n>{q.answer}</span><small className="faint" data-noi18n>{Lg(`Publiée le ${dt(q.answeredAt!)}`, `Published ${dt(q.answeredAt!)}`)}</small></div></div>)}
        </div>
      )}
    </div>
  );
}

/** Rappel des politiques dans un écran de paramétrage : écarts à aligner ou conformité. */
export function PolicyNote({ where }: { where: string }) {
  const { s, act } = useStore();
  const l = policyGaps(s).filter(g => g.where === where);
  if (!l.length) return null;
  const bad = l.filter(g => !g.ok);
  return (
    <div className={'pol-note' + (bad.length ? ' warn' : '')} data-testid="policy-note">
      <span className="pol-ico" aria-hidden="true">§</span>
      {!bad.length ? <span data-noi18n>{Lg(`Conforme aux politiques RH : ${l.length} règle${l.length > 1 ? 's' : ''} vérifiée${l.length > 1 ? 's' : ''}.`, `In line with the HR policies: ${l.length} rule${l.length > 1 ? 's' : ''} checked.`)}</span> : (
        <div className="col" style={{ gap: 4, flex: 1 }}>
          <b data-noi18n>{Lg(`${bad.length} écart${bad.length > 1 ? 's' : ''} avec les politiques RH`, `${bad.length} gap${bad.length > 1 ? 's' : ''} with the HR policies`)}</b>
          {bad.map((g, i) => <span key={i} className="row" style={{ gap: 8, justifyContent: 'space-between' }}><small data-noi18n>{polTitle(g.doc)} : {ruleText(g.rule).charAt(0).toLowerCase() + ruleText(g.rule).slice(1)}. {Lg(`Paramétré : ${g.current}.`, `Set to: ${g.current}.`)}</small><button className="btn sm" onClick={() => { act.setConfig(g.patch!(s.config)); act.toast(Lg('Réglage aligné sur la politique', 'Setting aligned with the policy')); }}>Aligner</button></span>)}
        </div>
      )}
      <button className="link" onClick={() => act.go('parametrage', 'politiques/docs')}>Politiques RH</button>
    </div>
  );
}

/** Comment Vela répond : architecture, contexte de la personne, garde-fous, couverture des thèmes. */
export function PolicyAssistant() {
  const { s, act } = useStore();
  const docs = s.policies.filter(d => d.answers && d.status === 'lu');
  const nOffers = offersOf(s).length;
  const cov = THEMES.map(th => ({ th, docs: themeDocs(s, th), ok: th.source === 'offres' ? nOffers > 0 : themeDocs(s, th).length > 0 }));
  const holes = cov.filter(x => !x.ok);
  return (
    <div className="col" style={{ gap: 14 }}>
      <section className="card col" data-testid="assistant-archi">
        <div className="card-h"><h3>Comment Vela répond</h3><span className="pill good">Actif pour tous les salariés</span></div>
        <div className="arch">
          <div className="arch-row">
          <div className="arch-node">
            <span className="arch-k">Question</span><b>Le collaborateur demande</b><small className="faint">À la voix ou par écrit, sur mobile ou sur PC</small>
          </div>
          <span className="arch-arrow" aria-hidden="true">→</span>
          <div className="arch-node">
            <span className="arch-k">Contexte</span><b>Vela sait qui demande</b><small className="faint">Fiche de la personne : entité, pays, poste, site, manager. Si une information manque, Vela pose la question.</small>
          </div>
          <span className="arch-arrow" aria-hidden="true">→</span>
          <div className="arch-node core">
            <span className="arch-k">Vela</span><b>Garde-fous et ton Orféo</b><small className="faint" data-noi18n>{Lg(`${GUARDS.filter(g => g.locked || s.guards[g.id] !== false).length} garde-fous actifs`, `${GUARDS.filter(g => g.locked || s.guards[g.id] !== false).length} active guardrails`)}</small>
          </div>
          </div>
          <span className="arch-down" aria-hidden="true">↓</span>
          <div className="arch-srcs">
            <div className="arch-node src"><span className="arch-k">Source 1</span><b>Politiques RH</b><small className="faint" data-noi18n>{Lg(`${docs.length} documents, recherche dans le texte, source citée`, `${docs.length} documents, full-text search, source quoted`)}</small></div>
            <div className="arch-node src"><span className="arch-k">Source 2</span><b>Offres de mobilité interne</b><small className="faint" data-noi18n>{Lg(`${nOffers} offres, filtres site, département et contrat, mises à jour chaque nuit`, `${nOffers} roles, filters by site, department and contract, refreshed nightly`)}</small></div>
            <div className="arch-node src"><span className="arch-k">Source 3</span><b>Données de la personne</b><small className="faint">Soldes, rémunération, demandes : uniquement les siennes</small></div>
          </div>
        </div>
        <p className="faint" style={{ margin: 0 }}>Réponse avec la source citée, ou question transmise aux RH. Chaque réponse est tracée : question, sources consultées, document cité. Aucune donnée ne sort de Vela.</p>
      </section>

      <section className="card col">
        <div className="card-h"><h3>Garde-fous</h3><span className="faint">Les cinq premiers sont toujours actifs</span></div>
        {GUARDS.map(g => (
          <label key={g.id} className="check guard"><input type="checkbox" checked={g.locked || s.guards[g.id] !== false} disabled={g.locked} onChange={e => act.setGuard(g.id, e.target.checked)} /><span data-noi18n>{en() ? g.en : g.fr}</span>{g.locked && <span className="pill">Toujours actif</span>}</label>
        ))}
      </section>

      <section className="card col">
        <div className="card-h"><h3>Contexte de la personne</h3></div>
        <p className="muted" style={{ marginTop: 0 }}>À chaque question, Vela connaît ces informations de la fiche de la personne. Il s’en sert pour répondre selon son entité et son pays, et pour router vers le bon interlocuteur.</p>
        <div className="chips">{CONTEXT_ATTRS.map(([f, e]) => <span key={f} className="chip static" data-noi18n>{en() ? e : f}</span>)}</div>
      </section>

      <section className="card col" data-testid="assistant-coverage">
        <div className="card-h"><h3>Couverture des thèmes</h3><span className="faint" data-noi18n>{Lg(`${cov.length - holes.length} thèmes couverts sur ${cov.length}`, `${cov.length - holes.length} of ${cov.length} topics covered`)}</span></div>
        <div className="scroll-x"><table className="t resp cov">
          <thead><tr><th>Thème</th><th>Source</th><th>Questions ce mois-ci</th><th></th></tr></thead>
          <tbody>{cov.map(({ th, docs: dl, ok }) => (
            <tr key={th.id} className={ok ? '' : 'hole'}>
              <td data-label="Thème" data-noi18n><b>{en() ? th.en : th.fr}</b></td>
              <td data-label="Source" data-noi18n>{th.source === 'offres' ? Lg(`Offres de mobilité (${nOffers})`, `Mobility roles (${nOffers})`) : dl.length ? dl.map(polTitle).join(', ') : <span className="faint">{Lg('Aucun document', 'No document')}</span>}</td>
              <td data-label="Questions" className="num">{th.qs}</td>
              <td>{ok ? <span className="pill good">Couvert</span> : <button className="btn sm" onClick={() => act.go('parametrage', 'politiques/docs')}>Ajouter un document</button>}</td>
            </tr>
          ))}</tbody>
        </table></div>
        {holes.length > 0 && <p className="faint" style={{ margin: 0 }} data-noi18n>{Lg(`Sans document, Vela transmet les questions aux RH. Priorité : ${holes.sort((a, b) => b.th.qs - a.th.qs).slice(0, 2).map(x => x.th.fr.toLowerCase()).join(' et ')}.`, `Without a document, Vela passes questions to HR. Priority: ${holes.sort((a, b) => b.th.qs - a.th.qs).slice(0, 2).map(x => x.th.en.toLowerCase()).join(' and ')}.`)}</p>}
      </section>
    </div>
  );
}
