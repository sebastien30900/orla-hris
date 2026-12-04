# E29 Montée en gamme grands comptes

Lot : R7. Ce qui permet de passer des PME aux ETI et grands comptes, face à Workday et SuccessFactors, sans perdre la simplicité.

### VELA-2901 Provisionnement SCIM
Priorité : P1 · Lot : R7 · Estimation : 5 j · Dépend de : VELA-0204

En tant que DSI, je veux que les comptes soient créés et désactivés automatiquement depuis mon annuaire, ou que Vela alimente l'annuaire (Vela source de vérité RH).

Critères d'acceptation
- Serveur SCIM 2.0 (Users, Groups) et, dans l'autre sens, client SCIM vers Entra ID ou Okta.

Début de code
```ts
app.get('/scim/v2/Users', { schema: { hide: true } }, async (req) => toScimList(await listUsers(req.ctx, req.query)));
```

Conseils dev
- Tester avec les validateurs SCIM fournis par les éditeurs d'annuaire.

### VELA-2902 Base dédiée par client
Priorité : P1 · Lot : R7 · Estimation : 5 j · Dépend de : VELA-0201

En tant que grand compte, je veux mes données dans une base dédiée, avec mes propres sauvegardes et fenêtres de maintenance.

Critères d'acceptation
- Routage de connexion par tenant (pool par base), mêmes migrations, même code, RLS conservée.

Début de code
```ts
const pools = new Map<string, pg.Pool>();
export const poolFor = (tenant: Tenant) => pools.get(tenant.dbKey) ?? createPool(tenant.dbKey);
```

Conseils dev
- Les migrations doivent alors s'appliquer base par base : outil de déploiement des migrations par vagues.

### VELA-2903 Environnement qualifié SecNumCloud et IA hébergée
Priorité : P1 · Lot : R7 · Estimation : 20 j · Dépend de : VELA-0003, VELA-1105, VELA-2902

En tant que client public ou sensible, je veux Vela hébergé dans un environnement qualifié SecNumCloud, IA comprise.

Critères d'acceptation
- Déploiement des modules OpenTofu chez un hébergeur qualifié, sans dépendance à un service hors périmètre (mails, observabilité, IA).
- Modèle open weights hébergé dans le même périmètre, branché comme fournisseur de la passerelle ; suite d'évaluation passée.
- Dossier de sécurité de Vela (analyse de risques, PSSI, procédures) prêt pour l'audit du client.

Début de code
```hcl
module "vela" { source = "../modules/stack"  provider_profile = "secnumcloud"  ai_provider = "selfhosted"  mail_provider = "selfhosted" }
```

Conseils dev
- Vérifier la liste des offres qualifiées publiée par l'ANSSI et leurs services managés réellement disponibles (base de données, Kubernetes, GPU).
- Chiffrer ce palier à part : il doit être vendu à un prix qui le finance.

### VELA-2904 Bac à sable client
Priorité : P2 · Lot : R7 · Estimation : 6 j · Dépend de : VELA-2902

En tant qu'Admin HRIS d'un grand compte, je veux une copie anonymisée de ma production pour tester un paramétrage ou une intégration.

Critères d'acceptation
- Copie à la demande, anonymisation des noms, adresses, IBAN et salaires (bruités), accès séparés.

Début de code
```sql
update vela.person set given_name = fake_first(id), family_name = fake_last(id), work_email = id || '@sandbox.example', birth_date = null;
```

Conseils dev
- Anonymisation déterministe pour garder la cohérence entre tables.

### VELA-2905 Certification ISO 27001
Priorité : P1 · Lot : R7 · Estimation : 10 j · Dépend de : VELA-0507, VELA-0006

En tant qu'éditeur, je veux la certification ISO 27001, attendue par la plupart des DSI.

Critères d'acceptation
- Système de management de la sécurité en place, audit de certification réussi ; la part dev couvre les preuves techniques (accès, journalisation, sauvegardes, revues).

Début de code
```md
docs/security/controls.md : correspondance contrôles Annexe A et preuves (liens CI, tableaux de bord, procédures)
```

Conseils dev
- Commencer la collecte de preuves dès le lot R0 coûte beaucoup moins cher qu'à la fin.

### VELA-2906 Pays supplémentaires
Priorité : P2 · Lot : R7 · Estimation : 5 j · Dépend de : VELA-1601

En tant que client européen, je veux ouvrir un nouveau pays (Espagne, Allemagne) en chargeant son modèle de règles.

Critères d'acceptation
- Modèle pays : absences, jours fériés, sous raisons, mentions légales, formats d'adresse et d'identifiants ; relu par un juriste local.

Début de code
```yaml
# templates/countries/ES.yaml
absenceTypes: [ { code: VAC, label: { en: Holidays, es: Vacaciones }, unit: day, accrual: { perYear: 22 } } ]
```

Conseils dev
- Estimation par pays ; prioriser selon les clients signés.

### VELA-2907 Export vers un entrepôt de données
Priorité : P2 · Lot : R7 · Estimation : 5 j · Dépend de : VELA-0304, VELA-2701

En tant que DSI, je veux alimenter mon entrepôt de données (BigQuery, Snowflake, Databricks) avec les données datées et les événements de Vela.

Critères d'acceptation
- Export incrémental quotidien en Parquet sur un stockage objet du client, schéma documenté, respect des périmètres du compte de service.

Début de code
```ts
// job nocturne : versions modifiées depuis le dernier export -> fichiers Parquet partitionnés par table et date
```

Conseils dev
- Ne jamais exporter les données chiffrées en clair.
