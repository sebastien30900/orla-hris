// Administration > Reporting > Benchmark entreprises : activation, partage donnant-donnant, rôles, groupes de comparaison,
// et ce que fait la plateforme côté tenants (calcul dans le tenant, agrégats pseudonymisés, entrepôt séparé, seuil de 5 entreprises).
import React from 'react';
import { useStore } from '../store';
import { fmtDate } from '../util';
import { LANG, t as tx } from '../i18n';
import { REP_ROLES, RepRole } from '../reporting/catalog';
import { PeerGroup, PEER_KEYS, MIN_CO, TENANT, SECTORS, SIZES, groupOf, groupLabel, groupShort, peerStat } from '../reporting/peers';
import { COMPANY } from '../data';

export function RepPeers() {
  const { s, act } = useStore();
  const c = s.peer;
  const hc = COMPANY.headcount;
  const box = (k: 'on' | 'share', label: string, hint: string, on: string, off: string) => (
    <label className="check" data-opt={k}><input type="checkbox" checked={c[k]} onChange={e => { act.setPeer({ [k]: e.target.checked }); act.toast(e.target.checked ? on : off); }} /><span>{label}<small className="faint">{hint}</small></span></label>
  );
  const togRole = (r: RepRole, on: boolean) => {
    const roles = on ? [...c.roles, r] : c.roles.filter(x => x !== r);
    act.setPeer({ roles: REP_ROLES.map(x => x[0]).filter(x => roles.includes(x)) });
  };
  const groups: PeerGroup[] = ['secteur', 'taille', 'both'];
  const EN = LANG === 'en'; const L = (fr: string, en: string) => (EN ? en : fr);
  return (
    <div className="col" data-testid="peer-admin">
      <div className="card col">
        <div className="card-h"><div><h3>Benchmark entre entreprises</h3><p className="faint" style={{ margin: 0 }}>Dans le reporting, chaque indicateur peut être comparé à celui d’autres clients de Vela du même secteur, de la même tranche d’effectif, ou des deux. Les autres entreprises restent anonymes.</p></div></div>
        {box('on', 'Activer le benchmark dans le reporting', 'Ajoute « Comparer aux autres entreprises » en haut du reporting, pour les rôles cochés ci-dessous.', 'Benchmark entre entreprises activé', 'Benchmark entre entreprises désactivé')}
        {box('share', 'Orféo partage ses indicateurs agrégés', 'Donnant-donnant : sans partage, Orféo ne voit pas non plus les indicateurs des autres. Seules des valeurs agrégées sont partagées, jamais une donnée individuelle.', 'Orféo partage ses indicateurs agrégés', 'Partage arrêté : les agrégats d’Orféo seront retirés sous 30 jours')}
        {c.on && !c.share && <p className="callout warn" data-testid="peer-noshare">Le benchmark est activé mais Orféo ne partage pas ses indicateurs : personne ne verra la comparaison.</p>}
        <div className="col" style={{ gap: 6 }}>
          <b>Rôles qui voient le benchmark</b>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            {REP_ROLES.map(([r, l]) => (
              <label key={r} className="chip-check" data-role={r}><input type="checkbox" checked={c.roles.includes(r)} disabled={!c.on} onChange={e => togRole(r, e.target.checked)} /><span>{l}</span></label>
            ))}
          </div>
          <small className="faint">Activé pour tous les rôles par défaut. Les règles du reporting s’appliquent aussi au benchmark : un manager ne voit jamais la rémunération, et chacun compare son propre périmètre.</small>
        </div>
      </div>

      <div className="card col">
        <h3>Groupes de comparaison</h3>
        <p className="faint" style={{ margin: 0 }}>{`Un indicateur n’est comparé que si ${MIN_CO} entreprises au moins l’ont partagé dans le groupe. Ce seuil est fixe et ne se règle pas.`}</p>
        <div className="scroll-x">
          <table className="t resp" data-testid="peer-groups">
            <thead><tr><th>Groupe</th><th>Entreprises</th><th>Indicateurs comparés</th><th>Masqués</th></tr></thead>
            <tbody>
              {groups.map(g => {
                const st = PEER_KEYS.map(k => ({ k, st: peerStat(k, g) }));
                const hidden = st.filter(x => !x.st.ok);
                return (
                  <tr key={g} data-g={g}>
                    <td className="lead"><span className="peer-gname"><b>{groupShort(g)}</b><small className="faint">{groupLabel(g)}</small></span></td>
                    <td data-label="Entreprises" className="num">{groupOf(g).length}</td>
                    <td data-label="Indicateurs comparés" className="num">{L(`${st.length - hidden.length} sur ${st.length}`, `${st.length - hidden.length} of ${st.length}`)}</td>
                    <td data-label="Masqués">{hidden.length ? <span className="faint">{L(`${hidden.length} indicateurs, moins de ${MIN_CO} entreprises`, `${hidden.length} indicators, fewer than ${MIN_CO} companies`)}</span> : <span className="faint">Aucun</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card col" data-testid="peer-tenant">
        <h3>Côté plateforme : tenants et données partagées</h3>
        <p className="faint" style={{ margin: 0 }}>Chaque client de Vela est un tenant isolé. Le benchmark ne casse pas cette isolation : seules des valeurs agrégées en sortent.</p>
        <dl className="kv">
          <dt>Tenant</dt><dd className="num">{TENANT.id}</dd>
          <dt>{L('Hébergement', 'Hosting')}</dt><dd>{L(`${TENANT.region}, base de données dédiée`, `${TENANT.region}, dedicated database`)}</dd>
          <dt>{L('Chiffrement', 'Encryption')}</dt><dd>{TENANT.key}</dd>
          <dt>{L('Secteur', 'Sector')}</dt><dd>{L(`${SECTORS[TENANT.sector]}, code NAF ${TENANT.naf}, déclaré à la souscription`, `${tx(SECTORS[TENANT.sector])}, NAF code ${TENANT.naf}, declared at signup`)}</dd>
          <dt>{L('Tranche d’effectif', 'Headcount band')}</dt><dd>{L(`${SIZES[TENANT.size]} (${hc} salariés), recalculée chaque mois`, `${tx(SIZES[TENANT.size])} (${hc} employees), recalculated every month`)}</dd>
          <dt>{L('Partage', 'Sharing')}</dt><dd>{c.share ? L(`Actif depuis le ${fmtDate(TENANT.since)}`, `Active since ${fmtDate(TENANT.since)}`) : L('Arrêté', 'Stopped')}</dd>
          <dt>{L('Dernier envoi', 'Last upload')}</dt><dd>{c.share ? L(`${fmtDate(TENANT.lastPush)} à ${TENANT.pushTime}, ${PEER_KEYS.length} indicateurs`, `${fmtDate(TENANT.lastPush)} at ${TENANT.pushTime}, ${PEER_KEYS.length} indicators`) : L('Aucun envoi', 'Nothing sent')}</dd>
        </dl>
        <ol className="peer-flow">
          <li><b>Calcul dans le tenant</b><span>Chaque nuit, les indicateurs sont calculés dans la base d’Orféo avec les définitions standard. Les formules modifiées et les indicateurs ajoutés par l’Admin HRIS ne sont jamais envoyés.</span></li>
          <li><b>Envoi d’agrégats seulement</b><span>Une valeur par indicateur et par mois, sans aucune ligne individuelle. L’identifiant du tenant est remplacé par un pseudonyme qui change chaque trimestre. La rémunération n’est envoyée qu’à partir de 10 salariés.</span></li>
          <li><b>Entrepôt benchmark séparé</b><span>Base distincte de celles des clients, accessible au seul service de calcul, sans accès humain en production, avec journal d’audit.</span></li>
          <li><b>Publication avec seuil</b><span>{`Médiane et quartiles par groupe, publiés seulement à partir de ${MIN_CO} entreprises. Aucune entreprise ne voit la valeur d’une autre.`}</span></li>
        </ol>
        <ul className="faint peer-rules">
          <li>Arrêt du partage : les agrégats d’Orféo sont retirés du benchmark sous 30 jours et l’accès à la comparaison est coupé.</li>
          <li>Secteur et tranche d’effectif sont des attributs du tenant, gérés dans le back-office Vela et vérifiés à chaque renouvellement.</li>
          <li>Contrat : clause dédiée dans l’accord de sous-traitance des données (DPA). Chaque activation est tracée dans le journal d’administration.</li>
        </ul>
      </div>
    </div>
  );
}
