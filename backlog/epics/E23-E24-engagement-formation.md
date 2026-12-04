# E23 Engagement, E24 Formation

Lot : R4 Performance et talents.

## E23 Engagement

### VELA-2301 Banque de questions et enquêtes anonymes
Priorité : P0 · Lot : R4 · Estimation : 6 j · Dépend de : VELA-2201

En tant qu'Admin HRIS, je crée une banque de questions (texte libre, choix unique, choix multiple, note) ; avec le droit « lancer une enquête », une DRH, un HRBP ou un manager lance une enquête sur sa population en choisissant parmi ces questions.

Critères d'acceptation
- Enquête anonyme : les réponses ne sont jamais reliées à une personne en base (jeton de participation séparé de la réponse).
- Lancement ponctuel sur des périmètres, ou rattaché à un événement (onboarding, départ).

Début de code
```sql
-- la participation sait QUI a répondu (pour les relances), la réponse ne le sait pas
create table engage.participation (survey_id uuid, person_id uuid, responded boolean default false, primary key (survey_id, person_id));
create table engage.response (id uuid primary key default gen_random_uuid(), tenant_id uuid not null default vela.current_tenant(),
  survey_id uuid not null, segment jsonb not null, answers jsonb not null, submitted_on date not null);
```

Conseils dev
- La réponse ne porte qu'un segment grossier (département, pays) et une date au jour près, jamais d'horodatage précis qui permettrait de recouper.

### VELA-2302 Seuil d'anonymat et résultats
Priorité : P0 · Lot : R4 · Estimation : 3 j · Dépend de : VELA-2301

En tant qu'HRBP, je vois les résultats de mon périmètre seulement à partir de 5 réponses consolidées ; les verbatims sont résumés par Vela sans éléments identifiants.

Critères d'acceptation
- Aucun résultat, filtre ou croisement affiché sous 5 réponses ; enquêtes d'onboarding et de départ cumulées sur le trimestre jusqu'à 5.
- Résumé des verbatims niveau standard, avec suppression des noms et détails identifiants.

Début de code
```sql
select segment->>'department' as dept, count(*), avg((answers->>'q1')::numeric)
from engage.response where survey_id = :s group by 1 having count(*) >= 5;
```

Conseils dev
- Test automatique : toute requête de résultats sans having count(*) >= 5 échoue en revue.

### VELA-2303 Enquêtes liées aux événements
Priorité : P1 · Lot : R4 · Estimation : 3 j · Dépend de : VELA-2301, VELA-2001

En tant que DRH, les enquêtes à 3 mois, de départ et de fin de formation partent automatiquement.

Critères d'acceptation
- Déclencheur sur événement avec décalage en jours, relance unique.

Début de code
```ts
on('employee.hired', (e) => boss.sendAfter('survey.send', { template: 'onboarding-3m', personId: e.data.personId }, {}, addDays(e.effectiveDate, 90)));
```

Conseils dev
- Distinguer enquête (anonyme) et formulaire (nominatif avec circuit) : le bien être reste un formulaire car l'alerte HRBP suppose de savoir qui.

## E24 Formation

### VELA-2401 Catalogue et inscriptions
Priorité : P0 · Lot : R4 · Estimation : 6 j · Dépend de : VELA-1001

En tant que collaborateur, je parcours le catalogue, je m'inscris, mon manager valide si nécessaire ; l'HRBP suit et assigne.

Critères d'acceptation
- Formations e-learning, présentielles et externes, avec coût et durée ; validation manager paramétrable.
- Rôle Admin learning attribuable (à une position).

Début de code
```sql
create table learning.course (id uuid primary key default gen_random_uuid(), tenant_id uuid not null default vela.current_tenant(),
  kind text check (kind in ('elearning','classroom','external')), title jsonb, duration_minutes int, cost numeric, mandatory boolean default false);
create table learning.enrollment (id uuid primary key default gen_random_uuid(), tenant_id uuid not null default vela.current_tenant(),
  course_id uuid, person_id uuid, status text, completed_on date);
```

Conseils dev
- Reprendre src/learning.ts et src/pages/Learning.tsx de la maquette.

### VELA-2402 Sessions présentielles et liste d'attente
Priorité : P1 · Lot : R4 · Estimation : 4 j · Dépend de : VELA-2401

En tant qu'Admin learning, je crée des sessions avec places limitées ; la liste d'attente avance seule à chaque désistement.

Critères d'acceptation
- Convocation avec invitation d'agenda, émargement, attestation.

Début de code
```sql
update learning.enrollment set status = 'confirmed' where id = (select id from learning.enrollment where session_id = :s and status = 'waitlist' order by created_at limit 1);
```

Conseils dev
- Verrou sur la session pour éviter le surbooking (select for update).

### VELA-2403 E-learning SCORM et xAPI
Priorité : P1 · Lot : R4 · Estimation : 8 j · Dépend de : VELA-2401

En tant que collaborateur, je lance un module e-learning directement dans Vela ; ma progression et mon score sont enregistrés.

Critères d'acceptation
- Lecteur SCORM 1.2 et 2004 intégré, enregistrement xAPI ; modules générés par l'IA avec quiz possibles plus tard.

Début de code
```ts
// lecteur : iframe du package + API SCORM exposée sur window.API / window.API_1484_11
window.API_1484_11 = { Initialize: () => 'true', SetValue: (k: string, v: string) => (buffer[k] = v, 'true'),
  Commit: () => (void save(buffer), 'true'), GetValue: (k: string) => buffer[k] ?? '', Terminate: () => 'true' };
```

Conseils dev
- Servir les packages depuis un sous domaine isolé (sécurité du contenu tiers).

### VELA-2404 Formations obligatoires poussées
Priorité : P0 · Lot : R4 · Estimation : 3 j · Dépend de : VELA-2401, VELA-2001

En tant qu'HRBP, je rends une formation obligatoire (sécurité) pour une population ; elle apparaît dans les actions à faire et dans le fil, avec relances et suivi.

Critères d'acceptation
- Assignation par périmètre ou par événement (embauche), échéance, taux de réalisation.

Début de code
```ts
on('employee.hired', (e) => assignMandatory(e.tenantId, e.data.personId, { course: 'SAFETY-101', dueInDays: 30 }));
```

Conseils dev
- Fait partie du fil conducteur de la démo (formation sécurité de Leïla).

### VELA-2405 Enquêtes à chaud et à froid
Priorité : P2 · Lot : R4 · Estimation : 2 j · Dépend de : VELA-2401, VELA-2303

En tant qu'Admin HRIS, je paramètre une enquête à chaud en fin de formation et à froid trois mois après, pour le collaborateur et son manager.

Critères d'acceptation
- Déclenchement sur fin de formation, résultats par formation avec seuil de 5.

Début de code
```ts
on('training.completed', (e) => scheduleSurvey('training-hot', e.data.personId, 0));
```

Conseils dev
- Réutilise entièrement E23.
