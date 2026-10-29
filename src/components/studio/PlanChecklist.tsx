import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { getPlan, subscribePlan, type PlanStep } from "@/lib/agent/plan";
import { EASE_OUT } from "@/components/ui/blur-reveal";

const DOT: Record<PlanStep["status"], string> = {
  pending: "border-[1.5px] border-line-strong",
  in_progress: "border-[1.5px] border-line-strong border-t-ink-2 animate-spin",
  done: "bg-green",
  blocked: "bg-red",
};

/** Visible checklist at the top of the Agent tab, driven by update_plan. */
export function PlanChecklist() {
  const [steps, setSteps] = useState<PlanStep[]>(getPlan);
  useEffect(() => subscribePlan(setSteps), []);
  if (steps.length === 0) return null;
  const done = steps.filter((s) => s.status === "done").length;
  return (
    <div className="rounded-card bg-st-surface p-3 shadow-st-card" style={{ animation: "fade-up 350ms cubic-bezier(0.23,1,0.32,1) both" }}>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[12.5px] font-medium text-ink">Plan</span>
        <span className="text-[11.5px] tabular-nums text-ink-3">{done}/{steps.length}</span>
      </div>
      <div className="mb-2.5 h-1 overflow-hidden rounded-full bg-field">
        <motion.div
          className="h-full rounded-full bg-green"
          initial={false}
          animate={{ width: `${(done / steps.length) * 100}%` }}
          transition={{ duration: 0.4, ease: EASE_OUT }}
        />
      </div>
      <ol className="flex flex-col gap-1.5">
        {steps.map((step, i) => (
          <li
            key={step.id}
            className="flex items-center gap-2"
            style={{ animation: `fade-up 300ms cubic-bezier(0.23,1,0.32,1) ${i * 60}ms both` }}
          >
            <span className={`size-3 shrink-0 rounded-full ${DOT[step.status]}`} style={step.status === "in_progress" ? { animation: "spin 700ms linear infinite" } : undefined}>
              {step.status === "done" && (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 6L9 17l-5-5" />
                </svg>
              )}
            </span>
            <span className={`text-[12.5px] ${step.status === "done" ? "text-ink-3 line-through" : step.status === "in_progress" ? "font-medium text-ink" : "text-ink-2"}`}>
              {step.title}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
