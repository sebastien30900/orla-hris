# E21 Objectifs, E22 Formulaires et campagnes d'évaluation

Lot : R4 Performance. Le manager fixe et suit les objectifs, remplit les évaluations avec Vela, et les RH pilotent les campagnes et la calibration.

## E21 Objectifs

### VELA-2101 Objectifs individuels, jauge et commentaires
Priorité : P0 · Lot : R4 · Estimation : 6 j · Dépend de : VELA-0802

En tant que manager, je fixe des objectifs à chaque collaborateur, avec indicateur, cible et échéance ; nous suivons la progression et commentons.

Critères d'acceptation
- Objectif : titre, description, indicateur, valeur cible et actuelle, poids, échéance, statut ; historique des mises à jour.
- Demande de feedback sur un objectif ; à la voix : « Mets l'objectif onboarding de Leïla à 60 % ».

Début de code
```sql
create table perf.objective (id uuid primary key default gen_random_uuid(), tenant_id uuid not null default vela.current_tenant(),
  owner_person_id uuid not null, parent_objective_id uuid, title text not null, metric text, target numeric, current numeric,
  weight numeric, due_date date, visibility text not null default 'private' check (visibility in ('private','team','public')),
  cycle text not null);
```

Conseils dev
- Reprendre src/objectives.ts et src/pages/Objectives.tsx de la maquette.

### VELA-2102 Objectifs d'équipe en cascade
Priorité : P1 · Lot : R4 · Estimation : 5 j · Dépend de : VELA-2101

En tant que manager, je relie les objectifs de mon équipe aux miens et à ceux de l'entreprise, publics ou privés.

Critères d'acceptation
- Arbre de cascade, contribution calculée, vue CEO des priorités de l'entreprise.

Début de code
```sql
with recursive cascade as (select id, parent_objective_id, 1 as depth from perf.objective where id = :root
  union all select o.id, o.parent_objective_id, c.depth + 1 from perf.objective o join cascade c on o.parent_objective_id = c.id)
select * from cascade;
```

Conseils dev
- Visibilité contrôlée par le champ visibility en plus du périmètre.

### VELA-2103 Contrôle SMART par Vela
Priorité : P1 · Lot : R4 · Estimation : 2 j · Dépend de : VELA-2101, VELA-1101

En tant que manager, Vela me signale un objectif non mesurable ou sans échéance et me propose une reformulation.

Critères d'acceptation
- Analyse niveau fast à l'enregistrement, suggestion acceptable en un clic.

Début de code
```ts
const Smart = z.object({ specific: z.boolean(), measurable: z.boolean(), timeBound: z.boolean(), suggestion: z.string().optional() });
```

Conseils dev
- Ne pas bloquer l'enregistrement, seulement suggérer.

## E22 Formulaires et campagnes

### VELA-2201 Constructeur de formulaires
Priorité : P0 · Lot : R4 · Estimation : 8 j · Dépend de : VELA-0102

En tant qu'Admin HRIS, je crée des formulaires (entretien annuel, bien être, fin de période d'essai) avec sections, questions (texte, choix, note, objectifs, compétences) et définitions des niveaux de note, en le décrivant à Vela.

Critères d'acceptation
- Schéma de formulaire versionné, aperçu, traduction ; « Crée un entretien annuel avec objectifs, 4 compétences et un bilan » génère un brouillon.
- Moyennes suggérées et note globale précalculée, modifiables par le manager.

Début de code
```ts
const Question = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), id: z.string(), label: I18n }),
  z.object({ type: z.literal('rating'), id: z.string(), label: I18n, scale: z.array(z.object({ value: z.number(), label: I18n, definition: I18n })) }),
  z.object({ type: z.literal('objectives'), id: z.string() }),
  z.object({ type: z.literal('competencies'), id: z.string(), items: z.array(I18n) }),
]);
```

Conseils dev
- Reprendre src/forms.ts et src/pages/FormDoc.tsx de la maquette.

### VELA-2202 Campagnes et circuits
Priorité : P0 · Lot : R4 · Estimation : 8 j · Dépend de : VELA-2201, VELA-1001

En tant qu'HRBP, je lance une campagne d'évaluation sur mon périmètre, à la voix ou par écran : population, formulaire, étapes (auto évaluation, manager, entretien, signature), échéances.

