# E03 Plateforme API, webhooks et événements

Lot : R0 Fondations. Objectif : tout est appelable par d'autres services, avec un contrat documenté, des écritures datées sûres et des événements fiables. Code d'amorçage : starter/apps/api.

### VELA-0301 Conventions d'API et contrat OpenAPI publié
Priorité : P0 · Lot : R0 · Estimation : 4 j · Dépend de : VELA-0001

En tant que développeur d'un service tiers, je veux une documentation interactive et un contrat OpenAPI à jour, afin d'intégrer Vela sans aide.

Critères d'acceptation
- Chaque route déclare operationId, tags, résumé et schémas zod ; le contrat OpenAPI 3.1 est servi sur /openapi.json et la documentation sur /docs.
- Erreurs au format problem+json avec types stables, documentés.
- Guide « premiers pas » : obtenir un jeton, lire l'organigramme, s'abonner à un webhook.

Début de code
```ts
// déjà en place dans starter/apps/api/src/server.ts
await app.register(swagger, { openapi: { openapi: '3.1.0', info: { title: 'Vela HRIS API', version: '1.0.0' } },
                              transform: jsonSchemaTransform });
await app.register(scalar, { routePrefix: '/docs' });
```

Conseils dev
- Une route sans operationId ni schéma de réponse ne passe pas la revue.
- Versionner par chemin (/v1). Les ajouts de champs ne sont pas des ruptures ; les suppressions passent par une dépréciation annoncée de 6 mois.

### VELA-0302 Lectures à date et historique génériques
Priorité : P0 · Lot : R0 · Estimation : 4 j · Dépend de : VELA-0301

En tant qu'utilisateur ou service, je veux lire n'importe quel objet tel qu'il était ou sera à une date, et voir son historique, afin de répondre à « qui était le manager de Leïla en mars ? ».

