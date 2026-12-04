# E11 Assistant Vela et passerelle IA

Lot : R1 Socle RH. Objectif : toute action peut se faire en conversation, avec des coûts maîtrisés et sans aucun privilège pour l'IA. Code : starter/apps/api/src/ai.

### VELA-1101 Passerelle IA : niveaux, mesure et budget
Priorité : P0 · Lot : R1 · Estimation : 5 j · Dépend de : VELA-0007

En tant que dirigeant de Vela, je veux que chaque appel à un modèle passe par une passerelle qui choisit le modèle selon la tâche, mesure le coût et applique un budget par client.

Critères d'acceptation
- Niveaux fast, standard, deep configurables (amorcé dans gateway.ts), cache du prompt système.
- ai_usage rempli à chaque appel ; tableau de bord interne du coût par client et par salarié.
- Budget mensuel : dégradation à 80 %, blocage des usages non essentiels à 100 %, alerte.

Début de code
```ts
// starter/apps/api/src/ai/gateway.ts
const res = await complete(db, { tier: 'fast', feature: 'voice.intent', system: INTENT_PROMPT,
  messages: [{ role: 'user', content: transcript }], maxTokens: 300 }, { personId });
```

Conseils dev
- Grille de prix en configuration, revue à chaque changement de tarif des fournisseurs.
- Ne jamais appeler un SDK de modèle en dehors de la passerelle : règle de lint (import interdit ailleurs).

### VELA-1102 Outils générés depuis l'API et cartes de confirmation
Priorité : P0 · Lot : R1 · Estimation : 6 j · Dépend de : VELA-1101, VELA-0301

En tant qu'utilisateur, je demande une action, Vela l'exécute avec mes droits et me montre l'impact avant toute écriture.

Critères d'acceptation
- Les routes marquées config.agent deviennent des outils (amorcé dans agent.ts).
- Les écritures sont jouées en dryRun ; l'action en attente est stockée en base avec expiration (15 min) ; la confirmation exécute l'appel réel.
- Les actions confirmées portent actor_type = assistant et l'identifiant de conversation dans l'audit.

Début de code
```sql
create table vela.assistant_pending_action (id uuid primary key, tenant_id uuid not null default vela.current_tenant(),
  person_id uuid not null, conversation_id uuid not null, operation_id text not null, args jsonb not null,
  preview jsonb not null, expires_at timestamptz not null default now() + interval '15 minutes');
```

Conseils dev
- Tester chaque outil avec un utilisateur sans droit : l'assistant doit recevoir le 403 et l'expliquer, jamais le contourner.

### VELA-1103 Interface de conversation
Priorité : P0 · Lot : R1 · Estimation : 6 j · Dépend de : VELA-1102, VELA-0102

En tant qu'utilisateur, je veux ouvrir Vela depuis n'importe quel écran, écrire ou parler, voir les réponses en streaming, les cartes de confirmation et les liens vers les écrans concernés.

Critères d'acceptation
- Panneau latéral sur PC, plein écran sur mobile, historique des conversations.
- Réponses en streaming, cartes d'action, sources citées (« d'après la fiche de Hugo au 4 déc. »).

Début de code
```ts
// côté API : répondre en Server-Sent Events
reply.raw.writeHead(200, { 'content-type': 'text/event-stream' });
for await (const ev of runAssistantStream(app, req.ctx, history)) reply.raw.write(`data: ${JSON.stringify(ev)}\n\n`);
```

Conseils dev
- Reprendre les patterns de la maquette (assistant.tsx) : suggestions contextuelles, interruption possible.

### VELA-1104 Routage d'intention et outils par module
Priorité : P1 · Lot : R1 · Estimation : 4 j · Dépend de : VELA-1102

En tant qu'équipe, je veux qu'un premier appel fast détermine le module et la complexité, afin de ne charger que les outils utiles et de n'utiliser le niveau deep que si nécessaire.

Critères d'acceptation
- Sortie structurée : module, intention, besoin d'écriture, niveau conseillé.
- Gain mesuré sur la suite d'évaluation : coût moyen par échange divisé au moins par deux à qualité égale.

