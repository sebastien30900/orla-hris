# E13 Accueil, fil social et notifications

Lot : R1 puis R2. Objectif : tout le monde arrive sur le même accueil de collaborateur, qui montre d'abord ce qui attend la personne.

### VELA-1301 Accueil : actions, compteurs et équipe
Priorité : P0 · Lot : R1 · Estimation : 6 j · Dépend de : VELA-1002, VELA-0102

En tant que collaborateur, j'ouvre Vela et je vois mes actions à faire, puis sur PC une colonne avec mes compteurs, qui est absent dans mon équipe et les liens utiles ; sur mobile, actions puis fil.

Critères d'acceptation
- Un seul endpoint GET /v1/me/home qui agrège les blocs autorisés, en moins de 300 ms.
- Blocs qui apparaissent selon les modules activés chez le client.

Début de code
```ts
app.get('/v1/me/home', { schema: { operationId: 'getHome' } }, async (req) => {
  const [actions, balances, team] = await Promise.all([myActions(req.ctx), myBalances(req.ctx), teamStatus(req.ctx)]);
  return { actions, balances, team };
});
```

Conseils dev
- Reprendre src/pages/Home.tsx de la maquette ; chaque bloc se charge indépendamment pour ne pas bloquer l'affichage.

### VELA-1302 Notifications : application, mail et push
Priorité : P0 · Lot : R1 · Estimation : 5 j · Dépend de : VELA-0304

En tant qu'utilisateur, je suis prévenu d'une action qui m'attend par le canal que je préfère, sans être noyé.

Critères d'acceptation
- Notifications créées à partir des événements, préférences par type et canal, regroupement quotidien possible.
- Push web sur la PWA, mails transactionnels via un prestataire européen.

Début de code
```ts
on('action_item.created', async (e) => notify(e.data.assigneePersonId, { kind: e.data.kind, link: e.data.link }));
```

Conseils dev
- Modèles de mail traduits et versionnés dans le dépôt ; aucune donnée sensible dans le contenu du mail.

### VELA-1303 Fil social personnalisé
Priorité : P1 · Lot : R2 · Estimation : 8 j · Dépend de : VELA-1301

En tant que collaborateur, je vois les communications internes, les formations poussées, les félicitations et les sondages qui me concernent, et je peux réagir.

Critères d'acceptation
- Publications ciblées par périmètre (site, département, entité), réactions et commentaires, modération.
- Ordre : ce qui me concerne directement d'abord (mon équipe, mes formations).

Début de code
```sql
create table vela.feed_post (id uuid primary key default gen_random_uuid(), tenant_id uuid not null default vela.current_tenant(),
  author_person_id uuid, kind text, audience jsonb not null, body jsonb not null, published_at timestamptz);
```

Conseils dev
- Audience exprimée avec les mêmes périmètres que la sécurité (org_units, legal_entities), résolue au moment de la lecture.

### VELA-1304 Anniversaires et liens utiles
Priorité : P2 · Lot : R2 · Estimation : 2 j · Dépend de : VELA-1301

En tant que collaborateur, je vois les anniversaires et les anniversaires d'entrée de mon équipe, et des liens utiles définis par les RH.

Critères d'acceptation
- La date de naissance n'est affichée qu'avec le consentement de la personne (jour et mois seulement).

Début de code
```sql
select p.id from vela.person p where to_char(p.birth_date, 'MM-DD') = to_char(current_date, 'MM-DD') and p.id in (select person_id from my_team);
```

Conseils dev
- Consentement stocké dans les préférences de la personne.
