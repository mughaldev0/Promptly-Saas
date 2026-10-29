import type { TtsOptions } from "./types";
import { estimateDuration, stripMarkdown } from "./text";

export const DEMO_SAMPLE_RATE = 16000;

/** Encode mono 16-bit PCM samples (-1..1) as a WAV blob. */
export function encodeWav(samples: Float32Array, sampleRate = DEMO_SAMPLE_RATE): Blob {
  const dataSize = samples.length * 2;
  const buf = new ArrayBuffer(44 + dataSize);
  const v = new DataView(buf);
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, "RIFF"); v.setUint32(4, 36 + dataSize, true); str(8, "WAVE");
  str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, "data"); v.setUint32(40, dataSize, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buf], { type: "audio/wav" });
}

/** Soft tone sequence whose length matches the spoken-length estimate. */
export function demoSamples(text: string, sampleRate = DEMO_SAMPLE_RATE): Float32Array {
  const seconds = estimateDuration(stripMarkdown(text));
  const out = new Float32Array(seconds * sampleRate);
  const notes = [392, 440, 494, 523, 587, 523, 494, 440];
  const noteLen = Math.floor(sampleRate * 0.5);
  for (let i = 0; i < out.length; i++) {
    const n = Math.floor(i / noteLen);
    const t = (i % noteLen) / noteLen;
    const env = Math.sin(Math.PI * t) ** 2; // fade in/out per note, no clicks
    out[i] = 0.18 * env * Math.sin((2 * Math.PI * notes[n % notes.length] * i) / sampleRate);
  }
  return out;
}

export const demoExportTts = {
  supportsExport: true,
  exportKind: "demo" as const,
  async synthesize(text: string, _opts?: TtsOptions): Promise<Blob> {
    return encodeWav(demoSamples(text));
  },
};
