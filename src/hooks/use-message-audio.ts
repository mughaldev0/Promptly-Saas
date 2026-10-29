// @refresh reset
// Remount consumers during live edits: this hook also contains the export reducer.
// Keeping a stale flattened hook layout can assign a ref slot to that reducer.
import { useCallback, useEffect, useRef, useState } from "react";
import { claimPlayback, getTts, releasePlayback, stopAllPlayback, type TtsPlayback } from "@/lib/tts";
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
 * On-demand audio for assistant messages. Lives only in UI state: these controls
 * never enter the reducer, chain context or Inputs tab.
 */
export function useMessageAudio(resetKey: unknown) {
  const [audio, setAudio] = useState<Record<string, MessageAudio>>({});
  const cache = useRef(new Map<string, { blob: Blob; url: string }>());
  const timers = useRef(new Map<string, number>());
  const listening = useRef<{ id: string; playback: TtsPlayback } | null>(null);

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

  const toggleListen = useCallback((id: string, text: string) => {
    if (listening.current?.id === id) { stopAllPlayback(); return; }
    const playback = getTts().speak(text);
    const finish = () => {
      if (listening.current?.playback !== playback) return;
      listening.current = null;
      patch(id, { listen: false });
      releasePlayback(playback);
    };
    claimPlayback(`listen:${id}`, playback, finish);
    listening.current = { id, playback };
    playback.onEnd(finish);
    patch(id, { listen: true });
    try { playback.play(); } catch { playback.stop(); finish(); }
  }, [patch]);

  const closeListen = useCallback((id: string) => { stopAllPlayback(); patch(id, { listen: false }); }, [patch]);

  const exp = useReplyExport(resetKey);
  return { audio, toggleListen, closeListen, exp };
}
export type MessageAudioController = ReturnType<typeof useMessageAudio>;
