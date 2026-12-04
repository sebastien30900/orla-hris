# E00 Socle technique, CI/CD et hébergement

Lot : R0 Fondations. Objectif : une chaîne qui permet de livrer en production plusieurs fois par jour sans risque, en France, avec des environnements reproductibles.

### VELA-0001 Monorepo, conventions et environnement local
Priorité : P0 · Lot : R0 · Estimation : 3 j · Dépend de : aucune

En tant que développeur, je veux cloner le dépôt et avoir une API qui tourne avec des données fictives en moins de 10 minutes, afin de contribuer dès le premier jour.

Critères d'acceptation
- docker compose up lance PostgreSQL 16, la commande de dev lance l'API avec rechargement.
- La seed Orféo est chargée, la doc OpenAPI est visible sur http://localhost:3000/docs.
- Lint, format et typecheck configurés, identiques en local et en CI.

Début de code
```bash
# starter/ contient déjà cette base : migrations, seed, API, tests
cp .env.example .env
docker compose up -d db
PGHOST=localhost PGUSER=postgres PGPASSWORD=postgres ./db/run-tests.sh
cd apps/api && npm ci && npm run dev
```

Conseils dev
- Workspaces npm (ou pnpm) : apps/api, apps/web, packages/contracts. Pas de Nx ni Turborepo au début, ce sera utile au delà de 5 paquets.
- Imposer Node 22 LTS ou plus récent via engines et .nvmrc ; Biome pour lint et format (un seul outil, rapide).
- README de démarrage testé par chaque nouvel arrivant, qui le corrige.

### VELA-0002 Pipeline d'intégration continue
Priorité : P0 · Lot : R0 · Estimation : 3 j · Dépend de : VELA-0001

En tant qu'équipe, je veux que chaque pull request soit vérifiée automatiquement, afin de ne jamais casser main.

Critères d'acceptation
- Sur chaque PR : migrations et tests SQL sur une base vierge, typecheck, tests d'API, export du contrat OpenAPI.
- Le contrat OpenAPI est comparé à celui de main ; une rupture non annoncée fait échouer la PR.
- Durée totale sous 8 minutes.

Début de code
```yaml
# starter/.github/workflows/ci.yml (déjà fonctionnel), étape à ajouter pour les ruptures de contrat :
- name: Rupture du contrat API
  run: npx oasdiff breaking openapi-main.json apps/api/openapi.json --fail-on ERR
```

Conseils dev
- Protéger main : PR obligatoire, CI verte, une revue.
- Renovate pour les dépendances, avec regroupement hebdomadaire.
- Garder les tests de bout en bout Playwright dans un job séparé, lancé sur les PR qui touchent apps/web.

### VELA-0003 Infrastructure décrite en code, en France
Priorité : P0 · Lot : R0 · Estimation : 8 j · Dépend de : VELA-0002

En tant que responsable technique, je veux trois environnements (dev partagé, staging, production) créés et modifiés uniquement par du code, afin de pouvoir les recréer ailleurs, y compris chez un hébergeur qualifié SecNumCloud.

Critères d'acceptation
- OpenTofu crée réseau privé, PostgreSQL managé haute disponibilité, registre de conteneurs, cluster ou conteneurs managés, stockage objet, secrets, DNS et certificats.
- Toutes les ressources en région Paris ; aucune donnée hors UE, vérifié par une règle de revue.
- La base n'est pas exposée sur internet.

Début de code
```hcl
# infra/prod/main.tf (fournisseur Scaleway, transposable OVHcloud)
module "db" {
  source         = "../modules/postgres"
  name           = "vela-prod"
  region         = "fr-par"
  engine         = "PostgreSQL-16"
  node_type      = var.db_node_type
  is_ha_cluster  = true
  backup_retention_days = 30
  private_network_id    = module.network.id
}
```

Conseils dev
- Un module par brique (network, postgres, containers, storage, secrets) pour pouvoir changer d'hébergeur module par module.
- État OpenTofu dans un bucket chiffré avec verrouillage ; jamais de clic manuel en console sur staging ou prod.
- Utilisateur de base applicatif membre de vela_app, sans BYPASSRLS ; utilisateur de migration séparé.

### VELA-0004 Déploiement continu et migrations sans interruption
Priorité : P0 · Lot : R0 · Estimation : 5 j · Dépend de : VELA-0003

