# Équipe, calendrier et coût d'hébergement

Les montants ci-dessous sont des ordres de grandeur pour décider, à vérifier avec les calculateurs des hébergeurs et des devis au moment de lancer.

## Hypothèses d'estimation

- Les estimations du backlog sont en jours de développement d'un développeur confirmé, tests et revue compris.
- Un développeur produit environ 15 jours d'estimation par mois (le reste part en réunions, support, imprévus).
- Le total du backlog et son découpage par lot sont calculés automatiquement dans 05-priorisation.md.

## Trois scénarios d'équipe

| Scénario | Composition | Capacité mensuelle | Usage conseillé |
|---|---|---|---|
| A, démarrage | 1 lead full stack senior et 1 développeur full stack, Sébastien en product owner, un designer en freelance quelques jours par mois | environ 30 jours | Valider le socle et les absences avec un premier client pilote |
| B, produit | 1 lead, 3 full stack (dont un orienté front mobile), 1 développeur orienté IA et données, 1 designer à mi temps, 1 QA à mi temps | environ 70 jours | Couvrir la suite complète en 18 à 24 mois |
| C, accélération | Scénario B plus une deuxième équipe de 3 développeurs et un SRE | environ 120 jours | Viser les grands comptes et SecNumCloud en parallèle |

Le calendrier par scénario est donné dans 05-priorisation.md. Recommandation : démarrer en A pendant les lots R0 et R1, avec un CTO ou lead technique comme premier recrutement, puis passer en B dès le premier client signé. Une agence peut accélérer le front, mais le modèle de données, la sécurité et la passerelle IA doivent rester en interne : c'est la valeur de l'entreprise.

Coût indicatif d'un développeur confirmé en France : 55 à 75 k€ brut annuel en salarié, soit environ 6 à 9 k€ chargés par mois ; 500 à 700 € par jour en freelance.

## Coût d'hébergement

Hébergeur français, région Paris, infrastructure décrite en code.

| Poste | Démarrage (pilote, 1 à 3 clients) | Croissance (20 clients, 6 000 salariés) |
|---|---|---|
| Base PostgreSQL managée haute disponibilité et sauvegardes | 150 à 300 € | 600 à 1 200 € |
| Conteneurs API, workers et front (2 à 3 noeuds puis plus) | 150 à 300 € | 600 à 1 500 € |
| Stockage objet (documents, exports), répartiteur de charge, secrets, DNS | 30 à 80 € | 150 à 300 € |
| Environnement de recette (staging) | 150 à 250 € | 300 à 500 € |
| Observabilité (traces, erreurs, journaux) | 50 à 150 € | 300 à 600 € |
| Mails transactionnels, SMS | 20 à 50 € | 100 à 300 € |
| Sous total infrastructure | 550 à 1 100 € par mois | 2 000 à 4 400 € par mois |
| IA (voir 04-ia-et-voix.md), environ 0,50 € par salarié | 150 à 500 € | 3 000 € |
| Voix (transcription) | moins de 100 € | 300 à 800 € |
| Total | 0,8 à 1,7 k€ par mois | 5,5 à 8 k€ par mois |

Outils d'équipe en plus : GitHub, Sentry, outil de design, environ 30 à 60 € par développeur et par mois.

Lecture : pour 6 000 salariés facturés 10 € par mois, le chiffre d'affaires mensuel est de 60 k€ et l'hébergement complet, IA comprise, représente environ 10 à 13 %. La marge brute visée d'un SaaS (75 à 85 %) est atteignable, à condition de garder le routage IA et une base partagée pour les PME.

Surcoût SecNumCloud : compter 1,5 à 3 fois le prix de l'hébergement standard pour l'environnement qualifié, plus l'hébergement d'un modèle d'IA dédié (GPU), soit un palier de plusieurs milliers d'euros par mois. À réserver aux clients qui l'exigent, avec un prix adapté. L'audit de l'hébergeur ne suffit pas : Vela devra aussi documenter sa propre sécurité (ISO 27001 recommandé en premier, il est demandé par la plupart des DSI).
