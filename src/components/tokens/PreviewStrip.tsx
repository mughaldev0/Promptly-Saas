import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown, Loader2, Mic } from "lucide-react";
import type { TokenDoc } from "@/lib/design/library/types";
import { scopedVars } from "@/lib/design/library/apply";
import { motion as motionTokens } from "@/lib/design/tokens";
import { VoiceBubble } from "@/components/ui/voice-bubble";
import { Btn, inputClass } from "./parts";

export function useIsDark() {
  const [dark, setDark] = useState(() => typeof document !== "undefined" && document.documentElement.classList.contains("dark"));
  useEffect(() => {
    const obs = new MutationObserver(() => setDark(document.documentElement.classList.contains("dark")));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);
  return dark;
}

/** Mini UI kit rendered with draft values, scoped by CSS variables on a wrapper. */
export function PreviewKit({ doc, mode }: { doc: TokenDoc; mode?: "light" | "dark" }) {
  const isDark = useIsDark();
  const m = mode ?? (isDark ? "dark" : "light");
  const [tab, setTab] = useState("one");
  const [open, setOpen] = useState(true);
  const reduce = useReducedMotion();
  return (
    <div style={scopedVars(doc, m)} className="flex flex-col gap-3 rounded-card bg-canvas p-3 text-ink">
      <div className="flex flex-wrap items-center gap-2">
        <Btn variant="primary">Save set</Btn>
        <Btn variant="outline">Duplicate</Btn>
        <Btn variant="ghost">Cancel</Btn>
        <Btn variant="icon" aria-label="Record voice"><Mic className="size-4" aria-hidden /></Btn>
        <Btn variant="primary" loading><Loader2 className="size-4 animate-spin" aria-hidden />Saving</Btn>
        <Btn variant="outline" disabled>Disabled</Btn>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input aria-label="Preview input" className={cn(inputClass, "max-w-56")} placeholder="Describe the prompt" />
        <span className="inline-flex h-6 items-center rounded-chip bg-inset px-2 text-micro text-ink-2">editorial</span>
        <span className="inline-flex h-6 items-center rounded-chip bg-st-surface px-2 text-micro text-ink shadow-st-btn">selected</span>
        <span className="text-micro text-red">Error text</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2 rounded-card bg-st-surface p-4 shadow-st-card">
          <span className="text-ui font-medium text-ink">Card title</span>
          <span className="text-ui-sm text-ink-2">Secondary text sits on the surface with a hairline border.</span>
          <span className="text-micro text-accent-ink">Accent link</span>
        </div>
        <div className="flex flex-col gap-2 rounded-card bg-st-surface p-3 shadow-st-popover">
          <div className="flex gap-1 rounded-control bg-inset p-1" role="tablist" aria-label="Preview tabs">
            {["one", "two", "three"].map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} type="button" onClick={() => setTab(t)}
                className={`relative flex-1 rounded-chip px-2 py-1 text-micro font-medium transition-colors duration-micro focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring ${tab === t ? "text-ink" : "text-ink-2"}`}>
                {tab === t && <motion.span layoutId="preview-tab" className="absolute inset-0 rounded-chip bg-st-surface shadow-st-btn" transition={motionTokens.spring.snappy} />}
                <span className="relative capitalize">{t}</span>
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
            className="flex items-center justify-between rounded-chip px-1 text-ui font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring">
            Accordion
            <ChevronDown className={`size-4 text-ink-3 transition-transform duration-base ease-out-expo ${open ? "rotate-180" : ""}`} aria-hidden />
          </button>
          <div className="grid transition-[grid-template-rows] duration-base ease-out-expo" style={{ gridTemplateRows: open ? "1fr" : "0fr" }}>
            <div className="overflow-hidden">
              <AnimatePresence mode="wait" initial={false}>
                <motion.p key={tab} className="px-1 text-ui-sm text-ink-2"
                  initial={reduce ? { opacity: 0 } : { opacity: 0, filter: "blur(4px)" }} animate={{ opacity: 1, filter: "blur(0px)" }}
                  exit={{ opacity: 0, transition: { duration: motionTokens.duration.exit } }}
                  transition={{ duration: motionTokens.duration.base, ease: motionTokens.ease.outExpo }}>
                  Panel {tab} body text.
                </motion.p>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
      <VoiceBubble variant={m} duration={8} seed={3} />
    </div>
  );
}

export function PreviewStrip({ doc }: { doc: TokenDoc }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-3">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 self-start rounded-chip px-1 text-micro font-medium text-ink-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring">
        <ChevronDown className={`size-3 transition-transform duration-micro ${open ? "" : "-rotate-90"}`} aria-hidden />
        Live preview (draft values)
      </button>
      <div className="grid transition-[grid-template-rows] duration-base ease-out-expo" style={{ gridTemplateRows: open ? "1fr" : "0fr" }}>
        <div className="overflow-hidden"><PreviewKit doc={doc} /></div>
      </div>
    </div>
  );
}
