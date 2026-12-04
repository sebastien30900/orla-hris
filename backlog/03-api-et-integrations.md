# API et intégrations

Règle d'or : tout ce que fait l'interface de Vela, un service tiers peut le faire par l'API, avec les mêmes contrôles. Il n'existe pas d'API « interne » cachée.

## Conventions

| Sujet | Convention |
|---|---|
| Style | REST orienté ressources, JSON, chemins versionnés /v1. Champs en camelCase. |
| Contrat | OpenAPI 3.1 généré depuis les schémas zod, publié sur /openapi.json, documentation interactive sur /docs. Le contrat est un livrable : il est exporté en CI et toute rupture fait échouer la PR. |
| Dates d'effet | Toute lecture accepte asOf=YYYY-MM-DD (défaut : aujourd'hui). Toute écriture métier porte effectiveDate et reason. Les dates sont des dates civiles, jamais des timestamps. |
| Historique | GET /v1/{ressource}/{id}/history renvoie toutes les versions. |
| Simulation | Toute écriture accepte dryRun=true et renvoie l'impact sans rien écrire. C'est ce qui alimente les cartes de confirmation de l'assistant et les écrans « montrer l'impact avant de valider ». |
| Pagination | Par curseur (limit, cursor, nextCursor). Pas d'offset sur les grandes listes. |
| Filtres | Paramètres explicites et documentés (orgUnitId, legalEntityId, managerId, depth pour le N-n). |
| Erreurs | RFC 9457 application/problem+json, avec un type stable (forbidden, overlap, position-occupied, future-versions, needs-approval). |
| Idempotence | En-tête Idempotency-Key sur les POST : un même appel rejoué ne crée pas de doublon. |
| Concurrence | ETag et If-Match sur les modifications de fiches. |
| Limites | Quotas par client API, en-têtes RateLimit standard. |
| Authentification | Utilisateurs : OIDC. Services : OAuth2 client credentials avec scopes (people:read, positions:write...). Clés révocables, rotation des secrets. |
| Droits | Les scopes limitent ce qu'un client API peut appeler ; le périmètre de la position de service limite qui il voit, comme pour un humain. |

## Événements et webhooks

Chaque écriture métier émet un événement typé, publié par l'outbox. Catalogue initial :

| Événement | Quand |
|---|---|
| employee.hired, employee.rehired | Embauche, réembauche (y compris dans un autre pays) |
| employee.job_changed | Mobilité, promotion, changement de position |
| employee.personal_changed | Adresse, situation familiale |
| employee.bank_changed | Changement de coordonnées bancaires (sans la donnée en clair) |
| employee.compensation_changed | Nouvelle version d'un composant de rémunération |
| employee.terminated | Départ, avec date et motif |
| position.created, position.changed, position.closed | Cycle de vie des positions |
| org_unit.changed | Réorganisation, fusion de départements |
| absence.requested, absence.approved, absence.cancelled | Absences |
| candidate.hired | Fin du recrutement, déclenche l'onboarding |

Format de livraison : POST JSON signé selon la spécification Standard Webhooks (en-têtes webhook-id, webhook-timestamp, webhook-signature). Livraison au moins une fois, déduplication par webhook-id, rejeux avec délai exponentiel, file des échecs consultable et rejouable par l'Admin HRIS. Chaque événement porte effectiveDate : un changement daté du 1er mars saisi le 10 février est annoncé le 10 février avec sa date d'effet.

## Intégrations prévues

| Intégration | Approche |
|---|---|
| Paie (Silae, ADP, Sage, payroll UK) | Constructeur d'export : sélection de champs, transformations simples (concaténation, correspondance de codes, format de date), déclenchement par événement ou planifié, dépôt CSV sur SFTP ou appel API. Contrôle par Vela avant chaque envoi. |
| SSO et annuaire | OIDC et SAML via le fournisseur d'identité ; SCIM en lot grands comptes. |
| Agenda et messagerie | Google Workspace et Microsoft 365 pour les créneaux d'entretien et les mails. |
| Multidiffusion d'offres | Connecteurs vers les jobboards, via un agrégateur au départ. |
| Signature électronique | Prestataire européen (Yousign ou équivalent). |
| BI et data warehouse | Export incrémental des données datées et des événements, ou lecture via l'API. |

## Pourquoi c'est un argument de vente

Pour une DSI, l'API publique documentée, les webhooks signés et le contrat OpenAPI versionné sont la preuve que Vela ne deviendra pas un silo. Pour un DAF, l'export paie contrôlé par l'IA réduit les erreurs de paie. Pour un grand compte, le même contrat permet de brancher Vela à un écosystème existant (Workday ou SuccessFactors pour une partie du groupe, par exemple).
