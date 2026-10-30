import { useSyncExternalStore } from "react";
import { traceStore, type TurnTrace } from "@/lib/agent/trace";

/** Subscribes to the agent trace store (Thinking tab, chat summary line). */
export function useTrace(): { turns: TurnTrace[]; focusTurnId: string | null } {
  useSyncExternalStore(traceStore.subscribe, traceStore.getVersion);
  return { turns: traceStore.getTurns(), focusTurnId: traceStore.focusTurnId };
}
