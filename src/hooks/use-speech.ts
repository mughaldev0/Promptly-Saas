import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

export function cleanSpeechText(text: string) {
  return text.replace(/```[\s\S]*?```/g, " ").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ").replace(/[#*_`>~]/g, "").replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "").replace(/\s+/g, " ").trim();
}
export function speechSentences(text: string) {
  return text.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) ?? [text];
}
export function chooseVoice(voices: SpeechSynthesisVoice[], language: string) {
  const score = (v: SpeechSynthesisVoice) => (v.lang.toLowerCase() === language.toLowerCase() ? 8 : v.lang.split("-")[0] === language.split("-")[0] ? 4 : 0) + (/Natural|Neural|Google/i.test(v.name) ? 2 : 0);
  return [...voices].sort((a, b) => score(b) - score(a))[0];
}
export type SpeechState = { id: string | null; status: "idle" | "speaking" | "paused"; sentence: number };
export function useSpeech(userMessageKey: string) {
  const supported = typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  const [state, setState] = useState<SpeechState>({ id: null, status: "idle", sentence: -1 });
  const [speed, setSpeedState] = useState(() => { try { const v = Number(localStorage.getItem("promptly:speech-speed")); return [1, 1.25, 1.5].includes(v) ? v : 1; } catch { return 1; } });
  const voices = useRef<SpeechSynthesisVoice[]>([]);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const generation = useRef(0);
  const location = useLocation();
  const stop = useCallback(() => {
    generation.current++;
    if (supported) window.speechSynthesis.cancel();
    utterance.current = null;
    setState({ id: null, status: "idle", sentence: -1 });
  }, [supported]);
  useEffect(() => {
    if (!supported) return;
    const synth = window.speechSynthesis;
    const load = () => { voices.current = synth.getVoices(); };
    load(); synth.addEventListener("voiceschanged", load);
    let hiddenTimer: number | undefined;
    const visibility = () => {
      clearTimeout(hiddenTimer);
      if (document.hidden) hiddenTimer = window.setTimeout(stop, 30000);
    };
    document.addEventListener("visibilitychange", visibility);
    return () => { clearTimeout(hiddenTimer); synth.removeEventListener("voiceschanged", load); document.removeEventListener("visibilitychange", visibility); stop(); };
  }, [supported, stop]);
  useEffect(() => { stop(); }, [location.key, userMessageKey, stop]);
  const toggle = (id: string, text: string) => {
    if (!supported) return;
    const synth = window.speechSynthesis;
    if (state.id === id && state.status !== "idle") {
      if (state.status === "speaking") { synth.pause(); setState((s) => ({ ...s, status: "paused" })); }
      else { synth.resume(); setState((s) => ({ ...s, status: "speaking" })); }
      return;
    }
    stop();
    const clean = cleanSpeechText(text);
    if (!clean) return;
    const token = generation.current;
    const u = new SpeechSynthesisUtterance(clean);
    utterance.current = u;
    const voice = chooseVoice(voices.current, navigator.language);
    if (voice) { u.voice = voice; u.lang = voice.lang; }
    u.rate = speed; u.pitch = 1;
    const sentences = speechSentences(text);
    const ends = sentences.map((_, i) => cleanSpeechText(sentences.slice(0, i + 1).join("")).length);
    setState({ id, status: "speaking", sentence: -1 });
    u.onboundary = (event) => {
      if (generation.current !== token) return;
      const index = ends.findIndex((end) => event.charIndex < end);
      setState((s) => ({ ...s, sentence: Math.max(0, index) }));
    };
    u.onend = u.onerror = () => { if (generation.current === token) stop(); };
    synth.speak(u);
  };
  const setSpeed = (value: number) => {
    setSpeedState(value);
    try { localStorage.setItem("promptly:speech-speed", String(value)); } catch { /* private browsing */ }
    stop();
  };
  return { ...state, supported, speed, stop, toggle, setSpeed };
}
export type SpeechController = ReturnType<typeof useSpeech>;