import { motion as motionTokens } from "@/lib/design/tokens";
/**
 * Dev-only context inspector (Ctrl+Shift+K): token budget by layer and the
 * keep/summarize/drop report from the last buildContext run. Hidden in
 * production builds. Reuses the Studio surface tokens and motion system.
 */

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { EASE_OUT } from "@/components/ui/blur-reveal";
import {
  buildContext,
  buildSystemText,
  explainContext,
  makeBudgetPlan,
  type ContextResult,
  type ConversationHistory,
} from "@/lib/context";
import type { PromptNode } from "@/lib/chain";
import { MODULE_NAMES } from "@/lib/agent/prompts/loader";

const LAYER_COLORS: Record<string, string> = {
  system: "bg-[var(--st-accent)]",
  project: "bg-emerald-500",
  chain: "bg-amber-500",
  memory: "bg-sky-500",
  retrieval: "bg-violet-500",
  history: "bg-ink-3",
};

async function buildReport(history: ConversationHistory, nodes: PromptNode[], browsing: boolean): Promise<ContextResult> {
  const sys = buildSystemText({ browsing });
  return buildContext({
    history: history.getPath(),
    systemText: sys.text,
    project: { idea: history.recall("idea")[0]?.value },
    chain: nodes,
    memoryFacts: history.allFacts(),
    previousSummary:
      history.summary && history.summarySignature
        ? { text: history.summary, signature: history.summarySignature }
        : null,
  });
}

export function ContextInspector({
  history,
  nodes,
  browsing,
  open,
  onClose,
}: {
  history: ConversationHistory | null;
  nodes: PromptNode[];
  browsing: boolean;
  open: boolean;
  onClose: () => void;
}) {
  const reduce = useReducedMotion();
  const [result, setResult] = useState<ContextResult | null>(null);

  useEffect(() => {
    if (!open || !history) return;
    let alive = true;
    const rebuild = () => {
      void buildReport(history, nodes, browsing).then((r) => {
        if (alive) setResult(r);
      });
    };
    rebuild();
    const unsubscribe = history.subscribe(rebuild);
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [open, history, nodes, browsing]);

  if (!import.meta.env.DEV) return null;

  const plan = makeBudgetPlan();
  const report = result ? explainContext(result) : null;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-label="Context inspector"
          className="absolute inset-x-2 top-2 z-30 flex max-h-[70%] flex-col overflow-hidden rounded-xl border border-line bg-st-surface shadow-st-card"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8, filter: "blur(8px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.24, ease: EASE_OUT } }}
          exit={{ opacity: 0, transition: { duration: motionTokens.duration.micro } }}
        >
          <div className="flex items-center justify-between border-b border-line px-3 py-2">
            <span className="text-[12px] font-semibold text-ink">Context inspector</span>
            <button
              type="button"
              aria-label="Close inspector"
              onClick={onClose}
              className="flex size-6 items-center justify-center rounded-md text-ink-3 transition-colors hover:bg-inset hover:text-ink"
            >
              <X className="size-3.5" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2.5">
            {!result || !report ? (
              <p className="text-[12px] text-ink-3">Building context…</p>
            ) : (
              <>
                {/* Budget bar by layer */}
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-inset" role="img" aria-label="Token budget by layer">
                  {Object.entries(result.tokens.byLayer).map(([layer, tokens]) =>
                    tokens > 0 ? (
                      <div
                        key={layer}
                        className={LAYER_COLORS[layer] ?? "bg-ink-3"}
                        style={{ width: `${Math.min(100, (tokens / plan.available) * 100)}%` }}
                        title={`${layer}: ~${tokens} tokens`}
                      />
                    ) : null,
                  )}
                </div>
                <p className="mt-1.5 text-[11px] text-ink-3">
                  ~{result.tokens.total.toLocaleString()} / {plan.available.toLocaleString()} tokens ·{" "}
                  {report.keptCount} kept · {report.summarizedCount} summarized · {report.droppedCount - report.summarizedCount} dropped
                </p>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                  {Object.entries(result.tokens.byLayer).map(([layer, tokens]) => (
                    <span key={layer} className="flex items-center gap-1 text-[11px] text-ink-2">
                      <span className={`inline-block size-1.5 rounded-full ${LAYER_COLORS[layer] ?? "bg-ink-3"}`} />
                      {layer} ~{tokens.toLocaleString()}
                    </span>
                  ))}
                </div>
                {/* System modules, design tokens module highlighted */}
                <div className="mt-2 flex flex-wrap gap-1" aria-label="System instruction modules">
                  {MODULE_NAMES.map((name) => (
                    <span
                      key={name}
                      className={`rounded-chip px-1 font-mono text-micro ${name === "DESIGN TOKENS" ? "bg-st-surface text-accent-ink shadow-st-hairline" : "bg-inset text-ink-3"}`}
                    >
                      {name.toLowerCase()}
                    </span>
                  ))}
                </div>
                {/* Keep/drop report */}
                <pre className="mt-2 whitespace-pre-wrap rounded-md bg-inset p-2 font-mono text-[11px] leading-relaxed text-ink-2">
                  {report.lines.join("\n")}
                </pre>
                {result.summary && (
                  <p className="mt-2 rounded-md bg-inset p-2 text-[11px] text-ink-2">
                    <span className="font-medium text-ink">Summary preview: </span>
                    {result.summary}
                  </p>
                )}
              </>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
