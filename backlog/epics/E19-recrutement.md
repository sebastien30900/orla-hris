# E19 Recrutement

Lot : R3. Du besoin à l'embauche, sans ressaisie : le recrutement part d'une position et finit par la création du contrat qui déclenche l'onboarding.

### VELA-1901 Besoin de recrutement depuis une position
Priorité : P0 · Lot : R3 · Estimation : 3 j · Dépend de : VELA-0702

En tant que manager, je demande un recrutement sur une position vacante ; une fois validée, elle est affectée à un recruteur.

Critères d'acceptation
- Une réquisition par position (ou plusieurs positions identiques regroupées), statut, recruteur affecté, date cible.
- La position apparaît « à recruter » dans l'organigramme.

Début de code
```sql
create table recruiting.requisition (id uuid primary key default gen_random_uuid(), tenant_id uuid not null default vela.current_tenant(),
  position_ids uuid[] not null, recruiter_person_id uuid, hiring_manager_person_id uuid not null,
  status text not null default 'open' check (status in ('draft','open','on_hold','filled','cancelled')), target_date date);
```

Conseils dev
- Le recruteur ne voit que ses réquisitions : périmètre spécifique, pas la hiérarchie.

### VELA-1902 Offre rédigée avec Vela, une annonce pour plusieurs positions
Priorité : P0 · Lot : R3 · Estimation : 5 j · Dépend de : VELA-1901, VELA-0604

En tant que recruteur, je génère l'annonce à partir de la fiche de poste et d'un modèle, en anglais et français, avec une fourchette de salaire issue de la bande.

Critères d'acceptation
- Modèles d'annonce par client, génération niveau standard, édition, versions.
- Contrôle de langage non discriminant et mentions légales du pays.

Début de code
```ts
const ad = await complete(db, { tier: 'standard', feature: 'recruiting.job_ad', system: AD_PROMPT,
  messages: [{ role: 'user', content: JSON.stringify({ profile, band, template, lang }) }] }, who);
```

Conseils dev
- La transparence salariale européenne impose d'afficher une fourchette : prévoir le champ dès maintenant.

### VELA-1903 Multidiffusion
Priorité : P1 · Lot : R3 · Estimation : 6 j · Dépend de : VELA-1902

En tant que recruteur, je publie sur la page carrière et les jobboards en un clic, et je vois d'où viennent les candidats.

Critères d'acceptation
- Page carrière hébergée par Vela, flux XML standard, connecteur vers un agrégateur de multidiffusion.
- Source de chaque candidature enregistrée.

Début de code
```ts
app.get('/careers/:tenant/jobs.xml', async (req, reply) => reply.type('application/xml').send(toJobFeed(await openJobs(req.params.tenant))));
```

Conseils dev
- Passer par un agrégateur au départ plutôt que des connecteurs directs un par un.

### VELA-1904 Suivi des candidats
Priorité : P0 · Lot : R3 · Estimation : 8 j · Dépend de : VELA-1901

En tant que recruteur, je suis les candidats par étape (Candidat, Présélection, Entretien, Offre, Embauché, Refusé), en glisser déposer ou à la voix, avec vu ou non vu et note de 1 à 5.

Critères d'acceptation
- Étapes paramétrables, déplacement par glisser déposer et par « passe Inès Royer en présélection ».
- Vu ou non vu par recruteur, notes et commentaires, CV analysé (champs extraits par le niveau fast).

Début de code
```sql
create table recruiting.application (id uuid primary key default gen_random_uuid(), tenant_id uuid not null default vela.current_tenant(),
  requisition_id uuid not null, candidate_id uuid not null, stage text not null default 'applied',
  rating smallint check (rating between 1 and 5), source text, seen_by uuid[] not null default '{}', created_at timestamptz default now());
```

Conseils dev
- La note de l'IA n'existe pas : l'IA résume et compare au besoin, la notation reste humaine (AI Act, VELA-0506).

