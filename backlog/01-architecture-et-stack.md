# Architecture et stack technique

Ce document fixe les choix techniques de Vela et leurs raisons. Chaque choix est écrit pour être défendu devant une DSI d'entreprise de 200 à 500 salariés, puis devant un grand compte. Les décisions sont numérotées (ADR) pour pouvoir être revues une par une.

## Vue d'ensemble

```
            Navigateur / mobile (PWA React)          Services tiers (paie, SSO, BI, ATS...)
                        |                                         |
                        v                                         v
                 +------------------------- API publique Vela (REST, OpenAPI 3.1) -------------------+
                 |  Authentification OIDC / OAuth2  |  Validation zod  |  Droits et périmètres  |  Audit |
                 +------------------------------------------------------------------------------------+
                        |                     |                         |
                        v                     v                         v
               Modules métier         Assistant Vela            Workers (jobs, outbox,
            (Core HR, Absences...)   (outils = API publique)     webhooks, exports paie)
                        |                     |                         |
                        +----------+----------+-----------+-------------+
                                   v                      v
                     PostgreSQL (RLS multi tenant,   Passerelle IA (routage par niveau,
                     versions datées, outbox)        mesure des tokens, budget, multi fournisseurs)
                                   |                      |
                     Stockage objet S3 (documents)   Fournisseurs LLM et voix en UE
```

Le point clé : il n'existe qu'une seule porte d'entrée vers la donnée, l'API publique. L'interface de Vela, l'assistant IA et les services des clients passent tous par elle, avec les mêmes contrôles de droits. C'est ce qui rend la promesse « tout est appelable par d'autres services » vraie dès le premier jour, et ce qui garantit que l'IA ne voit jamais plus que l'utilisateur.

## Décisions

### ADR-01 TypeScript de bout en bout
Un seul langage pour l'API, le front et les outils. Les schémas de données (zod) sont partagés entre front et back, et servent aussi à générer le contrat OpenAPI et les outils de l'assistant. Avec une petite équipe, c'est le choix qui maximise la vitesse et le vivier de recrutement en France. La maquette actuelle est déjà en React et TypeScript : ses composants et sa logique d'écran sont réutilisables.
Alternatives écartées : Java/Kotlin (plus lourd pour une équipe de 2 à 5), Python (bon pour l'IA mais deux langages à maintenir), Elixir (vivier trop étroit).

### ADR-02 PostgreSQL comme unique base, avec Row Level Security
PostgreSQL gère tout ce dont un SIRH a besoin : transactions fortes, contraintes d'exclusion sur les périodes (aucun chevauchement de versions possible), JSONB pour les champs personnalisés, recherche plein texte, et RLS pour l'isolation des clients. Une base managée existe chez tous les hébergeurs européens, y compris qualifiés SecNumCloud, ce qui garde la portabilité.
Isolation : une base partagée avec tenant_id et RLS forcée pour les PME (coût bas), et la possibilité d'une base dédiée par grand compte sans changer le code (même schéma, autre chaîne de connexion).

### ADR-03 Historique daté natif (effective dating)
Chaque objet RH a une identité stable et des versions datées [valid_from, valid_to). On peut lire l'entreprise à n'importe quelle date (paramètre asOf sur toutes les lectures), planifier des changements futurs, et calculer des proratas. C'est le modèle de Workday et SuccessFactors, et c'est ce qui rend crédible la montée en gamme. Le journal d'audit ajoute la deuxième dimension (quand la donnée a été saisie et par qui, UI, API ou assistant).

### ADR-04 Le manager n'est jamais stocké, il se déduit de la position
Une position est un siège. Le rattachement hiérarchique est porté par la position parente. Une réorganisation ne modifie que des positions ; les droits des managers et des HRBP suivent automatiquement. Si un N+1 est vacant, le N+2 devient valideur sans intervention.

### ADR-05 API first, contrat OpenAPI généré depuis le code
Fastify et zod : chaque route déclare ses schémas, le contrat OpenAPI 3.1 est produit automatiquement et publié (documentation interactive Scalar sur /docs). Conventions détaillées dans 03-api-et-integrations.md. Les SDK clients (TypeScript pour le front, autres langages pour les partenaires) sont générés depuis ce contrat.

### ADR-06 Événements métier par outbox transactionnelle, puis webhooks signés
Chaque écriture produit un événement (employee.hired, position.changed...) dans la même transaction. Un worker publie vers les webhooks des clients (signature Standard Webhooks) et, plus tard, vers un bus pour les besoins internes. Pas de perte ni d'événement fantôme. Les jobs de fond utilisent pg-boss (file d'attente dans PostgreSQL) : pas de Redis ni de Kafka à opérer au début.

### ADR-07 Front : React, Vite, PWA mobile first
Application web installable (PWA) qui sert le mobile et le PC avec le même code, comme l'exige le principe mobile first pour tous, y compris l'admin. TanStack Query pour les données, client généré depuis OpenAPI, i18n anglais par défaut et français. Une coque native (Capacitor) pourra publier sur les stores sans réécriture si un client l'exige (notifications push iOS, MDM).