Critères d'acceptation
- Population filtrée (périmètre, ancienneté, pays, exclusions), aperçu du nombre de formulaires avant lancement.
- Chaque étape crée une action à faire ; relances ; formulaires terminés visibles dans le profil.

Début de code
```ts
app.post('/v1/campaigns', { schema: { operationId: 'launchCampaign', querystring: DryRun, body: CampaignBody },
  config: { agent: { tier: 'deep', mutating: true } }, preHandler: requirePermission('campaigns.launch') }, handler);
// dryRun : { population: 87, excluded: { probation: 4, longLeave: 2 }, firstDeadline: '2027-01-31' }
```

Conseils dev
- Le lancement d'une campagne est le moment fort de la démo vitrine : soigner la carte de confirmation.

### VELA-2203 Remplir avec Vela
Priorité : P1 · Lot : R4 · Estimation : 5 j · Dépend de : VELA-2202, VELA-1202

En tant que collaborateur ou manager, je clique sur Remplir avec Vela : discussion guidée, explication de la notation, reformulation, traduction, aide au feedback, puis relecture et envoi.

Critères d'acceptation
- Préremplissage, jamais d'envoi automatique ; l'envoi fait passer à l'étape suivante du circuit.

Début de code
```ts
// même pipeline que VELA-1202, accessible au clavier comme à la voix
```

Conseils dev
- Conserver la trace des propositions de l'IA acceptées ou modifiées (AI Act).

### VELA-2204 Vue HRBP et DRH des campagnes
Priorité : P1 · Lot : R4 · Estimation : 5 j · Dépend de : VELA-2202

En tant qu'HRBP, je vois le taux de complétion par manager, la répartition des notes et les écarts entre auto évaluation et évaluation manager.

Critères d'acceptation
- Indicateurs respectant les seuils de confidentialité, filtre N-n, export.

Début de code
```sql
select manager_id, avg(abs(self_rating - manager_rating)) as gap from perf.review where campaign_id = :c group by 1 having count(*) >= 5;
```

Conseils dev
- Les écarts importants alimentent les alertes proactives (E28).

### VELA-2205 Calibration
Priorité : P2 · Lot : R4 · Estimation : 6 j · Dépend de : VELA-2204

En tant que DRH, Vela prépare la session de calibration : distribution, cas atypiques, propositions d'ajustement que le comité valide.

Critères d'acceptation
- Grille de calibration, déplacement des notes avec motif, historique.

Début de code
```sql
select rating, count(*) from perf.review where campaign_id = :c group by rating order by rating;
```

Conseils dev
- Reprendre src/pages/Calibration.tsx de la maquette.

### VELA-2206 Entretien de parcours professionnel (France)
Priorité : P1 · Lot : R4 · Estimation : 3 j · Dépend de : VELA-2202

En tant que RH en France, Vela planifie les entretiens de parcours professionnel selon le droit en vigueur (première année puis tous les 4 ans, état des lieux tous les 8 ans, cas de mi carrière et avant 60 ans) avec les 5 thèmes légaux.

Critères d'acceptation
- Échéances calculées par personne, formulaire modèle conforme, alerte avant échéance.

Début de code
```sql
select person_id from vela.employment e where country = 'FR' and next_career_review_due(e.id) between current_date and current_date + 60;
```

Conseils dev
- Vérifier le texte de loi en vigueur au moment du développement (réforme du 24 oct. 2025, article L6315-1).

### VELA-2207 Feedback continu
Priorité : P2 · Lot : R4 · Estimation : 4 j · Dépend de : VELA-2101

En tant que collaborateur, je demande ou donne un feedback à tout moment, aidé par Vela pour le formuler.

Critères d'acceptation
- Feedback privé ou partagé avec le manager, rattachable à un objectif, visible dans l'évaluation suivante.

Début de code
```sql
create table perf.feedback (id uuid primary key default gen_random_uuid(), tenant_id uuid not null default vela.current_tenant(),
  from_person uuid, to_person uuid, objective_id uuid, body text, shared_with_manager boolean default false, created_at timestamptz default now());
```

Conseils dev
- Aide à la formulation niveau standard, avec option « plus factuel ».