### VELA-1905 Entretiens : créneaux et fiche dictée
Priorité : P0 · Lot : R3 · Estimation : 6 j · Dépend de : VELA-1904, VELA-1201

En tant que recruteur, j'envoie au candidat les créneaux libres du manager ; après l'entretien, je dicte ma fiche et Vela la range dans la grille d'évaluation.

Critères d'acceptation
- Lecture des disponibilités Google ou Microsoft, invitation envoyée, rappel.
- Fiche d'entretien structurée par compétence, dictée puis relue.

Début de code
```ts
const free = await calendar.freeBusy({ people: [managerEmail], from, to });
const slots = proposeSlots(free, { durationMin: 45, count: 5, workingHours: [9, 18] });
```

Conseils dev
- Connexion agenda par compte de service avec délégation, gérée par la DSI du client.

### VELA-1906 Point au hiring manager
Priorité : P1 · Lot : R3 · Estimation : 3 j · Dépend de : VELA-1905

En tant que recruteur, je dis « Envoie un point au hiring manager » et Vela prépare un message avec les candidats avancés, comptes rendus et liens CV, que je relis avant envoi.

Critères d'acceptation
- Brouillon niveau standard, relu et envoyé par le recruteur ; réponse du manager rattachée à la réquisition.

Début de code
```ts
const draft = await complete(db, { tier: 'standard', feature: 'recruiting.update', system: UPDATE_PROMPT,
  messages: [{ role: 'user', content: JSON.stringify(shortlist) }] }, who);
```

Conseils dev
- Aucun envoi sans clic humain.

### VELA-1907 Embauche et refus en masse
Priorité : P0 · Lot : R3 · Estimation : 5 j · Dépend de : VELA-1904, VELA-0801

En tant que recruteur, je passe un candidat en embauché, ce qui crée la personne, le contrat et l'affectation, et j'envoie les refus aux autres en une fois.

Critères d'acceptation
- Embauche : appel de POST /v1/hires avec les données du candidat, événement candidate.hired puis employee.hired, onboarding lancé.
- Refus groupés personnalisés, l'offre reste ouverte s'il reste des positions.

Début de code
```ts
on('candidate.hired', async (e) => callOp(app, systemCtx(e.tenantId), ops.createHire, { body: toHire(e.data) }, false));
```

Conseils dev
- La rémunération proposée alimente le benchmark (E26) avec le consentement du candidat.

### VELA-1908 Vivier et mobilité interne
Priorité : P2 · Lot : R3 · Estimation : 6 j · Dépend de : VELA-1904, VELA-1401

En tant que recruteur, Vela me propose des candidats du vivier et des collaborateurs internes qui correspondent au poste.

Critères d'acceptation
- Correspondance par compétences et historique, explication de chaque suggestion ; un collaborateur n'est proposé que s'il a activé sa visibilité mobilité.

Début de code
```sql
select c.id from recruiting.candidate c where c.pool_consent_until > current_date
order by similarity(c.skills_text, :job_text) desc limit 20;
```

Conseils dev
- Le sourcing externe (LinkedIn) passe par les intégrations officielles du partenaire, jamais par du scraping.

### VELA-1909 RGPD des candidats
Priorité : P0 · Lot : R3 · Estimation : 2 j · Dépend de : VELA-1904, VELA-0503

En tant que candidat, je suis informé de l'usage de mes données et de l'IA, et mes données sont supprimées après 2 ans sauf accord pour le vivier.

Critères d'acceptation
- Mentions sur le formulaire de candidature, consentement vivier daté, purge automatique.

Début de code
```sql
update recruiting.candidate set anonymized_at = now(), email = null, phone = null, cv_key = null
where last_activity < now() - interval '24 months' and (pool_consent_until is null or pool_consent_until < current_date);
```

Conseils dev
- Faire valider les mentions par le DPO du premier client.
