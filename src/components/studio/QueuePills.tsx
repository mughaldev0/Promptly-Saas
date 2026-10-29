import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Clock3, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { QueuedMessage } from "@/lib/studio-reducer";

export function QueuePills({ queue, onRemove }: { queue: QueuedMessage[]; onRemove: (id: string) => void }) {
  const reduce = useReducedMotion();
  return <div className={`studio-queue-grid ${queue.length ? "has-queue" : ""}`}><div className="min-h-0 overflow-hidden">
    {queue.length > 0 && <div className="pb-2" aria-label="Queued messages">
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-1 text-[10px] text-ink-3">Queued</motion.p>
      <div className="flex min-w-0 flex-wrap gap-1.5"><AnimatePresence initial={false}>
        {queue.slice(0, 3).map((m) => <motion.div key={m.id} layout layoutId={reduce ? undefined : m.id} initial={{ opacity: 0, scale: reduce ? 1 : .96, filter: reduce ? "none" : "blur(4px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, scale: reduce ? 1 : .96 }} className="flex min-w-0 max-w-full items-center gap-1.5 rounded-full border border-dashed border-line-strong pl-2.5 text-[12px] text-ink-2">
          <Clock3 className="size-3 shrink-0" /><span className="max-w-40 truncate">{m.text}</span>
          <Button variant="ghost" size="icon-sm" className="size-7 rounded-full [&_svg]:size-3" aria-label={`Remove queued message: ${m.text}`} onClick={() => onRemove(m.id)}><X /></Button>
        </motion.div>)}
      </AnimatePresence>{queue.length > 3 && <span className="self-center text-[11px] text-ink-3">+{queue.length - 3} more</span>}</div>
    </div>}
  </div></div>;
}