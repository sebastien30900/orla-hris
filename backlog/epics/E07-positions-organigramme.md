# E07 Positions et organigramme

Lot : R1 Socle RH. Objectif : une position est un siège ; l'organigramme montre les titulaires, les sièges vacants, les postes à recruter et les arrivées futures. Code : starter (routes positions, fonction org_chart).

### VELA-0701 Créer et dupliquer une position
Priorité : P0 · Lot : R1 · Estimation : 5 j · Dépend de : VELA-0603, VELA-0303

En tant que HRBP, je veux créer une position (titre, département, grade, emploi type, centre de coûts, rattachement) ou en dupliquer une existante pour deux recrutements identiques.

Critères d'acceptation
- POST /v1/positions avec dryRun (déjà amorcé), duplication en N exemplaires avec codes générés.
- Code lisible et stable (POS-0421), statut proposed tant que non validé.
- À la voix : « Crée deux postes de chef de produit chez Marc, grade G10 ».

Début de code
```ts
// starter/apps/api/src/modules/positions/routes.ts : createPosition
// duplication : même corps, n codes
app.post('/v1/positions/:id/duplicate', { schema: { operationId: 'duplicatePosition',
  params: z.object({ id: z.guid() }), body: z.object({ count: z.number().int().min(1).max(20), effectiveDate: IsoDate }) },
  config: { agent: { tier: 'deep', mutating: true } } }, handler);
```

Conseils dev
- Générer les codes par séquence par tenant, jamais par max()+1.

### VELA-0702 Validation DRH puis CEO au dessus d'un grade
Priorité : P0 · Lot : R1 · Estimation : 4 j · Dépend de : VELA-0701, VELA-1001

En tant que CEO, je veux valider toute création de position au dessus d'un grade paramétrable, sans être sollicité pour les autres.

Critères d'acceptation
- Seuil dans les paramètres du client (ceoApprovalMinGradeLevel), circuit DRH puis CEO, sinon DRH seule.
- La position passe en active à la validation finale, l'événement position.created part alors.
- Le CEO valide depuis son mobile en un geste, avec le contexte (coût annuel estimé, budget).

Début de code
```ts
// dryRun déjà en place : preview.approvals = ['hr_director', 'ceo'] si grade.level >= seuil
await startWorkflow(db, { template: needsCeo ? 'position.create.ceo' : 'position.create', subject: { type: 'position', id } });
```

Conseils dev
- Le coût annuel estimé vient du point milieu de la bande du grade et du pays.

### VELA-0703 Organigramme à date (API)
Priorité : P0 · Lot : R1 · Estimation : 4 j · Dépend de : VELA-0302

En tant que service tiers ou écran, je veux l'organigramme à une date avec vacances, postes à recruter et arrivées futures.

Critères d'acceptation
- GET /v1/org-chart?asOf (déjà amorcé), filtres racine et profondeur, photos.
- Performance : 2 000 positions en moins de 300 ms.

Début de code
```sql
-- starter : select * from vela.org_chart('2026-12-04')
-- ajouter : paramètres root_position_id et max_depth en réutilisant vela.positions_below
```

Conseils dev
- L'organigramme est visible de tous les salariés (structure et noms) ; les champs sensibles restent filtrés par VELA-0405.

### VELA-0704 Organigramme : arbre sur PC, liste sur mobile
Priorité : P0 · Lot : R1 · Estimation : 8 j · Dépend de : VELA-0703, VELA-0102

En tant que collaborateur, je veux naviguer dans un seul organigramme : un vrai arbre sur ordinateur, une liste indentée sur téléphone, avec un sélecteur de date.

Critères d'acceptation
- Sièges vacants, à recruter et arrivées futures signalés visuellement ; clic sur une photo ouvre le profil.
- Repli et dépli par branche, recherche, recentrage sur moi ; date pour voir le passé ou une réorganisation prévue.

Début de code
```tsx
// reprise de src/OrgChart.tsx de la maquette, branché sur l'API
const { data } = useQuery({ queryKey: ['org-chart', asOf], queryFn: () => api.GET('/v1/org-chart', { params: { query: { asOf } } }) });
const tree = useMemo(() => buildTree(data?.data?.nodes ?? []), [data]);
return isDesktop ? <OrgTree tree={tree} /> : <OrgList tree={tree} />;
```

Conseils dev
- Rendu de l'arbre en SVG avec virtualisation au delà de 300 noeuds ; pas de bibliothèque de graphes lourde.

### VELA-0705 Réorganisation guidée et fusion de départements
Priorité : P1 · Lot : R1 · Estimation : 8 j · Dépend de : VELA-0602, VELA-0303, VELA-1102

En tant que DRH, je dis « Fusionne Marketing et Branding au 1er mars sous Clara », Vela prépare la réorganisation complète et me montre l'impact avant de l'appliquer.

Critères d'acceptation
- Trois entrées guidées : départ d'un manager, suppression d'un poste, changement de rattachement, plus la fusion.
- Impact calculé : personnes qui changent de manager, périmètres HRBP touchés, validations en cours à réaffecter.
- Application en une transaction et un événement REORG.

Début de code
```ts
// starter : POST /v1/positions/:id/changes?dryRun=true renvoie impactedPeople
const plan = await Promise.all(positions.map((p) => callOp(app, ctx, ops.changePosition,
  { params: { id: p }, body: { effectiveDate, reason: 'REORG/MERGE', changes: { orgUnitId: target } } }, true)));
```

Conseils dev
- Un endpoint de lot /v1/reorgs qui accepte une liste de changements et les applique atomiquement évite les états intermédiaires.

### VELA-0706 Drapeau Leadership position
Priorité : P1 · Lot : R1 · Estimation : 1 j · Dépend de : VELA-0701

En tant que RH, je veux marquer une position comme Leadership, visible des seuls RH, pour la réutiliser en revue de rémunération, talent review et formation.

Critères d'acceptation
- Champ is_leadership (déjà migré), modifiable avec la permission positions.flags.write, filtre dans les listes RH.

Début de code
```sql
update vela.position_version set is_leadership = true where position_id = :id and valid_from <= current_date and current_date < valid_to;
```

Conseils dev
- Passer par applyEffectiveChange pour garder l'historique du drapeau.
