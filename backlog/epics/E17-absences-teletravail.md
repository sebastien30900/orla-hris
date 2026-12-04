# E17 Absences et télétravail

Lot : R2. Premier module métier après le socle, c'est celui que tout le monde utilise chaque mois. Il doit être irréprochable sur les règles françaises et britanniques et faisable entièrement à la voix.

### VELA-1701 Types d'absence par pays
Priorité : P0 · Lot : R2 · Estimation : 4 j · Dépend de : VELA-1601

En tant qu'Admin HRIS, je veux des types d'absence par pays (congés payés, RTT, maladie, enfant malade, événements familiaux, holiday UK), avec unité, compteur ou non, validation ou simple information, pièce jointe et visibilité.

Critères d'acceptation
- Types chargés depuis le modèle pays, modifiables, traduits.
- Règles par type : demi journées, délai de prévenance, validation (manager, aucune), justificatif (aucun, facultatif, obligatoire), visibilité restreinte aux RH (arrêt maladie).

Début de code
```sql
create table absence.absence_type (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null default vela.current_tenant(),
  country_code char(2) not null, code text not null, label jsonb not null,
  unit text not null check (unit in ('day','half_day','hour')), has_balance boolean not null,
  approval text not null check (approval in ('manager','none')),
  attachment text not null default 'none' check (attachment in ('none','optional','required')),
  visible_to text not null default 'team' check (visible_to in ('team','manager','hr')),
  unique (tenant_id, country_code, code));
```

Conseils dev
- Un schéma PostgreSQL par module (absence, recruiting...) avec la même RLS ; vela.secure_tables() à généraliser aux schémas.

### VELA-1702 Compteurs et acquisitions
Priorité : P0 · Lot : R2 · Estimation : 10 j · Dépend de : VELA-1701, VELA-0905

En tant que collaborateur, je veux des soldes justes : congés payés acquis chaque mois en France (2,08 jours, période de référence juin à mai ou année civile), RTT selon l'accord, holiday au prorata au Royaume-Uni, avec report et expiration.

Critères d'acceptation
- Compteurs calculés par un journal de mouvements (acquisition, prise, ajustement, report, expiration), jamais par un solde stocké seul.
- Proratisation à l'entrée, à la sortie et selon le temps de travail (fte daté).
- Solde projeté à une date future (« combien aurai je en août ? »).
- Jeux de tests sur 20 cas types validés par un expert paie.

Début de code
```sql
create table absence.balance_movement (
  id bigint generated always as identity primary key, tenant_id uuid not null default vela.current_tenant(),
  employment_id uuid not null, absence_type_id uuid not null, period text not null,  -- ex. CP-2026
  kind text not null check (kind in ('accrual','taken','adjustment','carry_over','expiry')),
  amount numeric(6,2) not null, effective_date date not null, source_id uuid);
create view absence.balance as
  select employment_id, absence_type_id, period, sum(amount) as balance from absence.balance_movement group by 1,2,3;
```

Conseils dev
- C'est l'item le plus risqué du lot : commencer par lui, le faire valider par un gestionnaire de paie, et garder les règles en données (modèle pays) plutôt qu'en code.
- Calcul d'acquisition par job mensuel idempotent (une acquisition par période et contrat).

### VELA-1703 Demander, valider, annuler
Priorité : P0 · Lot : R2 · Estimation : 6 j · Dépend de : VELA-1702, VELA-1001

En tant que collaborateur, je pose une absence en trois gestes ou une phrase ; mon manager valide depuis ses actions à faire ; je peux annuler.

Critères d'acceptation
- Décompte en jours ouvrés ou ouvrables selon le pays, en tenant compte des jours fériés et du calendrier de travail.
- Contrôle du solde, du chevauchement et du délai de prévenance ; motif de refus obligatoire.
- Les types déclaratifs (télétravail, enfant malade) informent le manager sans validation.
- Événements absence.requested, absence.approved, absence.cancelled.

Début de code
```ts
app.post('/v1/absences', { schema: { operationId: 'requestAbsence', tags: ['Absences'], querystring: DryRun,
  body: z.object({ typeCode: z.string(), start: IsoDate, end: IsoDate, startHalf: z.enum(['am','pm']).optional(),
                   endHalf: z.enum(['am','pm']).optional(), comment: z.string().optional() }) },
  config: { agent: { tier: 'fast', mutating: true } }, preHandler: requirePermission('absences.self') },
  async (req) => { const days = await countWorkingDays(req.ctx, req.body); /* dryRun : { days, balanceAfter } */ });
```

