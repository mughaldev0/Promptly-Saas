import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Bell, Wrench, Check, Circle, Frame, Hand, Layers, MousePointer2, Square, Type } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion as motionTokens } from "@/lib/design/tokens";
import { BlurReveal } from "@/components/ui/blur-reveal";
import { Btn, Pill } from "./parts";
import { canSeeBuilder } from "@/lib/studio/builder-access";
import { CanvasPreview } from "./CanvasPreview";

const INTEREST_KEY = "promptly:studio-interest";

const PLANNED = [
  "Frames and layers", "Shapes", "Text", "Auto layout", "Components", "Token-aware colors and type", "Comments", "Export to AI",
];

/** Loop length for the illustration, built from the motion tokens. */
const LOOP = motionTokens.duration.panel * 12;

/** Non-interactive illustration made of plain HTML elements. */
function Illustration() {
  const reduce = useReducedMotion();
  const loop = reduce ? undefined : { duration: LOOP, repeat: Infinity, ease: motionTokens.ease.outExpo };
  return (
    <div aria-hidden className="relative flex min-h-0 gap-3 overflow-hidden rounded-control bg-canvas p-3">
      <div className="hidden w-32 shrink-0 flex-col gap-1 rounded-control bg-st-surface p-2 shadow-st-hairline sm:flex">
        <span className="flex items-center gap-1 text-micro font-medium text-ink-2"><Layers className="size-3" />Layers</span>
        {["Hero frame", "Title", "Button", "Card"].map((l, i) => (
          <span key={l} className={cn("truncate rounded-chip px-1 text-micro", i === 2 ? "bg-hover text-ink" : "text-ink-3")}>{l}</span>
        ))}
      </div>
      <div className="relative h-48 flex-1 rounded-control bg-st-surface p-4 shadow-st-hairline">
        <div className="flex h-full flex-col gap-2 rounded-chip border border-dashed border-line-strong p-3">
          <span className="h-3 w-24 rounded-chip bg-hover-2" />
          <span className="h-2 w-40 max-w-full rounded-chip bg-hover" />
          <motion.span className="mt-2 h-8 w-28 origin-left rounded-control bg-st-accent"
            initial={reduce ? false : { scaleX: 0, opacity: 0 }}
            animate={reduce ? { scaleX: 1, opacity: 1 } : { scaleX: [0, 0, 1, 1, 1], opacity: [0, 1, 1, 1, 0] }}
            transition={loop} />
        </div>
        {!reduce && (
          <motion.span className="absolute left-6 top-16 text-ink"
            animate={{ x: [0, 0, 112, 112, 0], y: [0, 24, 56, 56, 0] }} transition={loop}>
            <MousePointer2 className="size-4" />
          </motion.span>
        )}
        <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-control bg-st-surface p-1 shadow-st-popover">
          {[MousePointer2, Frame, Square, Circle, Type, Hand].map((Icon, i) => (
            <span key={i} className={cn("flex size-6 items-center justify-center rounded-chip text-ink-2", i === 2 && "bg-hover text-ink")}><Icon className="size-3" /></span>
          ))}
        </div>
      </div>
      <div className="hidden w-40 shrink-0 flex-col items-center justify-center gap-2 md:flex">
        <ArrowRight className="size-4 text-ink-3" />
        <motion.div className="w-full rounded-control bg-st-surface p-2 text-micro text-ink-2 shadow-st-hairline"
          animate={reduce ? undefined : { opacity: [0.4, 0.4, 0.4, 1, 0.4] }} transition={loop}>
          Agent: read 1 frame, 3 layers. Building a hero with a primary button…
        </motion.div>
      </div>
    </div>
  );
}

/** Honest coming-soon page for the Token Studio design canvas. */
export function StudioSoon() {
  const [saved, setSaved] = useState(() => typeof localStorage !== "undefined" && localStorage.getItem(INTEREST_KEY) === "1");
  const notify = () => {
    // Stored on this device only. A real waitlist needs a backend (email capture) later; no email is sent.
    try { localStorage.setItem(INTEREST_KEY, "1"); } catch { /* storage unavailable */ }
    setSaved(true);
  };
  const [builder] = useState(() => canSeeBuilder());
  const [open, setOpen] = useState(false);
  if (open) return <CanvasPreview onBack={() => setOpen(false)} />;
  return (
    <div className="flex flex-col gap-6">
      <BlurReveal duration={motionTokens.duration.base} className="flex flex-col gap-2">
        <Pill tone="accent" className="self-start">Coming soon</Pill>
        <h3 className="text-h3 font-semibold text-ink">Token Studio</h3>
        <p className="max-w-prose text-ui text-ink-2">Draw your design on a canvas. The agent reads it and builds from it.</p>
      </BlurReveal>
      <BlurReveal delay={0.05} duration={motionTokens.duration.base}><Illustration /></BlurReveal>
      <BlurReveal delay={0.1} duration={motionTokens.duration.base} className="flex flex-col gap-2">
        <h4 className="text-ui-sm font-medium text-ink">Planned</h4>
        <ul className="grid gap-1 sm:grid-cols-2">
          {PLANNED.map((f) => (
            <li key={f} className="flex items-center gap-2 text-ui text-ink-2"><span className="size-1 rounded-chip bg-ink-3" />{f}</li>
          ))}
        </ul>
      </BlurReveal>
      <BlurReveal delay={0.15} duration={motionTokens.duration.base} className="flex flex-wrap items-center gap-2" aria-live="polite">
        <Btn variant={saved ? "outline" : "primary"} disabled={saved} onClick={notify}>
          {saved ? <Check className="size-4" aria-hidden /> : <Bell className="size-4" aria-hidden />}
          {saved ? "Interested" : "Notify me"}
        </Btn>
        {builder && (
          <Btn variant="outline" onClick={() => setOpen(true)}>
            <Wrench className="size-4" aria-hidden />Builder preview
          </Btn>
        )}
        {saved && <span className="text-micro text-ink-3">Saved on this device</span>}
      </BlurReveal>
    </div>
  );
}
