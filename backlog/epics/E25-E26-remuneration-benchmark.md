# E25 Rémunération, E26 Benchmark de rémunération

Lot : R5. Les revues de rémunération deviennent un exercice guidé et contrôlé ; le benchmark alimenté par les entretiens et la veille est la fonctionnalité différenciante à mettre en avant.

## E25 Rémunération

### VELA-2501 Revue de rémunération : budget et grille de mérite
Priorité : P0 · Lot : R5 · Estimation : 10 j · Dépend de : VELA-0603, VELA-2202

En tant que C&B, je lance la revue annuelle (à la voix ou par écran) avec un budget en pourcentage par périmètre et une grille de mérite (note de performance et position dans la bande) ; chaque manager propose dans son enveloppe.

Critères d'acceptation
- Feuille de revue par manager : salaire actuel, compa ratio, note, proposition suggérée par la grille, enveloppe restante en direct.
- Drapeaux Leadership et High potential visibles des RH ; règles de confidentialité respectées (aucune rémunération hors périmètre).
- Simulation globale avant lancement : coût total, écart F/H projeté.

Début de code
```sql
select e.id, c.amount as base, c.amount / r.mid_amount as compa_ratio, rv.rating,
       m.increase_pct as suggested_pct
from vela.employment e
join vela.compensation_version c on c.employment_id = e.id and c.component = 'BASE' and :at between c.valid_from and c.valid_to - 1
join vela.pay_range r on ... -- bande du grade et du pays à date
left join perf.review rv on rv.person_id = e.person_id and rv.campaign_id = :perf_campaign
left join comp.merit_matrix m on m.rating = rv.rating and c.amount / r.mid_amount between m.cr_min and m.cr_max;
```

Conseils dev
- La revue écrit des propositions, jamais directement des compensation_version : l'écriture se fait à la validation finale, à la date d'effet choisie.

### VELA-2502 Validation et lettres d'augmentation
Priorité : P0 · Lot : R5 · Estimation : 5 j · Dépend de : VELA-2501, VELA-1001

En tant que DRH, je valide les propositions par périmètre (N+1, HRBP, DRH, CEO au dessus d'un seuil), puis Vela génère les lettres et crée les nouvelles versions de salaire à la date d'effet.

Critères d'acceptation
- Circuit par périmètre, verrouillage après validation, lettres générées depuis un modèle, événements employee.compensation_changed pour la paie.

Début de code
```ts
for (const p of approved) await applyEffectiveChange(db, 'compensation_version',
  { column: 'employment_id', value: p.employmentId, component: 'BASE' }, p.effectiveDate, { amount: p.newBase, event_id: p.eventId });
```

Conseils dev
- compensation_version a une ligne de temps par composant : passer component dans la clé (déjà prévu dans applyEffectiveChange).

### VELA-2503 Bonus au prorata
Priorité : P0 · Lot : R5 · Estimation : 4 j · Dépend de : VELA-0905, VELA-2501

En tant que C&B, je calcule les bonus annuels au prorata des salaires successifs, du temps de travail et des absences, avec le détail du calcul pour chaque personne.

Critères d'acceptation
- Formule : base proratisée (vela.prorata) x cible x atteinte ; détail affiché et exportable.
- Exemple de la démo : bonus calculé sur deux salaires dans l'année.

Début de code
```sql
select vela.prorata(:emp, 'BASE', '2026-01-01', '2026-12-31') * :target_pct * :achievement as bonus;
```

Conseils dev
- Garder la formule paramétrable par client mais en données, avec la même syntaxe que les formules du reporting (VELA-2702).

### VELA-2504 Égalité femmes hommes : index France et gender pay gap UK
Priorité : P1 · Lot : R5 · Estimation : 5 j · Dépend de : VELA-2501

En tant que DRH, Vela calcule l'index égalité professionnelle (France) et le gender pay gap (Royaume-Uni) selon les méthodes officielles, et prépare la mise en conformité avec la directive européenne sur la transparence salariale.

Critères d'acceptation
- Calculs officiels documentés et testés, écarts par grade, alerte avant la revue si un écart se creuse.

Début de code
```sql
-- écart moyen F/H à grade égal, avec seuil de confidentialité
select grade_id, (avg(base) filter (where gender = 'M') - avg(base) filter (where gender = 'F')) / avg(base) filter (where gender = 'M') as gap
from comp_snapshot group by grade_id having count(*) >= 10;
```

Conseils dev
- Vérifier la date de transposition de la directive (UE) 2023/970 en droit français au moment du développement : elle change les obligations de reporting.

## E26 Benchmark de rémunération

### VELA-2601 Collecte de la rémunération des candidats
Priorité : P1 · Lot : R5 · Estimation : 3 j · Dépend de : VELA-1905

En tant que recruteur, je saisis la rémunération actuelle et souhaitée du candidat pendant l'entretien (ou Vela l'extrait de ma fiche dictée), avec son consentement.

Critères d'acceptation
- Données rattachées à l'emploi type, au grade estimé, au pays et à la ville ; anonymisées à l'agrégation.

Début de code
```sql
create table bench.observation (id uuid primary key default gen_random_uuid(), tenant_id uuid not null default vela.current_tenant(),
  source text check (source in ('interview','job_posting')), job_family_id uuid, grade_id uuid, country_code char(2), city text,
  base_amount numeric, currency char(3), observed_on date);
```

Conseils dev
- Une observation d'entretien ne doit jamais être relisible individuellement hors recrutement.

### VELA-2602 Veille IA des salaires publiés
Priorité : P1 · Lot : R5 · Estimation : 6 j · Dépend de : VELA-2601, VELA-1101

En tant que C&B, Vela relève chaque semaine les fourchettes publiées dans les offres d'emploi du marché pour mes emplois types, et les classe par emploi et niveau.

Critères d'acceptation
- Sources autorisées (API ou flux de partenaires, données publiques respectant les conditions d'utilisation), classement niveau fast en lot, déduplication.

Début de code
```ts
// traitement par lots, moitié prix : classification des offres collectées dans la semaine
const batch = postings.map((p) => ({ custom_id: p.id, params: classifyParams(p) }));
```

Conseils dev
- La légalité de la collecte doit être validée source par source ; préférer des partenaires de données.

### VELA-2603 Positionnement par emploi et grade
Priorité : P1 · Lot : R5 · Estimation : 4 j · Dépend de : VELA-2602, VELA-0603

En tant que C&B, je vois pour chaque emploi et grade où se situent nos salaires par rapport au marché (médiane, quartiles), et Vela propose des ajustements de bandes.

Critères d'acceptation
- Graphique par emploi type, nombre d'observations affiché, rien sous 5 observations.

Début de code
```sql
select job_family_id, grade_id, percentile_cont(array[0.25, 0.5, 0.75]) within group (order by base_amount) as quartiles, count(*)
from bench.observation where observed_on > current_date - 365 group by 1, 2 having count(*) >= 5;
```

Conseils dev
- Reprendre src/pages/Benchmark.tsx de la maquette.
