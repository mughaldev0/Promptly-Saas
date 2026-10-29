/** Timeout middleware: merges a per-request timeout with the caller's AbortSignal. */

import { AbortedError, ModelError } from "../../types";
import type { Middleware } from "../types";

/** Merges an external signal with a timeout into one AbortSignal. */
export function mergeSignals(external: AbortSignal | undefined, timeoutMs: number): { signal: AbortSignal; cancel: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("timeout")), timeoutMs);
  const onAbort = () => controller.abort(external?.reason);
  if (external?.aborted) controller.abort(external.reason);
  else external?.addEventListener("abort", onAbort, { once: true });
  return {
    signal: controller.signal,
    cancel: () => {
      clearTimeout(timer);
      external?.removeEventListener("abort", onAbort);
    },
  };
}

export const timeoutMiddleware: Middleware = async (state, next) => {
  const { signal, cancel } = mergeSignals(state.signal, state.config.requestTimeoutMs);
  const inner = { ...state, signal };
  try {
    await next.call(null, inner, async () => undefined);
  } catch (error) {
    if (signal.aborted && !state.signal.aborted) {
      throw new ModelError(`Request timed out after ${state.config.requestTimeoutMs}ms`, { retryable: true });
    }
    if (state.signal.aborted) throw new AbortedError();
    throw error;
  } finally {
    cancel();
  }
};
