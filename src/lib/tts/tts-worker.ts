/// <reference lib="webworker" />
// In-browser neural TTS. Model files download once and are cached by the browser (Cache Storage).
import type { KokoroTTS } from "kokoro-js";

let ttsPromise: Promise<KokoroTTS> | null = null;
const MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";

async function load(): Promise<KokoroTTS> {
  const { KokoroTTS } = await import("kokoro-js");
  const hasGpu = !!(self.navigator as Navigator & { gpu?: unknown }).gpu;
  const files = new Map<string, { loaded: number; total: number }>();
  const progress_callback = (p: { status: string; file?: string; loaded?: number; total?: number }) => {
    if (p.status !== "progress" || !p.file) return;
    files.set(p.file, { loaded: p.loaded ?? 0, total: p.total ?? 0 });
    let loaded = 0, total = 0;
    files.forEach((f) => { loaded += f.loaded; total += f.total; });
    if (total) self.postMessage({ type: "progress", fraction: loaded / total });
  };
  try {
    return await KokoroTTS.from_pretrained(MODEL, { dtype: hasGpu ? "fp32" : "q8", device: hasGpu ? "webgpu" : "wasm", progress_callback });
  } catch {
    return await KokoroTTS.from_pretrained(MODEL, { dtype: "q8", device: "wasm", progress_callback });
  }
}

self.onmessage = async (e: MessageEvent<{ type: "speak"; id: number; text: string; voice: string }>) => {
  const { id, text, voice } = e.data;
  try {
    ttsPromise ??= load();
    const tts = await ttsPromise;
    const audio = await tts.generate(text, { voice: voice as never });
    const samples = audio.audio as Float32Array;
    self.postMessage({ type: "audio", id, samples, sampleRate: audio.sampling_rate }, [samples.buffer]);
  } catch (err) {
    ttsPromise = null;
    self.postMessage({ type: "error", id, message: err instanceof Error ? err.message : String(err) });
  }
};
