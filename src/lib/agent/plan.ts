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
