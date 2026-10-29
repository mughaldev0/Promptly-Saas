/** Retry middleware: exponential backoff with jitter, only for retryable errors (429, 5xx, network). */

import { ContextError } from "../../types";
import type { Middleware } from "../types";

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new ContextError("AbortedError", "Request cancelled", { retryable: false }));
    }, { once: true });
  });

/** Classifies unknown errors: 429/5xx/network are retryable, everything else is not. */
export function isRetryable(error: unknown): boolean {
  if (error instanceof ContextError) return error.retryable;
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    if (msg.includes("429") || msg.includes("rate limit")) return true;
    if (/\b5\d\d\b/.test(msg)) return true;
    if (msg.includes("network") || msg.includes("fetch")) return true;
  }
  return false;
}

export const retryMiddleware: Middleware = async (state, next) => {
  let attempt = 0;
  for (;;) {
    try {
      await next();
      return;
    } catch (error) {
      attempt += 1;
      if (state.signal.aborted || attempt > state.config.maxRetries || !isRetryable(error)) {
        throw error;
      }
      state.emit({ type: "status", status: "retrying" });
      const backoff = Math.min(2 ** attempt * 250, 4_000) + Math.floor(Math.random() * 100);
      await sleep(backoff, state.signal);
    }
  }
};
