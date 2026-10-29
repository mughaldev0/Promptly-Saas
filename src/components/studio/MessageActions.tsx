import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Copy, Download, RotateCcw, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ttsSupported } from "@/lib/tts";

export function MessageActions({ text, latest, listening, exporting, onListen, onDownload, onRegenerate, busy }: { text: string; latest: boolean; listening: boolean; exporting: boolean; onListen: () => void; onDownload: () => void; onRegenerate: () => void; busy: boolean }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number>();
  const reduce = useReducedMotion();
  useEffect(() => () => clearTimeout(timer.current), []);
  return <div className={`message-actions ${latest || listening || exporting ? "is-latest" : ""}`}>
    <span className="quiet-tooltip" data-tip={copied ? "Copied" : "Copy"}><Button variant="ghost" size="icon-sm" className="message-action" aria-label={copied ? "Copied" : "Copy message"} onClick={async () => {
      try { await navigator.clipboard.writeText(text.replace(/[#*_`]/g, "")); setCopied(true); clearTimeout(timer.current); timer.current = window.setTimeout(() => setCopied(false), 1600); } catch { setCopied(false); }
    }}><AnimatePresence mode="wait" initial={false}><motion.span key={String(copied)} initial={{ opacity: 0, rotate: reduce ? 0 : -30, scale: reduce ? 1 : .6 }} animate={{ opacity: 1, rotate: 0, scale: 1 }} exit={{ opacity: 0 }} transition={{ type: "spring", stiffness: 520, damping: 30 }}>{copied ? <Check strokeWidth={1.75} /> : <Copy strokeWidth={1.75} />}</motion.span></AnimatePresence></Button></span>
    {ttsSupported() && <span className="quiet-tooltip" data-tip={listening ? "Stop listening" : "Listen"}><Button variant="ghost" size="icon-sm" className="message-action" aria-label={listening ? "Stop listening" : "Listen"} aria-pressed={listening} onClick={onListen}>
      {listening ? <span className="speech-equalizer" aria-hidden="true"><i /><i /><i /></span> : <Volume2 strokeWidth={1.75} />}
    </Button></span>}
    <span className="quiet-tooltip" data-tip="Download audio"><Button variant="ghost" size="icon-sm" className="message-action" aria-label="Download audio" aria-pressed={exporting} onClick={onDownload}><Download strokeWidth={1.75} /></Button></span>
    <span className="quiet-tooltip" data-tip="Regenerate"><Button variant="ghost" size="icon-sm" className="message-action" aria-label="Regenerate message" disabled={busy} onClick={onRegenerate}><RotateCcw strokeWidth={1.75} /></Button></span>
  </div>;
}
