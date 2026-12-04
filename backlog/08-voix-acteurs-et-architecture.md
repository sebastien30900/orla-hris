# Voix : acteurs du marché et architecture

Demande de Sébastien (4 déc. 2026) : intégrer la voix de la façon la plus fluide possible, avec les bons acteurs au meilleur prix. Prix relevés début décembre 2026 sur les pages publiques des fournisseurs et sur des comparatifs, à revérifier au moment de signer : plusieurs offres sont en promotion ou en préversion.

## Le besoin de Vela n'est pas celui d'un centre d'appels

La voix dans Vela, c'est surtout trois usages :
1. Commande courte : « Valide les congés de Hugo », « Pose moi vendredi ». 3 à 10 secondes de parole, une carte de confirmation à l'écran.
2. Dictée longue : fiche d'entretien de recrutement, entretien annuel, feedback. 1 à 10 minutes, texte rangé dans un formulaire.
3. Conversation mains libres, plus tard : remplir un formulaire guidé en dialoguant, sur mobile.

L'utilisateur a un écran devant lui. La réponse de Vela est d'abord visuelle (carte, liste, formulaire prérempli), la voix de retour est un plus. Conséquence : pas besoin d'un modèle « parole vers parole » de type centre d'appels, coûteux, hébergé aux États-Unis et opaque. On assemble trois briques remplaçables : reconnaissance vocale en streaming, l'assistant Vela existant (avec ses droits, son audit et ses cartes de confirmation), et une synthèse vocale optionnelle.

## Comparatif des fournisseurs

### Reconnaissance vocale en temps réel

| Fournisseur | Origine | Hébergement UE | Prix temps réel | Points forts | Réserves |
|---|---|---|---|---|---|
| Gladia (Solaria-3) | France | Région eu-west par session, options sur site (offre Pro) | 0,38 € par heure | Éditeur français, bon en français, vocabulaire personnalisé, 50 € offerts pour tester | Diarisation en temps réel en option payante |
| Mistral Voxtral Realtime 3 | France | API Mistral, région à confirmer | 0,008 $ par minute (0,48 $ par heure) | Même fournisseur que le LLM de repli, batch très bon marché (0,0035 $ par minute) | Préversion publique en décembre 2026 |
| Speechmatics | Royaume-Uni | Point d'accès eu.rt.speechmatics.com | 0,30 $ par heure (prix d'introduction) | Très bon sur les accents, historique solide | Prix d'introduction, à confirmer |
| Deepgram Nova-3 | États-Unis | Point d'accès api.eu.deepgram.com, auto hébergement en offre Enterprise | 0,0048 $ par minute en promotion, 0,0077 $ ensuite | Latence très faible, écosystème riche | Société américaine (Cloud Act) |
| Soniox | États-Unis | Point d'accès UE sur demande | 0,12 $ par heure | Le moins cher | Société américaine, moins connue |
| Gradium (issu de Kyutai) | France | eu.api.gradium.ai avec mode de résidence stricte | 0,22 à 0,32 $ par heure | Français, très faible latence | Jeune société, 5 langues |
| Reconnaissance du navigateur (Web Speech API) | | Non maîtrisé | Gratuit | | À exclure : audio envoyé à un tiers sans contrat, qualité variable |

### Synthèse vocale (optionnelle)

| Fournisseur | Origine | Hébergement UE | Prix | Remarque |
|---|---|---|---|---|
| Mistral Voxtral Speech 3 | France | API Mistral UE | 13 $ par million de caractères | Le moins cher, préversion |
| Gradium | France | Résidence stricte UE | 30 à 44 $ par million de caractères | Premier son en 64 ms, le plus rapide mesuré |
| Deepgram Aura-2 | États-Unis | Point d'accès UE | 30 $ par million de caractères | Voix françaises disponibles |
| ElevenLabs | États-Unis | Environnement UE en offre Enterprise seulement | Non communiqué | Excellente qualité, cher et UE réservée aux grands contrats |

### Orchestration temps réel

| Option | Usage | Coût |
|---|---|---|
| Passerelle WebSocket maison | Commande courte et dictée (appui pour parler) | Inclus dans l'infrastructure de l'API |
| LiveKit Agents, auto hébergé (licence Apache 2.0) | Conversation mains libres : WebRTC, détection de fin de tour, interruption de Vela par l'utilisateur | Quelques centaines d'euros de serveurs par mois à grande échelle |
| LiveKit Cloud | Même chose en service managé | Gratuit jusqu'à 1 000 minutes, puis 50 $ par mois et 0,01 $ par minute ; région UE à vérifier |
| Modèles parole vers parole (type OpenAI Realtime) | Agents téléphoniques | Écarté : hébergement et contrôle insuffisants, pas de carte de confirmation, coût élevé |

