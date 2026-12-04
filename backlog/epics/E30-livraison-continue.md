# E30 Livraison continue et gestion des nouveautés

Lot : R0 Fondations, puis R1. Une seule version de Vela pour tous les clients, des déploiements quotidiens sans coupure ni campagne de tests chez le client, des nouveautés que le client active quand il le décide. Voir 07-livraison-continue.md.

### VELA-3001 Fonctionnalités activables par client et par rôle
Priorité : P0 · Lot : R0 · Estimation : 5 j · Dépend de : VELA-0201, VELA-0401

En tant qu'équipe Vela, je veux pouvoir livrer une fonctionnalité désactivée, l'ouvrir progressivement ou la couper en urgence ; en tant qu'Admin HRIS, je veux activer une option pour mon entreprise, éventuellement pour certains rôles.

Critères d'acceptation
- Catalogue vela.feature (release ou option), choix du client dans vela.tenant_feature, décision par vela.feature_enabled (déjà migré et testé).
- Même décision côté API (requireFeature), front (liste des fonctionnalités actives chargée à la connexion) et assistant (les outils d'une option désactivée ne lui sont pas proposés).
- Interrupteurs release : pourcentage de déploiement stable par client, coupure d'urgence sans déploiement.

Début de code
```ts
// starter/apps/api/src/auth.ts
app.get('/v1/reporting/kpis/:code/peers', { preHandler: [requirePermission('reporting.benchmark'), requireFeature('reporting.benchmark')] }, handler);
// front : const { features } = useSession(); {features.has('reporting.benchmark') && <CompareButton />}
```

Conseils dev
- Pas de service tiers de feature flags au départ : la table suffit, elle est dans la même base, sous la même RLS, et lisible par l'assistant.
- Cache de 30 secondes par client côté API ; une coupure d'urgence prend effet en moins d'une minute.

### VELA-3002 Environnements : aperçu par pull request, recette, préproduction
Priorité : P0 · Lot : R0 · Estimation : 6 j · Dépend de : VELA-0003, VELA-0004

En tant que product owner, je veux une URL de démonstration pour chaque pull request, et une préproduction qui répète chaque mise en production sur une copie anonymisée.

Critères d'acceptation
- Chaque PR déploie une version jetable (API, front, base avec la seed Orféo), détruite à la fusion.
- La préproduction reçoit chaque nuit une copie anonymisée de la production ; les migrations y passent avant toute mise en production.

Début de code
```yaml
# .github/workflows/preview.yml (extrait)
on: { pull_request: { types: [opened, synchronize, closed] } }
jobs:
  preview:
    steps:
      - run: ./infra/preview.sh ${{ github.event.number }} ${{ github.event.action }}  # crée ou détruit pr-<n>.preview.vela.example
```

Conseils dev
- Base d'aperçu créée par clonage d'un modèle PostgreSQL déjà migré et peuplé : quelques secondes au lieu de minutes.
- Anonymisation partagée avec le bac à sable des grands comptes (VELA-2904).

### VELA-3003 Déploiement progressif et retour arrière automatique
Priorité : P1 · Lot : R1 · Estimation : 5 j · Dépend de : VELA-0004, VELA-0005

En tant qu'équipe d'exploitation, je veux qu'une nouvelle version reçoive d'abord une petite part du trafic et soit retirée automatiquement si les erreurs augmentent.

Critères d'acceptation
- Bascule 5 %, puis 100 % après 30 minutes si le taux d'erreur et la latence p95 restent dans les seuils ; sinon retour automatique à la version précédente et alerte.
- Les migrations étant compatibles avec les deux versions (VELA-0004), le retour arrière ne touche jamais la base.

Début de code
```bash
deploy --image "$IMAGE" --canary 5
sleep 1800
if healthy --max-error-rate 0.5 --max-p95-ms 400; then deploy --promote; else deploy --rollback && notify; fi
```

Conseils dev
- Commencer simple (deux révisions de conteneurs et un poids de trafic) avant d'introduire un outil dédié.

### VELA-3004 Tests de non régression automatiques des parcours métier
Priorité : P0 · Lot : R0 · Estimation : 6 j · Dépend de : VELA-0002, VELA-0102

En tant qu'équipe, je veux que les parcours clés soient testés automatiquement à chaque pull request, pour ne jamais demander à un client de refaire des tests de non régression.

Critères d'acceptation
- Tests de bout en bout Playwright sur les parcours de la démo (création de position, embauche de Leïla, absence, validation, réorganisation), en anglais et en français.
- Comparaison visuelle des écrans principaux sur mobile et PC ; toute différence non voulue bloque la PR.
- Tests de contrat de l'API (VELA-0002) et suite d'évaluation de l'assistant (VELA-1107) dans la même chaîne.

Début de code
```ts
test('Leïla : embauche puis visible dans l\'organigramme', async ({ page }) => {
  await loginAs(page, 'ines');
  await page.getByRole('button', { name: 'Vela' }).click();
  await page.getByRole('textbox').fill('Embauche Leïla Karimi sur le poste de cheffe de produit au 4 janvier');
  await page.getByRole('button', { name: 'Confirmer' }).click();
  await page.goto('/org-chart?asOf=2027-01-04');
  await expect(page.getByText('Leïla Karimi')).toBeVisible();
  await expect(page).toHaveScreenshot('org-chart-leila.png');
});
```

Conseils dev
- Les tests de la maquette (test/*.js) donnent déjà la liste des parcours à couvrir.
- Garder la suite sous 10 minutes en parallélisant ; un test instable est corrigé ou supprimé, jamais ignoré.

### VELA-3005 Compatibilité de l'API et dépréciations
Priorité : P0 · Lot : R0 · Estimation : 2 j · Dépend de : VELA-0301

En tant qu'intégrateur d'un client, je veux que mes intégrations ne cassent jamais sans préavis.

Critères d'acceptation
- La CI refuse toute rupture du contrat OpenAPI (oasdiff) ; une suppression passe par une dépréciation de 6 mois avec en têtes Deprecation et Sunset.
- Les clients API qui appellent une route dépréciée sont listés et prévenus.

Début de code
```ts
app.addHook('onSend', async (req, reply) => {
  const dep = req.routeOptions.config?.deprecated;
  if (dep) reply.header('Deprecation', `@${dep.since}`).header('Sunset', dep.sunset);
});
```

Conseils dev
- Les webhooks suivent la même règle : ajout de champs libre, suppression annoncée.

### VELA-3006 Centre des nouveautés et notes de version
Priorité : P1 · Lot : R1 · Estimation : 4 j · Dépend de : VELA-3001, VELA-1102

En tant qu'Admin HRIS, je vois ce qui est sorti, ce qui arrive et ce que je peux activer, avec l'impact chez moi ; j'active en un clic ou en le demandant à Vela.

Critères d'acceptation
- Page Nouveautés alimentée par le catalogue vela.feature et les notes de version ; badge sur les nouveautés non lues.
- Activation avec aperçu d'impact (dryRun) et retour arrière ; à la voix : « Active le benchmark pour les HRBP et la DRH ».
- Notes de version hebdomadaires générées à partir des pull requests fusionnées (niveau standard), relues par le produit, en anglais et en français.

Début de code
```ts
app.put('/v1/features/:code', { schema: { operationId: 'setFeature', querystring: DryRun,
  params: z.object({ code: z.string() }), body: z.object({ enabled: z.boolean(), roleIds: z.array(z.guid()).optional() }) },
  config: { agent: { tier: 'standard', mutating: true } }, preHandler: requirePermission('admin.features') }, handler);
```

Conseils dev
- Chaque pull request qui touche l'utilisateur porte un court texte de note de version dans sa description : c'est la matière première des notes.

### VELA-3007 Cycle de vie des interrupteurs
Priorité : P1 · Lot : R1 · Estimation : 2 j · Dépend de : VELA-3001

En tant qu'équipe, je veux que les interrupteurs techniques disparaissent après le déploiement complet, pour ne pas recréer des versions par client.

Critères d'acceptation
- Chaque interrupteur release a une date de suppression ; la CI échoue quand elle est dépassée.
- Revue mensuelle des options client : celles activées par presque tous deviennent le comportement standard, avec annonce.

Début de code
```sql
select code from vela.feature where kind = 'release' and remove_after < current_date; -- doit être vide en CI
```

Conseils dev
- Un interrupteur se retire en deux pull requests : la première ouvre à 100 %, la seconde supprime le code mort.

### VELA-3008 Aperçu anticipé des refontes d'écran
Priorité : P2 · Lot : R2 · Estimation : 3 j · Dépend de : VELA-3001, VELA-3006

En tant qu'Admin HRIS, je peux activer une refonte d'écran pour l'équipe RH quelques semaines avant la bascule générale, pour préparer la communication interne.

Critères d'acceptation
- Interrupteur release activable par rôle par le client pendant la période d'aperçu, bascule générale à la date annoncée.

Début de code
```sql
insert into vela.tenant_feature(feature_code, enabled, role_ids) values ('orgchart.v2', true, array[:hr_role]);
```

Conseils dev
- Pas d'aperçu au delà de 4 semaines : l'objectif reste une seule version pour tous.
