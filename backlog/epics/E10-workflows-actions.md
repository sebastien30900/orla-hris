# E10 Workflows et actions à faire

Lot : R1 Socle RH. Objectif : tout ce qui attend quelqu'un remonte au même endroit, et aucune validation ne reste bloquée.

### VELA-1001 Moteur de circuits de validation
Priorité : P0 · Lot : R1 · Estimation : 8 j · Dépend de : VELA-0403

En tant qu'Admin HRIS, je veux définir des circuits (manager, N+2, HRBP, DRH, CEO selon condition), utilisés par tous les modules.

Critères d'acceptation
- Étapes résolues dynamiquement à partir des positions (manager de la personne, HRBP de la position, titulaire du rôle DRH).
- Conditions simples (grade, montant, pays), étapes parallèles ou séquentielles, refus avec commentaire.
- Chaque étape crée un action_item ; la décision finale déclenche l'écriture métier.

Début de code
```ts
export const TEMPLATES = {
  'position.create.ceo': [{ resolve: 'role:hr_director' }, { resolve: 'role:ceo' }],
  'absence.request':     [{ resolve: 'manager' }],
  'job.change':          [{ resolve: 'manager' }, { resolve: 'hrbp', when: { gradeChange: true } }],
} as const;
```

Conseils dev
- Ne pas prendre un moteur BPMN : des circuits déclaratifs en code, versionnés, suffisent pour 95 % des besoins et restent pilotables par l'assistant.
- La résolution d'un valideur se fait à la date de l'étape : si le manager change entre temps, l'action suit.

### VELA-1002 Boîte Actions à faire unifiée
Priorité : P0 · Lot : R1 · Estimation : 5 j · Dépend de : VELA-1001

En tant que manager, je veux voir au même endroit les validations d'absence, les formulaires à remplir, les positions à valider et les tâches d'onboarding.

Critères d'acceptation
- GET /v1/me/actions (table action_item déjà migrée), tri par échéance, action directe depuis la carte (valider, refuser, ouvrir).
- Compteur sur l'accueil et notification.
- À la voix : « Qu'est-ce que j'ai à valider ? » puis « Valide les congés de Hugo ».

Début de code
```sql
select kind, module, title->>:lang as title, due_date, subject_type, subject_id
from vela.action_item where assignee_person_id = :me and status = 'open' order by due_date nulls last;
```

Conseils dev
- Chaque module fournit l'action de validation rapide (endpoint) que la carte et l'assistant appellent.

### VELA-1003 Relances et escalade des validations bloquées
Priorité : P1 · Lot : R1 · Estimation : 3 j · Dépend de : VELA-1002

En tant qu'Admin HRIS, je veux que Vela relance après N jours et escalade au N+1 si une validation reste bloquée.

Critères d'acceptation
- Délai de relance et d'escalade par circuit, option activable (reprise de la veille du 4 déc.).

Début de code
```ts
await boss.schedule('actions.remind', '0 8 * * 1-5');
```

Conseils dev
- Relance groupée (un seul message par personne et par jour).

### VELA-1004 Délégation pendant une absence
Priorité : P2 · Lot : R2 · Estimation : 3 j · Dépend de : VELA-1001, VELA-1703

En tant que manager en congés, je veux déléguer mes validations à un collègue pour la durée de mon absence.

Critères d'acceptation
- Délégation datée, proposée automatiquement par Vela quand un congé long est validé.

Début de code
```sql
create table vela.delegation (tenant_id uuid not null default vela.current_tenant(), from_person uuid, to_person uuid,
  modules text[], valid_from date, valid_to date);
```

Conseils dev
- Tracer qui a validé pour qui dans l'audit.
