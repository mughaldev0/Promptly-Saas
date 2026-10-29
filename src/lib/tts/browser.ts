import type { TtsOptions, TtsPlayback, TtsProvider } from "./types";
import { chunkText, estimateDuration, snapToWord, stripMarkdown } from "./text";

export function ttsSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

function pickVoice(lang: string): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  const score = (v: SpeechSynthesisVoice) =>
    (v.lang.toLowerCase() === lang.toLowerCase() ? 8 : v.lang.split("-")[0] === lang.split("-")[0] ? 4 : 0) +
    (/Natural|Neural|Google/i.test(v.name) ? 2 : 0);
  return [...voices].sort((a, b) => score(b) - score(a))[0];
}

/** Guess the message language from its script; falls back to the browser language. */
function detectLang(text: string, fallback: string) {
  if (/[\u0600-\u06FF]/.test(text)) return "ur";
  if (/[\u0400-\u04FF]/.test(text)) return "ru";
  if (/[\u4E00-\u9FFF]/.test(text)) return "zh";
  if (/[\u3040-\u30FF]/.test(text)) return "ja";
  return fallback;
}

/** speechSynthesis playback: sentence chunks queued in order, continuous progress. */
export function speakWithBrowser(rawText: string, opts: TtsOptions = {}): TtsPlayback {
  const text = stripMarkdown(rawText);
  const duration = estimateDuration(text);
  const total = Math.max(1, text.length);
  const lang = opts.lang ?? detectLang(text, typeof navigator !== "undefined" ? navigator.language : "en-US");
  let progressCb: (f: number) => void = () => {};
  let endCb: () => void = () => {};
  let generation = 0;
  let paused = false;
  let charPos = 0; // committed character position
  let timer: number | undefined;
  let lastTick = 0;
  let sawBoundary = false;

  const emit = (pos: number) => progressCb(Math.min(1, pos / total));
  const clearTimer = () => { if (timer) window.clearInterval(timer); timer = undefined; };
  const cps = total / duration;

  const startTimer = () => {
    clearTimer();
    lastTick = performance.now();
    timer = window.setInterval(() => {
      if (paused || sawBoundary) return;
      const now = performance.now();
      charPos = Math.min(total, charPos + ((now - lastTick) / 1000) * cps);
      lastTick = now;
      emit(charPos);
    }, 80);
  };

  const run = (from: number) => {
    if (!ttsSupported()) return;
    const token = ++generation;
    const synth = window.speechSynthesis;
    synth.cancel();
    paused = false;
    sawBoundary = false;
    charPos = from;
    emit(charPos);
    const chunks = chunkText(text.slice(from));
    if (!chunks.length) { endCb(); return; }
    const voice = pickVoice(lang);
    let offset = from;
    chunks.forEach((chunk, i) => {
      const u = new SpeechSynthesisUtterance(chunk);
      if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = lang;
      u.rate = opts.rate ?? 1;
      const base = text.indexOf(chunk, offset);
      const start = base < 0 ? offset : base;
      offset = start + chunk.length;
      u.onboundary = (e) => {
        if (token !== generation) return;
        sawBoundary = true;
        charPos = Math.max(charPos, start + e.charIndex);
        emit(charPos);
      };
      u.onend = () => {
        if (token !== generation) return;
        charPos = Math.max(charPos, start + chunk.length);
        emit(charPos);
        if (i === chunks.length - 1) { clearTimer(); generation++; progressCb(1); endCb(); }
      };
      u.onerror = (e) => {
        if (token !== generation || e.error === "interrupted" || e.error === "canceled") return;
        clearTimer(); generation++; endCb();
      };
      synth.speak(u);
    });
    startTimer();
  };

  return {
    duration,
    play() {
      if (!ttsSupported()) return;
      if (paused) { paused = false; lastTick = performance.now(); window.speechSynthesis.resume(); return; }
      run(opts.startAt ? snapToWord(text, Math.round(opts.startAt * total)) : charPos >= total ? 0 : charPos);
    },
    pause() {
      if (!ttsSupported() || paused) return;
      paused = true;
      window.speechSynthesis.pause();
    },
    stop() {
      generation++;
      clearTimer();
      paused = false;
      if (ttsSupported()) window.speechSynthesis.cancel();
    },
    seek(fraction) {
      run(snapToWord(text, Math.round(Math.min(0.999, Math.max(0, fraction)) * total)));
    },
    onProgress(cb) { progressCb = cb; },
    onEnd(cb) { endCb = cb; },
  };
}

export const browserTts: Pick<TtsProvider, "speak" | "supportsExport"> = {
  speak: speakWithBrowser,
  // Browsers cannot capture speechSynthesis output as audio bytes.
  supportsExport: false,
};
