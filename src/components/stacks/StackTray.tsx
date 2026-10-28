import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Layers, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toolById } from "@/lib/tools";
import type { StackState } from "@/hooks/use-stack";
import { Logo } from "./ToolVisuals";
export function StackTray({
  stack,
  view,
  compare,
}: {
  stack: StackState;
  view: () => void;
  compare: () => void;
}) {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence>
      {(stack.entries.length > 0 || stack.compare.length > 0) && (
        <motion.div
          className="stack-tray fixed bottom-4 left-1/2 z-40 flex max-w-[calc(100%-24px)] items-center gap-2 rounded-full border border-line bg-st-surface px-3 py-2 text-ink shadow-elevated"
          initial={{
            opacity: 0,
            y: reduce ? 0 : 60,
            x: "-50%",
            filter: reduce ? "none" : "blur(8px)",
          }}
          animate={{ opacity: 1, y: 0, x: "-50%", filter: "blur(0px)" }}
          exit={{ opacity: 0, y: reduce ? 0 : 60 }}
          transition={{ type: "spring", stiffness: 420, damping: 38 }}
        >
          <div className="hidden items-center sm:flex">
            {stack.entries.slice(0, 4).map((e) => {
              const t = toolById(e.id);
              return t ? (
                <motion.span
                  layout
                  key={e.id}
                  className="-ml-1 rounded-lg border-2 border-st-surface"
                  initial={{ scale: reduce ? 1 : 0.6 }}
                  animate={{ scale: 1 }}
                >
                  <Logo tool={t} small />
                </motion.span>
              ) : null;
            })}
          </div>
          <span className="whitespace-nowrap text-xs">
            <span className="hidden sm:inline">
              {stack.entries.length} tools in your stack
            </span>
            <span className="sm:hidden">{stack.entries.length} tools</span>
          </span>
          {stack.compare.length >= 2 && (
            <Button
              variant="ghost"
              className="rounded-full px-3 text-xs text-ink"
              onClick={compare}
            >
              Compare
              <span className="hidden sm:inline">({stack.compare.length})</span>
            </Button>
          )}
          <Button
            disabled={!stack.entries.length}
            className="rounded-full bg-ink px-3 text-xs text-st-surface hover:bg-ink-2"
            onClick={view}
          >
            <Layers className="hidden sm:block" />
            View stack
          </Button>
          <Button
            aria-label="Clear stack and comparisons"
            title="Clear stack and comparisons"
            size="icon"
            variant="ghost"
            className="size-10 shrink-0 rounded-full text-ink-3"
            onClick={stack.clear}
          >
            <X />
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