Critères d'acceptation
- Paramètre asOf sur toutes les lectures (défaut aujourd'hui), route /history sur tous les objets datés.
- Fonctions SQL positions_at, org_chart, manager_of testées.

Début de code
```sql
-- starter/db/migrations/0003_positions_people.sql
create or replace function vela.positions_at(at date) returns setof vela.position_version
language sql stable as $$
  select * from vela.position_version where valid_from <= at and at < valid_to and status <> 'closed'
$$;
```

Conseils dev
- Index gist sur daterange(valid_from, valid_to) quand les volumes grandissent ; tester avec 50 000 versions.
- Toujours passer la date en paramètre, jamais now() dans une fonction de lecture, pour garder les tests déterministes.

### VELA-0303 Écritures datées et conflits avec le futur
Priorité : P0 · Lot : R0 · Estimation : 6 j · Dépend de : VELA-0302

En tant que RH, je veux saisir un changement à une date d'effet passée ou future, et être prévenu s'il entre en conflit avec un changement déjà planifié.

Critères d'acceptation
- Une écriture découpe la version qui couvre la date d'effet, ou la corrige si la date est identique.
- Si des versions futures existent, la réponse est un 409 future-versions avec leurs dates ; l'utilisateur ou l'assistant choisit de les réappliquer ou non.
- Les chevauchements sont impossibles (contrainte d'exclusion), testé.

Début de code
```ts
// starter/apps/api/src/lib/effective.ts
const res = await applyEffectiveChange(db, 'position_version',
  { column: 'position_id', value: positionId }, '2027-02-01', { org_unit_id: newUnitId });
if (res.futureVersions.length) throw new Problem(409, 'future-versions', 'Des changements futurs existent', undefined,
  { futureVersions: res.futureVersions });
```

Conseils dev
- Ajouter l'option propagate=true qui réapplique le patch aux versions futures (comportement attendu pour un changement de département lors d'une fusion).
- Tests de propriété (fast-check) : quelle que soit la suite d'écritures, jamais de trou ni de chevauchement.

### VELA-0304 Outbox et catalogue d'événements
Priorité : P0 · Lot : R0 · Estimation : 4 j · Dépend de : VELA-0007

En tant que service tiers, je veux être prévenu de chaque changement métier avec sa date d'effet, afin de synchroniser mes systèmes sans interroger Vela en boucle.

Critères d'acceptation
- emit() appelé dans la même transaction que l'écriture, pour chaque événement du catalogue (03-api-et-integrations.md).
- Schéma de chaque événement publié dans la documentation (AsyncAPI ou section dédiée).

Début de code
```ts
// starter/apps/api/src/events/outbox.ts
await emit(db, 'employee.job_changed', 'employment', employmentId,
  { personId, eventId, type: 'PROMOTION', positionId }, '2027-03-01');
```

Conseils dev
- Payload minimal et stable (identifiants, ce qui a changé, date d'effet) ; le consommateur relit l'API pour le détail, avec ses propres droits.

### VELA-0305 Webhooks signés, rejeux et console
Priorité : P0 · Lot : R0 · Estimation : 6 j · Dépend de : VELA-0304

En tant qu'Admin HRIS, je veux abonner une URL à des événements, voir les livraisons et rejouer les échecs.

Critères d'acceptation
- CRUD des abonnements (filtres avec joker, ex. employee.*), secret généré, test d'envoi.
- Signature Standard Webhooks, rejeux exponentiels jusqu'à 24 h, puis statut dead et alerte.
- Console : dernières livraisons, code de réponse, bouton rejouer.

Début de code
```ts
// starter/apps/api/src/events/outbox.ts
const headers = signWebhook(secret, eventId, Math.floor(Date.now() / 1000), body);
// côté client, vérification avec la bibliothèque officielle standardwebhooks
```

Conseils dev
- Refuser les URL non https et les adresses privées (protection SSRF).
- Expiration de 10 s par appel, file séparée par abonnement pour qu'un client lent ne bloque pas les autres.

### VELA-0306 Idempotence, concurrence et limites de débit
Priorité : P1 · Lot : R1 · Estimation : 4 j · Dépend de : VELA-0301

En tant qu'intégrateur, je veux pouvoir rejouer un appel sans créer de doublon, et être protégé des écrasements concurrents.

Critères d'acceptation
- Idempotency-Key sur les POST (table vela.idempotency_key, 24 h), ETag et If-Match sur les PATCH.
- Quotas par client API avec en-têtes RateLimit.

Début de code
```ts
app.addHook('preHandler', async (req, reply) => {
  const key = req.headers['idempotency-key'];
  if (req.method !== 'POST' || !key) return;
  const hit = await findIdempotent(req.ctx, String(key), hash(req.body));
  if (hit) return reply.code(hit.status_code).send(hit.response);
});
```

Conseils dev
- Même clé avec un corps différent : 422, c'est une erreur d'intégration à signaler clairement.

### VELA-0307 Champs personnalisés
Priorité : P1 · Lot : R1 · Estimation : 8 j · Dépend de : VELA-0302

En tant qu'Admin HRIS, je veux ajouter des champs (taille de t-shirt, permis, astreinte) sur la personne, la position ou le contrat, en le demandant à Vela, afin d'éviter tout développement spécifique.

Critères d'acceptation
- Définition : objet, code, type, libellés, liste de valeurs, permission de lecture et d'écriture.
- Stockage jsonb dans la version datée, validé par un schéma généré ; présent dans l'API, les exports et le reporting.
- « Ajoute un champ Astreinte oui ou non sur les positions de l'IT » crée le champ après confirmation.

Début de code
```sql
alter table vela.position_version add column custom jsonb not null default '{}'::jsonb;
create table vela.custom_field (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null default vela.current_tenant(),
  entity text not null, code text not null, type text not null check (type in ('text','number','date','bool','enum')),
  label jsonb not null, options jsonb, read_perm text not null, write_perm text not null, unique (tenant_id, entity, code));
```

Conseils dev
- Les schémas OpenAPI des objets exposent custom comme un objet libre, avec un endpoint /v1/custom-fields qui décrit les champs du client.
