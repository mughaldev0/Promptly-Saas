import { useCallback, useEffect, useRef, useState } from "react";
import { stopAllPlayback } from "@/lib/tts";
import { useReplyExport } from "./use-reply-export";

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
export function useMessageAudio(resetKey: unknown) {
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

  const closeListen = useCallback((id: string) => { stopAllPlayback(); patch(id, { listen: false }); }, [patch]);

  const exp = useReplyExport(resetKey);
  return { audio, toggleListen, closeListen, exp };
}
export type MessageAudioController = ReturnType<typeof useMessageAudio>;
