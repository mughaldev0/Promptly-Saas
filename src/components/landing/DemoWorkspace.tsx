import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, ChevronDown, FileText, Sparkles, ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BlurReveal } from "@/components/ui/blur-reveal";
import { DEMO_LOGS, DEMO_NODES, type DemoState } from "@/lib/demo-script";

export function DemoWorkspace({ state }: { state: DemoState }) {
  return <div className="demo-workspace flex min-h-0 min-w-0 flex-col bg-inset">
    <div className="flex h-9 shrink-0 items-center gap-2 border-b border-line px-3">{(["Agent", "Artifacts", "Inputs"] as const).map(tab => <div key={tab} className="relative h-full"><Button tabIndex={-1} data-demo-target={`tab-${tab}`} variant="ghost" className={`demo-target h-full rounded-none px-2 text-[10px] ${state.tab === tab ? "text-ink" : "text-ink-3"}`}>{tab}</Button>{state.tab === tab && <motion.div layoutId="demo-tab" className="absolute inset-x-2 bottom-0 h-0.5 bg-ink" transition={{ type: "spring", stiffness: 460, damping: 36 }} />}</div>)}<span className="ml-auto text-[9px] text-ink-3">Workspace</span></div>
    <div className="demo-workspace-scroll min-h-0 flex-1 overflow-hidden p-3 text-left">
      <AnimatePresence mode="wait" initial={false}>
        {!state.panel ? <motion.div key="empty" className="flex h-full flex-col items-center justify-center text-ink-3" exit={{ opacity: 0, filter: "blur(6px)" }}><LayersPlaceholder /><p className="mt-3 text-[11px]">Your workflow starts here</p></motion.div> : <motion.div key={state.tab} initial={{ opacity: 0, x: 20, filter: "blur(6px)" }} animate={{ opacity: 1, x: 0, filter: "blur(0px)" }} exit={{ opacity: 0, filter: "blur(6px)" }} transition={{ duration: 0.3 }}>
          {state.tab === "Agent" && <><h4 className="mb-4 text-xs font-medium text-ink">Agent activity</h4>{DEMO_LOGS.map((log, i) => <BlurReveal delay={i * 0.1} key={log} className="mb-3 flex items-start gap-2 text-[10px] text-ink-2"><Check className="size-3 shrink-0 text-green" /><span>{log}<span className="mt-1 block text-[9px] text-ink-3">Promptly · just now</span></span></BlurReveal>)}</>}
          {state.tab === "Artifacts" && <><div className="mb-2 flex items-center justify-between"><h4 className="text-[11px] font-medium text-ink">Voice notes → weekly updates</h4><span className="text-[9px] text-ink-3">{state.nodes} steps</span></div><AnimatePresence>{DEMO_NODES.slice(0, state.nodes).map((node, i) => <motion.div key={node.title} initial={{ opacity: 0, y: 12, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
            {i > 0 && <div className="flex h-3 justify-center text-ink-3"><ArrowDown className="size-3" /></div>}
            <div data-demo-target={`node-${i + 1}`} className="demo-target rounded-control border border-line bg-st-surface p-2.5 shadow-st-card"><div className="flex items-center gap-2"><span className="flex size-4 shrink-0 items-center justify-center rounded-sm bg-inset text-[9px] text-ink-2">{i + 1}</span><h5 className="min-w-0 flex-1 text-[10px] font-semibold text-ink">{node.title}</h5><Button tabIndex={-1} data-demo-target={`copy-${i + 1}`} variant="ghost" size="icon" className="demo-target size-4 text-ink-3">{i === 3 && state.copied ? <Check className="size-3 text-green" /> : <Copy className="size-3" />}</Button><ChevronDown className={`size-3 text-ink-3 ${i === 3 && state.expanded ? "rotate-180" : ""}`} /></div><p className="demo-stream mt-1 pl-6 text-[9px] leading-4 text-ink-3">{node.text}</p><div className={`grid transition-[grid-template-rows] duration-500 ${i === 3 && state.expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}><div className="overflow-hidden"><dl className="mt-2 space-y-1 border-t border-line pt-2 text-[9px] leading-4">{[["Role", node.role], ["Boundaries", node.boundary], ["Never", node.never]].map(([label, value]) => <div key={label} className="grid grid-cols-[54px_1fr] gap-2"><dt className="text-ink-3">{label}</dt><dd className="text-ink-2">{value}</dd></div>)}</dl></div></div></div>
          </motion.div>)}</AnimatePresence></>}
          {state.tab === "Inputs" && <p className="text-xs text-ink-2">Voice notes · Project teams · Weekly summary</p>}
        </motion.div>}
      </AnimatePresence>
    </div>
  </div>;
}
function LayersPlaceholder() { return <div className="relative flex size-12 items-center justify-center rounded-control border border-line bg-st-surface"><FileText className="size-5" /><Sparkles className="absolute -right-1 -top-1 size-3" /></div>; }