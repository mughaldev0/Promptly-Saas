/** Typed event bus for engine observability. Telemetry never carries message content — only counts and ids. */

import type { Usage } from "./types";

export interface ContextEvents {
  context_built: { conversationId: string; totalTokens: number; kept: number; dropped: number; summarized: boolean };
  request_start: { conversationId: string; requestId: string };
  chunk: { requestId: string; length: number };
  tool_call: { requestId: string; name: string };
  usage: { requestId: string; usage: Usage };
  error: { requestId: string; name: string; retryable: boolean };
  done: { requestId: string; latencyMs: number };
  history_changed: { conversationId: string };
  [key: string]: Record<string, unknown>;
}

type Handler<T> = (payload: T) => void;

/** Minimal typed emitter. */
export class EventBus<E extends Record<string, Record<string, unknown>>> {
  private handlers = new Map<keyof E, Set<Handler<E[keyof E]>>>();

  /** Subscribe to an event. Returns an unsubscribe function. */
  on<K extends keyof E>(type: K, handler: Handler<E[K]>): () => void {
    let set = this.handlers.get(type);
    if (!set) {
      set = new Set();
      this.handlers.set(type, set);
    }
    set.add(handler as Handler<E[keyof E]>);
    return () => set.delete(handler as Handler<E[keyof E]>);
  }

  /** Emit an event to all subscribers. Handler errors are swallowed. */
  emit<K extends keyof E>(type: K, payload: E[K]): void {
    const set = this.handlers.get(type);
    if (!set) return;
    for (const handler of set) {
      try {
        handler(payload);
      } catch {
        /* telemetry must never break the engine */
      }
    }
  }
}

/** Shared bus for the whole engine. */
export const contextBus = new EventBus<ContextEvents>();
