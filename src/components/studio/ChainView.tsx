import { useEffect, useRef, useState } from "react";
import { AnimatePresence, Reorder, motion } from "framer-motion";
import { Download } from "lucide-react";
import type { PromptNode } from "@/lib/chain";
import { chainToMarkdown, renumber } from "@/lib/chain";
import { NodeCard } from "./NodeCard";
import { CopyButton, PillTabs } from "./primitives";
import { BlurReveal } from "@/components/ui/blur-reveal";

type View = "cards" | "markdown" | "json";

export function ChainView({
  nodes,
  idea,
  onChange,
  onPatch,
}: {
  nodes: PromptNode[];
  idea: string;
  onChange: (nodes: PromptNode[]) => void;
  onPatch: (id: string, patch: Partial<PromptNode>) => void;
}) {
  const [view, setView] = useState<View>("cards");
  const seen = useRef<Set<string>>(new Set());
  const [freshIds, setFreshIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    const fresh = new Set<string>();
    nodes.forEach((n) => {
      if (!seen.current.has(n.id)) {
        fresh.add(n.id);
        seen.current.add(n.id);
      }
    });
    if (fresh.size) setFreshIds(fresh);
  }, [nodes]);

  const md = chainToMarkdown(nodes, idea);

  const download = () => {
    const blob = new Blob([md], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${(idea || "prompt-chain").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  if (!nodes.length) {
    return (
      <BlurReveal className="flex h-full flex-col items-center justify-center gap-1 px-6 text-center">
        <p className="text-[13px] font-medium text-ink">No prompts yet</p>
        <p className="text-[12.5px] text-ink-3">Your prompt chain appears here, one step at a time.</p>
      </BlurReveal>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
        <PillTabs
          id="view"
          size="sm"
          value={view}
          onChange={(v) => setView(v as View)}
          items={[
            { value: "cards", label: "Cards" },
            { value: "markdown", label: "Markdown" },
            { value: "json", label: "JSON" },
          ]}
        />
        <div className="flex items-center gap-1">
          <CopyButton text={md} label="Copy full chain" />
          <button
            type="button"
            onClick={download}
            className="inline-flex h-6 items-center gap-1 rounded-[6px] px-1.5 text-[11.5px] font-medium text-ink-3 transition-colors duration-100 hover:bg-hover hover:text-ink active:scale-[0.97]"
          >
            <Download className="size-3.5" /> .md
          </button>
        </div>
      </div>
      <div className="relative min-h-0 flex-1 overflow-y-auto">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={view}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="p-4"
          >
            {view === "cards" ? (
              <Reorder.Group axis="y" values={nodes} onReorder={(next) => onChange(renumber(next))} className="m-0 p-0">
                {nodes.map((n, i) => (
                  <NodeCard
                    key={n.id}
                    node={n}
                    isLast={i === nodes.length - 1}
                    fresh={freshIds.has(n.id)}
                    onPatch={(p) => onPatch(n.id, p)}
                  />
                ))}
              </Reorder.Group>
            ) : (
              <pre className="whitespace-pre-wrap break-words rounded-card bg-inset p-3 font-mono text-[11.5px] leading-relaxed text-ink-2 shadow-[inset_0_0_0_1px_var(--line)]">
                {view === "markdown" ? md : JSON.stringify(nodes, null, 2)}
              </pre>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
