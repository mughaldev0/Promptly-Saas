import { prepareText, TtsError } from "./prepare";
import { computePeaks } from "./peaks";
import { encodeMp4 } from "./encode";
import { getProviderChain } from "./registry";
import type { ChunkAudio, SpeechProvider } from "./providers";

export type ExportStep = "waiting" | "preparing" | "downloading" | "generating" | "encoding";
export interface ExportProgress { step: ExportStep; progress: number | null }
export interface ReplyAudio { blob: Blob; duration: number; peaks: number[]; mime: string; ext: "mp4" | "wav"; providerName: string; demo: boolean; truncated: boolean }

export const OUTPUT_RATE = 24000;
const GAP_SECONDS = 0.15;

/** Finished chunks per message, so Retry resumes from the chunk that failed. */
const partial = new Map<string, { key: string; chunks: ChunkAudio[] }>();
export function clearPartial(messageId?: string) { if (messageId) partial.delete(messageId); else partial.clear(); }

function pickProvider(language: string, chain = getProviderChain()): SpeechProvider {
  const usable = chain.filter((p) => p.available());
  const p = usable.find((x) => x.supports(language));
  if (p) return p;
  if (usable.some((x) => x.kind === "speech")) throw new TtsError("no-voice", "No voice available for this language yet.");
  throw new TtsError("no-voice", "No voice is set up in this browser. It needs Web Workers and WebAssembly, or a server voice.");
}

function resampleLinear(src: Float32Array, from: number, to: number): Float32Array {
  if (from === to) return src;
  const out = new Float32Array(Math.round((src.length * to) / from));
  const r = from / to;
  for (let i = 0; i < out.length; i++) {
    const x = i * r, i0 = Math.floor(x), f = x - i0;
    out[i] = (src[i0] ?? 0) * (1 - f) + (src[i0 + 1] ?? src[i0] ?? 0) * f;
  }
  return out;
}

async function resample(c: ChunkAudio, to: number): Promise<Float32Array> {
  if (c.sampleRate === to) return c.samples;
  const Off = (globalThis as { OfflineAudioContext?: typeof OfflineAudioContext }).OfflineAudioContext;
  if (!Off) return resampleLinear(c.samples, c.sampleRate, to);
  const len = Math.ceil((c.samples.length * to) / c.sampleRate);
  const ctx = new Off(1, len, to);
  const buf = ctx.createBuffer(1, c.samples.length, c.sampleRate);
  buf.copyToChannel(c.samples, 0);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(ctx.destination);
  src.start();
  return (await ctx.startRendering()).getChannelData(0).slice();
}

/** JOIN with 150ms gaps, then normalise toward ~-16 dB RMS without clipping. */
export async function joinChunks(chunks: ChunkAudio[], rate = OUTPUT_RATE): Promise<Float32Array> {
  const parts = await Promise.all(chunks.map((c) => resample(c, rate)));
  const gap = Math.round(GAP_SECONDS * rate);
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0) + gap * Math.max(0, parts.length - 1));
  let o = 0;
  parts.forEach((p, i) => { out.set(p, o); o += p.length + (i < parts.length - 1 ? gap : 0); });
  let sum = 0, peak = 0;
  for (const v of out) { sum += v * v; const a = Math.abs(v); if (a > peak) peak = a; }
  const rms = Math.sqrt(sum / (out.length || 1));
  if (rms > 0 && peak > 0) {
    const gain = Math.min(10 ** (-16 / 20) / rms, 0.97 / peak);
    for (let i = 0; i < out.length; i++) out[i] *= gain;
  }
  return out;
}

const aborted = (signal?: AbortSignal) => { if (signal?.aborted) throw new TtsError("aborted", "Cancelled"); };

/** text -> speech -> encoded audio file. Throws TtsError; `too-long` means ask the user first. */
export async function generateReplyAudio(
  messageId: string,
  text: string,
  { signal, onProgress, language, allowTruncate }: { signal?: AbortSignal; onProgress?: (p: ExportProgress) => void; language?: string; allowTruncate?: boolean } = {},
): Promise<ReplyAudio> {
  onProgress?.({ step: "preparing", progress: null });
  const prep = prepareText(text, { allowTruncate, language });
  aborted(signal);
  const provider = pickProvider(prep.language);
  const key = `${provider.name}|${prep.text}`;
  const prev = partial.get(messageId);
  const done: ChunkAudio[] = prev?.key === key ? prev.chunks : [];
  partial.set(messageId, { key, chunks: done });

  const total = prep.chunks.length;
  onProgress?.({ step: "generating", progress: done.length / total });
  for (let i = done.length; i < total; i++) {
    aborted(signal);
    let modelLoading = false;
    let audio: ChunkAudio;
    try {
      audio = await provider.synthesize(prep.chunks[i], {
        language: prep.language, signal,
        onModelProgress: (f) => { modelLoading = f < 1; onProgress?.({ step: f < 1 ? "downloading" : "generating", progress: f < 1 ? f : i / total }); },
      });
    } catch (e) {
      if (signal?.aborted) throw new TtsError("aborted", "Cancelled");
      if (e instanceof TtsError) throw e;
      const msg = e instanceof Error ? e.message : String(e);
      throw new TtsError(/memory|allocation/i.test(msg) ? "memory" : "provider", /memory|allocation/i.test(msg) ? "The browser ran out of memory while generating the voice." : msg);
    }
    void modelLoading;
    done.push(audio);
    onProgress?.({ step: "generating", progress: (i + 1) / total });
  }
  aborted(signal);
  onProgress?.({ step: "encoding", progress: null });
  const samples = await joinChunks(done);
  const duration = samples.length / OUTPUT_RATE;
  if (!(duration > 0)) throw new TtsError("encode", "The generated audio was empty.");
  const enc = await encodeMp4(samples, OUTPUT_RATE, signal);
  aborted(signal);
  partial.delete(messageId);
  return { blob: enc.blob, mime: enc.mime, ext: enc.ext, duration, peaks: computePeaks(samples), providerName: provider.name, demo: provider.kind === "demo", truncated: prep.truncated };
}
