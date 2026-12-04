# E12 Voix

Lot : R1 puis R4. Objectif : parler à Vela comme à un collègue, depuis le téléphone, pour agir et pour remplir les formulaires. Comparatif des fournisseurs et architecture : 08-voix-acteurs-et-architecture.md.

### VELA-1201 Dictée et commande vocale
Priorité : P0 · Lot : R1 · Estimation : 6 j · Dépend de : VELA-1103, VELA-1101

En tant que manager sur mobile, j'appuie sur le micro et je dis « Valide les congés de Hugo », Vela comprend et me montre la carte de confirmation.

Critères d'acceptation
- Passerelle WebSocket : audio Opus du navigateur vers le fournisseur de reconnaissance hébergé en UE (Gladia par défaut, choisi par VELA-1204), derrière l'interface SpeechProvider.
- Texte partiel affiché en moins de 300 ms, texte final moins de 500 ms après la fin de la parole, carte de confirmation en moins de 1,5 s pour une commande simple.
- Anglais et français, vocabulaire du client (noms des personnes, sites, départements) injecté pour fiabiliser les noms propres.
- L'audio n'est pas stocké.

Début de code
```ts
export interface SpeechProvider {
  stream(audio: AsyncIterable<Uint8Array>, opts: { lang: 'en' | 'fr'; vocabulary: string[] }): AsyncIterable<{ text: string; final: boolean }>;
}
// côté navigateur : MediaRecorder en opus, envoi par WebSocket vers /v1/voice/stream
```

Conseils dev
- Ne pas utiliser la reconnaissance vocale du navigateur (envoi à un tiers non maîtrisé, qualité variable).
- Comparer deux fournisseurs sur un échantillon de commandes RH réelles enregistrées par l'équipe (taux d'erreur sur les noms propres).

### VELA-1204 Banc d'essai des fournisseurs de reconnaissance vocale
Priorité : P0 · Lot : R1 · Estimation : 2 j · Dépend de : aucune

En tant qu'équipe, je veux choisir le fournisseur de reconnaissance sur des mesures, pas sur un catalogue.

Critères d'acceptation
- 200 commandes et 10 dictées RH enregistrées par l'équipe, en français et en anglais, avec les noms propres de la seed Orféo.
- Mesure pour Gladia, Voxtral Realtime, Speechmatics et Deepgram (points d'accès UE) : taux d'erreur global et sur les noms propres, latence p95 du partiel et du final, coût par heure.
- Décision écrite (ADR) et fournisseur de secours désigné.

Début de code
```ts
for (const provider of [gladia, voxtral, speechmatics, deepgram]) for (const clip of clips) {
  const t0 = performance.now(); let first = 0, text = '';
  for await (const r of provider.stream(readOpus(clip.file), { lang: clip.lang, vocabulary: ORFEO_NAMES })) {
    if (!first) first = performance.now() - t0; if (r.final) text += r.text + ' ';
  }
  results.push({ provider: provider.name, clip: clip.id, wer: wer(clip.expected, text), nameErrors: names(clip, text), firstMs: first });
}
```

Conseils dev
- Utiliser les crédits gratuits des fournisseurs ; prévenir Sébastien avant toute dépense.

### VELA-1202 Remplir un formulaire à la voix
Priorité : P1 · Lot : R4 · Estimation : 5 j · Dépend de : VELA-1201, VELA-2201

En tant que manager, je remplis l'entretien annuel en parlant ; Vela range mes propos dans les bonnes rubriques, reformule si je le demande, et je relis avant d'envoyer.

Critères d'acceptation
- Discussion guidée rubrique par rubrique, interruption possible, préremplissage puis relecture, envoi par clic.
- Explication de l'échelle de notation à la demande.

Début de code
```ts
const Fill = z.object({ answers: z.array(z.object({ questionId: z.string(), text: z.string().optional(), rating: z.number().optional() })) });
// niveau standard, sortie structurée validée par Fill.parse, jamais d'envoi automatique
```

Conseils dev
- Reprendre la logique de src/formVoice.ts de la maquette.

### VELA-1203 Réponses vocales
Priorité : P3 · Lot : R6 · Estimation : 3 j · Dépend de : VELA-1201

En tant qu'utilisateur mains occupées, je veux entendre les réponses courtes de Vela.

Critères d'acceptation
- Synthèse vocale optionnelle (option client désactivée par défaut), réponses de moins de 30 secondes seulement.
- Fournisseur Voxtral Speech (coût) ou Gradium (latence), derrière l'interface TtsProvider.

Début de code
```ts
export interface TtsProvider { speak(text: string, lang: 'en' | 'fr'): Promise<ReadableStream<Uint8Array>> }
```

Conseils dev
- Faible priorité : le texte et les cartes restent le canal principal.

### VELA-1205 Conversation mains libres
Priorité : P2 · Lot : R4 · Estimation : 8 j · Dépend de : VELA-1201, VELA-1202

En tant que manager sur la route, je remplis mon entretien en dialoguant avec Vela sans toucher l'écran : elle pose les questions, je réponds, je peux l'interrompre.

Critères d'acceptation
- LiveKit Agents auto hébergé en France (licence Apache 2.0) : WebRTC, détection de fin de tour, interruption de la voix de Vela quand l'utilisateur parle.
- Même assistant, mêmes outils, mêmes cartes de confirmation ; l'envoi final reste un geste explicite.

Début de code
```ts
// agent LiveKit : relaie la parole vers la passerelle voix et l'assistant Vela existants
const session = new voice.AgentSession({ stt: velaStt, llm: velaAssistantAdapter, tts: velaTts, turnDetection: 'multilingual' });
```

Conseils dev
- Vérifier les noms exacts du SDK LiveKit Agents pour Node au moment du développement ; garder l'assistant Vela comme cerveau, LiveKit ne fait que le transport et les tours de parole.

### VELA-1206 Voix souveraine auto hébergée
Priorité : P2 · Lot : R7 · Estimation : 5 j · Dépend de : VELA-1204, VELA-2903

En tant que client SecNumCloud, je veux la voix sans aucun fournisseur hors du périmètre qualifié.

Critères d'acceptation
- Modèles de reconnaissance et de synthèse ouverts (Kyutai) ou offre sur site d'un fournisseur européen, sur GPU dans l'environnement qualifié, branchés comme fournisseurs de plus ; banc d'essai repassé.

Début de code
```ts
providers.speech.selfhosted = new SelfHostedSpeechProvider({ url: process.env.VELA_STT_URL! });
```

Conseils dev
- Dimensionner les GPU sur le pic de campagne d'évaluation, pas sur la moyenne.
