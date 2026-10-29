import { useCallback, useEffect, useReducer, useRef } from "react";
import { generateReplyAudio, clearPartial } from "@/lib/tts/export";
import { exportReducer, IDLE, type ExportEntry } from "@/lib/tts/export-reducer";
import { TtsError } from "@/lib/tts/prepare";
import { disposeProviders } from "@/lib/tts/registry";

/** Per-message audio export. One export generates at a time; others wait in a queue. */
export function useReplyExport(resetKey: unknown) {
  const [state, dispatch] = useReducer(exportReducer, {});
  const stateRef = useRef(state);
  stateRef.current = state;
  const queue = useRef<string[]>([]);
  const running = useRef<{ id: string; ctrl: AbortController } | null>(null);
  const texts = useRef(new Map<string, string>());
  const allowTruncate = useRef(new Set<string>());
  const urls = useRef(new Map<string, string>());

  const pump = useCallback(() => {
    if (running.current) return;
    const id = queue.current.shift();
    if (!id) return;
    const ctrl = new AbortController();
    running.current = { id, ctrl };
    dispatch({ type: "START", id });
    generateReplyAudio(id, texts.current.get(id) ?? "", {
      signal: ctrl.signal,
      allowTruncate: allowTruncate.current.has(id),
      onProgress: (p) => !ctrl.signal.aborted && dispatch({ type: "PROGRESS", id, step: p.step, progress: p.progress }),
    })
      .then((audio) => {
        if (ctrl.signal.aborted) return;
        const url = URL.createObjectURL(audio.blob);
        urls.current.set(id, url);
        dispatch({ type: "READY", id, audio, url });
      })
      .catch((e: unknown) => {
        if (ctrl.signal.aborted) return;
        if (e instanceof TtsError && e.code === "too-long") {
          dispatch({ type: "CONFIRM", id, length: Number(/[\d,]+/.exec(e.message)?.[0].replace(/,/g, "")) || 0 });
          return;
        }
        const code = e instanceof TtsError ? e.code : "provider";
        dispatch({ type: "ERROR", id, code, reason: e instanceof Error ? e.message : "Something went wrong." });
      })
      .finally(() => {
        if (running.current?.ctrl === ctrl) running.current = null;
        pump();
      });
  }, []);

  const enqueue = useCallback((id: string) => {
    if (running.current?.id === id || queue.current.includes(id)) return;
    queue.current.push(id);
    dispatch({ type: "QUEUE", id });
    pump();
  }, [pump]);

  const cancel = useCallback((id: string) => {
    queue.current = queue.current.filter((x) => x !== id);
    if (running.current?.id === id) { running.current.ctrl.abort(); running.current = null; }
    clearPartial(id);
    allowTruncate.current.delete(id);
    dispatch({ type: "CANCEL", id });
    pump();
  }, [pump]);

  /** The download icon in the actions row. */
  const click = useCallback((id: string, text: string) => {
    const cur = stateRef.current[id] ?? IDLE;
    if (cur.status === "ready") { dispatch({ type: "OPEN", id, open: !cur.open }); return; }
    if (cur.status === "idle") { texts.current.set(id, text); enqueue(id); return; }
    cancel(id);
  }, [enqueue, cancel]);

  const retry = useCallback((id: string) => enqueue(id), [enqueue]);
  const confirmTruncate = useCallback((id: string) => { allowTruncate.current.add(id); enqueue(id); }, [enqueue]);
  const close = useCallback((id: string) => {
    const cur = stateRef.current[id] ?? IDLE;
    if (cur.status === "ready") dispatch({ type: "OPEN", id, open: false });
    else cancel(id);
  }, [cancel]);

  const resetAll = useCallback(() => {
    running.current?.ctrl.abort();
    running.current = null;
    queue.current = [];
    urls.current.forEach((u) => URL.revokeObjectURL(u));
    urls.current.clear();
    texts.current.clear();
    allowTruncate.current.clear();
    clearPartial();
    disposeProviders();
    dispatch({ type: "RESET" });
  }, []);

  useEffect(() => { resetAll(); }, [resetKey, resetAll]);
  useEffect(() => () => resetAll(), [resetAll]);

  const entry = useCallback((id: string): ExportEntry => state[id] ?? IDLE, [state]);
  return { state, entry, click, cancel, retry, confirmTruncate, close, dismiss: cancel, resetAll };
}
export type ReplyExportController = ReturnType<typeof useReplyExport>;

/** Bubble is visible for every state except idle and a closed ready entry. */
export const exportVisible = (e: ExportEntry) => e.status !== "idle" && !(e.status === "ready" && !e.open);