Conseils dev
- Le dryRun renvoie le nombre de jours décomptés et le solde après : c'est la carte de confirmation à la voix (« 3 jours, il vous en restera 12 »).

### VELA-1704 Jours fériés et calendriers de travail
Priorité : P0 · Lot : R2 · Estimation : 3 j · Dépend de : VELA-0601

En tant qu'Admin HRIS, je veux les jours fériés par pays et région (Alsace-Moselle, Écosse) et des calendriers de travail (temps partiel, jours non travaillés).

Critères d'acceptation
- Jours fériés générés pour les années à venir à partir des règles (Pâques et dates mobiles comprises), modifiables.
- Calendrier de travail rattaché au contrat, daté.

Début de code
```ts
// date de Pâques (algorithme de Meeus), base des fériés mobiles
export function easter(y: number) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4,
  f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4),
  k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return new Date(Date.UTC(y, Math.floor(n / 31) - 1, (n % 31) + 1)); }
```

Conseils dev
- Tester les ponts et les fériés tombant un week end au Royaume-Uni (substitute day).

### VELA-1705 Calendrier d'équipe et planning
Priorité : P0 · Lot : R2 · Estimation : 5 j · Dépend de : VELA-1703, VELA-0403

En tant que manager, je vois qui est absent ou en télétravail dans mon équipe, sur une semaine ou un mois, et Vela me signale les chevauchements critiques.

Critères d'acceptation
- Vue semaine sur mobile, mois sur PC ; le motif n'est visible que si les droits le permettent (maladie affichée « absent » seulement).
- Filtre directs ou toute la ligne.

Début de code
```sql
select a.person_id, a.start_date, a.end_date, case when t.visible_to = 'hr' and not :is_hr then 'ABSENT' else t.code end
from absence.absence a join absence.absence_type t on t.id = a.type_id
where a.person_id in (select person_id from vela.visible_people(:me, 'absences.read', :from)) and daterange(a.start_date, a.end_date, '[]') && daterange(:from, :to, '[]');
```

Conseils dev
- Reprendre le calendrier d'équipe de la maquette (src/pages/Absences.tsx).

### VELA-1706 Télétravail déclaratif et plafond
Priorité : P1 · Lot : R2 · Estimation : 3 j · Dépend de : VELA-1703

En tant que collaborateur, je déclare mes jours de télétravail ; Vela vérifie le plafond hebdomadaire de mon pays (3 par défaut, réglé par l'Admin HRIS).

Critères d'acceptation
- Contrôle du plafond en formulaire et à la voix, message clair en cas de dépassement.

Début de code
```sql
select count(*) from absence.absence a join absence.absence_type t on t.id = a.type_id
where t.code = 'TELEWORK' and a.person_id = :me and date_trunc('week', a.start_date) = date_trunc('week', :day::date);
```

Conseils dev
- Le plafond est un paramètre pays exposé à l'assistant via VELA-1602.

### VELA-1707 Pièces jointes et arrêt maladie
Priorité : P1 · Lot : R2 · Estimation : 3 j · Dépend de : VELA-1703, VELA-0805

En tant que collaborateur, je joins un justificatif ; l'arrêt maladie en France est obligatoire et visible des RH seulement.

Critères d'acceptation
- Réglage par type (aucune, facultative, obligatoire), fichier stocké dans le dossier avec la catégorie santé.

Début de code
```ts
if (type.attachment === 'required' && !req.body.attachmentId) throw new Problem(422, 'attachment-required', 'Justificatif obligatoire');
```

Conseils dev
- Catégorie santé : durée de conservation et droits les plus stricts.

### VELA-1708 Absences à la voix
Priorité : P0 · Lot : R2 · Estimation : 3 j · Dépend de : VELA-1703, VELA-1201

En tant que collaborateur, je dis « Pose moi vendredi et lundi prochains » ; Vela interprète les dates relatives, me montre le décompte et le solde restant, puis envoie après mon oui.

Critères d'acceptation
- Dates relatives résolues dans le fuseau du site de la personne ; ambiguïtés reformulées en question.
- Cas couverts par la suite d'évaluation en anglais et français.

Début de code
```ts
// niveau fast : extraction structurée, puis appel requestAbsence en dryRun
const Ask = z.object({ typeCode: z.string(), start: IsoDate, end: IsoDate, startHalf: z.enum(['am','pm']).optional() });
```

Conseils dev
- Passer la date du jour et le calendrier des 3 prochains mois dans le contexte pour fiabiliser « vendredi prochain ».
