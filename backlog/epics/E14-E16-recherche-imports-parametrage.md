# E14 Recherche globale, E15 Reprise de données, E16 Paramétrage par dialogue

Lot : R1 Socle RH. Ces trois epics conditionnent la mise en service chez un premier client : trouver, charger ses données, configurer sans intégrateur.

## E14 Recherche globale

### VELA-1401 Rechercher personnes, positions et pages
Priorité : P1 · Lot : R1 · Estimation : 4 j · Dépend de : VELA-0403

En tant qu'utilisateur, je tape trois lettres et je trouve une personne, une position, un département ou un écran, dans mon périmètre.

Critères d'acceptation
- Recherche tolérante aux fautes et aux accents (pg_trgm et unaccent), résultats filtrés par visible_people.
- Raccourci clavier sur PC, champ en haut sur mobile.

Début de code
```sql
create extension if not exists pg_trgm; create extension if not exists unaccent;
create index person_name_trgm on vela.person using gin ((unaccent(given_name || ' ' || family_name)) gin_trgm_ops);
```

Conseils dev
- Pas de moteur de recherche externe avant 50 000 salariés : PostgreSQL suffit et ne duplique pas les données.

## E15 Reprise de données et imports

### VELA-1501 Import Excel ou CSV assisté par Vela
Priorité : P0 · Lot : R1 · Estimation : 8 j · Dépend de : VELA-0801, VELA-0701

En tant que RH d'un nouveau client, je dépose l'export de mon ancien outil ou mon fichier Excel ; Vela reconnaît les colonnes, propose les correspondances, signale les anomalies et crée positions, personnes et contrats.

Critères d'acceptation
- Correspondance de colonnes proposée par le niveau fast, corrigeable, mémorisée pour le prochain import.
- Simulation complète avant écriture : nombre de créations, erreurs ligne par ligne, positions déduites des rattachements manager.
- Import transactionnel par lot, rejouable.

Début de code
```ts
const Mapping = z.record(z.string(), z.enum(['givenName','familyName','workEmail','hireDate','jobTitle','managerEmail',
  'department','grade','baseSalary','legalEntity','ignore']));
// 1. lecture (exceljs) 2. Mapping proposé par l'IA sur les en-têtes + 5 lignes d'exemple 3. validation zod ligne à ligne 4. dryRun
```

Conseils dev
- Ne jamais envoyer le fichier entier au modèle : les en-têtes et un échantillon anonymisé suffisent.
- Déduire les positions du couple (personne, manager) : une position par personne, rattachée à celle du manager.

### VELA-1502 Import de l'historique daté
Priorité : P1 · Lot : R1 · Estimation : 5 j · Dépend de : VELA-1501

En tant que RH, je veux reprendre l'historique (postes et salaires des 3 dernières années) pour que les proratas et la frise soient justes dès le départ.

Critères d'acceptation
- Fichier une ligne par changement, avec date d'effet ; versions créées dans l'ordre, contrôle d'absence de trous.

Début de code
```ts
rows.sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate));
for (const r of rows) await applyEffectiveChange(db, 'compensation_version', { column: 'employment_id', value: r.emp }, r.effectiveDate, r.patch);
```

Conseils dev
- Marquer les événements importés avec source = 'import' pour les distinguer dans l'audit.

### VELA-1503 Contrôle de qualité de la donnée
Priorité : P1 · Lot : R1 · Estimation : 4 j · Dépend de : VELA-1501

En tant qu'Admin HRIS, je veux un tableau des anomalies (salaire hors bande, position sans grade, manager de soi même, e-mail en double) avec la correction proposée par Vela.

Critères d'acceptation
- Règles en SQL, exécutées chaque nuit et après chaque import, chaque anomalie liée à l'objet et à une action de correction.

Début de code
```sql
select p.position_id from vela.positions_at(current_date) p where p.grade_id is null;
select c.employment_id from vela.compensation_version c join ... where c.amount < r.min_amount; -- hors bande
```

Conseils dev
- Les anomalies alimentent aussi la proactivité (E28).

## E16 Paramétrage par dialogue et politiques RH

### VELA-1601 Modèles par pays préremplis
Priorité : P0 · Lot : R1 · Estimation : 4 j · Dépend de : VELA-0601

En tant que nouveau client, je veux que tout soit prérempli selon mon pays (France, Royaume-Uni) : types d'absence, jours fériés, sous raisons d'événements, rôles, circuits.

Critères d'acceptation
- Modèles versionnés dans le dépôt (YAML), chargés à la création d'une entité juridique, modifiables ensuite.

Début de code
```yaml
# templates/countries/FR.yaml
absenceTypes:
  - { code: CP, label: { en: Paid leave, fr: Congés payés }, unit: day, accrual: { perMonth: 2.08 }, approval: manager }
  - { code: RTT, label: { en: RTT, fr: RTT }, unit: day, approval: manager }
  - { code: SICK, label: { en: Sick leave, fr: Arrêt maladie }, attachment: required, visibleTo: hr }
telework: { maxDaysPerWeek: 3 }
```

Conseils dev
- Faire relire les modèles par un juriste social pour chaque pays avant le premier client.

### VELA-1602 Paramétrage conversationnel avec aperçu d'impact
Priorité : P1 · Lot : R1 · Estimation : 6 j · Dépend de : VELA-1102, VELA-1601

En tant qu'Admin HRIS, je dis « Le télétravail passe à 2 jours au Royaume-Uni », Vela montre qui est concerné et les demandes futures qui dépassent, puis applique après confirmation.

Critères d'acceptation
- Chaque paramètre a une route API avec dryRun qui calcule l'impact ; les écrans de paramétrage classiques restent disponibles.

Début de code
```ts
app.patch('/v1/settings/telework/:country', { schema: { operationId: 'setTeleworkCap', querystring: DryRun,
  body: z.object({ maxDaysPerWeek: z.number().int().min(0).max(5) }) }, config: { agent: { tier: 'deep', mutating: true } } }, handler);
```

Conseils dev
- Un paramètre sans dryRun et sans impact calculé ne doit pas être exposé à l'assistant.

### VELA-1603 Documents de politiques RH
Priorité : P1 · Lot : R1 · Estimation : 3 j · Dépend de : VELA-0601

En tant qu'Admin HRIS, je dépose les politiques (congés, télétravail, avantages) par pays ; Vela s'en sert pour répondre et pour proposer le paramétrage correspondant.

Critères d'acceptation
- Versionnement des documents, pays et entités ciblés, indexation pour VELA-1106.
- Vela signale les écarts entre le document et le paramétrage (« la politique dit 2 jours, l'outil est réglé sur 3 »).

Début de code
```ts
on('policy_document.uploaded', (e) => boss.send('policy.index', { documentId: e.entityId }));
```

Conseils dev
- La détection d'écart est un appel standard avec sortie structurée, déclenché à l'envoi du document.

### VELA-1604 Image par entité
Priorité : P2 · Lot : R2 · Estimation : 2 j · Dépend de : VELA-0102

En tant que client multi entités, je veux un logo, une palette et une image d'accueil par entité.

Critères d'acceptation
- Jetons de couleur par entité appliqués au chargement, contrastes vérifiés.

Début de code
```ts
document.documentElement.style.setProperty('--brand', entity.theme.primary);
```

Conseils dev
- Refuser une palette qui ne passe pas le contraste AA.
