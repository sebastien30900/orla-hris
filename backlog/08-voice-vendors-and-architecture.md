# Voice: market players and architecture

Sébastien's request (Dec 4, 2026): integrate voice as smoothly as possible, with the right players at the best price. Prices collected in early December 2026 from the providers' public pages and from comparisons, to be rechecked at signing time: several offers are on promotion or in preview.

## Orla's need is not a call center's

Voice in Orla is mainly three uses:
1. Short command: "Approve Hugo's time off", "Book Friday off for me". 3 to 10 seconds of speech, a confirmation card on screen.
2. Long dictation: recruiting interview notes, performance review, feedback. 1 to 10 minutes, text stored in a form.
3. Hands-free conversation, later: filling in a guided form through dialogue, on mobile.

The user has a screen in front of them. Orla's answer is visual first (card, list, prefilled form); spoken feedback is a bonus. Consequence: there is no need for a call center style "speech to speech" model, which is expensive, hosted in the United States and opaque. We assemble three replaceable building blocks: streaming speech recognition, the existing Orla assistant (with its permissions, its audit log and its confirmation cards), and optional speech synthesis.

## Provider comparison

### Real-time speech recognition

| Provider | Origin | EU hosting | Real-time price | Strengths | Caveats |
|---|---|---|---|---|---|
| Gladia (Solaria-3) | France | eu-west region per session, on-premises options (Pro plan) | 0.38 € per hour | French vendor, good in French, custom vocabulary, 50 € free credit to test | Real-time diarization is a paid option |
| Mistral Voxtral Realtime 3 | France | Mistral API, region to be confirmed | $0.008 per minute ($0.48 per hour) | Same provider as the fallback LLM, very cheap batch ($0.0035 per minute) | Public preview in December 2026 |
| Speechmatics | United Kingdom | eu.rt.speechmatics.com endpoint | $0.30 per hour (introductory price) | Very good with accents, solid track record | Introductory price, to be confirmed |
| Deepgram Nova-3 | United States | api.eu.deepgram.com endpoint, self-hosting on the Enterprise plan | $0.0048 per minute on promotion, $0.0077 afterwards | Very low latency, rich ecosystem | US company (Cloud Act) |
| Soniox | United States | EU endpoint on request | $0.12 per hour | The cheapest | US company, less well known |
| Gradium (spun off from Kyutai) | France | eu.api.gradium.ai with strict residency mode | $0.22 to $0.32 per hour | French, very low latency | Young company, 5 languages |
| Browser speech recognition (Web Speech API) | | Not controlled | Free | | To be excluded: audio sent to a third party without a contract, variable quality |

### Speech synthesis (optional)

| Provider | Origin | EU hosting | Price | Note |
|---|---|---|---|---|
| Mistral Voxtral Speech 3 | France | Mistral EU API | $13 per million characters | The cheapest, preview |
| Gradium | France | Strict EU residency | $30 to $44 per million characters | First audio in 64 ms, the fastest measured |
| Deepgram Aura-2 | United States | EU endpoint | $30 per million characters | French voices available |
| ElevenLabs | United States | EU environment on the Enterprise plan only | Not disclosed | Excellent quality, expensive, and EU reserved for large contracts |

### Real-time orchestration

| Option | Use | Cost |
|---|---|---|
| In-house WebSocket gateway | Short command and dictation (push to talk) | Included in the API infrastructure |
| LiveKit Agents, self-hosted (Apache 2.0 license) | Hands-free conversation: WebRTC, end of turn detection, user interrupting Orla | A few hundred euros of servers per month at scale |
| LiveKit Cloud | Same thing as a managed service | Free up to 1,000 minutes, then $50 per month and $0.01 per minute; EU region to be checked |
| Speech to speech models (OpenAI Realtime style) | Phone agents | Rejected: insufficient hosting and control, no confirmation card, high cost |

## Recommendation

