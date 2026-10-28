import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { Tool } from "@/lib/tools";
export function Logo({ tool, small = false }: { tool: Tool; small?: boolean }) {
  return (
    <span
      aria-hidden
      className={`tool-logo tool-tone-${tool.tone} ${small ? "size-8 text-xs" : "size-10 text-sm"} flex shrink-0 items-center justify-center rounded-lg font-semibold`}
    >
      {tool.name
        .split(/\s/)
        .map((n) => n[0])
        .slice(0, 2)
        .join("")}
    </span>
  );
}
export function RollingNumber({ value }: { value: number }) {
  const reduce = useReducedMotion();
  return (
    <span className="relative inline-flex h-6 min-w-5 overflow-hidden align-middle tabular-nums">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ opacity: 0, y: reduce ? 0 : 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: reduce ? 0 : -20 }}
          transition={{ duration: 0.2 }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
export function Strengths({ tool }: { tool: Tool }) {
  const reduce = useReducedMotion();
  return (
    <div className="space-y-2">
      {Object.entries(tool.strengths).map(([name, value], i) => (
        <div
          key={name}
          className="flex items-center gap-3 text-[11px] text-ink-3"
        >
          <span className="w-16 capitalize">{name}</span>
          <span className="h-1 flex-1 overflow-hidden rounded-full bg-hover-2">
            <motion.span
              className="block h-full origin-left rounded-full bg-ink-2"
              initial={{ scaleX: reduce ? value / 100 : 0 }}
              whileInView={{ scaleX: value / 100 }}
              viewport={{ once: true }}
              transition={{
                duration: reduce ? 0 : 0.6,
                delay: reduce ? 0 : i * 0.08,
              }}
            />
          </span>
          <span className="w-5 text-right tabular-nums">{value}</span>
        </div>
      ))}
    </div>
  );
}
export function FitRing({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const [count, setCount] = useState(reduce ? value : 0);
  useEffect(() => {
    if (reduce) {
      setCount(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 700);
      setCount(Math.round(value * p));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, reduce]);
  return (
    <div className="flex shrink-0 items-center gap-2 text-xs text-ink-2">
      <svg width="32" height="32" viewBox="0 0 36 36" className="-rotate-90">
        <circle
          cx="18"
          cy="18"
          r="14"
          fill="none"
          stroke="var(--line-strong)"
          strokeWidth="2"
        />
        <motion.circle
          cx="18"
          cy="18"
          r="14"
          fill="none"
          stroke="var(--green)"
          strokeWidth="2"
          strokeDasharray="88"
          initial={{ strokeDashoffset: reduce ? 88 * (1 - value / 100) : 88 }}
          animate={{ strokeDashoffset: 88 * (1 - value / 100) }}
          transition={{ duration: 0.7 }}
        />
      </svg>
      <span className="tabular-nums">Fit {count}%</span>
    </div>
  );
}
