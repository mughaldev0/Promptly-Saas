# Reply audio

- **Listen** uses the browser's `speechSynthesis`, for live playback and the mini spectrum only.
- **Download audio** runs a real pipeline in `src/lib/tts/export.ts`: prepare text -> synthesize each sentence chunk -> join with 150ms gaps and normalise -> encode AAC in MP4 (WebCodecs + mp4-muxer, WAV fallback) -> download.
- Browsers cannot capture `speechSynthesis` output into a file, which is why export uses a server TTS function or an in-browser neural model instead.

## Providers (order set by `TTS_PROVIDER_ORDER` in `registry.ts`)
1. `HttpTtsProvider`: `POST /api/tts { text, language, voice }` -> audio bytes. Enabled by setting `TTS_SERVER_ENDPOINT`. The key lives only in the server function.
2. `LocalNeuralTtsProvider`: Kokoro in a Web Worker (WebGPU, else WASM). English only. Downloads the model (~80 MB) on first use; the browser caches it.
3. `DemoToneProvider`: placeholder tones, **dev only**, enabled with `localStorage["promptly:dev-demo-audio"] = "1"`, always labelled "Demo audio".

No download control is rendered until a real audio file with a duration greater than 0 exists.