1. Speech recognition: Gladia as primary (French, EU-hosted, low price, stable vendor), Voxtral Realtime as challenger once it leaves preview, Speechmatics as backup. All three behind the SpeechProvider interface; the choice is made by configuration and can differ per tenant.
2. Decide with a benchmark, not from a catalog: 200 real HR commands recorded by the team in French and English, with proper names from the Orféo seed. Measure the error rate on names, the p95 latency of the final text and the cost. Half a day of measurement avoids a bad choice for years.
3. Speech synthesis: Voxtral Speech for cost, Gradium if perceived latency matters (hands-free mode). Disabled by default, it is a customer option.
4. Orchestration: in-house WebSocket gateway for push to talk (release R1), self-hosted LiveKit Agents in France for hands-free mode (release R4). No dependency on a US orchestration service.
5. SecNumCloud (French sovereign cloud qualification) environment: Kyutai's open models or Gladia's on-premises offering, hosted within the same scope, plugged in as one more provider.

## Architecture

```
 Phone or PC                               Orla infrastructure (France)                      EU providers
 +-----------------+   WebSocket or       +--------------------------------+
 | Mic, push to    |   WebRTC (Opus)      | Voice gateway                  |   streaming   +------------------+
 | talk, local     | -------------------> |  - authentication              | ------------> | Recognition      |
 | silence         |                      |  - tenant vocabulary           | <------------ | (Gladia, Voxtral)|
 | detection       | <--- partial text ---|    (names, sites, departments) |  partial text +------------------+
 +-----------------+                      |  - no audio stored             |
        ^                                 +---------------+----------------+
        |                                                 | final text
        |  confirmation card,                             v
        |  text answer                    +--------------------------------+   +------------------+
        +-------------------------------- | Orla assistant (existing)      |-->| AI gateway       |
        |                                 | fast intent, tools = API,      |   | (model tiers)    |
        |  answer audio (optional)        | permissions, dryRun, audit     |   |                  |
        +-------------------------------- | Optional speech synthesis      |-->| Voxtral Speech   |
                                          +--------------------------------+   +------------------+
```

Smoothness targets:
- First transcribed word displayed in under 300 ms, so the user sees they are understood.
- Final text less than 500 ms after the end of speech.
- Confirmation card in under 1.5 s for a simple command (intent on the fast tier, read tool or dryRun).
- Spoken answer, if enabled, starting less than one second after the card.

What makes voice reliable, more than the choice of provider:
- The tenant vocabulary (names of the 300 employees, sites, departments) sent at the start of each session: this is what produces "Inès Haddad" instead of "Inès a dade".
- Correction through data: if the transcript says "Hugo Martain", the assistant looks for the closest person in scope and offers them on the card.
- Systematic visual confirmation before any write: a transcription error never produces an action.

## Cost for a 300 employee customer

| Monthly usage | Minutes | Recognition cost |
|---|---|---|
| Short commands (employees, managers, HR) | about 800 | about 6 € |
| Dictation outside review campaigns | about 500 | about 4 € |
| Performance review campaign month (30 managers, 10 dictated 10 min reviews) | about 3,000 more | about 20 € more |
| Speech synthesis if enabled (2,000 answers of 150 characters) | | 4 to 13 € |
| Total | | 10 to 45 € per month, or less than 0.15 € per employee |

Voice costs little; the item that matters remains the language model, kept under control by routing by tier (04-ai-and-voice.md).

## Sources

- Comparison of EU-hosted voice providers, Nov 30, 2026: https://micdrop.dev/blog/eu-hosted-voice-ai-providers-gdpr
- Gladia pricing: https://www.gladia.io/pricing
- Voxtral 3 pricing: https://www.eesel.ai/blog/voxtral-3-pricing
- Deepgram pricing: https://toolchase.com/tool/deepgram/
- LiveKit pricing, Nov 2026: https://micdrop.dev/blog/livekit-pricing
