# Code d'amorçage de Vela

Premier état du dépôt produit. Tout ce qui est ici tourne et est testé.

```
db/migrations   0001 plateforme (RLS, audit, outbox, webhooks, clients API, idempotence)
                0002 organisation (entités, sites, centres de coûts, unités datées, emplois, grades, bandes)
                0003 positions et personnes (positions datées, contrats, affectations, rémunération, événements,
                     fonctions org_chart, manager_of, prorata)
                0004 sécurité (rôles, attributions à la position, périmètres, exceptions, visible_people)
                0005 IA et actions (consommation IA, budget, actions à faire)
                0006 benchmark entre clients (contributions agrégées, pairs à partir de 5 entreprises)
                0007 fonctionnalités activables (interrupteurs techniques et options client par rôle)
db/seed         données fictives Orféo, identifiants déterministes seed.sid('pos:ceo')
db/tests        tests SQL du socle, du benchmark et des fonctionnalités activables
apps/api        API Fastify + zod : OpenAPI 3.1 sur /openapi.json, documentation sur /docs,
                organigramme, positions, personnes, mobilités, assistant, passerelle IA, outbox et webhooks
.github         CI : tests SQL, typecheck, tests d'API, export du contrat OpenAPI
```

## Lancer

```bash
docker compose up -d db
PGHOST=localhost PGUSER=postgres PGPASSWORD=postgres ./db/run-tests.sh
cd apps/api && npm ci
export DATABASE_URL=postgresql://postgres:postgres@localhost:5432/vela_test
npm test          # 6 tests d'API sur la seed Orféo
npm run dev       # http://localhost:3000/docs
```

En développement, l'authentification se fait par en-têtes : `x-dev-tenant` et `x-dev-person` (identifiants de la seed). Exemple, l'organigramme vu par Inès (HRBP) :

```bash
curl -s "localhost:3000/v1/org-chart?asOf=2026-12-04" \
  -H "x-dev-tenant: f576cb90-ce0e-9b2c-e047-ae403b51f081" \
  -H "x-dev-person: $(psql -Atc "select seed.sid('person:ines')" $DATABASE_URL)"
```

L'assistant (/v1/assistant/messages) appelle Claude : il faut une clé (`ANTHROPIC_API_KEY`) ou une connexion `ant auth login`. Les tests n'appellent aucun modèle.

## Règles à garder

- Toute table métier : tenant_id, puis `call vela.secure_tables()` en fin de migration.
- Toute lecture : paramètre asOf. Toute écriture métier : effectiveDate, reason, dryRun, emit().
- Toute liste de personnes : jointure sur vela.visible_people().
- Toute route utile à l'assistant : operationId, résumé clair, config.agent avec niveau et mutating.
- Aucun appel de modèle hors de src/ai/gateway.ts.
