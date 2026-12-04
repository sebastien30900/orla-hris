# IA et voix dans l'architecture

L'IA n'est pas un module ajouté à la fin : elle est un client de l'API comme un autre, avec un routage de modèles maîtrisé et des coûts mesurés. Code d'amorçage : starter/apps/api/src/ai/gateway.ts et agent.ts.

## 1. L'assistant n'a pas d'accès privilégié

- Les outils de l'assistant sont générés automatiquement à partir des routes de l'API marquées config.agent (nom, description, schéma d'entrée). Ajouter une route à l'API l'ajoute à l'assistant, sans code spécifique.
- L'assistant appelle ces routes avec l'identité de l'utilisateur. Les droits, les périmètres et les exceptions s'appliquent exactement comme dans l'interface.
- Toute route qui écrit est d'abord appelée en dryRun. L'assistant reçoit l'impact (« 3 personnes changent de manager, validation CEO requise »), l'interface affiche une carte de confirmation, et seule la confirmation de l'utilisateur (clic ou « oui » à la voix) déclenche l'écriture réelle.
- Chaque écriture faite via l'assistant est marquée dans l'audit (actor_type = assistant, identifiant de conversation), ce qui permet de répondre à « qu'a fait l'IA et sur quelle donnée ».

## 2. Routage par niveau de modèle

Chaque fonctionnalité déclare un niveau, la configuration choisit le modèle. Changer de modèle ou de fournisseur ne demande aucune modification de code.

| Niveau | Usages dans Vela | Modèle par défaut |
|---|---|---|
| fast | Intention d'une commande vocale, routage vers le bon module, classement d'un ticket RH, extraction d'un champ, traduction d'une phrase, détection d'objectif non SMART | claude-haiku-5-5 |
| standard | Reformulation d'un feedback, rédaction d'une offre, aide au remplissage d'un formulaire, résumé d'entretien, réponse sur une politique RH | claude-sonnet-5-5 |
| deep | Assistant avec outils (création de position, réorganisation, droits, campagnes), analyses de reporting, calibration | claude-opus-5-5 |

Règles d'économie :
- Un premier appel fast identifie l'intention et ne charge que les outils du module concerné ; beaucoup de demandes s'arrêtent là (lecture simple, navigation).
- Le prompt système et la liste d'outils sont stables et mis en cache : la partie répétée d'une conversation coûte une fraction du prix normal.
- Les réponses fréquentes et déterministes (solde de congés, politique de télétravail) passent par le moteur local avant tout appel de modèle, comme dans la maquette.
- Les traitements de masse non urgents (analyse de 300 entretiens, veille des salaires publiés) utilisent le traitement par lots, moitié prix.

## 3. Mesure et budget

- Chaque appel écrit dans ai_usage : client, personne, conversation, fonctionnalité, niveau, modèle, tokens, coût.
- Budget mensuel par client : à 80 %, le niveau deep descend en standard ; à 100 %, seules les fonctionnalités essentielles restent actives et l'Admin HRIS est prévenu.
- Tableau de bord interne : coût IA par client et par salarié, pour piloter la marge et ajuster le prix.

Estimation pour un client de 300 salariés (tarifs publics Anthropic de novembre 2026, en dollars, cache actif) :

| Population | Usage mensuel supposé | Niveau | Coût estimé |
|---|---|---|---|
| 270 collaborateurs | 5 échanges chacun | fast et standard | environ 15 $ |
| 30 managers | 20 échanges chacun | deep | environ 50 $ |
| 5 RH et admins | 200 échanges chacun | deep | environ 80 $ |
| Traitements de fond | veille, alertes, résumés | lots | environ 20 $ |
| Total | | | environ 165 $ par mois, soit 0,50 € par salarié |

Hypothèse : un échange deep coûte environ 0,08 $ (trois appels de modèle, 15 000 tokens d'entrée en grande partie en cache, 1 000 tokens de sortie). À comparer à un prix de vente de SIRH de l'ordre de 8 à 15 € par salarié et par mois : l'IA reste sous 5 % du prix si le routage est respecté. Sans routage (tout en deep, sans cache), le même usage coûterait 5 à 10 fois plus.

## 4. Multi fournisseurs et souveraineté

- Interface LlmProvider unique. Fournisseur par défaut : Claude via Amazon Bedrock avec traitement en Union européenne (profils d'inférence UE), puisque l'API directe d'Anthropic n'offre pas de région UE à ce jour (à revérifier au moment du choix). L'API directe reste possible pour les clients qui n'exigent pas la résidence UE.
- Second fournisseur européen (Mistral) branché derrière la même interface, utilisable par niveau ou par client.
- Pour un client qui exige un hébergement qualifié SecNumCloud : modèle open weights hébergé dans le même environnement qualifié, branché comme un fournisseur de plus. Les fonctionnalités restent les mêmes, la qualité est à mesurer niveau par niveau.
- Une suite d'évaluation (questions types de chaque persona, réponses attendues) est rejouée à chaque changement de modèle ou de prompt pour vérifier que la qualité tient.

## 5. Voix

Comparatif détaillé des fournisseurs, architecture et coûts : 08-voix-acteurs-et-architecture.md.

- Dictée et commandes : reconnaissance vocale en streaming par un fournisseur hébergé en UE (Gladia par défaut, Voxtral et Speechmatics en alternatives), derrière une interface SpeechProvider. Pas de reconnaissance du navigateur, qui envoie l'audio à un tiers sans contrôle.
- Pipeline : audio, transcription, intention (niveau fast), puis soit action directe en lecture, soit assistant (niveau deep) pour les actions.
- Synthèse vocale optionnelle pour les réponses courtes sur mobile.
- L'audio n'est pas conservé : seule la transcription est gardée dans la conversation, avec la même durée de conservation que le reste.

## 6. RGPD et IA

- Contrats de sous-traitance avec chaque fournisseur, sans entraînement sur les données des clients, liste des sous-traitants publiée.
- Minimisation : l'assistant ne reçoit que les champs renvoyés par l'API pour la question posée, jamais un export de base.
- Pas de décision automatisée au sens de l'article 22 : l'IA propose, un humain valide.
- AI Act : les usages RH de type recrutement et évaluation sont classés à haut risque. Prévoir dès le départ la documentation, la journalisation, la supervision humaine et l'information des personnes (story dédiée dans E05).
