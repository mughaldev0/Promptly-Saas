import { TtsError } from "./prepare";
import { demoSamples } from "./demo-export";

export interface ChunkAudio { samples: Float32Array; sampleRate: number }
export interface SynthOptions { language: string; voice?: string; signal?: AbortSignal; onModelProgress?: (fraction: number) => void }

/** One speech engine. Export chooses the first provider that is available and supports the language. */
export interface SpeechProvider {
  readonly name: string;
  /** "demo" only for the dev-flag tone generator; never real speech. */
  readonly kind: "speech" | "demo";
  available(): boolean;
  supports(language: string): boolean;
  synthesize(text: string, opts: SynthOptions): Promise<ChunkAudio>;
  dispose?(): void;
}

async function decode(bytes: ArrayBuffer): Promise<ChunkAudio> {
  const Ctx = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
  if (!Ctx) throw new TtsError("provider", "This browser can't decode audio.");
  const ctx = new Ctx();
  try {
    const buf = await ctx.decodeAudioData(bytes);
    return { samples: buf.getChannelData(0).slice(), sampleRate: buf.sampleRate };
  } finally { void ctx.close(); }
}

/**
 * Production path. POST {endpoint} { text, language, voice } -> audio bytes (mp3 or mp4).
 * The TTS key lives only in the server function; nothing secret is in the frontend.
 */
export class HttpTtsProvider implements SpeechProvider {
  readonly name = "Server voice";
  readonly kind = "speech" as const;
  constructor(private endpoint: string | null) {}
  available() { return !!this.endpoint; }
  supports() { return true; }
  async synthesize(text: string, { language, voice, signal }: SynthOptions): Promise<ChunkAudio> {
    const res = await fetch(this.endpoint!, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, language, voice }), signal });
    if (!res.ok) throw new TtsError("provider", `The voice server answered with an error (${res.status}).`);
    return decode(await res.arrayBuffer());
  }
}

type WorkerMsg =
  | { type: "progress"; fraction: number }
  | { type: "audio"; id: number; samples: Float32Array; sampleRate: number }
  | { type: "error"; id?: number; message: string };

/**
 * In-browser neural voice (Kokoro, ~80 MB on first use, then cached by the browser).
 * Runs in a Web Worker so the page never freezes; WebGPU when available, WASM otherwise.
 */
export class LocalNeuralTtsProvider implements SpeechProvider {
  readonly name = "On-device voice";
  readonly kind = "speech" as const;
  static readonly LANGUAGES = ["en"];
  private worker: Worker | null = null;
  private seq = 0;
  private pending = new Map<number, { resolve: (a: ChunkAudio) => void; reject: (e: Error) => void }>();
  private progressCb: ((f: number) => void) | undefined;

  available() { return typeof Worker !== "undefined" && typeof WebAssembly !== "undefined"; }
  supports(language: string) { return LocalNeuralTtsProvider.LANGUAGES.includes(language.slice(0, 2).toLowerCase()); }

  private ensureWorker() {
    if (this.worker) return this.worker;
    const w = new Worker(new URL("./tts-worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<WorkerMsg>) => {
      const m = e.data;
      if (m.type === "progress") { this.progressCb?.(m.fraction); return; }
      const p = m.id !== undefined ? this.pending.get(m.id) : undefined;
      if (m.type === "audio" && p) { this.pending.delete(m.id); p.resolve({ samples: m.samples, sampleRate: m.sampleRate }); }
      if (m.type === "error") {
        const err = new TtsError(/memory/i.test(m.message) ? "memory" : "provider", m.message);
        if (p) { this.pending.delete(m.id!); p.reject(err); } else this.failAll(err);
      }
    };
    w.onerror = () => this.failAll(new TtsError("provider", "The on-device voice stopped unexpectedly."));
    this.worker = w;
    return w;
  }
  private failAll(err: Error) {
    this.pending.forEach((p) => p.reject(err));
    this.pending.clear();
    this.dispose();
  }

  synthesize(text: string, { signal, onModelProgress, voice }: SynthOptions): Promise<ChunkAudio> {
    this.progressCb = onModelProgress;
    const w = this.ensureWorker();
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      const onAbort = () => { this.pending.delete(id); reject(new TtsError("aborted", "Cancelled")); };
      if (signal?.aborted) return onAbort();
      signal?.addEventListener("abort", onAbort, { once: true });
      this.pending.set(id, {
        resolve: (a) => { signal?.removeEventListener("abort", onAbort); resolve(a); },
        reject: (e) => { signal?.removeEventListener("abort", onAbort); reject(e); },
      });
      w.postMessage({ type: "speak", id, text, voice: voice ?? "af_heart" });
    });
  }

  dispose() { this.worker?.terminate(); this.worker = null; }
}

/** DEV ONLY: placeholder tones, enabled by localStorage["promptly:dev-demo-audio"] = "1". Output is labelled "Demo audio". */
export class DemoToneProvider implements SpeechProvider {
  readonly name = "Demo audio";
  readonly kind = "demo" as const;
  available() {
    try { return globalThis.localStorage?.getItem("promptly:dev-demo-audio") === "1"; } catch { return false; }
  }
  supports() { return true; }
  async synthesize(text: string): Promise<ChunkAudio> {
    return { samples: demoSamples(text, 24000), sampleRate: 24000 };
  }
}
