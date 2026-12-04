# E27 Reporting et indicateurs, E28 Proactivité IA

Lot : R2 pour les indicateurs de base, R6 pour le reste.

## E27 Reporting et indicateurs

### VELA-2701 Moteur d'indicateurs et catalogue
Priorité : P0 · Lot : R2 · Estimation : 8 j · Dépend de : VELA-0403, VELA-0302

En tant que DRH, je consulte les indicateurs clés (effectif, entrées, sorties, turnover, absentéisme, pyramide des âges) sur mon périmètre, à date, avec le filtre manager N-n.

Critères d'acceptation
- Catalogue d'indicateurs déclarés en données (formule, dimensions, permission, seuil), calcul sur la population de visible_people.
- Filtres organisation, pays, période ; comparaison à date.

Début de code
```ts
// reprise de src/reporting/catalog.ts et engine.ts de la maquette
export const KPIS = [
  { code: 'headcount', formula: 'COUNT(employees)', perm: 'reporting.people', minGroup: 5 },
  { code: 'turnover', formula: 'LEAVERS(12m) / AVG(headcount, 12m)', perm: 'reporting.people', minGroup: 5 },
  { code: 'payroll', formula: 'SUM(base_salary)', perm: 'reporting.compensation', minGroup: 10 },
];
```

