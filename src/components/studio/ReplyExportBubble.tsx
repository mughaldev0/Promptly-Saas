import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Download, Pause, Play, RotateCcw, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion as motionTokens } from "@/lib/design/tokens";
import { audioPlayback, claimPlayback, downloadBlob, releasePlayback, type TtsPlayback } from "@/lib/tts";
import type { ExportEntry } from "@/lib/tts/export-reducer";
import type { ExportStep } from "@/lib/tts/export";
import { MAX_SPOKEN_CHARS } from "@/lib/tts/prepare";

const STEP_LABEL: Record<ExportStep, string> = {
  waiting: "Waiting",
  preparing: "Preparing text",
  downloading: "Downloading voice model",
  generating: "Generating voice",
  encoding: "Encoding audio",
};
const BARS = 38;
const iconBtn = "flex size-8 shrink-0 items-center justify-center rounded-full text-ink-2 transition-colors duration-micro hover:bg-inset hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring";
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

type Props = {
  id: string;
  entry: ExportEntry;
  onCancel: () => void;
  onRetry: () => void;
  onDismiss: () => void;
  onClose: () => void;
  onConfirm: () => void;
};

function Spinner({ value }: { value: number | null }) {
  return (
    <span
      role="progressbar" aria-label="Generating audio" aria-valuemin={0} aria-valuemax={100}
      aria-valuenow={value === null ? undefined : Math.round(value * 100)}
      className="size-4 animate-spin rounded-full border-2 border-line-strong border-t-ink"
    />
  );
}

