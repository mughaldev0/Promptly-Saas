import { motion as motionTokens } from "@/lib/design/tokens";
import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Globe, X } from "lucide-react";
import type { BrowsingStatus } from "@/hooks/use-browsing";
import "./browsing.css";

const EASE = [0.23, 1, 0.32, 1] as const;

/**
 * Browsing toggle chip for the composer. Expands from a circular globe button
 * to a pill via framer-motion `layout`; the label unblurs in after 80ms.
 * Hover/focus (250ms) or touch long-press shows an accessible tooltip.
 */
export function BrowsingChip({
  enabled,
  status,
  onToggle,
}: {
  enabled: boolean;
  status: BrowsingStatus;
  onToggle: () => void;
}) {
  const reduce = useReducedMotion();
  const [expanded, setExpanded] = React.useState(enabled);
  const [tipOpen, setTipOpen] = React.useState(false);
  const [flip, setFlip] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const tipTimer = React.useRef<number | undefined>(undefined);
  const working = status === "searching" || status === "reading";

  // Expand the circle into a pill one frame after mount; collapse label first on exit.
  React.useEffect(() => {
    if (!enabled) {
      setExpanded(false);
      return;
    }
    const raf = requestAnimationFrame(() => setExpanded(true));
    return () => cancelAnimationFrame(raf);
  }, [enabled]);

  const openTip = () => {
    tipTimer.current = window.setTimeout(() => {
      const top = rootRef.current?.getBoundingClientRect().top ?? 200;
      setFlip(top < 64);
      setTipOpen(true);
    }, 250);
  };
  const closeTip = () => {
    window.clearTimeout(tipTimer.current);
    setTipOpen(false);
  };
  React.useEffect(() => () => window.clearTimeout(tipTimer.current), []);

  return (
    <div
      ref={rootRef}
      className="relative flex items-center"
      onMouseEnter={openTip}
      onMouseLeave={closeTip}
      onFocusCapture={openTip}
      onBlurCapture={closeTip}
      onTouchStart={(e) => {
        // Long-press shows the tooltip on touch devices.
        const t = window.setTimeout(() => {
          e.preventDefault();
          setFlip((rootRef.current?.getBoundingClientRect().top ?? 200) < 64);
          setTipOpen(true);
        }, 450);
        const clear = () => window.clearTimeout(t);
        e.currentTarget.addEventListener("touchend", clear, { once: true });
        e.currentTarget.addEventListener("touchmove", clear, { once: true });
      }}
    >
      <AnimatePresence>
        {tipOpen && (
          <motion.div
            role="tooltip"
            id="browsing-tip"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: flip ? -6 : 6, filter: "blur(6px)" }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, transition: { duration: motionTokens.duration.micro } }}
            transition={{ duration: 0.22, ease: EASE }}
            className={`browsing-tip ${flip ? "browsing-tip-below" : ""}`}
          >
            The agent can browse the web to find current information.
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {enabled && (
          <motion.button
            key="chip"
            type="button"
            layout
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
            transition={{
              layout: motionTokens.spring.snappy,
              duration: reduce ? 0.15 : 0.2,
            }}
            aria-pressed={enabled}
            aria-label="Browsing on"
            aria-describedby="browsing-tip"
            onClick={onToggle}
            className="browsing-chip"
          >
            <Globe className={`size-3.5 shrink-0 ${working && !reduce ? "browsing-spin" : ""}`} aria-hidden />
            <AnimatePresence initial={false}>
              {expanded && (
                <motion.span
                  key="label"
                  initial={reduce ? { opacity: 0 } : { opacity: 0, x: -6, filter: "blur(6px)" }}
                  animate={reduce ? { opacity: 1 } : { opacity: 1, x: 0, filter: "blur(0px)" }}
                  exit={reduce ? { opacity: 0, transition: { duration: 0.1 } } : { opacity: 0, filter: "blur(4px)", transition: { duration: 0.1 } }}
                  transition={{ duration: 0.18, delay: 0.08, ease: EASE }}
                  className={`browsing-label ${working ? "browsing-shimmer" : ""}`}
                >
                  Browsing
                </motion.span>
              )}
            </AnimatePresence>
            <span
              role="button"
              tabIndex={-1}
              aria-label="Turn browsing off"
              className="browsing-x"
              onClick={(e) => {
                e.stopPropagation();
                onToggle();
              }}
            >
              <X className="size-3" aria-hidden />
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
