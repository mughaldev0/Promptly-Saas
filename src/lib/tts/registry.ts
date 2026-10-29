import type { TtsProvider } from "./types";
import { browserTts } from "./browser";
import { demoExportTts } from "./demo-export";
import { HttpTtsProvider } from "./server";

/** The one switch: set to an endpoint (e.g. "/api/tts") once a server TTS function exists. */
export const TTS_SERVER_ENDPOINT: string | null = null;

let cached: TtsProvider | null = null;

export function getTts(): TtsProvider {
  if (cached) return cached;
  const exporter = TTS_SERVER_ENDPOINT ? new HttpTtsProvider(TTS_SERVER_ENDPOINT) : demoExportTts;
  cached = {
    speak: browserTts.speak,
    synthesize: (text, opts) => exporter.synthesize(text, opts),
    supportsExport: true,
    exportKind: exporter.exportKind,
  };
  return cached;
}

export function exportExtension(blob: Blob) {
  return /mpeg|mp3/.test(blob.type) ? "mp3" : "wav";
}
