# E04 Droits, rôles et périmètres

Lot : R0 et R1. Objectif : la sécurité la plus fine du marché, et pourtant la plus simple à administrer, parce qu'elle est portée par la position et pilotable en conversation. Migrations : starter/db/migrations/0004_security.sql.

### VELA-0401 Catalogue de permissions par module
Priorité : P0 · Lot : R0 · Estimation : 3 j · Dépend de : VELA-0203

En tant que développeur, je veux un catalogue unique et typé des permissions, afin que chaque route, écran et outil de l'assistant s'y réfère.

Critères d'acceptation
- Permissions au format module.action[.sous_ensemble], libellés traduits, description pour l'assistant.
- Une permission courte couvre ses sous-ensembles (people couvre people.personal.read).
- Test qui échoue si une route utilise une permission absente du catalogue.

Début de code
```ts
// packages/contracts/src/permissions.ts
export const PERMISSIONS = {
  'people.read':            { en: 'See people in scope', fr: 'Voir les personnes du périmètre' },
  'people.personal.read':   { en: 'See personal data', fr: 'Voir les données personnelles' },
  'people.job.write':       { en: 'Change job and position', fr: 'Modifier poste et position' },
  'compensation.read':      { en: 'See compensation', fr: 'Voir la rémunération' },
  'positions.write':        { en: 'Create and change positions', fr: 'Créer et modifier les positions' },
  'absences.approve':       { en: 'Approve absences', fr: 'Valider les absences' },
} as const;
export type Permission = keyof typeof PERMISSIONS;
```

Conseils dev
- Le catalogue est la source des libellés de l'écran Rôles et accès et des descriptions données à l'IA.

### VELA-0402 Rôles et attributions à la position
Priorité : P0 · Lot : R1 · Estimation : 5 j · Dépend de : VELA-0401, VELA-0701

En tant qu'Admin HRIS, je veux créer des rôles nommés librement et les attribuer à des positions, afin que le remplaçant d'Inès hérite de ses droits sans ressaisie.

Critères d'acceptation
- CRUD des rôles et de leurs permissions (par module entier ou droits fins).
- Attribution à une position, ou à une personne à titre d'exception, datée.
- Écran « qui a ce rôle » qui résout les positions en personnes à date.

Début de code
```sql
insert into vela.role_grant(role_id, holder_position_id, valid_from)
values (:hrbp_role, :ines_position, '2026-12-01');
-- le titulaire de la position change ? rien à faire : vela.visible_people() résout à date.
```

Conseils dev
- Rôles par défaut créés au provisionnement (Collaborateur, Manager, HRBP, DRH, Recruteur, Admin HRIS, CEO), modifiables.
- Le rôle Manager est implicite : toute position qui a des positions enfants le porte, avec le périmètre own_hierarchy.

### VELA-0403 Périmètres : hiérarchie, organisation, entités, profondeur N-n
Priorité : P0 · Lot : R1 · Estimation : 8 j · Dépend de : VELA-0402

En tant qu'HRBP, je veux voir exactement la population de ma ligne (celle du Head of Product), et en tant que manager celle de mon équipe jusqu'au niveau que je choisis.

Critères d'acceptation
- Types de périmètre : self, own_hierarchy, position_hierarchy, org_units (avec sous unités), legal_entities, all ; union de plusieurs lignes.
- max_depth donne le filtre N-1, N-2... utilisé par les rapports.
- vela.visible_people(viewer, permission, date) utilisée par toutes les listes, l'API et l'assistant ; tests de non régression sur la seed Orféo.

Début de code
```sql
-- starter/db/tests/core.sql, cas 4
assert (select count(*) from vela.visible_people(seed.sid('person:ines'), 'people.read', '2026-12-04')
        where person_id in (seed.sid('person:marc'), seed.sid('person:hugo'))) = 2;
```

Conseils dev
- Tout nouvel endpoint de liste joint visible_people ; une règle de revue et un test générique le vérifient.
- Mesurer la fonction sur 5 000 salariés et 50 rôles ; au delà, voir VELA-0407.

