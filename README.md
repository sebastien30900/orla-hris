# Vela, SIRH vocal

Maquette jouable d'une suite SIRH pour les entreprises de 200 à 500 salariés, où l'IA et la voix pilotent tout l'outil, back office compris. L'entreprise fictive est Orféo (341 salariés, SaaS logistique, Lyon, Paris, Nantes et Londres). Le fil rouge de la démo est Journeh, recrutée comme cheffe de produit.

Maquette publiée : https://claude.ai/artifact/9PpeJ37QwqM23hYv8oPCrv
Doc de cadrage : https://claude.ai/artifact/8CKuY4mrAQc7HvXf2Z2CVk

## Modules livrés

- Accueil commun à tous les profils : actions à faire, congés, liens utiles, qui est où, anniversaires pro et perso, et un fil social personnalisé (comm interne, formations poussées, kudos, sondages, événements).
- Mon équipe (manager) : organigramme cliquable avec filtre directs ou toute la ligne, postes vacants et arrivées à venir, at a glance, validations, soldes de congés et planning, fiche summary avec timeline de parcours.
- Positions et organigramme : création, duplication, validation DRH puis CEO au-dessus d'un grade paramétrable, postes à recruter visibles dans l'organigramme.
- Recrutement : annonce unique pour plusieurs positions, diffusion, sourcing LinkedIn, 20 candidatures notées, invitation avec créneaux d'agenda, fiche d'entretien dictée, point au hiring manager, embauche et refus en masse.
- Onboarding automatisé : bienvenue et signature, collecte des informations, profil core HR en préboarding, checklist manager, liste IT, jour 1 et e-learnings, questionnaire à un mois.
- People dashboard : messages clés, effectifs, rétention, absences, rémunération et égalité, engagement, filtre manager N-1 ou N-n, seuils de confidentialité, export.
- Benchmark de rémunération : collecte de la rémunération des candidats par les recruteurs, veille IA des salaires publiés dans les offres, positionnement par job family et grade.
- Rôles et accès : périmètre organisationnel, périmètre hiérarchique rattaché à une position, exceptions par personne et par module.
- Assistant Vela : chaque action se fait à la voix ou à l'écrit, avec une carte de confirmation pour les actions engageantes.

## Lancer en local

```
npm install
npx vite dev
```

Build en un seul fichier HTML : `npx vite build`, puis `python3 test/strip.py` pour préparer la version publiée.

Tests de bout en bout (Playwright) : `node test/flow.js`, `node test/mgr.js`, `node test/rep.js` après un build.
