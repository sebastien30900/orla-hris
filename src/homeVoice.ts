// Page d'accueil à la voix, pour l'Admin HRIS et la DRH :
// « Masque les anniversaires pour les managers », « Affiche les anniversaires d'entreprise aux collaborateurs »,
// « Ajoute le lien Payfit https://payfit.com », « Retire le lien Jira ». En anglais : « Hide birthdays for managers », « Add the Payfit link https://payfit.com ».
import type { VCtx, VReply } from './v15Voice';
import { LANG } from './i18n';
import { BDAY_GROUPS, BdayGroup, colorFor } from './homeConfig';
import { norm } from './util';

const L = (fr: string, en: string) => (LANG === 'en' ? en : fr);
const and = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${L('et', 'and')} ${xs[xs.length - 1]}`);

function groups(t: string): BdayGroup[] {
  const g: BdayGroup[] = [];
  if (/(collaborateur|salarie|employe|employee|staff|everyone else)/.test(t)) g.push('collab');
  if (/manager/.test(t)) g.push('manager');
  if (/(\brh\b|\bhr\b|hrbp|drh|admin)/.test(t)) g.push('rh');
  if (/(direction|\bceo\b|leadership|dirigeant)/.test(t)) g.push('ceo');
  if (!g.length || /(tout le monde|tous|everyone|everybody|all roles)/.test(t)) return ['collab', 'manager', 'rh', 'ceo'];
  return g;
}

export function homeVoice(text: string, c: VCtx): VReply | null {
  const { s, act, confirm } = c;
  const t = norm(text);
  const bday = /(anniversaire|birthday|anniversar)/.test(t);
  const cfg0 = s.config.home;
  const hasUrl = /(https?:\/\/|\b[a-z0-9-]+\.(com|fr|io|net|org|app)\b)/.test(t);
  const known = cfg0.links.some(x => new RegExp(`\\b${norm(x.label).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(t));
  const link = /\b(lien|liens|link|links)\b/.test(t) && /(ajoute|retire|supprime|enleve|add|remove|delete)/.test(t) && (hasUrl || known || /(accueil|home ?page|liens utiles|useful links)/.test(t));
  if (!bday && !link) return null;
  const isSet = /(affiche|masque|cache|montre|retire|supprime|enleve|ajoute|n.affiche|desactive|active|show|hide|remove|add|delete|turn (on|off)|stop)/.test(t);
  if (!isSet) return null;
  if (s.role !== 'rh' && s.role !== 'drh') return null;
  const cfg = s.config.home;

  if (bday) {
    const off = /(masque|cache|retire|supprime|enleve|n.affiche (pas|plus)|ne (pas|plus) afficher|desactive|hide|remove|turn off|stop|don.t show|do not show)/.test(t);
    const kinds: ('perso' | 'pro')[] = /(entreprise|work anniversar|anciennete)/.test(t) ? ['pro'] : /(naissance|birthday)/.test(t) ? ['perso'] : ['perso', 'pro'];
    const gs = groups(t.replace(/(anniversaires?|birthdays?|anniversar\w*)/g, ' '));
    const lab = (g: BdayGroup) => { const x = BDAY_GROUPS.find(y => y[0] === g)!; return L(x[1].toLowerCase().replace(/ \(.*\)/, ''), x[2].toLowerCase().replace(/ \(.*\)/, '')); };
    const kl = kinds.length === 2 ? L('Anniversaires de naissance et d’entreprise', 'Birthdays and work anniversaries') : kinds[0] === 'perso' ? L('Anniversaires de naissance', 'Birthdays') : L('Anniversaires d’entreprise', 'Work anniversaries');
    act.go('parametrage', 'general/accueil');
    confirm(off ? L('Masquer des anniversaires', 'Hide birthdays') : L('Afficher des anniversaires', 'Show birthdays'),
      [[L('Quoi', 'What'), kl], [L('Pour', 'For'), and(gs.map(lab))], [L('Effet', 'Effect'), off ? L('Le bloc Anniversaires disparaît de l’accueil quand plus rien n’y est affiché.', 'The Birthdays block disappears from the home page when nothing is left in it.') : L('Visible dès maintenant sur l’accueil, ordinateur et mobile.', 'Visible right away on the home page, desktop and mobile.')]],
      () => {
        const patch: Record<string, Record<BdayGroup, boolean>> = {};
        for (const k of kinds) { patch[k] = { ...cfg[k] }; for (const g of gs) patch[k][g] = !off; }
        act.setHome(patch as never);
        return L(`C’est fait : ${kl.toLowerCase()} ${off ? 'masqués' : 'affichés'} pour ${and(gs.map(lab))}.`, `Done: ${kl.toLowerCase()} ${off ? 'hidden' : 'shown'} for ${and(gs.map(lab))}.`);
      }, L('Valider', 'Approve'));
    return { text: L(`J’ai préparé le changement : ${kl.toLowerCase()} ${off ? 'masqués' : 'affichés'} pour ${and(gs.map(lab))}. Il te reste à valider.`, `I’ve prepared the change: ${kl.toLowerCase()} ${off ? 'hidden' : 'shown'} for ${and(gs.map(lab))}. You just need to approve.`) };
  }

  // Liens utiles
  const remove = /(retire|supprime|enleve|remove|delete)/.test(t);
  if (remove) {
    const hit = cfg.links.find(x => new RegExp(`\\b${norm(x.label).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(t));
    if (!hit) return { text: L(`Je ne trouve pas ce lien. Liens actuels : ${and(cfg.links.map(x => x.label))}.`, `I can’t find that link. Current links: ${and(cfg.links.map(x => x.label))}.`) };
    act.go('parametrage', 'general/accueil');
    confirm(L('Retirer un lien de l’accueil', 'Remove a home page link'), [[L('Lien', 'Link'), hit.label], [L('Adresse', 'Address'), hit.url]], () => {
      act.setHome({ links: cfg.links.filter(x => x.id !== hit.id) });
      return L(`C’est fait : ${hit.label} n’apparaît plus dans les liens utiles de l’accueil.`, `Done: ${hit.label} no longer shows in the home page useful links.`);
    }, L('Retirer', 'Remove'));
    return { text: L(`Je retire ${hit.label} des liens utiles de l’accueil, pour tout le monde. Il te reste à valider.`, `I’ll remove ${hit.label} from the home page useful links, for everyone. You just need to approve.`) };
  }
  const um = text.match(/(https?:\/\/[^\s,;]+|\b[a-z0-9-]+\.(?:com|fr|io|co\.uk|net|org|app)(?:\/[^\s,;]*)?)/i);
  const nm = text.match(/(?:lien|link)\s+(?:vers\s+|to\s+|pour\s+|for\s+)?(?:l[ae]\s+|the\s+)?["«“]?\s*([A-Za-zÀ-ÿ0-9][\wÀ-ÿ' -]*?)\s*["»”]?(?=\s+(?:https?:|vers|to|:|à|at)|\s*[:,]|\s*$)/i)
    ?? text.match(/(?:ajoute|add)\s+(?:le\s+|la\s+|the\s+|un\s+|a\s+)?([A-Za-zÀ-ÿ0-9][\wÀ-ÿ' -]*?)\s+(?:lien|link)\b/i);
  const nm2 = text.match(/(?:ajoute|add)\s+(?:le\s+|la\s+|the\s+|un\s+|a\s+)?([A-Za-zÀ-ÿ0-9][\wÀ-ÿ' -]*?)\s+(?:lien|link)\b/i);
  let label = nm ? nm[1].trim().replace(/\b(le|la|un|une|the|a)$/i, '').trim() : '';
  if ((!label || /^https?$/i.test(label)) && nm2) label = nm2[1].trim();
  if (/^https?$/i.test(label)) label = '';
  if (/^(lien|link|vers|to|un|une|the|a)?$/i.test(label) && um) label = um[1].replace(/^https?:\/\//, '').split(/[./]/)[0];
  if (!um) return { text: L(`Quelle adresse pour ${label || 'ce lien'} ? Par exemple « Ajoute le lien Payfit https://payfit.com ».`, `What address for ${label || 'this link'}? For example “Add the Payfit link https://payfit.com”.`) };
  const url = /^https?:/i.test(um[1]) ? um[1] : `https://${um[1]}`;
  if (!label) label = url.replace(/^https?:\/\/(www\.)?/, '').split(/[./]/)[0];
  label = label.charAt(0).toUpperCase() + label.slice(1);
  act.go('parametrage', 'general/accueil');
  confirm(L('Ajouter un lien à l’accueil', 'Add a home page link'), [[L('Lien', 'Link'), label], [L('Adresse', 'Address'), url], [L('Visible par', 'Visible to'), L('Tout le monde, dans « Liens utiles »', 'Everyone, in “Useful links”')]], () => {
    act.setHome({ links: [...cfg.links, { id: `l${Date.now()}`, label, url, color: colorFor(cfg.links.length) }] });
    return L(`C’est fait : ${label} apparaît dans les liens utiles de l’accueil de tout le monde.`, `Done: ${label} now shows in everyone’s home page useful links.`);
  }, L('Ajouter', 'Add'));
  return { text: L(`J’ajoute ${label} (${url}) aux liens utiles de l’accueil, pour tout le monde. Il te reste à valider.`, `I’ll add ${label} (${url}) to the home page useful links, for everyone. You just need to approve.`) };
}

/** Plateforme ouverte à la voix (Admin HRIS, DRH) : « Crée une clé API en lecture seule pour Power BI », « Exporte toutes les données ». */
export function apiVoice(text: string, c: VCtx): VReply | null {
  const { s, act, confirm } = c;
  const t = norm(text);
  const key = /(cle|key)/.test(t) && /\bapi\b/.test(t) && /(cree|creer|genere|nouvelle|create|generate|new)/.test(t);
  const exp = /(exporte|export)/.test(t) && /(toutes les donnees|all (the |our )?data|tout|everything|donnees completes|full)/.test(t) && !/(excel|ppt|powerpoint|reporting|tableau)/.test(t);
  if (!key && !exp) return null;
  if (s.role !== 'rh' && s.role !== 'drh') return null;
  act.go('parametrage', 'integrations/liste');
  if (exp) {
    confirm(L('Exporter toutes les données', 'Export all data'), [[L('Contenu', 'Content'), L('Un fichier par domaine : personnes, positions, rémunération, absences, recrutement, formulaires, formation', 'One file per domain: people, positions, pay, time off, recruiting, forms, learning')], [L('Formats', 'Formats'), 'CSV, Parquet'], [L('Livraison', 'Delivery'), L('Lien sécurisé par mail, valable 24 h', 'Secure link by email, valid 24 h')]], () =>
      L('Export lancé. Le lien arrive par mail dans environ 5 minutes, et l’opération est tracée dans le journal.', 'Export started. The link arrives by email in about 5 minutes, and the operation is logged.'), L('Exporter', 'Export'));
    return { text: L('Je prépare un export complet de vos données, domaine par domaine. Il te reste à valider.', 'I’m preparing a full export of your data, domain by domain. You just need to approve.') };
  }
  const write = /(ecriture|write)/.test(t) && !/(lecture seule|read.only)/.test(t);
  const m = text.match(/(?:pour|for)\s+(?:l[ae]\s+|the\s+)?([A-Za-zÀ-ÿ0-9][\wÀ-ÿ .-]*?)\s*[.?!]?$/i);
  const name = m ? m[1].trim() : L('Nouvelle clé', 'New key');
  const cfg = s.config.api;
  confirm(L('Créer une clé d’API', 'Create an API key'), [[L('Nom', 'Name'), name], [L('Droits', 'Rights'), write ? L('Lecture et écriture', 'Read and write') : L('Lecture seule', 'Read only')], [L('Périmètre', 'Scope'), L('Tous les domaines, dans la limite des droits de l’Admin SIRH', 'All domains, within the HRIS admin’s rights')]], () => {
    act.setApi({ keys: [...cfg.keys, { id: `k${Date.now()}`, name, scope: write ? 'ecriture' : 'lecture', created: s.today, last4: 'X9K4' }] });
    return L(`Clé « ${name} » créée. Elle n’est affichée qu’une fois : copie-la depuis Administration, Intégrations.`, `“${name}” key created. It is shown only once: copy it from Administration, Integrations.`);
  }, L('Créer', 'Create'));
  return { text: L(`Je prépare une clé d’API ${write ? 'en lecture et écriture' : 'en lecture seule'} pour ${name}. Il te reste à valider.`, `I’m preparing a ${write ? 'read and write' : 'read-only'} API key for ${name}. You just need to approve.`) };
}
