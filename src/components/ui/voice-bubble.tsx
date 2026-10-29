import { motion as motionTokens } from "@/lib/design/tokens";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Play, Pause } from "lucide-react";
import { BlurReveal } from "./blur-reveal";
import { cn } from "@/lib/utils";

function seeded(seed: number, count: number) {
  let x = seed || 1;
  return Array.from({ length: count }, () => {
    x = (x * 16807) % 2147483647;
    return 0.22 + ((x % 1000) / 1000) * 0.78;
  });
}

export function VoiceBubble({
  seed = 7,
  duration = 15,
  variant = "light",
  className,
}: {
  seed?: number;
  duration?: number;
  variant?: "light" | "dark";
  className?: string;
}) {
  const bars = useMemo(() => seeded(seed, 38), [seed]);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0); // 0..1
  const raf = useRef<number>();
  const last = useRef<number>(0);

  useEffect(() => {
    if (!playing) return;
    last.current = performance.now();
    const tick = (now: number) => {
      const dt = (now - last.current) / 1000;
      last.current = now;
      setProgress((p) => {
        const next = p + dt / duration;
        if (next >= 1) {
          setPlaying(false);
          return 0;
        }
        return next;
      });
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current!);
  }, [playing, duration]);

  const remaining = Math.ceil(duration * (1 - progress));
  const dark = variant === "dark";

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setProgress(Math.min(0.999, Math.max(0, (e.clientX - r.left) / r.width)));
  };

  return (
    <BlurReveal
      className={cn(
        "flex h-[68px] w-full max-w-[360px] items-center gap-3 rounded-2xl px-3.5",
        dark ? "bg-ink text-canvas" : "bg-st-surface text-ink shadow-st-card",
        className,
      )}
    >
      <button
        type="button"
        aria-label={playing ? "Pause voice message" : "Play voice message"}
        onClick={() => setPlaying((p) => !p)}
        className={cn(
          "flex size-[38px] shrink-0 items-center justify-center rounded-full transition-transform duration-150 active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--st-accent)]",
          dark ? "bg-st-surface text-ink" : "bg-st-surface text-ink shadow-[0_0_0_1px_var(--line-strong)]",
        )}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={playing ? "pause" : "play"}
            initial={{ scale: 0.6, rotate: -45, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            exit={{ scale: 0.6, rotate: 45, opacity: 0 }}
            transition={{ duration: motionTokens.duration.exit }}
            className="flex"
          >
            {playing ? <Pause className="size-4" strokeWidth={2} /> : <Play className="ml-0.5 size-4" strokeWidth={2} />}
          </motion.span>
        </AnimatePresence>
      </button>
      <div
        role="slider"
        aria-label="Seek"
        aria-valuemin={0}
        aria-valuemax={duration}
        aria-valuenow={Math.round(progress * duration)}
        tabIndex={0}
        onClick={seek}
        className="flex h-8 flex-1 cursor-pointer items-center gap-[2px]"
      >
        {bars.map((h, i) => {
          const played = i / bars.length < progress;
          return (
            <span
              key={i}
              className={cn("w-[2px] flex-1 rounded-full transition-opacity duration-150", dark ? "bg-canvas" : "bg-ink")}
              style={{ height: `${h * 100}%`, opacity: played ? 1 : 0.35 }}
            />
          );
        })}
      </div>
      <span className={cn("w-7 shrink-0 text-right font-mono text-[12px] tabular-nums", dark ? "text-canvas/80" : "text-ink-2")}>
        {remaining}s
      </span>
    </BlurReveal>
  );
}
