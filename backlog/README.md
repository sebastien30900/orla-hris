# Backlog de développement de Vela

Ce dossier est le point d'entrée pour l'équipe qui construira le vrai Vela, à partir de la maquette jouable. Il contient la vision technique, le modèle de données, le backlog priorisé et estimé, et un code d'amorçage déjà testé.

## Par où commencer

| Fichier | Pour qui | Contenu |
|---|---|---|
| 01-architecture-et-stack.md | CTO, lead dev, DSI | Les choix techniques et leurs raisons (ADR) |
| 02-modele-de-donnees.md | Toute l'équipe | Le référentiel RH : versions datées, positions, sécurité |
| 03-api-et-integrations.md | Devs, intégrateurs | Conventions d'API, événements, webhooks, intégrations |
| 04-ia-et-voix.md | Devs, produit | Assistant, routage des modèles, coûts IA, voix, RGPD |
| 05-priorisation.md | Produit, équipe | Tout le backlog dans l'ordre, estimé, par lot (généré) |
| 06-equipe-budget-hebergement.md | Fondateur, investisseurs | Scénarios d'équipe, calendrier, coût d'hébergement |
| 08-voix-acteurs-et-architecture.md | Devs, produit | Comparatif des fournisseurs voix, architecture, coûts |
| 07-livraison-continue.md | Toute l'équipe, DSI | Une seule version, fonctionnalités activables, environnements, déploiements sans coupure |
| epics/ | Devs | 31 epics, 171 stories : critères, début de code, conseils |
| starter/ | Devs | Migrations SQL, seed Orféo, API Fastify, tests |
| issues/ | Produit | Export CSV et script d'import en issues GitHub |

## Lire une story

Chaque story suit le même format :

```
### VELA-0701 Créer et dupliquer une position
Priorité : P0 · Lot : R1 · Estimation : 5 j · Dépend de : VELA-0603, VELA-0303
En tant que ..., je veux ..., afin de ...
Critères d'acceptation
Début de code
Conseils dev
```

- Identifiant : VELA-EESS, EE est le numéro d'epic.
- Lot : R0 fondations, R1 socle RH et assistant, R2 absences et paie, R3 recrutement et onboarding, R4 performance et talents, R5 rémunération, R6 pilotage, R7 grands comptes. Chaque lot livre des modules entiers utilisables.
- Priorité dans le lot : P0 indispensable, P1 attendu, P2 peut glisser, P3 plus tard.
- Estimation : jours d'un développeur confirmé, tests et revue compris.

## Faire évoluer le backlog

Les fichiers epics/*.md sont la seule source. Après toute modification :

```bash
python3 tools/build_backlog.py   # régénère 05-priorisation.md et issues/, vérifie les dépendances
```

Le script refuse une dépendance inconnue ou circulaire et signale une story qui dépend d'un lot plus tardif.

## Démarrer le code

```bash
cd starter
docker compose up -d db
PGHOST=localhost PGUSER=postgres PGPASSWORD=postgres ./db/run-tests.sh
cd apps/api && npm ci
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/vela_test npm test
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/vela_test npm run dev   # puis http://localhost:3000/docs
```

Le code d'amorçage prouve les points les plus risqués avant d'écrire le reste : organigramme à date avec arrivées futures et postes à recruter, manager déduit de la position, prorata sur deux salaires, benchmark entre clients à partir de 5 entreprises, périmètre d'un HRBP rattaché à une position, isolation des clients, réorganisation datée avec simulation, événements et webhooks signés, contrat OpenAPI, outils de l'assistant générés depuis l'API, passerelle IA à trois niveaux avec mesure des coûts.

## Partager avec les développeurs

Le plus simple et le plus professionnel :

1. Ce dossier vit dans le dépôt Git privé du produit. Inviter chaque développeur sur le dépôt (Settings, Collaborators) suffit pour qu'il ait tout : documents, code, historique.
2. Les stories deviennent des issues GitHub avec labels (epic, lot, priorité, estimation) et un jalon par lot :
   ```bash
   ./issues/import-github.sh sebastien30900/vela-hris            # simulation
   ./issues/import-github.sh sebastien30900/vela-hris --apply    # création
   ```
3. Un GitHub Project (gratuit) en vue tableau, colonnes À faire, En cours, En revue, Terminé, regroupé par jalon : dans l'onglet Projects du dépôt, New project, Board, puis ajouter les issues avec le filtre `is:issue label:lot:R0`.
4. Pour un prestataire ou une agence sans accès GitHub, issues/issues.csv s'importe dans Jira, Linear ou un tableur.

Quand le développement réel démarre, le code du starter part dans un dépôt dédié au produit (vela-platform par exemple), et ce backlog le suit.
