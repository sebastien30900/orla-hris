# Faire évoluer Vela sans versions ni migrations de clients

Exigence de Sébastien (4 déc. 2026) : livrer nouveautés, corrections et améliorations de design en continu, sans le système de versions et de mises à jour planifiées des grands éditeurs, et sans perturber les clients. C'est un argument de vente direct face à SuccessFactors et Workday.

## Le principe : une seule version, des fonctionnalités activables

Tous les clients tournent sur la même version du code, déployée plusieurs fois par jour. Un client ne refuse pas une mise à jour, il n'en a pas besoin : ce qui change son quotidien est désactivé par défaut et c'est lui qui l'active.

| Type de changement | Exemple | Pour qui, quand | Choix du client |
|---|---|---|---|
| Correction de bug, sécurité, performance | Décompte d'un jour férié britannique | Tous, immédiatement | Aucun |
| Amélioration invisible | Réponse de Vela plus rapide, meilleur modèle | Tous, immédiatement, après la suite d'évaluation | Aucun |
| Amélioration de design d'un écran existant | Organigramme plus lisible | Tous, annoncée dans le centre des nouveautés ; refonte importante proposée 4 semaines en aperçu avant bascule | Aucun, sauf aperçu anticipé |
| Nouvelle fonctionnalité ou changement de processus | Benchmark entre entreprises, relance automatique des validations | Disponible pour tous, désactivée par défaut | L'Admin HRIS active, éventuellement par rôle, de préférence en demandant à Vela |

Point de vigilance, et je le défends : il faut distinguer deux sortes d'interrupteurs.
- L'interrupteur technique (release) sert à l'équipe Vela pour déployer progressivement et couper en urgence. Il est temporaire : il est retiré du code dès que la fonctionnalité est ouverte à 100 %, sous 3 mois. Sinon les combinaisons à tester explosent et on recrée le problème des versions par la porte de derrière.
- L'option client est un choix fonctionnel permanent, qui vit dans le paramétrage comme n'importe quel réglage, avec son impact montré avant activation.
Ne transformer en option que ce qui change vraiment un processus ou une donnée visible. Une amélioration d'ergonomie ne devient pas une option : sinon chaque client a son propre Vela, et c'est exactement ce qu'on veut éviter.

## Les environnements

| Environnement | Rôle | Données |
|---|---|---|
| Local | Développement | Seed Orféo |
| Aperçu par pull request | Chaque PR déploie automatiquement une version jetable avec une URL, pour que Sébastien et le designer valident avant fusion | Seed Orféo |
| Recette (staging) | Reçoit main en continu, tests de bout en bout et de charge | Seed enrichie et volumétrie générée |
| Préproduction | Même infrastructure que la production ; répétition des migrations sur une copie anonymisée de la production avant chaque mise en production | Copie anonymisée de la production |
| Production | Une seule version pour tous les clients (un environnement par région, puis un environnement SecNumCloud) | Réelles |
| Démo et bac à sable | Démo commerciale permanente sur Orféo, bacs à sable des grands comptes | Fictives ou anonymisées |

## La chaîne de livraison

1. Petites pull requests, fusionnées plusieurs fois par jour dans main, derrière un interrupteur si la fonctionnalité n'est pas terminée.
2. CI : tests SQL, tests d'API, contrat OpenAPI (aucune rupture tolérée), tests de bout en bout des parcours clés (le parcours de Leïla de la démo sert de test de non régression), comparaison visuelle des écrans, suite d'évaluation de l'assistant si un prompt ou un modèle change.
3. Déploiement automatique en recette, puis production par étapes : 5 % du trafic pendant 30 minutes, surveillance des erreurs et de la latence, puis 100 %. Retour arrière automatique si les indicateurs se dégradent.
4. Migrations de base en deux temps (ajouter, migrer, puis retirer au déploiement suivant) : l'ancienne et la nouvelle version du code fonctionnent toujours sur le même schéma, donc aucune coupure et aucun retour arrière bloqué.
5. API publique : uniquement des ajouts compatibles ; une suppression est annoncée 6 mois avant, avec en tête Deprecation et Sunset, et les intégrations des clients ne cassent jamais sans préavis.

Ce qui remplace les campagnes de tests de non régression des clients : les tests automatiques de Vela sur les parcours métier, plus la promesse qu'aucun comportement ne change sans que le client l'active.

## Côté client : le centre des nouveautés

- Une page Nouveautés dans l'administration : ce qui est sorti, ce qui arrive, ce qui est activable, avec une démonstration courte et l'impact chez le client calculé par Vela (« 42 managers verront le benchmark »).
- Activation en un clic ou en une phrase (« Active le benchmark pour les HRBP et la DRH »), avec possibilité de revenir en arrière.
- Notes de version rédigées automatiquement à partir des pull requests fusionnées, relues par le produit, publiées chaque semaine en anglais et en français.
- Aperçu anticipé des refontes d'écran, activable par l'Admin HRIS pour son équipe RH avant la bascule générale.

## Ce que ça change dans le backlog

L'epic E30 Livraison continue est placé dans le lot R0 : ces mécanismes coûtent peu au début et très cher à ajouter après coup. Les stories VELA-0002, VELA-0004 et VELA-0301 (CI, migrations sans coupure, contrat d'API) en font partie de fait. Migration et tests : starter/db/migrations/0007_features.sql, starter/db/tests/features.sql, et requireFeature dans starter/apps/api/src/auth.ts.
