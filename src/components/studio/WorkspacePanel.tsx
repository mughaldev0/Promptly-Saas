import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Settings2 } from "lucide-react";
import type { PromptNode } from "@/lib/chain";
import { getVoiceRepliesMode, setVoiceRepliesMode, type StudioState, type VoiceRepliesMode } from "@/lib/studio-reducer";
import { PillTabs } from "./primitives";
import { ChainView } from "./ChainView";
import { AgentFeed } from "./AgentFeed";
import { InputsView } from "./InputsView";
import { ContextInspector } from "./ContextInspector";
import { useStudioHistory } from "@/hooks/use-studio-history";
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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [voiceMode, setVoiceMode] = useState<VoiceRepliesMode>(() => getVoiceRepliesMode());
  // Dev-only context inspector (Ctrl+Shift+K).
  const history = useStudioHistory(state);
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
          ]}
        />
        <button
          type="button"
          aria-label="Workspace settings"
          aria-expanded={settingsOpen}
          onClick={() => setSettingsOpen((o) => !o)}
          className="flex size-8 items-center justify-center rounded-md text-ink-3 transition-colors hover:bg-inset hover:text-ink active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--st-accent)]"
        >
          <Settings2 className="size-4" />
        </button>
        <AnimatePresence>
          {settingsOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setSettingsOpen(false)} />
              <motion.div
                role="dialog"
                aria-label="Workspace settings"
                className="absolute right-2 top-full z-20 mt-1.5 w-64 rounded-xl border border-line bg-st-surface p-3 shadow-st-card"
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: -4, filter: "blur(6px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.18, ease: EASE_OUT } }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                onKeyDown={(e) => { if (e.key === "Escape") setSettingsOpen(false); }}
              >
                <div className="flex flex-col gap-2">
                  <span className="text-[12px] font-medium text-ink">Voice replies</span>
                  <PillTabs
                    id="voice-replies"
                    size="sm"
                    value={voiceMode}
                    onChange={(v) => { setVoiceMode(v); setVoiceRepliesMode(v); }}
                    items={[
                      { value: "off", label: "Off" },
                      { value: "voice", label: "Only when I use voice" },
                      { value: "always", label: "Always" },
                    ]}
                  />
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
      <div className="relative min-h-0 flex-1">
        <ContextInspector history={history} nodes={state.nodes} browsing={false} open={inspectorOpen} onClose={() => setInspectorOpen(false)} />
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={state.tab}
            className="absolute inset-0"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8, filter: "blur(8px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.32, ease: EASE_OUT } }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6, filter: "blur(6px)", transition: { duration: 0.16 } }}
          >
            {state.tab === "agent" && (
              <AgentFeed activity={state.activity} startedAt={state.startedAt} working={working} waiting={state.phase === "asking"} lastThinking={state.lastThinking} />
            )}
            {state.tab === "artifacts" && (
              <ChainView nodes={state.nodes} idea={state.idea} onChange={h.onNodes} onPatch={h.onPatch} />
            )}
            {state.tab === "inputs" && (
              <InputsView state={state} onIdea={h.onIdea} onAnswer={h.onAnswer} onRegenerate={h.onRegenerate} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
