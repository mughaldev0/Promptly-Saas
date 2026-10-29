import { motion as motionTokens } from "@/lib/design/tokens";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Download, Pause, Play, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { audioPlayback, claimPlayback, downloadBlob, estimateDuration, exportExtension, getTts, releasePlayback, stripMarkdown, type TtsPlayback } from "@/lib/tts";

function seeded(seed: number, count: number) {
  let x = seed || 1;
  return Array.from({ length: count }, () => {
    x = (x * 16807) % 2147483647;
    return 0.22 + ((x % 1000) / 1000) * 0.78;
  });
}
const seedOf = (id: string) => { let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 9973; return h + 1; };

type Props = {
  id: string;
  text: string;
  mode: "listen" | "export";
  /** export mode only */
  status?: "generating" | "ready" | "error";
  blob?: { blob: Blob; url: string };
  demo?: boolean;
  error?: string;
  autoPlay?: boolean;
  onClose: () => void;
  onRetry?: () => void;
};

/** Light voice bubble for on-demand reply audio (Listen / Download audio). */
export function ReplyAudioBubble({ id, text, mode, status = "ready", blob, demo, error, autoPlay, onClose, onRetry }: Props) {
  const reduce = useReducedMotion();
  const bars = useMemo(() => seeded(seedOf(id + mode), 38), [id, mode]);
  const duration = useMemo(() => estimateDuration(stripMarkdown(text)), [text]);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [saved, setSaved] = useState(false);
  const pb = useRef<TtsPlayback | null>(null);
  const savedTimer = useRef<number>();
  const owner = `${mode}:${id}`;

  const ensure = () => {
    if (pb.current) return pb.current;
    const p = mode === "listen" ? getTts().speak(text) : audioPlayback(blob!.url, duration);
    p.onProgress(setProgress);
    p.onEnd(() => { setPlaying(false); releasePlayback(p); });
    pb.current = p;
    return p;
  };
  const start = (fn: (p: TtsPlayback) => void) => {
    const p = ensure();
    claimPlayback(owner, p, () => setPlaying(false));
    fn(p);
    setPlaying(true);
  };
  const toggle = () => {
    if (mode === "export" && status !== "ready") return;
    if (playing) { pb.current?.pause(); setPlaying(false); }
    else start((p) => { if (progress >= 1) { setProgress(0); p.seek(0); } else p.play(); });
  };
  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (mode === "export" && status !== "ready") return;
    const r = e.currentTarget.getBoundingClientRect();
    const f = Math.min(0.999, Math.max(0, (e.clientX - r.left) / r.width));
    setProgress(f);
    start((p) => p.seek(f));
  };

  useEffect(() => {
    if (autoPlay && mode === "listen") start((p) => p.play());
    return () => { clearTimeout(savedTimer.current); if (pb.current) { pb.current.stop(); releasePlayback(pb.current); } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = () => {
    if (!blob) return;
    downloadBlob(blob.blob, `promptly-reply-${Date.now()}.${exportExtension(blob.blob)}`);
    setSaved(true);
    clearTimeout(savedTimer.current);
    savedTimer.current = window.setTimeout(() => setSaved(false), 1500);
  };

  const generating = mode === "export" && status === "generating";
  const failed = mode === "export" && status === "error";
  const remaining = Math.ceil(duration * (1 - progress));
  const iconBtn = "flex size-8 shrink-0 items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-inset hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--st-accent)]";

  return (
    <div className="flex w-full max-w-[360px] flex-col gap-1">
      <div
        tabIndex={0}
        role="group"
        aria-label={mode === "listen" ? "Listen to reply" : "Reply audio"}
        onKeyDown={(e) => { if (e.key === " " && (e.target === e.currentTarget || (e.target as HTMLElement).getAttribute("role") === "slider")) { e.preventDefault(); toggle(); } }}
        className="flex h-[68px] w-full items-center gap-2.5 rounded-2xl bg-st-surface px-3.5 text-ink shadow-st-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--st-accent)]"
      >
        <button
          type="button"
          aria-label={playing ? "Pause audio" : "Play audio"}
          disabled={generating || failed}
          onClick={toggle}
          className="flex size-[38px] shrink-0 items-center justify-center rounded-full bg-st-surface text-ink shadow-[0_0_0_1px_var(--line-strong)] transition-transform duration-150 active:scale-[0.94] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--st-accent)]"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={playing ? "pause" : "play"} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} transition={{ duration: motionTokens.duration.exit }} className="flex">
              {playing ? <Pause className="size-4" strokeWidth={2} /> : <Play className="ml-0.5 size-4" strokeWidth={2} />}
            </motion.span>
          </AnimatePresence>
        </button>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5">
          <div
            role="slider"
            aria-label="Seek"
            aria-valuemin={0}
            aria-valuemax={duration}
            aria-valuenow={Math.round(progress * duration)}
            tabIndex={generating ? -1 : 0}
            onClick={seek}
            className={cn("flex h-7 items-center gap-[2px]", generating ? "cursor-wait" : "cursor-pointer")}
          >
            {bars.map((h, i) => (
              <span
                key={i}
                className={cn("w-[2px] flex-1 rounded-full bg-ink", generating && !reduce && "animate-pulse", !reduce && !generating && "transition-opacity duration-150")}
                style={{ height: `${h * 100}%`, opacity: generating ? 0.2 : i / bars.length < progress ? 1 : 0.35, animationDelay: generating ? `${(i % 8) * 90}ms` : undefined }}
              />
            ))}
          </div>
          {(generating || (mode === "export" && demo && status === "ready")) && (
            <span className="text-[11px] leading-none text-ink-3">{generating ? "Preparing audio..." : "Demo audio"}</span>
          )}
        </div>
        <span className="w-7 shrink-0 text-right font-mono text-[12px] tabular-nums text-ink-2">{remaining}s</span>
        {mode === "export" && (
          <span className="quiet-tooltip" data-tip="Download audio">
            <button type="button" aria-label="Download audio as file" disabled={status !== "ready"} onClick={save} className={cn(iconBtn, "disabled:opacity-40")}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.span key={saved ? "ok" : "dl"} initial={{ scale: reduce ? 1 : 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} transition={{ type: "spring", stiffness: 520, damping: 32 }} className="flex">
                  {saved ? <Check className="size-4" strokeWidth={2} /> : <Download className="size-4" strokeWidth={1.75} />}
                </motion.span>
              </AnimatePresence>
            </button>
          </span>
        )}
        <button type="button" aria-label="Close audio" onClick={onClose} className={cn(iconBtn, "size-6")}>
          <X className="size-3.5" strokeWidth={1.75} />
        </button>
      </div>
      {failed && (
        <div role="alert" className="flex items-center gap-2 px-1 text-[12px] text-ink-2">
          {error ?? "Audio could not be prepared"}
          <button type="button" onClick={onRetry} className="font-medium text-ink underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--st-accent)] rounded">Retry</button>
        </div>
      )}
    </div>
  );
}
