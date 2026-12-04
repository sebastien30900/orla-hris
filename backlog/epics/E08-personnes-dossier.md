# E08 Personnes et dossier salarié

Lot : R1 Socle RH. Objectif : un dossier complet, daté, lisible en blocs, alimenté en libre service et contrôlé par l'IA.

### VELA-0801 Embaucher : personne, contrat et affectation
Priorité : P0 · Lot : R1 · Estimation : 5 j · Dépend de : VELA-0701, VELA-0901

En tant que RH, je veux enregistrer une embauche (personne, contrat, position, date d'entrée, rémunération) en une seule opération, depuis un écran ou à la voix.

Critères d'acceptation
- POST /v1/hires crée person, employment, assignment_version, compensation_version et hr_event HIRE en une transaction.
- La position doit être libre à la date ; sinon erreur position-occupied (déjà en place pour les mobilités).
- Événement employee.hired émis avec la date d'effet.

Début de code
```ts
const HireBody = z.object({ person: z.object({ givenName: z.string(), familyName: z.string(), workEmail: z.email() }),
  legalEntityId: z.guid(), positionId: z.guid(), hireDate: IsoDate, contractType: z.enum(['permanent','fixed_term']),
  baseSalary: z.object({ amount: z.number().positive(), currency: z.string().length(3) }), reason: z.string() });
```

Conseils dev
- Si la personne existe déjà (réembauche), proposer de la réutiliser : voir VELA-0903.

### VELA-0802 Profil en blocs
Priorité : P0 · Lot : R1 · Estimation : 8 j · Dépend de : VELA-0405, VELA-0102

En tant que collaborateur, manager ou RH, je veux un profil en blocs (Job, Personal, Compensation, Forms, Objectives) dont chacun n'apparaît que si j'ai le droit.

Critères d'acceptation
- GET /v1/people/{id}/profile?asOf renvoie les blocs autorisés seulement.
- Sur mobile, blocs repliables ; sur PC, deux colonnes.
- Chaque bloc a son historique daté.

Début de code
```ts
const blocks = { job: 'people.read', personal: 'people.personal.read', compensation: 'compensation.read',
                 forms: 'forms.read', objectives: 'objectives.read' } as const;
const visible = Object.entries(blocks).filter(([, perm]) => can(perm, personId)).map(([b]) => b);
```

Conseils dev
- Reprendre la mise en page de src/pages/Profile.tsx de la maquette.

### VELA-0803 Frise du parcours
Priorité : P1 · Lot : R1 · Estimation : 4 j · Dépend de : VELA-0802, VELA-0901

En tant que manager, je veux voir le parcours d'une personne (embauche, mobilités, promotions, formations, revues) sur une frise, chaque élément ouvrant son détail.

Critères d'acceptation
- Construite à partir des hr_event et des événements des autres modules, filtrée par les droits.

Début de code
```sql
select effective_date, type, reason from vela.hr_event where person_id = :id and status = 'approved'
union all select completed_on, 'TRAINING', title->>:lang from learning.enrollment where person_id = :id
order by 1 desc;
```

Conseils dev
- Chaque module fournit un fournisseur de frise (interface commune) plutôt qu'une requête géante.

### VELA-0804 Libre service : adresse et banque
Priorité : P0 · Lot : R1 · Estimation : 5 j · Dépend de : VELA-0502, VELA-1001

En tant que collaborateur, je déménage et change de banque : je le dis à Vela, elle met à jour mon adresse à la bonne date et envoie le changement de RIB en validation RH.

Critères d'acceptation
- Nouvelle version de person_personal_version à la date du déménagement.
- Changement de banque : contrôle de l'IBAN, validation RH, événement employee.bank_changed pour la paie (sans la valeur en clair).

Début de code
```ts
const ibanOk = (iban: string) => { const s = iban.replace(/\s/g, '').toUpperCase();
  const r = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  return BigInt(r) % 97n === 1n; };
```

Conseils dev
- Prévenir le salarié par mail sur son adresse personnelle et professionnelle à chaque changement de RIB (fraude au changement de RIB).

### VELA-0805 Documents du salarié
Priorité : P1 · Lot : R2 · Estimation : 5 j · Dépend de : VELA-0802

En tant que RH, je veux ranger contrats, avenants, attestations et justificatifs dans le dossier, avec des droits par catégorie.

Critères d'acceptation
- Stockage objet chiffré, catégories avec permission, antivirus à l'envoi, lien de téléchargement temporaire.
- Génération d'attestations à partir de modèles.

Début de code
```ts
const url = await s3.getSignedUrl('getObject', { Bucket: tenantBucket, Key: doc.key, Expires: 300 });
```

Conseils dev
- Une clé de stockage par tenant et document, jamais le nom de fichier d'origine dans la clé.

### VELA-0806 Profil public
Priorité : P2 · Lot : R4 · Estimation : 4 j · Dépend de : VELA-0802

En tant que collaborateur, je veux enrichir un profil public (compétences, projets, langues) visible de tous, avec mon rattachement et mon ancienneté.

Critères d'acceptation
- Champs publics séparés du dossier RH, modifiables par la personne seule.

Début de code
```sql
create table vela.public_profile (person_id uuid primary key, tenant_id uuid not null default vela.current_tenant(),
  headline text, skills text[], languages text[], about text);
```

Conseils dev
- Indexé dans la recherche globale (VELA-1401).

### VELA-0807 Drapeaux High potential et key people
Priorité : P1 · Lot : R1 · Estimation : 2 j · Dépend de : VELA-0802

En tant que RH, je veux marquer une personne High potential ou key people, visible des seuls RH, réutilisable en revue de rémunération, talent review et formation.

Critères d'acceptation
- talent_flag daté (déjà migré), permission talent.flags, filtre dans les listes et les campagnes.

Début de code
```sql
insert into vela.talent_flag(person_id, flag, valid_from, note) values (:leila, 'high_potential', '2027-11-01', 'Talent review 2027');
```

Conseils dev
- Jamais visible du collaborateur ni du manager sans droit explicite.
