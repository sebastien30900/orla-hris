# E05 RGPD, sécurité et audit

Lot : R0 puis R1. Objectif : passer le questionnaire sécurité d'une DSI et l'audit RGPD d'une DRH sans surprise.

### VELA-0501 Journal d'audit consultable
Priorité : P0 · Lot : R0 · Estimation : 4 j · Dépend de : VELA-0203

En tant que DRH, je veux savoir qui a modifié une donnée, quand, par quel canal (écran, API, assistant) et quelle était la valeur avant.

Critères d'acceptation
- Trigger générique d'audit sur toutes les tables métier (déjà en place), acteur et conversation IA renseignés.
- Onglet Historique sur le profil et la position ; export pour un auditeur.
- Le journal ne peut pas être modifié par l'application (insert seulement).

Début de code
```sql
revoke update, delete on vela.audit_log from vela_app;
select at, actor->>'type' as canal, action, before->'title' as avant, after->'title' as apres
from vela.audit_log where entity = 'position_version' and after->>'position_id' = :id order by at;
```

Conseils dev
- Partitionner audit_log par mois quand le volume grandit ; durée de conservation paramétrable.

### VELA-0502 Chiffrement des données sensibles
Priorité : P0 · Lot : R1 · Estimation : 4 j · Dépend de : VELA-0003

En tant que salarié, je veux que mon IBAN et mon numéro de sécurité sociale soient illisibles même pour un administrateur de base.

Critères d'acceptation
- Chiffrement d'enveloppe : une clé de données par client, chiffrée par le KMS de l'hébergeur.
- Seuls les 4 derniers caractères sont lisibles sans droit ; le déchiffrement est tracé.

Début de code
```ts
import { createCipheriv, randomBytes } from 'node:crypto';
export function seal(plain: string, dataKey: Buffer) {
  const iv = randomBytes(12); const c = createCipheriv('aes-256-gcm', dataKey, iv);
  const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]); // stocké dans person_sensitive.ciphertext
}
```

Conseils dev
- Rotation des clés sans réécriture massive : key_id stocké avec chaque valeur.

### VELA-0503 Durées de conservation et purge
Priorité : P1 · Lot : R2 · Estimation : 5 j · Dépend de : VELA-0501

En tant que DPO du client, je veux des durées de conservation par catégorie (candidats non retenus 2 ans, documents de paie, données après départ) appliquées automatiquement.

Critères d'acceptation
- Politique par catégorie et pays, préremplie selon les recommandations CNIL et ICO, modifiable.
- Job quotidien d'anonymisation ou de suppression, journal de purge.

Début de code
```ts
await boss.schedule('retention.apply', '0 3 * * *');
// candidats refusés depuis plus de 24 mois sans consentement de vivier : anonymisation
```

Conseils dev
- Anonymiser plutôt que supprimer quand l'historique agrégé (effectifs passés) doit rester juste.

### VELA-0504 Droits des personnes : accès, export, rectification
Priorité : P1 · Lot : R2 · Estimation : 4 j · Dépend de : VELA-0802

En tant que collaborateur, je veux télécharger toutes mes données et demander une rectification.

Critères d'acceptation
- Export JSON et PDF de toutes les données de la personne, y compris l'historique et les conversations avec Vela.
- Demande de rectification qui crée une action pour les RH.

Début de code
```ts
app.get('/v1/me/export', { schema: { operationId: 'exportMyData' } }, async (req) => buildSubjectExport(req.ctx));
```

Conseils dev
- Générer l'export en job de fond et envoyer un lien temporaire.

### VELA-0505 Registre, sous-traitants et contrats
Priorité : P1 · Lot : R1 · Estimation : 2 j · Dépend de : aucune

En tant que DPO client, je veux le registre des traitements, la liste des sous-traitants (hébergeur, fournisseurs IA, mail) et un DPA type.

Critères d'acceptation
- Documents publiés dans un centre de confiance (trust center), tenus à jour à chaque nouveau sous-traitant.

Début de code
```md
docs/trust/subprocessors.md : nom, finalité, pays de traitement, garanties (DPA, clauses types)
```

Conseils dev
- Tâche de juriste et de produit plus que de dev ; le dev fournit la liste exacte des flux.

### VELA-0506 Conformité AI Act pour les usages RH
Priorité : P1 · Lot : R3 · Estimation : 4 j · Dépend de : VELA-1101

En tant que DRH, je veux être en règle avec le règlement européen sur l'IA, qui classe le recrutement et l'évaluation comme usages à haut risque.

Critères d'acceptation
- Documentation technique des usages IA, journalisation des propositions et décisions, supervision humaine obligatoire sur les décisions (l'IA propose, un humain valide).
- Information des candidats et salariés sur l'usage de l'IA ; notation des candidats jamais décidée par l'IA seule.

Début de code
```sql
alter table vela.ai_usage add column decision_support boolean not null default false;
-- chaque proposition utilisée pour une décision RH est marquée et reliée à la décision humaine
```

Conseils dev
- Vérifier le calendrier d'application des obligations au moment du développement, il a évolué.

### VELA-0507 Tests d'intrusion et durcissement
Priorité : P1 · Lot : R2 · Estimation : 5 j · Dépend de : VELA-0305

En tant que DSI, je veux le rapport d'un test d'intrusion récent par un tiers.

Critères d'acceptation
- Test d'intrusion annuel par un prestataire qualifié (PASSI de préférence), corrections suivies.
- En-têtes de sécurité, CSP stricte, dépendances scannées, secrets jamais dans le dépôt.

Début de code
```ts
await app.register(import('@fastify/helmet'), { contentSecurityPolicy: { directives: { defaultSrc: ["'self'"] } } });
```

Conseils dev
- Ajouter des tests automatiques d'accès croisé (un utilisateur de A tente de lire B) sur chaque nouvelle route.
