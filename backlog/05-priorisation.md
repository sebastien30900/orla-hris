# Priorisation et estimation du backlog

Fichier généré par tools/build_backlog.py à partir des epics : ne pas le modifier à la main.

171 stories, 31 epics, 824 jours de développement estimés.

## Principe

Le backlog est découpé en lots. Chaque lot livre des modules entiers utilisables par un client, dans l'ordre validé par Sébastien : socle puis absences, puis recrutement et onboarding, puis performance, puis rémunération.
Dans un lot, P0 est indispensable pour mettre le module en service, P1 est attendu dans le même lot, P2 peut glisser au lot suivant sans bloquer la vente, P3 est pour plus tard.
Un lot peut être mis en production chez un client pilote dès que ses P0 sont terminés.

## Synthèse par lot

| Lot | Contenu | Stories | P0 | Total | Cumul | Scénario A | Scénario B | Scénario C |
|---|---|---|---|---|---|---|---|---|
| R0 | Fondations techniques | 25 | 116 j | 116 j | 116 j | 3,9 mois | 1,7 mois | 1,0 mois |
| R1 | Socle RH et assistant | 56 | 158 j | 265 j | 381 j | 12,7 mois | 5,4 mois | 3,2 mois |
| R2 | Absences, paie et premiers indicateurs | 26 | 65 j | 116 j | 497 j | 16,6 mois | 7,1 mois | 4,1 mois |
| R3 | Recrutement et onboarding | 16 | 40 j | 73 j | 570 j | 19,0 mois | 8,1 mois | 4,8 mois |
| R4 | Performance et talents | 21 | 40 j | 104 j | 674 j | 22,5 mois | 9,6 mois | 5,6 mois |
| R5 | Rémunération | 8 | 19 j | 40 j | 714 j | 23,8 mois | 10,2 mois | 6,0 mois |
| R6 | Pilotage et proactivité avancée | 11 | 0 j | 49 j | 763 j | 25,4 mois | 10,9 mois | 6,4 mois |
| R7 | Grands comptes et souveraineté | 8 | 0 j | 61 j | 824 j | 27,5 mois | 11,8 mois | 6,9 mois |

Chemin le plus court vers un premier client (P0 des lots R0, R1 et R2 : socle, assistant, absences, export paie) : 68 stories, 339 jours, soit 11,3 mois en scénario A (2 devs), 4,8 mois en scénario B (5 devs et demi), 2,8 mois en scénario C (9 devs).

Les colonnes Scénario indiquent la date de fin cumulée du lot, en mois depuis le démarrage, pour une capacité de 30, 70 ou 120 jours d'estimation par mois (voir 06-equipe-budget-hebergement.md). Ajouter 20 % de marge pour les imprévus et la recette avec le client pilote.

## Synthèse par epic

| Epic | Nom | Stories | Total |
|---|---|---|---|
| E00 | Socle technique, CI/CD et hébergement | 7 | 30 j |
| E01 | Front mobile first et design system | 4 | 24 j |
| E02 | Identité, SSO et multi tenant | 6 | 26 j |
| E03 | Plateforme API, webhooks et événements | 7 | 36 j |
| E04 | Droits, rôles et périmètres | 7 | 35 j |
| E05 | RGPD, sécurité et audit | 7 | 28 j |
| E06 | Organisation et architecture des emplois | 4 | 17 j |
| E07 | Positions et organigramme | 6 | 30 j |
| E08 | Personnes et dossier salarié | 7 | 33 j |
| E09 | Événements RH et historique daté | 5 | 21 j |
| E10 | Workflows et actions à faire | 4 | 19 j |
| E11 | Assistant Vela et passerelle IA | 8 | 39 j |
| E12 | Voix | 6 | 29 j |
| E13 | Accueil, fil social et notifications | 4 | 21 j |
| E14 | Recherche globale | 1 | 4 j |
| E15 | Reprise de données et imports | 3 | 17 j |
| E16 | Paramétrage par dialogue et politiques RH | 4 | 15 j |
| E17 | Absences et télétravail | 8 | 37 j |
| E18 | Export paie et intégrations | 4 | 20 j |
| E19 | Recrutement | 9 | 44 j |
| E20 | Onboarding et offboarding | 5 | 22 j |
| E21 | Objectifs | 3 | 13 j |
| E22 | Formulaires et campagnes | 7 | 39 j |
| E23 | Engagement | 3 | 12 j |
| E24 | Formation | 5 | 23 j |
| E25 | Rémunération | 4 | 24 j |
| E26 | Benchmark de rémunération | 3 | 13 j |
| E27 | Reporting et indicateurs | 10 | 45 j |
| E28 | Proactivité IA | 5 | 19 j |
| E29 | Montée en gamme grands comptes | 7 | 56 j |
| E30 | Livraison continue et nouveautés | 8 | 33 j |

