import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Copy, Pause, RotateCcw, Square, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SpeechController } from "@/hooks/use-speech";

export function MessageActions({ id, text, latest, speech, onRegenerate, onReadAloud, busy }: { id: string; text: string; latest: boolean; speech: SpeechController; onRegenerate: () => void; onReadAloud?: () => void; busy: boolean }) {
  const [copied, setCopied] = useState(false);
  const [speedOpen, setSpeedOpen] = useState(false);
  const timer = useRef<number>();
  const press = useRef<number>();
  const longPressed = useRef(false);
  const reduce = useReducedMotion();
  const active = speech.id === id;
  useEffect(() => () => { clearTimeout(timer.current); clearTimeout(press.current); }, []);
  const label = active ? speech.status === "paused" ? "Resume" : "Pause" : "Read aloud";
  return <div className={`message-actions ${latest || active ? "is-latest" : ""}`}>
    <span className="quiet-tooltip" data-tip={copied ? "Copied" : "Copy"}><Button variant="ghost" size="icon-sm" className="message-action" aria-label={copied ? "Copied" : "Copy message"} onClick={async () => {
      try { await navigator.clipboard.writeText(text.replace(/[#*_`]/g, "")); setCopied(true); clearTimeout(timer.current); timer.current = window.setTimeout(() => setCopied(false), 1600); } catch { setCopied(false); }
    }}><AnimatePresence mode="wait" initial={false}><motion.span key={String(copied)} initial={{ opacity: 0, rotate: reduce ? 0 : -30, scale: reduce ? 1 : .6 }} animate={{ opacity: 1, rotate: 0, scale: 1 }} exit={{ opacity: 0 }} transition={{ type: "spring", stiffness: 520, damping: 30 }}>{copied ? <Check strokeWidth={1.75} /> : <Copy strokeWidth={1.75} />}</motion.span></AnimatePresence></Button></span>
    {speech.supported && <div className="relative flex items-center">
      <span className="quiet-tooltip" data-tip={label}><Button variant="ghost" size="icon-sm" className="message-action" aria-label={label} aria-pressed={active} onContextMenu={(e) => { e.preventDefault(); setSpeedOpen(true); }} onPointerDown={() => { longPressed.current = false; press.current = window.setTimeout(() => { longPressed.current = true; setSpeedOpen(true); }, 500); }} onPointerUp={() => clearTimeout(press.current)} onPointerLeave={() => clearTimeout(press.current)} onClick={() => { if (!longPressed.current) { setSpeedOpen(false); speech.toggle(id, text); onReadAloud?.(); } }}>
        {active && speech.status === "paused" ? <Pause strokeWidth={1.75} /> : active && !reduce ? <span className="speech-equalizer" aria-hidden="true"><i /><i /><i /></span> : <span className="relative"><Volume2 strokeWidth={1.75} />{active && <span className="speech-dot" />}</span>}
      </Button></span>
      <AnimatePresence>{active && <motion.span initial={{ opacity: 0, scale: reduce ? 1 : .6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}><span className="quiet-tooltip" data-tip="Stop reading"><Button variant="ghost" size="icon-sm" className="message-action" aria-label="Stop reading" onClick={speech.stop}><Square className="!size-3" /></Button></span></motion.span>}</AnimatePresence>
      {speedOpen && <div role="dialog" aria-label="Reading speed" className="absolute bottom-full left-0 z-20 mb-2 flex rounded-full border border-line bg-st-surface p-1" onKeyDown={(e) => { if (e.key === "Escape") setSpeedOpen(false); }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setSpeedOpen(false); }}>
        {[1, 1.25, 1.5].map((v) => <Button key={v} autoFocus={v === speech.speed} variant="ghost" size="sm" className={`h-8 rounded-full px-2 text-xs ${speech.speed === v ? "bg-foreground text-background hover:bg-foreground hover:text-background" : "text-ink-2"}`} onClick={() => { speech.setSpeed(v); setSpeedOpen(false); }}>{v}x</Button>)}
      </div>}
    </div>}
    <span className="quiet-tooltip" data-tip="Regenerate"><Button variant="ghost" size="icon-sm" className="message-action" aria-label="Regenerate message" disabled={busy} onClick={onRegenerate}><RotateCcw strokeWidth={1.75} /></Button></span>
  </div>;
}