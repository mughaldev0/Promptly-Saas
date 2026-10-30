import { motion as motionTokens } from "@/lib/design/tokens";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { PromptNode } from "@/lib/chain";
import type { StudioState } from "@/lib/studio-reducer";
import { PillTabs } from "./primitives";
import { ChainView } from "./ChainView";
import { PlanChecklist } from "./PlanChecklist";
import { ThinkingView } from "./ThinkingView";
import { InputsView } from "./InputsView";
import { ContextInspector } from "./ContextInspector";
import { TokenLibrary } from "@/components/tokens/TokenLibrary";
import { useStudioHistory } from "@/hooks/use-studio-history";
import { useTrace } from "@/hooks/use-trace";
import { EASE_OUT } from "@/components/ui/blur-reveal";

export type PanelHandlers = {
  onTab: (t: StudioState["tab"]) => void;
  onNodes: (nodes: PromptNode[]) => void;
  onPatch: (id: string, patch: Partial<PromptNode>) => void;
  onIdea: (v: string) => void;
  onAnswer: (q: string, a: string[]) => void;
  onRegenerate: () => void;
};

export function WorkspacePanel({ state, h }: { state: StudioState; h: PanelHandlers }) {
  const reduce = useReducedMotion();
  const working = state.phase === "thinking" || state.phase === "building";
  // Dev-only context inspector (Ctrl+Shift+K).
  const history = useStudioHistory(state);
  const trace = useTrace();
  const [inspectorOpen, setInspectorOpen] = useState(false);
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setInspectorOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-window bg-st-surface shadow-st-card">
      <div className="relative flex items-center justify-between border-b border-line px-3 py-2.5">
        <PillTabs
          id="workspace"
          value={state.tab}
          onChange={(v) => h.onTab(v as StudioState["tab"])}
          items={[
            { value: "agent", label: "Agent" },
            { value: "artifacts", label: `Artifacts${state.nodes.length ? ` · ${state.nodes.length}` : ""}` },
            { value: "inputs", label: "Inputs" },
            { value: "tokens", label: "Tokens" },
            { value: "thinking", label: "Thinking" },
          ]}
        />
      </div>
      <div className="relative min-h-0 flex-1">
        <ContextInspector history={history} nodes={state.nodes} browsing={false} open={inspectorOpen} onClose={() => setInspectorOpen(false)} />
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={state.tab}
            className="absolute inset-0"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8, filter: "blur(8px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: motionTokens.duration.base, ease: EASE_OUT } }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6, filter: "blur(6px)", transition: { duration: motionTokens.duration.exit } }}
          >
            {state.tab === "agent" && (
              // Plan checklist only — the step timeline lives in the Thinking tab.
              <div className="h-full overflow-y-auto p-3">
                <PlanChecklist />
              </div>
            )}
            {state.tab === "thinking" && <ThinkingView turns={trace.turns} focusTurnId={trace.focusTurnId} history={history} nodes={state.nodes} />}
            {state.tab === "artifacts" && (
              <ChainView nodes={state.nodes} idea={state.idea} onChange={h.onNodes} onPatch={h.onPatch} />
            )}
            {state.tab === "tokens" && <TokenLibrary />}
            {state.tab === "inputs" && (
              <InputsView state={state} onIdea={h.onIdea} onAnswer={h.onAnswer} onRegenerate={h.onRegenerate} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