### VELA-0404 Exceptions par personne et par module
Priorité : P0 · Lot : R1 · Estimation : 4 j · Dépend de : VELA-0403

En tant que DRH, je veux donner à une personne un accès ponctuel (ou le retirer) sur un module ou sur une personne précise, avec un motif et une date de fin.

Critères d'acceptation
- Ajout ou retrait, sur une cible ou tout le périmètre, daté et motivé ; visible dans l'écran de la personne qui en bénéficie.
- Le retrait l'emporte toujours sur l'ajout.

Début de code
```sql
insert into vela.access_exception(holder_person_id, module, effect, target_person_id, valid_to, reason)
values (:hugo, 'performance', 'deny', :lea, 'infinity', 'Conflit d''intérêt déclaré');
```

Conseils dev
- Rappel mensuel à l'Admin HRIS des exceptions sans date de fin.

### VELA-0405 Filtrage des champs selon les permissions
Priorité : P0 · Lot : R1 · Estimation : 5 j · Dépend de : VELA-0403

En tant que manager, je vois le poste et les absences de mon équipe mais pas leur salaire ni leur adresse, sauf droit explicite.

Critères d'acceptation
- Chaque champ de réponse appartient à un groupe (job, personal, compensation, performance) lié à une permission.
- Les champs non autorisés sont absents de la réponse (pas null, absents), y compris pour l'assistant.
- Règles fixes : rémunération jamais par défaut pour un manager, aucun agrégat sous 5 personnes, rien de salarial sous 10.

Début de code
```ts
const FIELD_GROUPS = { birthDate: 'people.personal.read', address: 'people.personal.read',
                       baseSalary: 'compensation.read', rating: 'performance.read' } as const;
export function redact<T extends object>(row: T, allowed: (perm: string) => boolean): Partial<T> {
  return Object.fromEntries(Object.entries(row).filter(([k]) =>
    !(k in FIELD_GROUPS) || allowed(FIELD_GROUPS[k as keyof typeof FIELD_GROUPS]))) as Partial<T>;
}
```

Conseils dev
- Calculer les permissions de l'utilisateur sur la personne cible une fois par requête (cache par requête).

### VELA-0406 Administrer les droits en conversation
Priorité : P1 · Lot : R1 · Estimation : 5 j · Dépend de : VELA-0402, VELA-1102

En tant qu'Admin HRIS, je dis « Camille Laurent doit avoir le droit sur la rémunération », Vela me pose les questions utiles puis l'ajoute à un rôle existant ou en crée un, après confirmation.

Critères d'acceptation
- Vela demande lecture ou écriture, sur quel périmètre, jusqu'à quand.
- Elle cherche un rôle existant qui correspond exactement, sinon propose un nouveau rôle nommé, avec l'impact (« Camille verra 42 personnes »).
- « Inès voit maintenant Produit et Marketing » modifie le périmètre de sa position.

Début de code
```ts
// routes exposées à l'assistant (config.agent) : findMatchingRole, createRole, grantRole, setScope
app.post('/v1/roles/match', { schema: { operationId: 'findMatchingRole', body: z.object({
  permissions: z.array(z.string()), scope: ScopeSchema }) }, config: { agent: { tier: 'standard', mutating: false } } }, handler);
```

Conseils dev
- L'impact (nombre de personnes visibles avant et après) est un calcul dryRun avec visible_people, pas une estimation de l'IA.

### VELA-0407 Performance des périmètres
Priorité : P2 · Lot : R6 · Estimation : 5 j · Dépend de : VELA-0403

En tant qu'équipe, je veux que les listes restent sous 200 ms pour un client de 10 000 salariés.

Critères d'acceptation
- Table matérialisée (viewer_position, person, permission) recalculée sur événement (réorg, attribution, mobilité).
- Résultats identiques à visible_people, vérifiés par un test de comparaison.

Début de code
```sql
create table vela.scope_cache (tenant_id uuid, viewer_position_id uuid, permission text, person_id uuid,
  primary key (tenant_id, viewer_position_id, permission, person_id));
```

Conseils dev
- Ne pas optimiser avant d'avoir mesuré sur un jeu de données réaliste généré.
