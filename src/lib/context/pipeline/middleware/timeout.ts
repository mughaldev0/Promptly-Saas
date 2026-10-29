/** Timeout middleware: merges a per-request timeout with the caller's AbortSignal. */

import { AbortedError, ModelError } from "../../types";
import type { Middleware } from "../types";

/** Merges an external signal with a timeout into one AbortSignal. */
export function mergeSignals(
  external: AbortSignal | undefined,
  timeoutMs: number,
): { signal: AbortSignal; cancel: () => void; timedOut: () => boolean } {
  const controller = new AbortController();
  let didTimeout = false;
  const timer = setTimeout(() => {
    didTimeout = true;
    controller.abort(new Error("timeout"));
  }, timeoutMs);
  const onAbort = () => controller.abort(external?.reason);
  if (external?.aborted) controller.abort(external.reason);
  else external?.addEventListener("abort", onAbort, { once: true });
  return {
    signal: controller.signal,
    timedOut: () => didTimeout,
    cancel: () => {
      clearTimeout(timer);
      external?.removeEventListener("abort", onAbort);
    },
  };
}

export const timeoutMiddleware: Middleware = async (state, next) => {
  const merged = mergeSignals(state.signal, state.config.requestTimeoutMs);
  const original = state.signal;
  state.signal = merged.signal;
  try {
    await next();
  } catch (error) {
    if (merged.timedOut() && !original.aborted) {
      throw new ModelError(`Request timed out after ${state.config.requestTimeoutMs}ms`, { retryable: true });
    }
    throw error;
  } finally {
    merged.cancel();
    state.signal = original;
  }
};
