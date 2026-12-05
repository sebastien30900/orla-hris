# Orla, SIRH vocal

Maquette jouable d'une suite SIRH pour les entreprises de 200 à 500 salariés, où l'IA et la voix pilotent tout l'outil, back office compris. L'entreprise fictive est Orféo (341 salariés, SaaS logistique, Lyon, Paris, Nantes et Londres). Le fil rouge de la démo est Journeh, recrutée comme cheffe de produit.

Maquette publiée : https://claude.ai/artifact/9PpeJ37QwqM23hYv8oPCrv
Doc de cadrage : https://claude.ai/artifact/8CKuY4mrAQc7HvXf2Z2CVk

## Modules livrés

- Interface en anglais par défaut (bouton EN/FR en haut), dictionnaire src/i18n/en.json.
- Parcours de Leïla Karimi (menu Démo) : 18 étapes datées du besoin à la réembauche au Royaume-Uni, vues par la collaboratrice, son manager, la recruteuse, les RH et l’Admin HRIS (scénario parallèle : droits de la nouvelle HRBP, fusion Marketing et Branding, HRBP rattachée à une position, campagnes d’évaluation et de rémunération, bonus au prorata de deux salaires) ; chaque étape peut être jouée (date simulée et étapes précédentes complétées) et chaque action se fait aussi à la voix.

