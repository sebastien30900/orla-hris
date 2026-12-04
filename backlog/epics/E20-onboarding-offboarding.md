# E20 Onboarding et offboarding

Lot : R3. Les arrivées et les départs se déroulent tout seuls à partir d'une date pivot ; les RH ne suivent que ce qui est en retard.

### VELA-2001 Parcours relatifs à une date pivot
Priorité : P0 · Lot : R3 · Estimation : 6 j · Dépend de : VELA-1002, VELA-0801

En tant qu'HRBP, je définis un parcours type (J-30 collecte d'informations, J-7 matériel IT, J1 accueil et e-learnings, M+1 questionnaire) déclenché par l'embauche.

Critères d'acceptation
- Modèles par pays, département ou type de contrat ; tâches avec responsable résolu (manager, IT, RH, collaborateur) et échéance relative.
- Chaque tâche devient une action à faire ; changement de date d'entrée recalcule tout.

Début de code
```ts
const Step = z.object({ title: z.record(z.string(), z.string()), offsetDays: z.number().int(),
  owner: z.enum(['manager','hr','it','workplace','employee']), kind: z.enum(['task','form','training','survey','signature']) });
on('employee.hired', (e) => instantiateJourney(e.tenantId, e.data.employmentId, e.effectiveDate));
```

Conseils dev
- Reprendre la logique de src/onboard.ts de la maquette.

### VELA-2002 Préboarding et collecte d'informations
Priorité : P0 · Lot : R3 · Estimation : 5 j · Dépend de : VELA-2001, VELA-0804

En tant que nouvel arrivant, je reçois avant mon arrivée un accès limité pour remplir mes informations (adresse, IBAN, contacts d'urgence), voir le mot de bienvenue et la vidéo.

Critères d'acceptation
- Compte préboarding avec droits restreints jusqu'au jour 1, données écrites directement dans le dossier.

Début de code
```ts
// rôle préboarding : permissions self limitées, valide de hireDate - 30 à hireDate
await grantRole(db, { role: 'preboarding', holderPersonId: personId, validFrom: minusDays(hireDate, 30), validTo: hireDate });
```

Conseils dev
- Connexion par lien magique sur l'adresse personnelle, le compte professionnel n'existant pas encore.

### VELA-2003 Suivi des étapes en retard
Priorité : P1 · Lot : R3 · Estimation : 3 j · Dépend de : VELA-2001

En tant que DRH ou HRBP, je vois d'abord les étapes en retard, regroupées par responsable, avec relance en un clic.

Critères d'acceptation
- Vue par arrivant et par responsable, relance groupée, alerte proactive si une tâche IT est en retard à J-2.

Début de code
```sql
select assignee_person_id, count(*) from vela.action_item where module = 'onboarding' and status = 'open' and due_date < current_date group by 1;
```

Conseils dev
- Même composant que la vue des validations bloquées.

### VELA-2004 Offboarding et enquête de sortie
Priorité : P1 · Lot : R3 · Estimation : 4 j · Dépend de : VELA-0903, VELA-2001

En tant que RH, un départ déclenche son parcours (restitution du matériel, fin des accès, solde de tout compte, enquête de sortie anonyme).

Critères d'acceptation
- Parcours déclenché par employee.terminated.
- Enquête de sortie : questionnaire simple en R3, puis anonyme et consolidée sur le trimestre jusqu'à 5 réponses quand E23 est livré.

Début de code
```ts
on('employee.terminated', (e) => instantiateJourney(e.tenantId, e.data.employmentId, e.effectiveDate, 'offboarding'));
```

Conseils dev
- La désactivation des accès est coordonnée avec VELA-0204.

### VELA-2005 Signature électronique
Priorité : P1 · Lot : R3 · Estimation : 4 j · Dépend de : VELA-0805

En tant que RH, j'envoie le contrat à signer depuis Vela ; le document signé revient dans le dossier.

Critères d'acceptation
- Prestataire européen de signature, webhook de retour, document archivé avec preuve.

Début de code
```ts
const req = await esign.createSignatureRequest({ document: pdf, signers: [{ email, name }] });
on('esign.completed', (e) => storeSignedDocument(e.data.requestId));
```

Conseils dev
- Prévoir l'interface SignatureProvider pour pouvoir changer de prestataire.
