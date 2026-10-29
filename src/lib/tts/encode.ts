import { Muxer, ArrayBufferTarget } from "mp4-muxer";
import { encodeWav } from "./demo-export";

export interface Encoded { blob: Blob; mime: string; ext: "mp4" | "wav" }

/** True when this browser can encode AAC with WebCodecs. */
export async function canEncodeAac(sampleRate: number): Promise<boolean> {
  const AE = (globalThis as { AudioEncoder?: typeof AudioEncoder }).AudioEncoder;
  if (!AE?.isConfigSupported) return false;
  try {
    const r = await AE.isConfigSupported({ codec: "mp4a.40.2", sampleRate, numberOfChannels: 1, bitrate: 96_000 });
    return !!r.supported;
  } catch { return false; }
}

/** ENCODE: mono samples -> AAC in MP4 (WebCodecs + mp4-muxer). Falls back to WAV when AAC isn't available. */
export async function encodeMp4(samples: Float32Array, sampleRate: number, signal?: AbortSignal): Promise<Encoded> {
  if (!(await canEncodeAac(sampleRate))) return { blob: encodeWav(samples, sampleRate), mime: "audio/wav", ext: "wav" };
  const muxer = new Muxer({ target: new ArrayBufferTarget(), audio: { codec: "aac", sampleRate, numberOfChannels: 1 }, fastStart: "in-memory" });
  let failure: unknown = null;
  const enc = new AudioEncoder({ output: (chunk, meta) => muxer.addAudioChunk(chunk, meta), error: (e) => { failure = e; } });
  enc.configure({ codec: "mp4a.40.2", sampleRate, numberOfChannels: 1, bitrate: 96_000 });
  const frame = 1024 * 8;
  for (let i = 0; i < samples.length; i += frame) {
    if (signal?.aborted) { enc.close(); throw new DOMException("Aborted", "AbortError"); }
    const part = samples.subarray(i, Math.min(samples.length, i + frame));
    const data = new AudioData({ format: "f32", sampleRate, numberOfFrames: part.length, numberOfChannels: 1, timestamp: Math.round((i / sampleRate) * 1e6), data: part.slice() });
    enc.encode(data);
    data.close();
  }
  await enc.flush();
  enc.close();
  if (failure) return { blob: encodeWav(samples, sampleRate), mime: "audio/wav", ext: "wav" };
  muxer.finalize();
  return { blob: new Blob([muxer.target.buffer], { type: "audio/mp4" }), mime: "audio/mp4", ext: "mp4" };
}