Début de code
```ts
const Intent = z.object({ module: z.enum(['absences','people','positions','recruiting','forms','reporting','admin','other']),
  writes: z.boolean(), tier: z.enum(['fast','standard','deep']) });
// réponse du niveau fast validée par Intent.parse ; outils filtrés par tag OpenAPI = module
```

Conseils dev
- Les réponses en lecture simple (« combien de jours me reste t il ») sont traitées par le moteur local sans modèle.

### VELA-1105 Second fournisseur et résidence des données
Priorité : P1 · Lot : R1 · Estimation : 5 j · Dépend de : VELA-1101

En tant que DSI, je veux savoir où mes données sont traitées par l'IA, et pouvoir exiger un fournisseur européen.

Critères d'acceptation
- Fournisseur Anthropic configurable en API directe ou Amazon Bedrock région UE, selon contrat.
- Fournisseur Mistral branché derrière LlmProvider avec son SDK officiel ; choix par client et par niveau.
- Même suite d'évaluation passée sur chaque combinaison avant mise en service.

Début de code
```ts
// gateway.ts : providers.mistral = new MistralProvider(); config par tenant :
// tenant.settings.ai = { fast: { provider: 'mistral', model: '...' }, deep: { provider: 'anthropic', model: 'claude-opus-5-5' } }
```

Conseils dev
- Normaliser les formats (messages, outils, usage) à l'entrée et à la sortie de chaque fournisseur, et tester les appels d'outils de chacun.

### VELA-1106 Réponses sur les politiques RH
Priorité : P1 · Lot : R1 · Estimation : 6 j · Dépend de : VELA-1102, VELA-1603

En tant que collaborateur, je demande « combien de jours pour un mariage ? » et Vela répond d'après la politique de mon pays, en citant le document.

Critères d'acceptation
- Documents de politique ajoutés par l'Admin HRIS, découpés et indexés (recherche plein texte et vectorielle dans PostgreSQL avec pgvector).
- Réponse citée, filtrée par pays et entité de la personne ; « je ne sais pas » si rien de pertinent.

Début de code
```sql
create extension if not exists vector;
create table vela.policy_chunk (id uuid primary key default gen_random_uuid(), tenant_id uuid not null default vela.current_tenant(),
  document_id uuid not null, country_code char(2), content text not null, embedding vector(1024));
```

Conseils dev
- Niveau standard suffit ; garder le document entier en contexte quand il est court, c'est plus fiable que le découpage.

### VELA-1107 Suite d'évaluation de l'assistant
Priorité : P0 · Lot : R1 · Estimation : 4 j · Dépend de : VELA-1102

En tant qu'équipe, je veux rejouer automatiquement 100 demandes types par persona à chaque changement de prompt ou de modèle, afin de ne jamais dégrader la qualité.

Critères d'acceptation
- Jeu de cas (demande, données de la seed, résultat attendu : outil appelé, arguments, réponse), en anglais et français.
- Score par niveau et par fournisseur, coût par cas, rapport en CI sur demande.

Début de code
```ts
// evals/cases/absences.yaml
// - persona: hugo  ask: "Pose-moi vendredi prochain"  expect: { tool: requestAbsence, args: { type: CP } }
for (const c of cases) { const r = await runAssistant(app, ctxFor(c.persona), [{ role: 'user', content: c.ask }]);
  score(c, r); }
```

Conseils dev
- Reprendre les 28 commandes vocales testées dans la maquette comme premiers cas.

### VELA-1108 Explicabilité : ce que Vela a fait
Priorité : P1 · Lot : R1 · Estimation : 3 j · Dépend de : VELA-1102, VELA-0501

En tant qu'utilisateur, je veux demander « qu'as tu fait hier ? » et voir la liste des actions faites via Vela, avec les données utilisées.

Critères d'acceptation
- Historique des actions de l'assistant par utilisateur, lien vers l'audit et l'objet modifié.

Début de code
```sql
select at, entity, action, after from vela.audit_log
where actor->>'type' = 'assistant' and actor->>'on_behalf_of' = :me order by at desc limit 50;
```

Conseils dev
- Les lectures faites par l'assistant sont aussi utiles à tracer (quels dossiers il a consultés), dans une table séparée.
