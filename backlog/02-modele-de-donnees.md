# Modèle de données

Vela est d'abord un référentiel. Si le modèle est juste, tout le reste (organigramme, droits, paie, reporting, IA) devient simple. Les migrations correspondantes sont dans starter/db/migrations et sont testées (starter/db/tests/core.sql).

## Règles communes à toutes les tables

1. Chaque table métier porte tenant_id. La Row Level Security de PostgreSQL filtre automatiquement sur le client courant, posé par l'API en début de transaction. Un oubli de filtre dans le code ne peut pas exposer les données d'un autre client.
2. Les objets RH ont une identité stable (position, person, employment, org_unit) et des tables de versions datées (*_version) avec valid_from inclus et valid_to exclu ('infinity' pour la version en cours). Une contrainte d'exclusion interdit deux versions qui se chevauchent.
3. Toute écriture est journalisée dans audit_log avec l'acteur (utilisateur, client API ou assistant agissant pour un utilisateur) et la conversation IA éventuelle.
4. Toute écriture métier émet un événement dans outbox_event, dans la même transaction.
5. Les libellés visibles sont traduits (jsonb {"en": ..., "fr": ...}). Les codes (POS-0421, G10, ORF-FR) sont stables et servent aux échanges avec la paie.
6. Les données sensibles (IBAN, numéro de sécurité sociale) sont chiffrées par l'application avec une clé gérée par KMS ; la base ne voit que du chiffré et les 4 derniers caractères.

## Objets principaux

| Objet | Rôle | Daté |
|---|---|---|
| tenant | Un client (Orféo). Paramètres globaux, région de données, secteur, tranche d'effectif, accord benchmark. | non |
| legal_entity | Entité juridique et pays (Orféo SAS en France, Orfeo Ltd au Royaume-Uni). Porte la devise. | non |
| location, cost_center | Sites et centres de coûts. | non |
| org_unit / org_unit_version | Arbre division, département, équipe. Une fusion Marketing et Branding est une nouvelle version. | oui |
| job_family, job_profile, grade | Architecture des emplois. Le niveau du grade déclenche la validation CEO. | non |
| pay_range | Bandes de salaire par grade et pays. | oui |
| position / position_version | Un siège. Porte le département, le grade, la position parente (ligne hiérarchique), le HRBP (par sa position), les drapeaux Leadership et À recruter. | oui |
| person | L'individu, unique dans le temps, même s'il part et revient dans un autre pays. | non |
| person_personal_version | Adresse, situation familiale. Un déménagement est une version. | oui |
| person_sensitive | IBAN, numéro national, chiffrés. Un changement de banque est une version. | oui |
| employment | Un contrat avec une entité juridique. Une réembauche au Royaume-Uni crée un nouvel employment pour la même personne. | bornes |
| assignment_version | Qui occupe quelle position, quand, à quel temps de travail. | oui |
| compensation_version | Rémunération composant par composant (base, variable cible, primes). | oui |
| hr_event | La raison d'un changement : embauche, mobilité, promotion, départ, avec sous-raison paramétrable et statut de validation. | date d'effet |
| talent_flag | High potential, key people, risque de départ. Réservé aux RH. | oui |
| role, role_permission, role_grant, grant_scope, access_exception | Sécurité, voir plus bas. | oui |
| action_item | Tout ce qui attend quelqu'un : validations, formulaires, tâches. | non |
| ai_usage, ai_budget | Consommation IA par client. | non |
| outbox_event, webhook_subscription, webhook_delivery, api_client, idempotency_key | Plateforme d'intégration. | non |

## Les quatre requêtes qui prouvent le modèle

Elles existent sous forme de fonctions SQL testées.

- vela.org_chart(date) : l'organigramme à une date, avec postes vacants, postes à recruter et arrivées futures (Leïla visible sur son siège avant son premier jour).
- vela.manager_of(contrat, date) : le manager se déduit de la position parente ; si elle est vacante on remonte d'un cran.
- vela.prorata(contrat, composant, du, au) : un bonus calculé sur deux salaires successifs dans l'année.
- vela.visible_people(utilisateur, permission, date) : qui l'utilisateur peut voir pour une permission donnée. L'API, le reporting et l'assistant passent tous par elle.

## Sécurité : trois couches

1. Rôle : un ensemble de permissions nommé librement (« HRBP », « Responsable formation »). Permissions au format module.action.sous_ensemble, par exemple people.read, people.personal.read, compensation.read, positions.write, absences.approve. Une permission courte couvre ses sous-ensembles (people couvre people.read).
2. Attribution et périmètre : un rôle est attribué à une position (cas normal) ou, par exception, à une personne. Le périmètre est porté par l'attribution : hiérarchie de la position du titulaire (par défaut), hiérarchie d'une autre position (HRBP rattachée à la ligne d'un directeur), unités d'organisation, entités juridiques, ou tout. Profondeur maximale possible, ce qui donne le filtre manager N-n des rapports. Quand Inès quitte sa position d'HRBP, son remplaçant hérite de tout.
3. Exceptions par personne et par module : ajout ou retrait, sur une personne cible ou sur tout le périmètre, datées et motivées.

Règles fixes en plus de la configuration : la rémunération n'est jamais visible par un manager sans permission explicite, aucun indicateur n'est affiché sous 5 personnes, rien de salarial sous 10.

## Benchmark entre clients

benchmark.contribution reçoit les indicateurs agrégés de chaque client qui a donné son accord (sous sa propre RLS). benchmark.peer_stat contient les quartiles par secteur et tranche d'effectif, sans identifiant de client, publiés seulement à partir de 5 entreprises. Seul le job d'agrégation, avec un rôle dédié, lit les contributions de plusieurs clients. Testé dans starter/db/tests/benchmark.sql.

## Multi pays

Le pays est porté par l'entité juridique du contrat et par le site. Les règles locales (types d'absence, jours fériés, plafond de télétravail, entretien de parcours professionnel en France, gender pay gap au Royaume-Uni) sont des paramètres par pays, préremplis par des modèles. Ajouter un pays revient à ajouter une entité juridique et charger le modèle de règles de ce pays.

## Champs personnalisés

Chaque objet principal accepte des champs personnalisés déclarés par le client (type, libellés, visibilité par permission), stockés en jsonb dans la version datée et validés par un schéma généré. Ils apparaissent automatiquement dans l'API, les exports et le reporting.