- Accueil commun à tous les profils (sur mobile, actions puis fil d'actu, le reste accessible par des raccourcis) : actions à faire, congés, liens utiles, qui est où, anniversaires pro et perso, et un fil social personnalisé (comm interne, formations poussées, kudos, sondages, événements).
- Mon périmètre (HRBP et DRH) : at a glance, liens vers les dashboards, événements RH du mois ou du trimestre passé et à venir, organigramme, création de position et réorganisation guidées par Orla en conversation.
- Dossier salarié en portlets (Job, Personal, Compensation, Forms, Objectives, parcours), flags RH Leadership position et High potential.
- Organigramme unique : arbre classique sur ordinateur, liste indentée sur mobile, portraits illustrés pour toutes les personnes fictives.
- Mon équipe (manager) : organigramme cliquable avec filtre directs ou toute la ligne, postes vacants et arrivées à venir, at a glance, validations, soldes de congés et planning, fiche summary avec timeline de parcours.
- Positions et organigramme : création, duplication, validation DRH puis CEO au-dessus d'un grade paramétrable, postes à recruter visibles dans l'organigramme.
- Recrutement : annonce unique pour plusieurs positions, diffusion, sourcing LinkedIn, 20 candidatures notées, invitation avec créneaux d'agenda, fiche d'entretien dictée, point au hiring manager, embauche et refus en masse.
- Onboarding automatisé : bienvenue et signature, collecte des informations, profil core HR en préboarding, checklist manager, liste IT, jour 1 et e-learnings, questionnaire à un mois.
- People dashboard : messages clés, effectifs, rétention, absences, rémunération et égalité, engagement, filtre manager N-1 ou N-n, seuils de confidentialité, export.
- Benchmark de rémunération : collecte de la rémunération des candidats par les recruteurs, veille IA des salaires publiés dans les offres, positionnement par job family et grade.
- Rôles et accès : périmètre organisationnel, périmètre hiérarchique rattaché à une position, exceptions par personne et par module.
- Objectifs (manager, HRBP, DRH) : at a glance cliquable, jauge de progression, commentaires, demandes de feedback, alerte SMART.
- Formulaires : à compléter par le manager mis en avant, dictée, reformulations et traduction par Orla, aide au feedback ascendant ; côté HRBP et DRH, taux de complétion, répartition des notes et écarts entre auto-évaluation et manager.
- Issus de la veille du 4 déc. 2026 : calibration de la revue annuelle préparée par Orla (Mon périmètre, Formulaires), contrôle Orla avant chaque export paie (option de l'interface), objectifs reliés aux priorités de l'entreprise (option admin, vue CEO dans Reporting), alerte vivier trop maigre pour le recruteur (offre Data analyst produit), relance des validations bloquées (option admin, délai en jours). Test : test/veille.js.
- Reconnaissance (version 23) : kudos rattachés aux valeurs d’Orféo avec aide de Orla pour un merci précis, kudos proposés au manager pendant l’évaluation annuelle, signal privé au manager quand un membre de l’équipe n’a reçu aucun retour positif depuis 90 jours ; badges de compétence (formations validées, module sécurité de l’arrivée, attribution manuelle buddy ou certification) sur le profil et le profil public ; rythme d’apprentissage hebdomadaire personnel, en pause pendant les absences, activable ou non par chaque collaborateur ; préférences de notification (roue crantée) et plage d’envoi par pays ; réglages admin dans Administration > Reconnaissance et à la voix. Pas de classement ni de points. Test : test/gamif.js fr|en.
- Benchmark entre entreprises (version 24) : dans le reporting, chaque indicateur se compare à la médiane et aux quartiles d’autres clients de Orla du même secteur, de la même tranche d’effectif, ou des deux, avec au moins 5 entreprises par indicateur ; tableau de tous les indicateurs comparés ; la rémunération reste invisible pour les managers ; partage donnant-donnant, activation et rôles dans Administration > Reporting > Benchmark entreprises, avec le fonctionnement côté tenants (calcul dans le tenant, agrégats pseudonymisés, entrepôt séparé, définitions standard seulement) ; à la voix. Test : test/v16peer.js fr|en.
- Démo (version 24) : positions créées à la voix sur la bonne fiche de poste, seuil de validation du CEO expliqué, coût des postes, préparation de l’arrivée, changement de banque et télétravail à l’étranger sans fausse saisie. Test : test/v16demo.js fr|en.
- Simplification de l’expérience (version 25) : Orla devient la porte d’entrée unique (barre de recherche et micro en haut, panneau fermé par défaut, carte « Orla a repéré » sur l’accueil manager), une seule liste « À faire » avec validation sur place et « Tout valider », navigation courte (Talent regroupe Recrutement, Onboarding et Formation, Boîte d’envoi dans la cloche), icônes au trait, avatar en menu personnel et choix de la persona dans un bloc « Mode démo », accueil plus calme (publication repliée, anniversaires en une rangée), « Ce qu’il faut retenir » en tête de Mon périmètre, Administration par la demande (« Que veux-tu changer ? », modifié récemment, modules en 4 familles), Orla au centre de la barre d’onglets mobile, phrases d’aide des en-têtes derrière un « ? ».
- Benchmark entre entreprises simplifié (version 26) : une seule case dans l’Administration décide de l’affichage et du partage (désactivé, les données du client ne servent à aucun autre benchmark), comparaison toujours au groupe le plus fin (secteur et taille) avec repli sur le secteur puis la taille indiqué à côté de l’indicateur, plus de choix du groupe, seuls les ratios et pourcentages sont comparés (pas l’effectif ni la masse salariale).
- Nouveau nom (version 27) : le produit et l’assistant s’appellent Orla (slogan « Say it. Orla does the rest. »), à la place de Vela. Les identifiants techniques internes (classes vela-, clé localStorage vela-ai) sont inchangés.
- Page d’accueil paramétrable (version 28) : Administration > Général > Page d’accueil pour gérer les liens utiles (ajout, ordre, retrait) et choisir par rôle (collaborateurs, managers, RH, direction) l’affichage des anniversaires de naissance et d’entreprise. Même réglage à la voix (« Masque les anniversaires de naissance pour les managers », « Ajoute le lien Payfit https://payfit.com »). Plateforme ouverte : Administration > Intégrations > API et intégrations montre l’API REST documentée (8 domaines), les clés à droits limités, les webhooks et l’export complet des données, aussi à la voix (« Crée une clé API en lecture seule pour Power BI », « Exporte toutes les données »). Test : test/v27home.js.
- Assistant Orla : chaque action se fait à la voix ou à l'écrit, avec une carte de confirmation pour les actions engageantes.
- Libre-service collaborateur dans Orla : politiques RH (congés, événements familiaux, télétravail, avantages, bonus, intéressement, participation) et situation personnelle (soldes, pose de jours avec décompte des jours ouvrés, changement d'adresse, simulation de départ, mutuelle, RIB, attestation).

## Lancer en local

```
npm install
npx vite dev
```

Build en un seul fichier HTML : `npx vite build`, puis `python3 test/strip.py` pour préparer la version publiée.

Tests de bout en bout (Playwright) : `node test/flow.js`, `node test/mgr.js`, `node test/rep.js` après un build.
