import { useCallback, useEffect, useRef, useState } from "react";
import { getTts, stopAllPlayback } from "@/lib/tts";

export type ExportStatus = "none" | "generating" | "ready" | "error";
export type MessageAudio = { listen: boolean; export: ExportStatus; error?: string };
/** Derived per-message audio status. */
export type AudioStatus = "none" | "listening" | "exportReady" | "generating" | "error";

export function audioStatus(a?: MessageAudio): AudioStatus {
  if (!a) return "none";
  if (a.export === "generating") return "generating";
  if (a.export === "error") return "error";
  if (a.export === "ready") return "exportReady";
  return a.listen ? "listening" : "none";
}

const EMPTY: MessageAudio = { listen: false, export: "none" };

/**
 * On-demand audio for assistant messages. Lives only in UI state: these bubbles
 * never enter the reducer, chain context or Inputs tab.
 */
export function useMessageAudio(resetKey: unknown, delay = () => 300 + Math.random() * 1200) {
  const [audio, setAudio] = useState<Record<string, MessageAudio>>({});
  const cache = useRef(new Map<string, { blob: Blob; url: string }>());
  const timers = useRef(new Map<string, number>());

  const patch = useCallback((id: string, p: Partial<MessageAudio>) => setAudio((s) => ({ ...s, [id]: { ...(s[id] ?? EMPTY), ...p } })), []);

  const clearAll = useCallback(() => {
    stopAllPlayback();
    timers.current.forEach((t) => clearTimeout(t));
    timers.current.clear();
    cache.current.forEach((c) => URL.revokeObjectURL(c.url));
    cache.current.clear();
    setAudio({});
  }, []);

  useEffect(() => { clearAll(); }, [resetKey, clearAll]);
  useEffect(() => () => clearAll(), [clearAll]);

  const toggleListen = useCallback((id: string) => {
    setAudio((s) => {
      const cur = s[id] ?? EMPTY;
      if (cur.listen) stopAllPlayback();
      return { ...s, [id]: { ...cur, listen: !cur.listen } };
    });
  }, []);

  const generate = useCallback((id: string, text: string) => {
    if (cache.current.has(id)) { patch(id, { export: "ready", error: undefined }); return; }
    patch(id, { export: "generating", error: undefined });
    clearTimeout(timers.current.get(id));
    timers.current.set(id, window.setTimeout(async () => {
      timers.current.delete(id);
      try {
        const blob = await getTts().synthesize(text);
        cache.current.set(id, { blob, url: URL.createObjectURL(blob) });
        patch(id, { export: "ready" });
      } catch (e) {
        patch(id, { export: "error", error: e instanceof Error ? e.message : "Audio could not be prepared" });
      }
    }, delay()));
  }, [patch, delay]);

  const toggleExport = useCallback((id: string, text: string) => {
    const cur = audio[id] ?? EMPTY;
    if (cur.export !== "none") {
      clearTimeout(timers.current.get(id));
      patch(id, { export: "none", error: undefined });
      return;
    }
    generate(id, text);
  }, [audio, generate, patch]);

  const closeListen = useCallback((id: string) => { stopAllPlayback(); patch(id, { listen: false }); }, [patch]);
  const closeExport = useCallback((id: string) => { clearTimeout(timers.current.get(id)); patch(id, { export: "none", error: undefined }); }, [patch]);
  const getBlob = useCallback((id: string) => cache.current.get(id), []);

  return { audio, toggleListen, toggleExport, retry: generate, closeListen, closeExport, getBlob, demo: getTts().exportKind === "demo" };
}
export type MessageAudioController = ReturnType<typeof useMessageAudio>;
