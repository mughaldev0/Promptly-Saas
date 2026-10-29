import type { TtsPlayback } from "./types";

/** One playback at a time: starting a new one stops the previous. */
let current: { owner: string; playback: TtsPlayback; onStopped?: () => void } | null = null;

export function claimPlayback(owner: string, playback: TtsPlayback, onStopped?: () => void) {
  if (current && current.playback !== playback) {
    const prev = current;
    current = null;
    prev.playback.stop();
    prev.onStopped?.();
  }
  current = { owner, playback, onStopped };
}

export function releasePlayback(playback: TtsPlayback) {
  if (current?.playback === playback) current = null;
}

export function stopAllPlayback() {
  if (!current) return;
  const prev = current;
  current = null;
  prev.playback.stop();
  prev.onStopped?.();
}

export function currentOwner() {
  return current?.owner ?? null;
}

/** Wrap a Blob in an <audio> element as a TtsPlayback. */
export function audioPlayback(url: string, duration: number): TtsPlayback {
  const audio = new Audio(url);
  let progress: (f: number) => void = () => {};
  let end: () => void = () => {};
  const dur = () => (isFinite(audio.duration) && audio.duration > 0 ? audio.duration : duration);
  audio.ontimeupdate = () => progress(Math.min(1, audio.currentTime / dur()));
  audio.onended = () => { progress(1); end(); };
  return {
    duration,
    play() { void audio.play().catch(() => end()); },
    pause() { audio.pause(); },
    stop() { audio.pause(); audio.currentTime = 0; },
    seek(f) { audio.currentTime = Math.max(0, Math.min(0.999, f)) * dur(); progress(f); void audio.play().catch(() => {}); },
    onProgress(cb) { progress = cb; },
    onEnd(cb) { end = cb; },
  };
}

/** Save a blob as a file; the object URL is revoked right after. */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
