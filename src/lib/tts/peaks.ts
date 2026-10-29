/** Waveform peaks (0..1) from real samples: max abs per bucket, normalised to the loudest bucket. */
export function computePeaks(samples: Float32Array, buckets = 38): number[] {
  if (!samples.length) return Array(buckets).fill(0.05);
  const size = Math.max(1, Math.floor(samples.length / buckets));
  const out: number[] = [];
  for (let b = 0; b < buckets; b++) {
    let max = 0;
    const end = Math.min(samples.length, (b + 1) * size);
    for (let i = b * size; i < end; i++) { const v = Math.abs(samples[i]); if (v > max) max = v; }
    out.push(max);
  }
  const top = Math.max(...out) || 1;
  return out.map((v) => Math.max(0.06, v / top));
}