Conseils dev
- Calculer sur une table de faits quotidienne (instantané de l'effectif par jour) générée chaque nuit : les indicateurs datés deviennent de simples agrégats.

### VELA-2702 Formules éditables par l'Admin HRIS
Priorité : P1 · Lot : R6 · Estimation : 6 j · Dépend de : VELA-2701

En tant qu'Admin HRIS, je modifie la formule d'un indicateur ou j'en ajoute un, en français ou en anglais, façon tableur, à l'écran ou à la voix.

Critères d'acceptation
- Analyseur de formules (COMPTER/COUNT, SOMME/SUM, SORTIES/LEAVERS...), stockage canonique, affichage dans la langue de l'utilisateur.
- Retour à la formule d'origine, aperçu du résultat avant enregistrement.

Début de code
```ts
// reprise de src/reporting/formula.ts de la maquette (analyseur déjà écrit et testé)
```

Conseils dev
- Une formule ajoutée hérite des seuils de confidentialité : rien sous 5, rien de salarial sous 10.

### VELA-2703 Affichage par rôle et seuils de confidentialité
Priorité : P0 · Lot : R2 · Estimation : 3 j · Dépend de : VELA-2701

En tant qu'Admin HRIS, je choisis quels indicateurs et graphiques chaque rôle voit ; la rémunération n'est jamais cochable pour les managers sans droit rémunération.

Critères d'acceptation
- Matrice rôle x indicateur, règles fixes non contournables.

Début de code
```sql
create table vela.kpi_visibility (tenant_id uuid not null default vela.current_tenant(), role_id uuid, kpi_code text, visible boolean,
  primary key (tenant_id, role_id, kpi_code));
```

Conseils dev
- Contrôle côté API, pas seulement côté écran.

### VELA-2704 Tableau de bord CEO et messages clés
Priorité : P1 · Lot : R6 · Estimation : 4 j · Dépend de : VELA-2701, VELA-1101

En tant que CEO, j'ouvre un tableau de bord qui commence par trois messages clés rédigés par Vela (« le turnover Produit a doublé en 6 mois »), puis les chiffres.

Critères d'acceptation
- Messages générés chaque semaine (niveau standard) à partir des indicateurs, avec le chiffre source cliquable.

Début de code
```ts
const insights = await complete(db, { tier: 'standard', feature: 'reporting.insights', system: INSIGHTS_PROMPT,
  messages: [{ role: 'user', content: JSON.stringify(kpiDeltas) }] }, who);
```

Conseils dev
- Ne donner au modèle que des agrégats au dessus des seuils.

### VELA-2705 Exports Excel et PowerPoint
Priorité : P1 · Lot : R6 · Estimation : 4 j · Dépend de : VELA-2701

En tant que DRH, j'exporte un tableau en Excel ou un graphique en PowerPoint depuis le menu trois points.

Critères d'acceptation
- Export au format de la vue courante (filtres, date), fichiers générés côté serveur.

Début de code
```ts
import ExcelJS from 'exceljs';
const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Headcount'); ws.addRows(rows); await wb.xlsx.write(reply.raw);
```

Conseils dev
- Tracer les exports dans l'audit (qui a exporté quoi).

### VELA-2706 Questions en langage naturel sur les données
Priorité : P1 · Lot : R6 · Estimation : 5 j · Dépend de : VELA-2701, VELA-1102

En tant que HRBP, je demande « Combien de départs dans le Produit cette année, comparé à l'an dernier ? » et Vela répond avec un graphique.

Critères d'acceptation
- L'assistant n'écrit pas de SQL : il appelle le moteur d'indicateurs avec des paramètres (indicateur, filtres, période), donc les droits et seuils s'appliquent.

Début de code
```ts
app.post('/v1/reporting/query', { schema: { operationId: 'queryKpi', body: z.object({ kpi: z.string(), filters: Filters, period: Period }) },
  config: { agent: { tier: 'standard', mutating: false } } }, handler);
```

Conseils dev
- Refuser poliment une question hors catalogue et proposer de créer l'indicateur (VELA-2702).

## E28 Proactivité IA

### VELA-2801 Moteur d'alertes
Priorité : P0 · Lot : R2 · Estimation : 5 j · Dépend de : VELA-1002, VELA-0007

En tant que manager ou RH, Vela me prévient de ce qui va arriver et me propose l'action suivante, prête à valider.

Critères d'acceptation
- Règles déclaratives (condition SQL, destinataire résolu, message, action proposée), exécutées chaque nuit, dédoublonnées.
- L'alerte apparaît dans les actions à faire avec un bouton qui ouvre l'action préremplie.

Début de code
```ts
const Rule = z.object({ code: z.string(), sql: z.string(), recipient: z.enum(['manager','hrbp','hr_director']),
  message: I18n, proposedAction: z.object({ operationId: z.string(), args: z.record(z.string(), z.unknown()) }).optional() });
```

Conseils dev
- Commencer par des règles simples et fiables ; le prédictif viendra après (VELA-2804).

### VELA-2802 Échéances : période d'essai, fin de CDD, visites, entretiens
Priorité : P0 · Lot : R2 · Estimation : 2 j · Dépend de : VELA-2801

En tant que manager, je suis prévenu 15 jours avant la fin de la période d'essai de Leïla, avec le formulaire de fin de période d'essai prêt.

Critères d'acceptation
- Règles livrées par défaut : fin de période d'essai, fin de CDD, entretien de parcours professionnel, retour d'absence longue.

Début de code
```sql
select e.id, e.person_id from vela.employment e where e.probation_end between current_date and current_date + 15;
```

Conseils dev
- La règle de calcul de la période d'essai (durée, renouvellement) dépend du pays et de la convention : en données.

### VELA-2803 Écarts de rémunération et d'égalité
Priorité : P1 · Lot : R5 · Estimation : 3 j · Dépend de : VELA-2801, VELA-2504

En tant que C&B, Vela signale les salaires sous le minimum de bande et les écarts femmes hommes qui se creusent avant la revue.

Critères d'acceptation
- Alertes réservées aux personnes avec le droit rémunération, seuils de confidentialité respectés.

Début de code
```sql
select c.employment_id from vela.compensation_version c join ... where c.amount < r.min_amount and current_date between c.valid_from and c.valid_to - 1;
```

Conseils dev
- Proposer l'action : ajout à la revue de rémunération en cours.

### VELA-2804 Risque de départ
Priorité : P2 · Lot : R6 · Estimation : 6 j · Dépend de : VELA-2801, VELA-2701

En tant qu'HRBP, Vela me signale les personnes clés dont les signaux de départ s'accumulent (pas d'augmentation depuis 2 ans, manager changé 3 fois, feedback négatif) et propose un entretien.

Critères d'acceptation
- Score explicable (facteurs listés), réservé aux RH, jamais montré à la personne ni au manager sans décision RH ; analyse d'impact RGPD réalisée.

Début de code
```sql
select person_id, (no_raise_2y::int + manager_changes_12m / 3 + low_engagement::int) as score from talent_signals where key_people;
```

Conseils dev
- Commencer par des règles explicables plutôt qu'un modèle opaque : c'est plus défendable devant un CSE.

### VELA-2805 Action suivante prête à valider
Priorité : P1 · Lot : R6 · Estimation : 3 j · Dépend de : VELA-2801, VELA-1102

En tant que manager, chaque alerte vient avec l'action préparée (formulaire prérempli, demande de formation, proposition d'augmentation) que je valide en un geste.

Critères d'acceptation
- L'action proposée passe par le même mécanisme dryRun et confirmation que l'assistant.

Début de code
```ts
const preview = await callOp(app, ctx, agentOps.get(rule.proposedAction.operationId)!, rule.proposedAction.args, true);
```

Conseils dev
- Mesurer le taux d'acceptation des actions proposées par règle ; désactiver celles qui sont ignorées.

## E27 suite : benchmark entre entreprises (demande du 4 déc. 2026)

Si le client l'active, chaque indicateur du reporting peut être comparé à des entreprises du même secteur et de la même tranche d'effectif, à condition qu'au moins 5 entreprises contribuent. Migration et tests : starter/db/migrations/0006_benchmark.sql, starter/db/tests/benchmark.sql.

### VELA-2707 Secteur, tranche d'effectif et accord benchmark du client
Priorité : P1 · Lot : R1 · Estimation : 2 j · Dépend de : VELA-0201

En tant qu'équipe Vela, je veux connaître dès la création de chaque client son secteur, sa tranche d'effectif et son accord pour le benchmark, afin que la base de comparaison existe le jour où la fonctionnalité sort.

Critères d'acceptation
- Champs sector, headcount_band, benchmark_opt_in et date d'accord sur le tenant (déjà migrés), renseignés au provisionnement.
- L'accord est une clause du contrat, activable et révocable par l'Admin HRIS dans l'administration ; la révocation retire les contributions du client au calcul suivant.
- Tranche d'effectif recalculée chaque mois à partir de l'effectif réel.

Début de code
```sql
update vela.tenant set sector = 'software', headcount_band = '200-499',
  benchmark_opt_in = true, benchmark_opt_in_at = now() where id = vela.current_tenant();
```

Conseils dev
- Nomenclature de secteurs courte (15 à 20 secteurs) correspondant aux codes NAF, sinon les segments seront trop fins pour atteindre 5 entreprises.

### VELA-2708 Contributions anonymisées et calcul des pairs
Priorité : P1 · Lot : R6 · Estimation : 6 j · Dépend de : VELA-2707, VELA-2701, VELA-0007

En tant que client qui a activé le benchmark, mes indicateurs agrégés alimentent chaque nuit une base de comparaison qui ne contient aucune donnée individuelle ni aucun identifiant de client.

Critères d'acceptation
- Chaque client publie ses propres indicateurs agrégés (sous sa RLS) dans benchmark.contribution ; seuls les indicateurs comparables sont publiés (taux, médianes, ratios, montants par emploi et pays), jamais un effectif brut ou une donnée individuelle.
- Un job avec un rôle de base dédié, qui ne voit que les contributions, calcule les quartiles par secteur, tranche, secteur toutes tailles, et toutes entreprises.
- Une statistique n'est publiée que si au moins 5 entreprises contribuent et qu'aucune ne pèse plus de 50 % (règle de dominance) ; testé.
- Seuls les clients qui contribuent voient les pairs (donnant donnant).

Début de code
```sql
-- starter/db/migrations/0006_benchmark.sql
select benchmark.refresh_peer_stats('2026-11');   -- exécuté par le job, rôle vela_benchmark
-- starter/db/tests/benchmark.sql : 5 SaaS publiés, 4 industriels non publiés, 1 client sans accord exclu
```

Conseils dev
- Aucune requête de l'application ne lit jamais plusieurs tenants : seul le job d'agrégation franchit la frontière, et seulement sur des agrégats.
- Clients en base dédiée ou en environnement SecNumCloud : ils envoient leurs contributions agrégées par un appel signé vers le service de benchmark, la règle reste identique.
- Les montants de salaire sont convertis dans une devise de référence par pays et ne se comparent qu'à pays et emploi type égaux.

### VELA-2709 Comparer ses indicateurs aux pairs, activable par rôle
Priorité : P1 · Lot : R6 · Estimation : 5 j · Dépend de : VELA-2708, VELA-2703

En tant que DRH, CEO, HRBP ou manager, je vois à côté de chaque indicateur la médiane et les quartiles des entreprises comparables, et je choisis le secteur, la tranche d'effectif ou les deux.

Critères d'acceptation
- Bouton Comparer sur chaque indicateur et graphique comparable : valeur du client, médiane, quartiles, nombre d'entreprises.
- Activation dans l'administration (Reporting, Benchmark) : interrupteur global lié à l'accord, puis par rôle ; HRBP, DRH, manager et CEO activés par défaut.
- Si moins de 5 entreprises : message clair « pas assez d'entreprises comparables », jamais de valeur approchée.
- La valeur du client sur un périmètre manager reste soumise aux seuils internes (rien sous 5 personnes).
- À la voix : « Comment se situe notre turnover par rapport aux éditeurs de logiciels de notre taille ? ».

Début de code
```ts
app.get('/v1/reporting/kpis/:code/peers', { schema: { operationId: 'getKpiPeers', tags: ['Reporting'],
  params: z.object({ code: z.string() }),
  querystring: z.object({ period: z.string(), segment: z.enum(['sector','size','sector_and_size','all']) }) },
  config: { agent: { tier: 'fast', mutating: false } }, preHandler: requirePermission('reporting.benchmark') },
  async (req) => withTx(req.ctx, (db) => db.query(
    `select companies, p25, median, p75 from benchmark.peer_stat
     where kpi_code = $1 and period = $2 and sector = $3 and headcount_band = $4`, peerKey(req))));
```

Conseils dev
- La permission reporting.benchmark est ajoutée par défaut aux rôles HRBP, DRH, Manager et CEO, retirable par l'Admin HRIS comme toute permission.

### VELA-2710 Cadre juridique du benchmark
Priorité : P1 · Lot : R6 · Estimation : 2 j · Dépend de : VELA-2708

En tant que dirigeant de Vela, je veux que le benchmark soit conforme au RGPD et au droit de la concurrence, car un échange d'informations salariales entre concurrents peut être sanctionné.

Critères d'acceptation
- Clause contractuelle d'accord, information dans le registre des traitements, analyse validée par un avocat.
- Règles techniques issues de cette analyse appliquées : agrégation, anonymat des entreprises, minimum de participants, données d'une période révolue (pas de prix ou salaires futurs ni en temps réel).

Début de code
```md
docs/trust/benchmark.md : finalité, données publiées, seuils (5 entreprises, dominance 50 %), délai, révocation
```

Conseils dev
- Tâche surtout juridique ; le dev fournit la description exacte des données agrégées et des seuils.