### ADR-08 Identité : fournisseur OIDC du marché, SSO du client fédéré
Vela ne stocke pas de mots de passe. Un fournisseur d'identité gère comptes, MFA, et la fédération SAML ou OIDC vers l'annuaire du client (Entra ID, Google Workspace, Okta). Recommandation : Keycloak (open source, hébergeable partout, y compris en environnement qualifié) ou Zitadel. Le provisionnement SCIM vient en lot grands comptes.

### ADR-09 Passerelle IA multi fournisseurs avec routage par niveau
Tous les appels aux modèles passent par une passerelle interne (voir 04-ia-et-voix.md) :
- trois niveaux, fast, standard et deep, chacun associé à un modèle par configuration ;
- les tâches simples (intention d'une commande vocale, classement, traduction courte) partent sur le modèle le moins cher, l'assistant avec outils sur le plus capable ;
- mesure des tokens et du coût par client, personne et fonctionnalité, budget mensuel avec dégradation progressive ;
- fournisseurs interchangeables : Claude (Anthropic) par défaut, un fournisseur européen (Mistral) ou un modèle open weights hébergé chez nous pour les clients qui exigent un environnement qualifié SecNumCloud.

### ADR-10 Hébergement en France, portable vers SecNumCloud
Démarrage chez un hébergeur français (Scaleway ou OVHcloud) : base PostgreSQL managée, conteneurs, stockage objet S3, gestionnaire de secrets, tout en région Paris. L'infrastructure est décrite en code (OpenTofu) et ne dépend que de briques standard (conteneurs OCI, PostgreSQL, API S3), si bien qu'un passage sur une offre qualifiée SecNumCloud est un projet de déploiement, pas de réécriture. Vérifier au moment du choix la liste à jour des offres qualifiées publiée par l'ANSSI.
Point d'attention : un environnement SecNumCloud exclut les fournisseurs d'IA soumis à des lois extraterritoriales. La passerelle IA prévoit donc dès le départ un fournisseur alternatif hébergé dans le même périmètre.

### ADR-11 Observabilité et qualité
OpenTelemetry pour les traces et métriques, Sentry (région UE) pour les erreurs, logs structurés sans donnée personnelle. CI GitHub Actions : migrations et tests SQL, typecheck, tests d'API, export du contrat OpenAPI, tests de bout en bout Playwright, analyse de dépendances (Renovate). Déploiement continu sur staging, déploiement production par tag.

### ADR-12 Monolithe modulaire
Un seul service API découpé en modules (core, absences, recrutement...) qui ne se parlent que par leurs interfaces et par événements. C'est le bon niveau pour une équipe de moins de 10 développeurs ; un module pourra être extrait plus tard si la charge le justifie. Les microservices dès le départ coûteraient plus qu'ils ne rapportent.

### ADR-13 Benchmark entre clients sans jamais croiser les données RH
Le benchmark compare les indicateurs d'un client à ceux d'entreprises du même secteur et de la même taille. Aucune requête applicative ne lit plusieurs clients : chaque client publie ses propres indicateurs agrégés sous sa RLS, un job dédié avec un rôle de base qui ne voit que ces agrégats calcule les statistiques de pairs, et une statistique n'est publiée que si au moins 5 entreprises contribuent sans qu'une seule domine. Les clients en base dédiée ou en environnement qualifié envoient leurs agrégats par un appel signé. Le secteur, la tranche d'effectif et l'accord contractuel sont portés par le tenant dès le premier client, pour que la base de comparaison grandisse dès le départ.

### ADR-14 Une seule version en production, des fonctionnalités activables
Pas de versions ni de mises à jour planifiées par client, contrairement aux grands éditeurs. Tous les clients tournent sur le même code, déployé plusieurs fois par jour avec déploiement progressif et retour arrière automatique. Les corrections et améliorations partent pour tous ; les nouvelles fonctionnalités qui changent un processus sont livrées désactivées et activées par le client, éventuellement par rôle. Les interrupteurs techniques sont temporaires, les options client sont des réglages permanents. Détail dans 07-livraison-continue.md.

### ADR-15 Voix en briques remplaçables, pas en modèle parole vers parole
Reconnaissance vocale en streaming par un fournisseur européen (Gladia par défaut, choisi par banc d'essai), puis l'assistant Vela existant, puis une synthèse vocale optionnelle. Passerelle WebSocket maison pour l'appui pour parler, LiveKit Agents auto hébergé pour le mode mains libres. Les modèles parole vers parole sont écartés : pas de carte de confirmation, pas d'audit, hébergement hors UE. Détail dans 08-voix-acteurs-et-architecture.md.

## Arborescence cible du dépôt produit

```
apps/api           API Fastify (modules métier, assistant, workers)
apps/web           PWA React (reprend les écrans de la maquette)
packages/contracts schémas zod partagés et client généré
db/migrations      migrations SQL versionnées, testées en CI
db/seed            données fictives Orféo
infra/             OpenTofu (réseau, base, conteneurs, secrets)
docs/              ADR, contrat OpenAPI publié, guides d'intégration
```

Le dossier starter/ de ce backlog est le premier état de cette arborescence : migrations SQL, seed, tests et API minimale fonctionnelle.
