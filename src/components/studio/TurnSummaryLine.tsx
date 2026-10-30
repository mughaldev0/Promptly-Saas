import { motion as motionTokens } from "@/lib/design/tokens";
import { useReducedMotion } from "framer-motion";
import { ChevronRight } from "lucide-react";
import type { TurnTrace } from "@/lib/agent/trace";
import { turnTotals } from "@/lib/agent/trace";
import { formatTokens } from "@/lib/agent/usage";

/**
 * The ONE compact line a finished turn collapses to in chat:
 * "Worked for 12s · 9 steps · 3 pages · 4.2k tokens". Opens the Thinking tab.
 */
export function TurnSummaryLine({ turn, onOpen }: { turn: TurnTrace; onOpen: (turnId: string) => void }) {
  const reduce = useReducedMotion();
  const t = turnTotals(turn);
  const parts = [
    `Worked for ${(t.ms / 1000).toFixed(t.ms >= 10_000 ? 0 : 1)}s`,
    `${t.steps} step${t.steps === 1 ? "" : "s"}`,
    ...(t.pages ? [`${t.pages} page${t.pages === 1 ? "" : "s"}`] : []),
    `${formatTokens(t.tokensIn + t.tokensOut)} tokens est.`,
  ];
  return (
    <button
      type="button"
      onClick={() => onOpen(turn.id)}
      className="flex w-fit max-w-full items-center gap-1.5 rounded-full bg-inset px-3 py-1 text-ui-sm text-ink-2 shadow-st-hairline transition-colors duration-150 hover:bg-hover hover:text-ink active:scale-[0.97]"
      style={{ animation: reduce ? "none" : "fade-up var(--st-dur-base) var(--st-ease-out-expo) both" }}
      aria-label="Open the Thinking tab for this turn"
    >
      <span className="truncate">{parts.join(" · ")}</span>
      <ChevronRight className="size-3.5 shrink-0 text-ink-3" />
    </button>
  );
}

export { motionTokens };
