import { motion as motionTokens } from "@/lib/design/tokens";
import { useEffect, useState } from "react";
import { Reorder, motion, useDragControls, useReducedMotion } from "framer-motion";
import { ChevronDown, GripVertical } from "lucide-react";
import type { PromptNode } from "@/lib/chain";
import { nodeToLovablePrompt } from "@/lib/chain";
import { CopyButton, EditableText } from "./primitives";
import { EASE_OUT } from "@/components/ui/blur-reveal";
import { cn } from "@/lib/utils";

type ListKey = "instructions" | "boundaries" | "negativePrompt" | "successCriteria" | "tools" | "inputs";
type TextKey = "role" | "context" | "objective" | "outputFormat" | "handoff";

function Typewriter({ text, active }: { text: string; active: boolean }) {
  const [n, setN] = useState(active ? 0 : text.length);
  useEffect(() => {
    if (!active) return;
    let i = 0;
    const t = setInterval(() => {
      i += 3;
      setN(Math.min(i, text.length));
      if (i >= text.length) clearInterval(t);
    }, 12);
    return () => clearInterval(t);
  }, [text, active]);
  return <>{text.slice(0, n)}</>;
}

export function NodeCard({
  node,
  isLast,
  fresh,
  onPatch,
}: {
  node: PromptNode;
  isLast: boolean;
  fresh: boolean;
  onPatch: (patch: Partial<PromptNode>) => void;
}) {
  const [open, setOpen] = useState(false);
  const controls = useDragControls();
  const reduce = useReducedMotion();

  const textSection = (label: string, key: TextKey) => (
    <Section label={label} copy={node[key]}>
      <p className="text-ui-sm leading-relaxed text-ink-2">
        <EditableText value={node[key]} multiline onSave={(v) => onPatch({ [key]: v })} />
      </p>
    </Section>
  );

  const listSection = (label: string, key: ListKey, tone?: "red", numbered?: boolean) => (
    <Section label={label} copy={node[key].join("\n")} tone={tone}>
      <ul className="flex flex-col gap-1">
        {node[key].map((item, i) => (
          <li key={i} className="flex gap-2 text-ui-sm leading-relaxed text-ink-2">
            <span className={cn("shrink-0 font-mono text-[11px] tabular-nums", tone === "red" ? "text-red" : "text-ink-3")}>
              {numbered ? `${i + 1}.` : tone === "red" ? "×" : "–"}
            </span>
            <EditableText
              value={item}
              onSave={(v) => onPatch({ [key]: node[key].map((x, j) => (j === i ? v : x)) } as Partial<PromptNode>)}
            />
          </li>
        ))}
      </ul>
    </Section>
  );

  return (
    <Reorder.Item
      value={node}
      dragListener={false}
      dragControls={controls}
      className="relative list-none pl-9"
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8, filter: "blur(8px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.36, ease: EASE_OUT, layout: { type: "spring", stiffness: 480, damping: 38 } }}
    >
      {/* connector */}
      {!isLast && (
        <motion.span
          aria-hidden
          className="absolute left-[13px] top-7 w-px origin-top bg-line-strong"
          style={{ height: "calc(100% + 4px)" }}
          initial={{ scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={{ duration: motionTokens.duration.panel, ease: EASE_OUT }}
        />
      )}
      <motion.span
        layout
        className="absolute left-0 top-2 flex size-[27px] items-center justify-center rounded-full bg-st-surface font-mono text-[11px] font-medium tabular-nums text-ink shadow-st-btn"
      >
        {node.order}
      </motion.span>

      <div className="mb-3 overflow-hidden rounded-card bg-st-surface shadow-st-card">
        <div
          role="button"
          tabIndex={0}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setOpen((o) => !o))}
          className="flex cursor-pointer items-center gap-2 px-2.5 py-2.5 transition-colors duration-100 hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--st-accent)]"
        >
          <button
            type="button"
            aria-label="Drag to reorder"
            onPointerDown={(e) => {
              e.stopPropagation();
              controls.start(e);
            }}
            onClick={(e) => e.stopPropagation()}
            className="flex size-6 shrink-0 cursor-grab touch-none items-center justify-center rounded-[5px] text-ink-3 hover:bg-hover-2 hover:text-ink-2 active:cursor-grabbing"
          >
            <GripVertical className="size-3.5" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-ui font-medium text-ink">
              <Typewriter text={node.title} active={fresh} />
            </p>
            <p className="truncate text-micro text-ink-3">
              <Typewriter text={node.objective} active={fresh} />
            </p>
          </div>
          <span className="shrink-0 rounded-chip bg-inset px-1.5 py-0.5 font-mono text-[10.5px] text-ink-2 shadow-[inset_0_0_0_1px_var(--line)]">
            {node.model} · {node.temperature}
          </span>
          <ChevronDown
            className="size-3.5 shrink-0 text-ink-3 transition-transform duration-300"
            style={{ transform: open ? "rotate(180deg)" : "none" }}
          />
        </div>

        <div
          className="grid transition-[grid-template-rows] duration-[400ms]"
          style={{ gridTemplateRows: open ? "1fr" : "0fr", transitionTimingFunction: "var(--st-ease-out-expo)" }}
        >
          <div className="overflow-hidden">
            {open && (
              <motion.div
                className="flex flex-col gap-3 border-t border-line px-3 pb-3 pt-3"
                initial="hidden"
                animate="show"
                variants={{ show: { transition: { staggerChildren: 0.04 } } }}
              >
                <div className="flex justify-end">
                  <CopyButton text={nodeToLovablePrompt(node)} label="Copy as Lovable prompt" />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium uppercase tracking-wide text-ink-3">Title</span>
                  <EditableText value={node.title} onSave={(v) => onPatch({ title: v })} className="text-ui font-medium text-ink" />
                </div>
                {textSection("Role", "role")}
                {textSection("Context", "context")}
                {textSection("Objective", "objective")}
                {listSection("Instructions", "instructions", undefined, true)}
                {listSection("Boundaries", "boundaries")}
                {listSection("Negative prompt", "negativePrompt", "red")}
                {listSection("Inputs", "inputs")}
                {textSection("Output format", "outputFormat")}
                {listSection("Success criteria", "successCriteria")}
                {listSection("Tools", "tools")}
                {textSection("Handoff", "handoff")}
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </Reorder.Item>
  );
}

function Section({
  label,
  copy,
  tone,
  children,
}: {
  label: string;
  copy: string;
  tone?: "red";
  children: React.ReactNode;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 6, filter: "blur(6px)" },
        show: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.3, ease: EASE_OUT } },
      }}
      className={cn("rounded-control", tone === "red" && "bg-red/[0.06] p-2 shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--red)_20%,transparent)]")}
    >
      <div className="mb-1 flex items-center justify-between">
        <span className={cn("text-[11px] font-medium uppercase tracking-wide", tone === "red" ? "text-red" : "text-ink-3")}>{label}</span>
        <CopyButton text={copy} />
      </div>
      {children}
    </motion.div>
  );
}
