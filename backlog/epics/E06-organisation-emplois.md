# E06 Organisation et architecture des emplois

Lot : R1 Socle RH. Objectif : décrire l'entreprise (entités, sites, départements, emplois, grades) une fois, proprement, de préférence en conversation.

### VELA-0601 Entités juridiques, sites et centres de coûts
Priorité : P0 · Lot : R1 · Estimation : 4 j · Dépend de : VELA-0201

En tant qu'Admin HRIS, je veux déclarer Orféo SAS (France) et Orfeo Ltd (Royaume-Uni), leurs sites et centres de coûts, afin que chaque contrat ait un pays, une devise et des règles.

Critères d'acceptation
- CRUD par API et interface, codes stables, pays ISO et devise ISO.
- À la voix : « Ajoute un site à Londres rattaché à Orfeo Ltd ».

Début de code
```ts
app.post('/v1/legal-entities', { schema: { operationId: 'createLegalEntity', tags: ['Organisation'],
  body: z.object({ code: z.string(), name: z.string(), countryCode: z.string().length(2), currency: z.string().length(3) }) },
  config: { agent: { tier: 'standard', mutating: true } }, preHandler: requirePermission('organisation.write') },
  async (req) => withTx(req.ctx, (db) => insertLegalEntity(db, req.body)));
```

Conseils dev
- Charger le modèle de règles du pays à la création de l'entité (VELA-1601).

### VELA-0602 Arbre d'organisation daté
Priorité : P0 · Lot : R1 · Estimation : 5 j · Dépend de : VELA-0601, VELA-0303

En tant que DRH, je veux créer, renommer, déplacer ou fusionner des départements à une date d'effet, afin de préparer une réorganisation à l'avance.

Critères d'acceptation
- org_unit et org_unit_version (déjà migrés), lecture de l'arbre à date, historique.
- Fusion : l'unité absorbée est inactivée à la date, ses positions sont rattachées à l'unité cible (dryRun montre la liste).

Début de code
```sql
with recursive tree as (
  select org_unit_id, name, parent_id, 1 as depth from vela.org_unit_version
  where parent_id is null and valid_from <= :at and :at < valid_to
  union all
  select v.org_unit_id, v.name, v.parent_id, t.depth + 1 from vela.org_unit_version v
  join tree t on v.parent_id = t.org_unit_id where v.valid_from <= :at and :at < v.valid_to
) select * from tree;
```

Conseils dev
- La fusion est un événement REORG qui regroupe plusieurs écritures dans une seule transaction et un seul message à valider.

### VELA-0603 Familles d'emplois, emplois types, grades et bandes
Priorité : P0 · Lot : R1 · Estimation : 5 j · Dépend de : VELA-0601

En tant que responsable C&B, je veux une architecture des emplois simple (famille, emploi type, grade) avec des bandes de salaire par pays.

Critères d'acceptation
- CRUD job_family, job_profile, grade, pay_range datée ; libellés traduits.
- Préremplissage proposé par Vela à partir d'un modèle sectoriel (SaaS, industrie, retail), à valider.

Début de code
```sql
select g.code, r.country_code, r.min_amount, r.mid_amount, r.max_amount
from vela.grade g join vela.pay_range r on r.grade_id = g.id
where :at between r.valid_from and r.valid_to - 1 order by g.level;
```

Conseils dev
- Le niveau du grade sert au seuil de validation CEO : le rendre visible dans l'écran des grades.

### VELA-0604 Fiche de poste rédigée avec Vela
Priorité : P2 · Lot : R3 · Estimation : 3 j · Dépend de : VELA-0603, VELA-1101

En tant que HRBP, je veux qu'une fiche de poste soit proposée à partir de l'emploi type, du grade et de quelques mots, puis réutilisée dans l'offre.

Critères d'acceptation
- Proposition en anglais et français, éditable, stockée dans job_profile.description.

Début de code
```ts
const res = await complete(db, { tier: 'standard', feature: 'job.description', system: JD_PROMPT,
  messages: [{ role: 'user', content: JSON.stringify({ profile, grade, notes }) }] }, who);
```

Conseils dev
- Prompt versionné dans le dépôt et couvert par la suite d'évaluation (VELA-1107).
