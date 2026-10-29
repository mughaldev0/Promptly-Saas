import type { TtsOptions } from "./types";

/**
 * Stub provider for real speech export. Real TTS (OpenAI TTS, ElevenLabs,
 * Google TTS) must run in a server function (e.g. a backend edge function)
 * that holds the API key — never put a key in the frontend.
 *
 * Expected request:  POST {endpoint}
 *   Content-Type: application/json
 *   { "text": string, "lang"?: string, "rate"?: number, "format"?: "wav" | "mp3" }
 * Expected response: 200 with raw audio bytes,
 *   Content-Type: audio/wav or audio/mpeg. Non-2xx = error (JSON { error }).
 */
export class HttpTtsProvider {
  readonly supportsExport = true;
  readonly exportKind = "speech" as const;
  constructor(private endpoint = "/api/tts") {}

  async synthesize(text: string, opts: TtsOptions = {}): Promise<Blob> {
    const res = await fetch(this.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, lang: opts.lang, rate: opts.rate }),
    });
    if (!res.ok) throw new Error(`TTS request failed (${res.status})`);
    return res.blob();
  }
}