En tant qu'équipe, je veux que main parte automatiquement en staging et qu'un tag parte en production, sans coupure de service.

Critères d'acceptation
- Image de conteneur construite une fois, promue de staging en production.
- Migrations appliquées avant le déploiement, toujours compatibles avec la version précédente du code.
- Retour arrière en une commande.

Début de code
```bash
# règle des migrations en deux temps (expand puis contract)
# 1. 0012_add_column.sql   : ajoute la colonne, nullable, l'ancien code l'ignore
# 2. déploiement du code qui écrit les deux
# 3. 0013_backfill.sql     : remplit
# 4. 0014_contract.sql     : contrainte not null, suppression de l'ancien champ, au déploiement suivant
```

Conseils dev
- Outil de migration simple et transactionnel (graphile-migrate ou node-pg-migrate en SQL pur) ; pas d'ORM qui génère les migrations.
- Vérifier en CI que chaque migration passe sur une copie anonymisée de la production avant la mise en production (à partir du lot R2).

### VELA-0005 Observabilité
Priorité : P0 · Lot : R0 · Estimation : 4 j · Dépend de : VELA-0003

En tant qu'équipe d'exploitation, je veux voir les erreurs, la latence et les traces de bout en bout, sans donnée personnelle dans les journaux.

Critères d'acceptation
- Traces OpenTelemetry de l'API, de la base et des appels IA, corrélées par request_id.
- Erreurs remontées dans Sentry en région UE, avec le client mais sans nom ni e-mail.
- Alertes : taux d'erreur, latence p95, file des webhooks en échec, budget IA.

Début de code
```ts
// apps/api/src/telemetry.ts, à importer en premier
import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
new NodeSDK({ instrumentations: [getNodeAutoInstrumentations()] }).start();
// logger Fastify : redact des champs sensibles
// Fastify({ logger: { redact: ['req.headers.authorization', '*.iban', '*.birthDate', '*.address'] } })
```

Conseils dev
- Journaliser des identifiants, jamais des noms. L'audit métier est dans audit_log, pas dans les logs techniques.
- Tableau de bord unique par environnement, revu en rétrospective.

### VELA-0006 Sauvegardes, restauration testée et plan de reprise
Priorité : P0 · Lot : R0 · Estimation : 4 j · Dépend de : VELA-0003

En tant que DSI cliente, je veux la preuve que les données sont sauvegardées et restaurables, afin de valider Vela en comité sécurité.

Critères d'acceptation
- Sauvegarde continue avec restauration à la minute (PITR) sur 30 jours, copie quotidienne dans une seconde région française.
- Restauration complète testée automatiquement chaque mois, durée mesurée (objectif : reprise en moins de 4 h, perte de données de moins de 15 min).
- Procédure de restauration d'un seul client documentée.

Début de code
```bash
# job mensuel : restaurer la sauvegarde d'hier dans une base jetable et lancer les tests SQL
restore_db --from latest --target vela-restore-check
PGDATABASE=vela-restore-check psql -f db/tests/smoke.sql && notify "restauration OK en ${SECONDS}s"
```

Conseils dev
- La restauration d'un seul client se fait par export filtré sur tenant_id : à prévoir dans un script testé.

### VELA-0007 Jobs de fond et worker
Priorité : P0 · Lot : R0 · Estimation : 3 j · Dépend de : VELA-0001

En tant que développeur, je veux une file de jobs fiable (publication des événements, exports, relances, appels IA en lot) sans infrastructure supplémentaire.

Critères d'acceptation
- pg-boss installé, worker lancé dans un conteneur séparé, reprise après crash.
- Les jobs posent le contexte tenant comme une requête HTTP.

Début de code
```ts
import PgBoss from 'pg-boss';
const boss = new PgBoss(process.env.DATABASE_URL!);
await boss.start();
await boss.work('outbox.dispatch', { batchSize: 1 }, async () => {
  // pour chaque tenant ayant des événements en attente : withTx({ tenantId, actorType: 'system', ... }, dispatchOnce)
});
await boss.schedule('outbox.dispatch', '* * * * *');
```

Conseils dev
- Le worker de l'outbox a besoin de parcourir tous les tenants : rôle de base dédié vela_worker avec BYPASSRLS limité aux tables outbox_event et webhook_delivery, jamais aux données RH.
