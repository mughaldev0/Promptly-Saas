import type { TtsProvider } from "./types";
import { browserTts } from "./browser";
import { DemoToneProvider, HttpTtsProvider, LocalNeuralTtsProvider, type SpeechProvider } from "./providers";

/** Set to "/api/tts" (a server function holding the TTS key) to enable the production voice. */
export const TTS_SERVER_ENDPOINT: string | null = null;

/** The one config value that orders the export providers. */
export const TTS_PROVIDER_ORDER: ("server" | "local")[] = ["server", "local"];

let chain: SpeechProvider[] | null = null;

export function getProviderChain(): SpeechProvider[] {
  if (chain) return chain;
  const byName = { server: new HttpTtsProvider(TTS_SERVER_ENDPOINT), local: new LocalNeuralTtsProvider() };
  chain = [...TTS_PROVIDER_ORDER.map((k) => byName[k]), new DemoToneProvider()];
  return chain;
}

/** Tests can swap the provider chain. */
export function setProviderChainForTests(next: SpeechProvider[] | null) {
  chain?.forEach((p) => p.dispose?.());
  chain = next;
}

export function disposeProviders() { chain?.forEach((p) => p.dispose?.()); }

/**
 * Listen playback only. Browsers cannot capture speechSynthesis output into a file,
 * which is why export uses a server voice or an in-browser neural model instead.
 */
export function getTts(): TtsProvider {
  return { speak: browserTts.speak, synthesize: () => Promise.reject(new Error("Use generateReplyAudio for export")), supportsExport: false };
}

export function exportExtension(blob: Blob) {
  return /wav/.test(blob.type) ? "wav" : "mp4";
}
