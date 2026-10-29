/** Shared, UI-observable plan state driven by the update_plan tool. */

export type PlanStepStatus = "pending" | "in_progress" | "done" | "blocked";

export interface PlanStep {
  id: string;
  title: string;
  status: PlanStepStatus;
}

type Listener = (steps: PlanStep[]) => void;

let steps: PlanStep[] = [];
const listeners = new Set<Listener>();

const emit = () => listeners.forEach((fn) => fn([...steps]));

/** Replaces the plan. At most one step may be in_progress. */
export function setPlan(next: PlanStep[]): PlanStep[] {
  let seenInProgress = false;
  steps = next.map((step) => {
    if (step.status === "in_progress") {
      if (seenInProgress) return { ...step, status: "pending" };
      seenInProgress = true;
    }
    return { ...step };
  });
  emit();
  return [...steps];
}

export function getPlan(): PlanStep[] {
  return [...steps];
}

export function clearPlan(): void {
  steps = [];
  emit();
}

export function subscribePlan(fn: Listener): () => void {
  listeners.add(fn);
  fn([...steps]);
  return () => listeners.delete(fn);
}

const UI_HINT = /\b(ui|component|page|screen|layout|style|styles|css|button|card|modal|form|design|theme|view)\b/i;

/** UI plans always get a "Design check" step before the final step. */
export function withDesignStep(next: PlanStep[]): PlanStep[] {
  if (!next.some((s) => UI_HINT.test(s.title)) || next.some((s) => /design check/i.test(s.title))) return next;
  const step: PlanStep = { id: "design-check", title: "Design check", status: "pending" };
  return next.length > 1 ? [...next.slice(0, -1), step, next[next.length - 1]] : [...next, step];
}