## Backlog complet dans l'ordre de réalisation

### R0 Fondations techniques

| Rang | Story | Epic | Priorité | Estimation | Cumul | Dépend de |
|---|---|---|---|---|---|---|
| 1 | [VELA-0001 Monorepo, conventions et environnement local](epics/E00-socle-technique.md) | E00 | P0 | 3 j | 3 j | aucune |
| 2 | [VELA-0002 Pipeline d'intégration continue](epics/E00-socle-technique.md) | E00 | P0 | 3 j | 6 j | VELA-0001 |
| 3 | [VELA-0003 Infrastructure décrite en code, en France](epics/E00-socle-technique.md) | E00 | P0 | 8 j | 14 j | VELA-0002 |
| 4 | [VELA-0004 Déploiement continu et migrations sans interruption](epics/E00-socle-technique.md) | E00 | P0 | 5 j | 19 j | VELA-0003 |
| 5 | [VELA-0005 Observabilité](epics/E00-socle-technique.md) | E00 | P0 | 4 j | 23 j | VELA-0003 |
| 6 | [VELA-0006 Sauvegardes, restauration testée et plan de reprise](epics/E00-socle-technique.md) | E00 | P0 | 4 j | 27 j | VELA-0003 |
| 7 | [VELA-0007 Jobs de fond et worker](epics/E00-socle-technique.md) | E00 | P0 | 3 j | 30 j | VELA-0001 |
| 8 | [VELA-0101 Coque PWA, navigation et langues](epics/E01-front-mobile-first.md) | E01 | P0 | 6 j | 36 j | VELA-0001 |
| 9 | [VELA-0102 Design system repris de la maquette](epics/E01-front-mobile-first.md) | E01 | P0 | 10 j | 46 j | VELA-0101 |
| 10 | [VELA-0301 Conventions d'API et contrat OpenAPI publié](epics/E03-plateforme-api.md) | E03 | P0 | 4 j | 50 j | VELA-0001 |
| 11 | [VELA-0103 Client API généré et gestion des erreurs](epics/E01-front-mobile-first.md) | E01 | P0 | 3 j | 53 j | VELA-0301 |
| 12 | [VELA-0201 Création et provisionnement d'un client](epics/E02-identite-multi-tenant.md) | E02 | P0 | 4 j | 57 j | VELA-0003 |
| 13 | [VELA-0202 Fournisseur d'identité et connexion OIDC](epics/E02-identite-multi-tenant.md) | E02 | P0 | 6 j | 63 j | VELA-0201 |
| 14 | [VELA-0203 Vérification des jetons et contexte de requête](epics/E02-identite-multi-tenant.md) | E02 | P0 | 3 j | 66 j | VELA-0202 |
| 15 | [VELA-0205 Comptes de service et OAuth2 client credentials](epics/E02-identite-multi-tenant.md) | E02 | P0 | 4 j | 70 j | VELA-0203 |
| 16 | [VELA-0302 Lectures à date et historique génériques](epics/E03-plateforme-api.md) | E03 | P0 | 4 j | 74 j | VELA-0301 |
| 17 | [VELA-0303 Écritures datées et conflits avec le futur](epics/E03-plateforme-api.md) | E03 | P0 | 6 j | 80 j | VELA-0302 |
| 18 | [VELA-0304 Outbox et catalogue d'événements](epics/E03-plateforme-api.md) | E03 | P0 | 4 j | 84 j | VELA-0007 |
| 19 | [VELA-0305 Webhooks signés, rejeux et console](epics/E03-plateforme-api.md) | E03 | P0 | 6 j | 90 j | VELA-0304 |
| 20 | [VELA-0401 Catalogue de permissions par module](epics/E04-droits-roles-perimetres.md) | E04 | P0 | 3 j | 93 j | VELA-0203 |
| 21 | [VELA-0501 Journal d'audit consultable](epics/E05-rgpd-securite-audit.md) | E05 | P0 | 4 j | 97 j | VELA-0203 |
| 22 | [VELA-3001 Fonctionnalités activables par client et par rôle](epics/E30-livraison-continue.md) | E30 | P0 | 5 j | 102 j | VELA-0201, VELA-0401 |
| 23 | [VELA-3002 Environnements : aperçu par pull request, recette, préproduction](epics/E30-livraison-continue.md) | E30 | P0 | 6 j | 108 j | VELA-0003, VELA-0004 |
| 24 | [VELA-3004 Tests de non régression automatiques des parcours métier](epics/E30-livraison-continue.md) | E30 | P0 | 6 j | 114 j | VELA-0002, VELA-0102 |
| 25 | [VELA-3005 Compatibilité de l'API et dépréciations](epics/E30-livraison-continue.md) | E30 | P0 | 2 j | 116 j | VELA-0301 |

### R1 Socle RH et assistant

| Rang | Story | Epic | Priorité | Estimation | Cumul | Dépend de |
|---|---|---|---|---|---|---|
| 26 | [VELA-0601 Entités juridiques, sites et centres de coûts](epics/E06-organisation-emplois.md) | E06 | P0 | 4 j | 120 j | VELA-0201 |
| 27 | [VELA-0603 Familles d'emplois, emplois types, grades et bandes](epics/E06-organisation-emplois.md) | E06 | P0 | 5 j | 125 j | VELA-0601 |
| 28 | [VELA-0701 Créer et dupliquer une position](epics/E07-positions-organigramme.md) | E07 | P0 | 5 j | 130 j | VELA-0603, VELA-0303 |
| 29 | [VELA-0402 Rôles et attributions à la position](epics/E04-droits-roles-perimetres.md) | E04 | P0 | 5 j | 135 j | VELA-0401, VELA-0701 |
| 30 | [VELA-0403 Périmètres : hiérarchie, organisation, entités, profondeur N-n](epics/E04-droits-roles-perimetres.md) | E04 | P0 | 8 j | 143 j | VELA-0402 |
| 31 | [VELA-0404 Exceptions par personne et par module](epics/E04-droits-roles-perimetres.md) | E04 | P0 | 4 j | 147 j | VELA-0403 |
| 32 | [VELA-0405 Filtrage des champs selon les permissions](epics/E04-droits-roles-perimetres.md) | E04 | P0 | 5 j | 152 j | VELA-0403 |
| 33 | [VELA-0502 Chiffrement des données sensibles](epics/E05-rgpd-securite-audit.md) | E05 | P0 | 4 j | 156 j | VELA-0003 |
| 34 | [VELA-0602 Arbre d'organisation daté](epics/E06-organisation-emplois.md) | E06 | P0 | 5 j | 161 j | VELA-0601, VELA-0303 |
| 35 | [VELA-1001 Moteur de circuits de validation](epics/E10-workflows-actions.md) | E10 | P0 | 8 j | 169 j | VELA-0403 |
| 36 | [VELA-0702 Validation DRH puis CEO au dessus d'un grade](epics/E07-positions-organigramme.md) | E07 | P0 | 4 j | 173 j | VELA-0701, VELA-1001 |
| 37 | [VELA-0703 Organigramme à date (API)](epics/E07-positions-organigramme.md) | E07 | P0 | 4 j | 177 j | VELA-0302 |
| 38 | [VELA-0704 Organigramme : arbre sur PC, liste sur mobile](epics/E07-positions-organigramme.md) | E07 | P0 | 8 j | 185 j | VELA-0703, VELA-0102 |
| 39 | [VELA-0901 Catalogue d'événements et sous raisons](epics/E09-evenements-rh.md) | E09 | P0 | 3 j | 188 j | VELA-0302 |
| 40 | [VELA-0801 Embaucher : personne, contrat et affectation](epics/E08-personnes-dossier.md) | E08 | P0 | 5 j | 193 j | VELA-0701, VELA-0901 |
| 41 | [VELA-0802 Profil en blocs](epics/E08-personnes-dossier.md) | E08 | P0 | 8 j | 201 j | VELA-0405, VELA-0102 |
| 42 | [VELA-0804 Libre service : adresse et banque](epics/E08-personnes-dossier.md) | E08 | P0 | 5 j | 206 j | VELA-0502, VELA-1001 |
| 43 | [VELA-0902 Mobilité et promotion datées](epics/E09-evenements-rh.md) | E09 | P0 | 5 j | 211 j | VELA-0901, VELA-0303 |
| 44 | [VELA-0903 Départ et réembauche, y compris dans un autre pays](epics/E09-evenements-rh.md) | E09 | P0 | 6 j | 217 j | VELA-0902 |
| 45 | [VELA-1002 Boîte Actions à faire unifiée](epics/E10-workflows-actions.md) | E10 | P0 | 5 j | 222 j | VELA-1001 |
| 46 | [VELA-1101 Passerelle IA : niveaux, mesure et budget](epics/E11-assistant-vela-ia.md) | E11 | P0 | 5 j | 227 j | VELA-0007 |
| 47 | [VELA-1102 Outils générés depuis l'API et cartes de confirmation](epics/E11-assistant-vela-ia.md) | E11 | P0 | 6 j | 233 j | VELA-1101, VELA-0301 |
| 48 | [VELA-1103 Interface de conversation](epics/E11-assistant-vela-ia.md) | E11 | P0 | 6 j | 239 j | VELA-1102, VELA-0102 |
| 49 | [VELA-1107 Suite d'évaluation de l'assistant](epics/E11-assistant-vela-ia.md) | E11 | P0 | 4 j | 243 j | VELA-1102 |
| 50 | [VELA-1201 Dictée et commande vocale](epics/E12-voix.md) | E12 | P0 | 6 j | 249 j | VELA-1103, VELA-1101 |
| 51 | [VELA-1204 Banc d'essai des fournisseurs de reconnaissance vocale](epics/E12-voix.md) | E12 | P0 | 2 j | 251 j | aucune |
| 52 | [VELA-1301 Accueil : actions, compteurs et équipe](epics/E13-accueil-notifications.md) | E13 | P0 | 6 j | 257 j | VELA-1002, VELA-0102 |
| 53 | [VELA-1302 Notifications : application, mail et push](epics/E13-accueil-notifications.md) | E13 | P0 | 5 j | 262 j | VELA-0304 |
| 54 | [VELA-1501 Import Excel ou CSV assisté par Vela](epics/E14-E16-recherche-imports-parametrage.md) | E15 | P0 | 8 j | 270 j | VELA-0801, VELA-0701 |
| 55 | [VELA-1601 Modèles par pays préremplis](epics/E14-E16-recherche-imports-parametrage.md) | E16 | P0 | 4 j | 274 j | VELA-0601 |
| 56 | [VELA-0104 Accessibilité et performance mobile](epics/E01-front-mobile-first.md) | E01 | P1 | 5 j | 279 j | VELA-0102 |
| 57 | [VELA-0204 SSO avec l'annuaire du client](epics/E02-identite-multi-tenant.md) | E02 | P1 | 5 j | 284 j | VELA-0202 |
| 58 | [VELA-0306 Idempotence, concurrence et limites de débit](epics/E03-plateforme-api.md) | E03 | P1 | 4 j | 288 j | VELA-0301 |
| 59 | [VELA-0307 Champs personnalisés](epics/E03-plateforme-api.md) | E03 | P1 | 8 j | 296 j | VELA-0302 |
| 60 | [VELA-0406 Administrer les droits en conversation](epics/E04-droits-roles-perimetres.md) | E04 | P1 | 5 j | 301 j | VELA-0402, VELA-1102 |
| 61 | [VELA-0505 Registre, sous-traitants et contrats](epics/E05-rgpd-securite-audit.md) | E05 | P1 | 2 j | 303 j | aucune |
| 62 | [VELA-0705 Réorganisation guidée et fusion de départements](epics/E07-positions-organigramme.md) | E07 | P1 | 8 j | 311 j | VELA-0602, VELA-0303, VELA-1102 |
| 63 | [VELA-0706 Drapeau Leadership position](epics/E07-positions-organigramme.md) | E07 | P1 | 1 j | 312 j | VELA-0701 |
| 64 | [VELA-0803 Frise du parcours](epics/E08-personnes-dossier.md) | E08 | P1 | 4 j | 316 j | VELA-0802, VELA-0901 |
| 65 | [VELA-0807 Drapeaux High potential et key people](epics/E08-personnes-dossier.md) | E08 | P1 | 2 j | 318 j | VELA-0802 |
| 66 | [VELA-0904 Changements planifiés et conflits futurs](epics/E09-evenements-rh.md) | E09 | P1 | 4 j | 322 j | VELA-0303 |
| 67 | [VELA-0905 Prorata et calculs datés](epics/E09-evenements-rh.md) | E09 | P1 | 3 j | 325 j | VELA-0302 |
| 68 | [VELA-1003 Relances et escalade des validations bloquées](epics/E10-workflows-actions.md) | E10 | P1 | 3 j | 328 j | VELA-1002 |
| 69 | [VELA-1104 Routage d'intention et outils par module](epics/E11-assistant-vela-ia.md) | E11 | P1 | 4 j | 332 j | VELA-1102 |
| 70 | [VELA-1105 Second fournisseur et résidence des données](epics/E11-assistant-vela-ia.md) | E11 | P1 | 5 j | 337 j | VELA-1101 |
| 71 | [VELA-1603 Documents de politiques RH](epics/E14-E16-recherche-imports-parametrage.md) | E16 | P1 | 3 j | 340 j | VELA-0601 |
| 72 | [VELA-1106 Réponses sur les politiques RH](epics/E11-assistant-vela-ia.md) | E11 | P1 | 6 j | 346 j | VELA-1102, VELA-1603 |
| 73 | [VELA-1108 Explicabilité : ce que Vela a fait](epics/E11-assistant-vela-ia.md) | E11 | P1 | 3 j | 349 j | VELA-1102, VELA-0501 |
| 74 | [VELA-1401 Rechercher personnes, positions et pages](epics/E14-E16-recherche-imports-parametrage.md) | E14 | P1 | 4 j | 353 j | VELA-0403 |
| 75 | [VELA-1502 Import de l'historique daté](epics/E14-E16-recherche-imports-parametrage.md) | E15 | P1 | 5 j | 358 j | VELA-1501 |
| 76 | [VELA-1503 Contrôle de qualité de la donnée](epics/E14-E16-recherche-imports-parametrage.md) | E15 | P1 | 4 j | 362 j | VELA-1501 |
| 77 | [VELA-1602 Paramétrage conversationnel avec aperçu d'impact](epics/E14-E16-recherche-imports-parametrage.md) | E16 | P1 | 6 j | 368 j | VELA-1102, VELA-1601 |
| 78 | [VELA-2707 Secteur, tranche d'effectif et accord benchmark du client](epics/E27-E28-reporting-proactivite.md) | E27 | P1 | 2 j | 370 j | VELA-0201 |
| 79 | [VELA-3003 Déploiement progressif et retour arrière automatique](epics/E30-livraison-continue.md) | E30 | P1 | 5 j | 375 j | VELA-0004, VELA-0005 |
| 80 | [VELA-3006 Centre des nouveautés et notes de version](epics/E30-livraison-continue.md) | E30 | P1 | 4 j | 379 j | VELA-3001, VELA-1102 |
| 81 | [VELA-3007 Cycle de vie des interrupteurs](epics/E30-livraison-continue.md) | E30 | P1 | 2 j | 381 j | VELA-3001 |

### R2 Absences, paie et premiers indicateurs

| Rang | Story | Epic | Priorité | Estimation | Cumul | Dépend de |
|---|---|---|---|---|---|---|
| 82 | [VELA-1701 Types d'absence par pays](epics/E17-absences-teletravail.md) | E17 | P0 | 4 j | 385 j | VELA-1601 |
| 83 | [VELA-1702 Compteurs et acquisitions](epics/E17-absences-teletravail.md) | E17 | P0 | 10 j | 395 j | VELA-1701, VELA-0905 |
| 84 | [VELA-1703 Demander, valider, annuler](epics/E17-absences-teletravail.md) | E17 | P0 | 6 j | 401 j | VELA-1702, VELA-1001 |
| 85 | [VELA-1704 Jours fériés et calendriers de travail](epics/E17-absences-teletravail.md) | E17 | P0 | 3 j | 404 j | VELA-0601 |
| 86 | [VELA-1705 Calendrier d'équipe et planning](epics/E17-absences-teletravail.md) | E17 | P0 | 5 j | 409 j | VELA-1703, VELA-0403 |
| 87 | [VELA-1708 Absences à la voix](epics/E17-absences-teletravail.md) | E17 | P0 | 3 j | 412 j | VELA-1703, VELA-1201 |
| 88 | [VELA-1801 Constructeur d'export avec transformations](epics/E18-export-paie.md) | E18 | P0 | 8 j | 420 j | VELA-0304, VELA-0905 |
| 89 | [VELA-1802 Envoi par SFTP ou API, planifié ou sur événement](epics/E18-export-paie.md) | E18 | P0 | 4 j | 424 j | VELA-1801, VELA-0007 |
| 90 | [VELA-1804 Variables de paie du mois](epics/E18-export-paie.md) | E18 | P0 | 4 j | 428 j | VELA-1703, VELA-1801 |
| 91 | [VELA-2701 Moteur d'indicateurs et catalogue](epics/E27-E28-reporting-proactivite.md) | E27 | P0 | 8 j | 436 j | VELA-0403, VELA-0302 |
| 92 | [VELA-2703 Affichage par rôle et seuils de confidentialité](epics/E27-E28-reporting-proactivite.md) | E27 | P0 | 3 j | 439 j | VELA-2701 |
| 93 | [VELA-2801 Moteur d'alertes](epics/E27-E28-reporting-proactivite.md) | E28 | P0 | 5 j | 444 j | VELA-1002, VELA-0007 |
| 94 | [VELA-2802 Échéances : période d'essai, fin de CDD, visites, entretiens](epics/E27-E28-reporting-proactivite.md) | E28 | P0 | 2 j | 446 j | VELA-2801 |
| 95 | [VELA-0503 Durées de conservation et purge](epics/E05-rgpd-securite-audit.md) | E05 | P1 | 5 j | 451 j | VELA-0501 |
| 96 | [VELA-0504 Droits des personnes : accès, export, rectification](epics/E05-rgpd-securite-audit.md) | E05 | P1 | 4 j | 455 j | VELA-0802 |
| 97 | [VELA-0507 Tests d'intrusion et durcissement](epics/E05-rgpd-securite-audit.md) | E05 | P1 | 5 j | 460 j | VELA-0305 |
| 98 | [VELA-0805 Documents du salarié](epics/E08-personnes-dossier.md) | E08 | P1 | 5 j | 465 j | VELA-0802 |
| 99 | [VELA-1303 Fil social personnalisé](epics/E13-accueil-notifications.md) | E13 | P1 | 8 j | 473 j | VELA-1301 |
| 100 | [VELA-1706 Télétravail déclaratif et plafond](epics/E17-absences-teletravail.md) | E17 | P1 | 3 j | 476 j | VELA-1703 |
| 101 | [VELA-1707 Pièces jointes et arrêt maladie](epics/E17-absences-teletravail.md) | E17 | P1 | 3 j | 479 j | VELA-1703, VELA-0805 |
| 102 | [VELA-1803 Contrôle de Vela avant chaque export](epics/E18-export-paie.md) | E18 | P1 | 4 j | 483 j | VELA-1801, VELA-1101 |
| 103 | [VELA-0206 Agir pour le compte d'un autre (proxy)](epics/E02-identite-multi-tenant.md) | E02 | P2 | 4 j | 487 j | VELA-0402 |
| 104 | [VELA-1004 Délégation pendant une absence](epics/E10-workflows-actions.md) | E10 | P2 | 3 j | 490 j | VELA-1001, VELA-1703 |
| 105 | [VELA-1304 Anniversaires et liens utiles](epics/E13-accueil-notifications.md) | E13 | P2 | 2 j | 492 j | VELA-1301 |
| 106 | [VELA-1604 Image par entité](epics/E14-E16-recherche-imports-parametrage.md) | E16 | P2 | 2 j | 494 j | VELA-0102 |
| 107 | [VELA-3008 Aperçu anticipé des refontes d'écran](epics/E30-livraison-continue.md) | E30 | P2 | 3 j | 497 j | VELA-3001, VELA-3006 |

### R3 Recrutement et onboarding

| Rang | Story | Epic | Priorité | Estimation | Cumul | Dépend de |
|---|---|---|---|---|---|---|
| 108 | [VELA-1901 Besoin de recrutement depuis une position](epics/E19-recrutement.md) | E19 | P0 | 3 j | 500 j | VELA-0702 |
| 109 | [VELA-0604 Fiche de poste rédigée avec Vela](epics/E06-organisation-emplois.md) | E06 | P2 | 3 j | 503 j | VELA-0603, VELA-1101 |
| 110 | [VELA-1902 Offre rédigée avec Vela, une annonce pour plusieurs positions](epics/E19-recrutement.md) | E19 | P0 | 5 j | 508 j | VELA-1901, VELA-0604 |
| 111 | [VELA-1904 Suivi des candidats](epics/E19-recrutement.md) | E19 | P0 | 8 j | 516 j | VELA-1901 |
| 112 | [VELA-1905 Entretiens : créneaux et fiche dictée](epics/E19-recrutement.md) | E19 | P0 | 6 j | 522 j | VELA-1904, VELA-1201 |
| 113 | [VELA-1907 Embauche et refus en masse](epics/E19-recrutement.md) | E19 | P0 | 5 j | 527 j | VELA-1904, VELA-0801 |
| 114 | [VELA-1909 RGPD des candidats](epics/E19-recrutement.md) | E19 | P0 | 2 j | 529 j | VELA-1904, VELA-0503 |
| 115 | [VELA-2001 Parcours relatifs à une date pivot](epics/E20-onboarding-offboarding.md) | E20 | P0 | 6 j | 535 j | VELA-1002, VELA-0801 |
| 116 | [VELA-2002 Préboarding et collecte d'informations](epics/E20-onboarding-offboarding.md) | E20 | P0 | 5 j | 540 j | VELA-2001, VELA-0804 |
| 117 | [VELA-0506 Conformité AI Act pour les usages RH](epics/E05-rgpd-securite-audit.md) | E05 | P1 | 4 j | 544 j | VELA-1101 |
| 118 | [VELA-1903 Multidiffusion](epics/E19-recrutement.md) | E19 | P1 | 6 j | 550 j | VELA-1902 |
| 119 | [VELA-1906 Point au hiring manager](epics/E19-recrutement.md) | E19 | P1 | 3 j | 553 j | VELA-1905 |
| 120 | [VELA-2003 Suivi des étapes en retard](epics/E20-onboarding-offboarding.md) | E20 | P1 | 3 j | 556 j | VELA-2001 |
| 121 | [VELA-2004 Offboarding et enquête de sortie](epics/E20-onboarding-offboarding.md) | E20 | P1 | 4 j | 560 j | VELA-0903, VELA-2001 |
| 122 | [VELA-2005 Signature électronique](epics/E20-onboarding-offboarding.md) | E20 | P1 | 4 j | 564 j | VELA-0805 |
| 123 | [VELA-1908 Vivier et mobilité interne](epics/E19-recrutement.md) | E19 | P2 | 6 j | 570 j | VELA-1904, VELA-1401 |

### R4 Performance et talents

| Rang | Story | Epic | Priorité | Estimation | Cumul | Dépend de |
|---|---|---|---|---|---|---|
| 124 | [VELA-2101 Objectifs individuels, jauge et commentaires](epics/E21-E22-objectifs-formulaires.md) | E21 | P0 | 6 j | 576 j | VELA-0802 |
| 125 | [VELA-2201 Constructeur de formulaires](epics/E21-E22-objectifs-formulaires.md) | E22 | P0 | 8 j | 584 j | VELA-0102 |
| 126 | [VELA-2202 Campagnes et circuits](epics/E21-E22-objectifs-formulaires.md) | E22 | P0 | 8 j | 592 j | VELA-2201, VELA-1001 |
| 127 | [VELA-2301 Banque de questions et enquêtes anonymes](epics/E23-E24-engagement-formation.md) | E23 | P0 | 6 j | 598 j | VELA-2201 |
| 128 | [VELA-2302 Seuil d'anonymat et résultats](epics/E23-E24-engagement-formation.md) | E23 | P0 | 3 j | 601 j | VELA-2301 |
| 129 | [VELA-2401 Catalogue et inscriptions](epics/E23-E24-engagement-formation.md) | E24 | P0 | 6 j | 607 j | VELA-1001 |
| 130 | [VELA-2404 Formations obligatoires poussées](epics/E23-E24-engagement-formation.md) | E24 | P0 | 3 j | 610 j | VELA-2401, VELA-2001 |
| 131 | [VELA-1202 Remplir un formulaire à la voix](epics/E12-voix.md) | E12 | P1 | 5 j | 615 j | VELA-1201, VELA-2201 |
| 132 | [VELA-2102 Objectifs d'équipe en cascade](epics/E21-E22-objectifs-formulaires.md) | E21 | P1 | 5 j | 620 j | VELA-2101 |
| 133 | [VELA-2103 Contrôle SMART par Vela](epics/E21-E22-objectifs-formulaires.md) | E21 | P1 | 2 j | 622 j | VELA-2101, VELA-1101 |
| 134 | [VELA-2203 Remplir avec Vela](epics/E21-E22-objectifs-formulaires.md) | E22 | P1 | 5 j | 627 j | VELA-2202, VELA-1202 |
| 135 | [VELA-2204 Vue HRBP et DRH des campagnes](epics/E21-E22-objectifs-formulaires.md) | E22 | P1 | 5 j | 632 j | VELA-2202 |
| 136 | [VELA-2206 Entretien de parcours professionnel (France)](epics/E21-E22-objectifs-formulaires.md) | E22 | P1 | 3 j | 635 j | VELA-2202 |
| 137 | [VELA-2303 Enquêtes liées aux événements](epics/E23-E24-engagement-formation.md) | E23 | P1 | 3 j | 638 j | VELA-2301, VELA-2001 |
| 138 | [VELA-2402 Sessions présentielles et liste d'attente](epics/E23-E24-engagement-formation.md) | E24 | P1 | 4 j | 642 j | VELA-2401 |
| 139 | [VELA-2403 E-learning SCORM et xAPI](epics/E23-E24-engagement-formation.md) | E24 | P1 | 8 j | 650 j | VELA-2401 |
| 140 | [VELA-0806 Profil public](epics/E08-personnes-dossier.md) | E08 | P2 | 4 j | 654 j | VELA-0802 |
| 141 | [VELA-1205 Conversation mains libres](epics/E12-voix.md) | E12 | P2 | 8 j | 662 j | VELA-1201, VELA-1202 |
| 142 | [VELA-2205 Calibration](epics/E21-E22-objectifs-formulaires.md) | E22 | P2 | 6 j | 668 j | VELA-2204 |
| 143 | [VELA-2207 Feedback continu](epics/E21-E22-objectifs-formulaires.md) | E22 | P2 | 4 j | 672 j | VELA-2101 |
| 144 | [VELA-2405 Enquêtes à chaud et à froid](epics/E23-E24-engagement-formation.md) | E24 | P2 | 2 j | 674 j | VELA-2401, VELA-2303 |

### R5 Rémunération

| Rang | Story | Epic | Priorité | Estimation | Cumul | Dépend de |
|---|---|---|---|---|---|---|
| 145 | [VELA-2501 Revue de rémunération : budget et grille de mérite](epics/E25-E26-remuneration-benchmark.md) | E25 | P0 | 10 j | 684 j | VELA-0603, VELA-2202 |
| 146 | [VELA-2502 Validation et lettres d'augmentation](epics/E25-E26-remuneration-benchmark.md) | E25 | P0 | 5 j | 689 j | VELA-2501, VELA-1001 |
| 147 | [VELA-2503 Bonus au prorata](epics/E25-E26-remuneration-benchmark.md) | E25 | P0 | 4 j | 693 j | VELA-0905, VELA-2501 |
| 148 | [VELA-2504 Égalité femmes hommes : index France et gender pay gap UK](epics/E25-E26-remuneration-benchmark.md) | E25 | P1 | 5 j | 698 j | VELA-2501 |
| 149 | [VELA-2601 Collecte de la rémunération des candidats](epics/E25-E26-remuneration-benchmark.md) | E26 | P1 | 3 j | 701 j | VELA-1905 |
| 150 | [VELA-2602 Veille IA des salaires publiés](epics/E25-E26-remuneration-benchmark.md) | E26 | P1 | 6 j | 707 j | VELA-2601, VELA-1101 |
| 151 | [VELA-2603 Positionnement par emploi et grade](epics/E25-E26-remuneration-benchmark.md) | E26 | P1 | 4 j | 711 j | VELA-2602, VELA-0603 |
| 152 | [VELA-2803 Écarts de rémunération et d'égalité](epics/E27-E28-reporting-proactivite.md) | E28 | P1 | 3 j | 714 j | VELA-2801, VELA-2504 |

### R6 Pilotage et proactivité avancée

| Rang | Story | Epic | Priorité | Estimation | Cumul | Dépend de |
|---|---|---|---|---|---|---|
| 153 | [VELA-2702 Formules éditables par l'Admin HRIS](epics/E27-E28-reporting-proactivite.md) | E27 | P1 | 6 j | 720 j | VELA-2701 |
| 154 | [VELA-2704 Tableau de bord CEO et messages clés](epics/E27-E28-reporting-proactivite.md) | E27 | P1 | 4 j | 724 j | VELA-2701, VELA-1101 |
| 155 | [VELA-2705 Exports Excel et PowerPoint](epics/E27-E28-reporting-proactivite.md) | E27 | P1 | 4 j | 728 j | VELA-2701 |
| 156 | [VELA-2706 Questions en langage naturel sur les données](epics/E27-E28-reporting-proactivite.md) | E27 | P1 | 5 j | 733 j | VELA-2701, VELA-1102 |
| 157 | [VELA-2708 Contributions anonymisées et calcul des pairs](epics/E27-E28-reporting-proactivite.md) | E27 | P1 | 6 j | 739 j | VELA-2707, VELA-2701, VELA-0007 |
| 158 | [VELA-2709 Comparer ses indicateurs aux pairs, activable par rôle](epics/E27-E28-reporting-proactivite.md) | E27 | P1 | 5 j | 744 j | VELA-2708, VELA-2703 |
| 159 | [VELA-2710 Cadre juridique du benchmark](epics/E27-E28-reporting-proactivite.md) | E27 | P1 | 2 j | 746 j | VELA-2708 |
| 160 | [VELA-2805 Action suivante prête à valider](epics/E27-E28-reporting-proactivite.md) | E28 | P1 | 3 j | 749 j | VELA-2801, VELA-1102 |
| 161 | [VELA-0407 Performance des périmètres](epics/E04-droits-roles-perimetres.md) | E04 | P2 | 5 j | 754 j | VELA-0403 |
| 162 | [VELA-2804 Risque de départ](epics/E27-E28-reporting-proactivite.md) | E28 | P2 | 6 j | 760 j | VELA-2801, VELA-2701 |
| 163 | [VELA-1203 Réponses vocales](epics/E12-voix.md) | E12 | P3 | 3 j | 763 j | VELA-1201 |

### R7 Grands comptes et souveraineté

| Rang | Story | Epic | Priorité | Estimation | Cumul | Dépend de |
|---|---|---|---|---|---|---|
| 164 | [VELA-2901 Provisionnement SCIM](epics/E29-grands-comptes.md) | E29 | P1 | 5 j | 768 j | VELA-0204 |
| 165 | [VELA-2902 Base dédiée par client](epics/E29-grands-comptes.md) | E29 | P1 | 5 j | 773 j | VELA-0201 |
| 166 | [VELA-2903 Environnement qualifié SecNumCloud et IA hébergée](epics/E29-grands-comptes.md) | E29 | P1 | 20 j | 793 j | VELA-0003, VELA-1105, VELA-2902 |
| 167 | [VELA-2905 Certification ISO 27001](epics/E29-grands-comptes.md) | E29 | P1 | 10 j | 803 j | VELA-0507, VELA-0006 |
| 168 | [VELA-1206 Voix souveraine auto hébergée](epics/E12-voix.md) | E12 | P2 | 5 j | 808 j | VELA-1204, VELA-2903 |
| 169 | [VELA-2904 Bac à sable client](epics/E29-grands-comptes.md) | E29 | P2 | 6 j | 814 j | VELA-2902 |
| 170 | [VELA-2906 Pays supplémentaires](epics/E29-grands-comptes.md) | E29 | P2 | 5 j | 819 j | VELA-1601 |
| 171 | [VELA-2907 Export vers un entrepôt de données](epics/E29-grands-comptes.md) | E29 | P2 | 5 j | 824 j | VELA-0304, VELA-2701 |