/** Reply audio export bubble. No download control exists until a real file has been generated. */
export function ReplyExportBubble({ id, entry, onCancel, onRetry, onDismiss, onClose, onConfirm }: Props) {
  const reduce = useReducedMotion();
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [saved, setSaved] = useState(false);
  const pb = useRef<TtsPlayback | null>(null);
  const savedTimer = useRef<number>();
  const ready = entry.status === "ready" ? entry : null;
  const generating = entry.status === "generating" || entry.status === "waiting" ? entry : null;
  const step: ExportStep = entry.status === "generating" ? entry.step : "waiting";
  const progress = entry.status === "generating" ? entry.progress : null;

  useEffect(() => () => {
    clearTimeout(savedTimer.current);
    if (pb.current) { pb.current.stop(); releasePlayback(pb.current); pb.current = null; }
  }, [ready?.url]);

  const ensure = () => {
    if (pb.current || !ready) return pb.current;
    const p = audioPlayback(ready.url, ready.audio.duration);
    p.onProgress(setPos);
    p.onEnd(() => { setPlaying(false); releasePlayback(p); });
    pb.current = p;
    return p;
  };
  const start = (fn: (p: TtsPlayback) => void) => {
    const p = ensure();
    if (!p) return;
    claimPlayback(`export:${id}`, p, () => setPlaying(false));
    fn(p);
    setPlaying(true);
  };
  const toggle = () => {
    if (!ready) return;
    if (playing) { pb.current?.pause(); setPlaying(false); }
    else start((p) => { if (pos >= 1) { setPos(0); p.seek(0); } else p.play(); });
  };
  const seekTo = (f: number) => { setPos(f); start((p) => p.seek(f)); };
  const save = () => {
    if (!ready) return;
    downloadBlob(ready.audio.blob, `promptly-reply-${Date.now()}.${ready.audio.ext}`);
    setSaved(true);
    clearTimeout(savedTimer.current);
    savedTimer.current = window.setTimeout(() => setSaved(false), 1500);
  };

  const label = generating ? STEP_LABEL[step] + (step === "downloading" && progress !== null ? ` ${Math.round(progress * 100)}%` : "") : "";
  const announce = generating ? "Generating audio" : ready ? "Audio ready, download available" : entry.status === "error" ? `Couldn't generate audio. ${entry.reason}` : "";
  const fade = { initial: reduce ? { opacity: 0 } : { opacity: 0, filter: "blur(4px)" }, animate: { opacity: 1, filter: "blur(0px)" }, exit: reduce ? { opacity: 0 } : { opacity: 0, filter: "blur(4px)" }, transition: { duration: motionTokens.duration.exit } };

  if (entry.status === "confirm") {
    return (
      <div role="group" aria-label="Reply audio" className="flex w-full max-w-sm flex-col gap-2 rounded-2xl bg-st-surface p-3 text-ink shadow-st-card">
        <p className="text-ui-sm text-ink-2">This reply is long ({entry.length.toLocaleString()} characters). Audio is limited to {MAX_SPOKEN_CHARS.toLocaleString()}.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onConfirm} className="rounded-full bg-st-accent px-3 py-1 text-ui-sm font-medium text-st-on-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring">Convert the first 5,000 characters</button>
          <button type="button" onClick={onDismiss} className="rounded-full px-3 py-1 text-ui-sm text-ink-2 hover:bg-inset focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring">Cancel</button>
        </div>
      </div>
    );
  }

  const bars = ready ? ready.audio.peaks : Array.from({ length: BARS }, (_, i) => 0.3 + 0.5 * Math.abs(Math.sin(i * 0.7)));

  return (
    <div className="flex w-full max-w-sm flex-col gap-1">
      <span className="sr-only" aria-live="polite">{announce}</span>
      <div role="group" aria-label="Reply audio" className="relative flex h-16 w-full items-center gap-2 overflow-hidden rounded-2xl bg-st-surface px-3 text-ink shadow-st-card">
        <div className="flex size-9 shrink-0 items-center justify-center">
          <AnimatePresence mode="wait" initial={false}>
            {ready ? (
              <motion.button key="play" type="button" {...fade} aria-label={playing ? "Pause audio" : "Play audio"} onClick={toggle}
                className="flex size-9 items-center justify-center rounded-full bg-st-surface text-ink shadow-st-hairline transition-transform duration-micro active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring">
                {playing ? <Pause className="size-4" strokeWidth={2} /> : <Play className="ml-0.5 size-4" strokeWidth={2} />}
              </motion.button>
            ) : generating ? (
              <motion.span key="spin" {...fade} className="flex"><Spinner value={progress} /></motion.span>
            ) : null}
          </AnimatePresence>
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1">
          {entry.status === "error" ? (
            <div role="alert" className="flex min-w-0 flex-col">
              <span className="text-ui-sm font-medium text-ink">Couldn't generate audio</span>
              <span className="truncate text-micro text-ink-3" title={entry.reason}>{entry.reason}</span>
            </div>
          ) : (
            <div
              role={ready ? "slider" : undefined}
              aria-label={ready ? "Seek" : undefined}
              aria-valuemin={ready ? 0 : undefined}
              aria-valuemax={ready ? Math.round(ready.audio.duration) : undefined}
              aria-valuenow={ready ? Math.round(pos * ready.audio.duration) : undefined}
              tabIndex={ready ? 0 : -1}
              onClick={(e) => { if (!ready) return; const r = e.currentTarget.getBoundingClientRect(); seekTo(Math.min(0.999, Math.max(0, (e.clientX - r.left) / r.width))); }}
              onKeyDown={(e) => {
                if (!ready) return;
                if (e.key === "ArrowRight") seekTo(Math.min(0.999, pos + 0.05));
                if (e.key === "ArrowLeft") seekTo(Math.max(0, pos - 0.05));
                if (e.key === " ") { e.preventDefault(); toggle(); }
              }}
              className={cn("flex h-7 items-center gap-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring", ready ? "cursor-pointer" : "cursor-wait")}
            >
              {bars.map((h, i) => (
                <motion.span
                  key={i}
                  className="w-0.5 flex-1 rounded-full bg-ink"
                  style={{ height: `${Math.round(h * 100)}%` }}
                  animate={{ opacity: ready ? (i / bars.length < pos ? 1 : 0.35) : reduce ? 0.25 : [0.15, 0.45, 0.15] }}
                  transition={ready || reduce ? { duration: motionTokens.duration.micro } : { duration: motionTokens.duration.panel * 3, repeat: Infinity, delay: (i % 12) * 0.06 }}
                />
              ))}
            </div>
          )}
          {ready && (ready.audio.demo || ready.audio.ext === "wav" || ready.audio.truncated) && (
            <span className="text-micro text-ink-3">
              {[ready.audio.demo && "Demo audio", ready.audio.ext === "wav" && "Saved as WAV: this browser can't make MP4", ready.audio.truncated && "First 5,000 characters"].filter(Boolean).join(" · ")}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {generating && (
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={label} {...fade} className="max-w-32 truncate text-right text-micro text-ink-2">{label}</motion.span>
            </AnimatePresence>
          )}
          {ready && <span className="font-mono text-micro tabular-nums text-ink-2">{fmt(ready.audio.duration * (1 - pos))}</span>}
          {ready && (
            <motion.span className="quiet-tooltip" data-tip="Download audio" {...fade}>
              <button type="button" aria-label={ready.audio.ext === "wav" ? "Download audio as WAV" : "Download audio as MP4"} onClick={save} className={iconBtn}>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span key={saved ? "ok" : "dl"} initial={{ scale: reduce ? 1 : 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} transition={motionTokens.spring.snappy} className="flex">
                    {saved ? <Check className="size-4" strokeWidth={2} /> : <Download className="size-4" strokeWidth={1.75} />}
                  </motion.span>
                </AnimatePresence>
              </button>
            </motion.span>
          )}
          {entry.status === "error" && (
            <>
              <button type="button" onClick={onRetry} className={cn(iconBtn, "w-auto gap-1 px-2 text-ui-sm")}><RotateCcw className="size-3.5" aria-hidden />Retry</button>
              <button type="button" onClick={onDismiss} className={cn(iconBtn, "w-auto px-2 text-ui-sm")}>Dismiss</button>
            </>
          )}
          {entry.status !== "error" && (
            <button type="button" aria-label={generating ? "Cancel audio" : "Close audio"} onClick={generating ? onCancel : onClose} className={cn(iconBtn, "size-6")}>
              <X className="size-3.5" strokeWidth={1.75} />
            </button>
          )}
        </div>

        {generating && (
          <div
            role="progressbar" aria-label="Audio progress" aria-valuemin={0} aria-valuemax={100}
            aria-valuenow={progress === null ? undefined : Math.round(progress * 100)}
            className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-line"
          >
            {progress !== null ? (
              <motion.div className="h-full origin-left bg-st-accent" initial={false} animate={{ scaleX: progress }} transition={{ duration: motionTokens.duration.base, ease: motionTokens.ease.outExpo }} />
            ) : reduce ? (
              <div className="h-full w-1/3 bg-st-accent opacity-50" />
            ) : (
              <motion.div className="h-full w-1/3 bg-st-accent" animate={{ x: ["-100%", "300%"] }} transition={{ duration: motionTokens.duration.panel * 4, repeat: Infinity, ease: "linear" }} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
