# E09 Événements RH et historique daté

Lot : R1 Socle RH. Objectif : chaque changement a une raison, une date d'effet et un statut, de l'embauche à la réembauche dans un autre pays.

### VELA-0901 Catalogue d'événements et sous raisons
Priorité : P0 · Lot : R1 · Estimation : 3 j · Dépend de : VELA-0302

En tant qu'Admin HRIS, je veux des types d'événements standards (embauche, mobilité, promotion, changement de salaire, départ, réembauche) avec des sous raisons paramétrables, préremplies par pays.

Critères d'acceptation
- Types fixes dans hr_event.type, sous raisons par client (ex. HIRE/NEW_POSITION, HIRE/REPLACEMENT, TERMINATION/RESIGNATION).
- Codes de paie associables à chaque sous raison.

Début de code
```sql
create table vela.event_reason (tenant_id uuid not null default vela.current_tenant(), type text not null,
  code text not null, label jsonb not null, payroll_code text, country_code char(2), primary key (tenant_id, type, code));
```

Conseils dev
- Charger les sous raisons du modèle pays au provisionnement.

### VELA-0902 Mobilité et promotion datées
Priorité : P0 · Lot : R1 · Estimation : 5 j · Dépend de : VELA-0901, VELA-0303

En tant que manager ou RH, je veux enregistrer une mobilité ou une promotion à une date d'effet, avec validation si besoin, et voir le salaire évoluer au même moment.

Critères d'acceptation
- POST /v1/employments/{id}/job-changes (amorcé) étendu : changement de rémunération optionnel dans le même événement.
- Statut pending_approval tant que le circuit n'est pas terminé ; écriture des versions à l'approbation.

Début de code
```ts
// starter/apps/api/src/modules/people/routes.ts : changeJob
// à étendre : body.compensation?: { component: 'BASE', amount: number }
if (needsApproval) return startWorkflow(db, { template: 'job.change', subject: { type: 'hr_event', id: ev.id } });
```

Conseils dev
- Une promotion qui change de position et de salaire doit produire deux versions liées au même event_id.

### VELA-0903 Départ et réembauche, y compris dans un autre pays
Priorité : P0 · Lot : R1 · Estimation : 6 j · Dépend de : VELA-0902

En tant que RH, je veux enregistrer un départ (date, motif, éligibilité à la réembauche), libérer la position, puis réembaucher la même personne au Royaume-Uni sans perdre son historique français.

Critères d'acceptation
- Départ : employment.end_date, fin d'affectation, position libérée (vacante ou à recruter selon le choix), événement employee.terminated.
- Réembauche : nouvel employment sur une autre entité juridique pour la même person, événement employee.rehired ; ancienneté d'origine conservée en information.

Début de code
```sql
update vela.employment set end_date = :last_day, end_reason = 'RESIGNATION', rehire_eligible = true where id = :emp;
update vela.assignment_version set valid_to = :last_day::date + 1 where employment_id = :emp and valid_to = 'infinity';
-- réembauche UK : insert into vela.employment(person_id, legal_entity_id, ...) values (:person, :orfeo_ltd, ...)
```

Conseils dev
- Le dernier jour travaillé est inclus : valid_to = dernier jour + 1, à tester sur les proratas.

### VELA-0904 Changements planifiés et conflits futurs
Priorité : P1 · Lot : R1 · Estimation : 4 j · Dépend de : VELA-0303

En tant que RH, je veux voir et gérer les changements déjà planifiés quand j'en saisis un nouveau.

Critères d'acceptation
- Liste des changements futurs par personne et position, annulation d'un changement futur.
- Le 409 future-versions propose de réappliquer ou d'annuler, en interface et via l'assistant.

Début de code
```sql
select * from vela.hr_event where effective_date > current_date and status in ('approved','pending_approval') order by effective_date;
```

Conseils dev
- Annuler un événement futur doit restaurer les versions précédentes : garder l'event_id sur chaque version le rend possible.

### VELA-0905 Prorata et calculs datés
Priorité : P1 · Lot : R1 · Estimation : 3 j · Dépend de : VELA-0302

En tant que C&B, je veux un calcul fiable d'un montant sur une période qui couvre plusieurs salaires ou temps de travail.

Critères d'acceptation
- vela.prorata (déjà testé) étendu au temps de travail (fte) et aux absences non rémunérées.
- Exposé par l'API pour la paie et les bonus.

Début de code
```sql
-- starter/db/tests/core.sql, cas 3
select vela.prorata(:emp, 'BASE', '2026-01-01', '2026-12-31'); -- 48 000 x 90/365 + 52 000 x 275/365
```

Conseils dev
- Règle de jours (calendaires, ouvrés, 30/360) paramétrable par pays et par usage.
