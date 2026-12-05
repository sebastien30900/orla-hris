# E12 Voice

Release: R1 then R4. Goal: talk to Orla like a colleague, from your phone, to take action and to fill in forms. Vendor comparison and architecture: 08-voice-vendors-and-architecture.md.

### ORLA-1201 Dictation and voice commands
Priority: P0 · Release: R1 · Estimate: 6 d · Depends on: ORLA-1103, ORLA-1101

As a manager on mobile, I tap the mic and say "Approve Hugo's time off", and Orla understands and shows me the confirmation card.

Acceptance criteria
- WebSocket gateway: Opus audio from the browser to the EU-hosted speech recognition provider (Gladia by default, chosen in ORLA-1204), behind the SpeechProvider interface.
- Partial text shown in under 300 ms, final text under 500 ms after the end of speech, confirmation card in under 1.5 s for a simple command.
- English and French, with the tenant's vocabulary (people's names, sites, departments) injected to make proper nouns reliable.
- Audio is not stored.

Starter code
```ts
export interface SpeechProvider {
  stream(audio: AsyncIterable<Uint8Array>, opts: { lang: 'en' | 'fr'; vocabulary: string[] }): AsyncIterable<{ text: string; final: boolean }>;
}
// browser side: MediaRecorder in opus, sent over WebSocket to /v1/voice/stream
```

Dev tips
- Do not use the browser's built-in speech recognition (sends audio to an uncontrolled third party, variable quality).
- Compare two providers on a sample of real HR commands recorded by the team (error rate on proper nouns).

### ORLA-1204 Speech recognition provider benchmark
Priority: P0 · Release: R1 · Estimate: 2 d · Depends on: none

As a team, we want to choose the speech recognition provider based on measurements, not on a catalog.

Acceptance criteria
- 200 commands and 10 HR dictations recorded by the team, in French and English, using the proper nouns from the Orféo seed.
- Measurements for Gladia, Voxtral Realtime, Speechmatics and Deepgram (EU endpoints): overall error rate and error rate on proper nouns, p95 latency for partial and final text, cost per hour.
- Written decision (ADR) and a designated fallback provider.

Starter code
```ts
for (const provider of [gladia, voxtral, speechmatics, deepgram]) for (const clip of clips) {
  const t0 = performance.now(); let first = 0, text = '';
  for await (const r of provider.stream(readOpus(clip.file), { lang: clip.lang, vocabulary: ORFEO_NAMES })) {
    if (!first) first = performance.now() - t0; if (r.final) text += r.text + ' ';
  }
  results.push({ provider: provider.name, clip: clip.id, wer: wer(clip.expected, text), nameErrors: names(clip, text), firstMs: first });
}
```

Dev tips
- Use the providers' free credits; tell Sébastien before spending anything.

### ORLA-1202 Fill in a form by voice
Priority: P1 · Release: R4 · Estimate: 5 d · Depends on: ORLA-1201, ORLA-2201

As a manager, I fill in the performance review by speaking; Orla files what I say under the right sections, rephrases if I ask, and I review before submitting.

Acceptance criteria
- Guided conversation section by section, can be interrupted, prefill then review, submit with a click.
- Explanation of the rating scale on request.

Starter code
```ts
const Fill = z.object({ answers: z.array(z.object({ questionId: z.string(), text: z.string().optional(), rating: z.number().optional() })) });
// standard tier, structured output validated by Fill.parse, never submitted automatically
```

Dev tips
- Reuse the logic in src/formVoice.ts from the mockup.

### ORLA-1203 Spoken answers
Priority: P3 · Release: R6 · Estimate: 3 d · Depends on: ORLA-1201

As a user with my hands busy, I want to hear Orla's short answers.

Acceptance criteria
- Optional text to speech (customer option, off by default), only for answers under 30 seconds.
- Provider Voxtral Speech (cost) or Gradium (latency), behind the TtsProvider interface.

Starter code
```ts
export interface TtsProvider { speak(text: string, lang: 'en' | 'fr'): Promise<ReadableStream<Uint8Array>> }
```

Dev tips
- Low priority: text and cards remain the main channel.

### ORLA-1205 Hands-free conversation
Priority: P2 · Release: R4 · Estimate: 8 d · Depends on: ORLA-1201, ORLA-1202

As a manager on the road, I fill in my review by talking with Orla without touching the screen: she asks the questions, I answer, and I can interrupt her.

Acceptance criteria
- LiveKit Agents self-hosted in France (Apache 2.0 license): WebRTC, end-of-turn detection, Orla's voice stops when the user speaks.
- Same assistant, same tools, same confirmation cards; the final submission remains an explicit action.

Starter code
```ts
// LiveKit agent: relays speech to the existing voice gateway and Orla assistant
const session = new voice.AgentSession({ stt: orlaStt, llm: orlaAssistantAdapter, tts: orlaTts, turnDetection: 'multilingual' });
```

Dev tips
- Check the exact names in the LiveKit Agents SDK for Node at development time; keep the Orla assistant as the brain, LiveKit only handles transport and turn-taking.

### ORLA-1206 Self-hosted sovereign voice
Priority: P2 · Release: R7 · Estimate: 5 d · Depends on: ORLA-1204, ORLA-2903

As a SecNumCloud (French sovereign cloud qualification) customer, I want voice without any provider outside the qualified scope.

Acceptance criteria
- Open speech recognition and synthesis models (Kyutai) or an on-premise offer from a European provider, on GPUs in the qualified environment, plugged in as additional providers; benchmark rerun.

Starter code
```ts
providers.speech.selfhosted = new SelfHostedSpeechProvider({ url: process.env.ORLA_STT_URL! });
```

Dev tips
- Size the GPUs for the peak of a performance review campaign, not for the average.