## Recommandation

1. Reconnaissance vocale : Gladia en principal (français, hébergé en UE, prix bas, éditeur stable), Voxtral Realtime en challenger dès sa sortie de préversion, Speechmatics en secours. Les trois derrière l'interface SpeechProvider, le choix se fait par configuration et peut différer par client.
2. Décision par un banc d'essai, pas sur catalogue : 200 commandes RH réelles enregistrées par l'équipe en français et en anglais, avec noms propres de la seed Orféo. On mesure le taux d'erreur sur les noms, la latence p95 du texte final et le coût. Une demi journée de mesure évite un mauvais choix pour des années.
3. Synthèse vocale : Voxtral Speech pour le coût, Gradium si la latence perçue compte (mode mains libres). Désactivée par défaut, c'est une option client.
4. Orchestration : passerelle WebSocket maison pour l'appui pour parler (lot R1), LiveKit Agents auto hébergé en France pour le mode mains libres (lot R4). Pas de dépendance à un service d'orchestration américain.
5. Environnement SecNumCloud : modèles ouverts de Kyutai ou offre sur site de Gladia, hébergés dans le même périmètre, branchés comme un fournisseur de plus.

## Architecture

```
 Téléphone ou PC                           Infrastructure Vela (France)                      Fournisseurs UE
 +-----------------+   WebSocket ou       +--------------------------------+
 | Micro, appui    |   WebRTC (Opus)      | Passerelle voix                |   streaming   +------------------+
 | pour parler,    | -------------------> |  - authentification            | ------------> | Reconnaissance   |
 | détection de    |                      |  - vocabulaire du client       | <------------ | (Gladia, Voxtral)|
 | silence locale  | <--- texte partiel --|    (noms, sites, départements) |  texte partiel+------------------+
 +-----------------+                      |  - aucun audio conservé        |
        ^                                 +---------------+----------------+
        |                                                 | texte final
        |  carte de confirmation,                         v
        |  réponse texte                  +--------------------------------+   +------------------+
        +-------------------------------- | Assistant Vela (existant)      |-->| Passerelle IA    |
        |                                 | intention fast, outils = API,  |   | (niveaux de      |
        |  audio de la réponse (option)   | droits, dryRun, audit          |   |  modèles)        |
        +-------------------------------- | Synthèse vocale optionnelle    |-->| Voxtral Speech   |
                                          +--------------------------------+   +------------------+
```

Objectifs de fluidité :
- Premier mot transcrit affiché en moins de 300 ms, l'utilisateur voit qu'il est compris.
- Texte final moins de 500 ms après la fin de la parole.
- Carte de confirmation en moins de 1,5 s pour une commande simple (intention au niveau fast, outil en lecture ou dryRun).
- Réponse vocale, si activée, commencée en moins d'une seconde après la carte.

Ce qui rend la voix fiable, plus que le choix du fournisseur :
- Le vocabulaire du client (noms des 300 salariés, sites, départements) envoyé au démarrage de chaque session : c'est ce qui fait passer « Inès Haddad » au lieu de « Inès a dade ».
- La correction par les données : si la transcription donne « Hugo Martain », l'assistant cherche la personne la plus proche dans le périmètre et la propose sur la carte.
- La confirmation visuelle systématique avant toute écriture : une erreur de transcription ne produit jamais d'action.

## Coût pour un client de 300 salariés

| Usage mensuel | Minutes | Coût de reconnaissance |
|---|---|---|
| Commandes courtes (collaborateurs, managers, RH) | environ 800 | environ 6 € |
| Dictées hors campagne | environ 500 | environ 4 € |
| Mois de campagne d'évaluation (30 managers, 10 entretiens dictés de 10 min) | environ 3 000 de plus | environ 20 € de plus |
| Synthèse vocale si activée (2 000 réponses de 150 caractères) | | 4 à 13 € |
| Total | | 10 à 45 € par mois, soit moins de 0,15 € par salarié |

La voix coûte peu ; le poste qui compte reste le modèle de langage, maîtrisé par le routage par niveau (04-ia-et-voix.md).

## Sources

- Comparatif des fournisseurs voix hébergés en UE, 30 nov. 2026 : https://micdrop.dev/blog/eu-hosted-voice-ai-providers-gdpr
- Tarifs Gladia : https://www.gladia.io/pricing
- Tarifs Voxtral 3 : https://www.eesel.ai/blog/voxtral-3-pricing
- Tarifs Deepgram : https://toolchase.com/tool/deepgram/
- Tarifs LiveKit, nov. 2026 : https://micdrop.dev/blog/livekit-pricing
