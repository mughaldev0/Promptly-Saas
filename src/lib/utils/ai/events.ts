/** Tiny typed event bus and stream utilities. No dependencies. */

export interface EventBus<Events extends { type: string }> {
  emit(event: Events): void;
  /** Subscribe; returns an unsubscribe function. */
  on<T extends Events["type"]>(type: T, handler: (event: Extract<Events, { type: T }>) => void): () => void;
  onAny(handler: (event: Events) => void): () => void;
  clear(): void;
}

export function createEventBus<Events extends { type: string }>(): EventBus<Events> {
  const byType = new Map<string, Set<(e: Events) => void>>();
  const anyHandlers = new Set<(e: Events) => void>();
  return {
    emit(event) {
      for (const h of byType.get(event.type) ?? []) h(event);
      for (const h of anyHandlers) h(event);
    },
    on(type, handler) {
      let set = byType.get(type);
      if (!set) byType.set(type, (set = new Set()));
      const h = handler as (e: Events) => void;
      set.add(h);
      return () => set!.delete(h);
    },
    onAny(handler) {
      anyHandlers.add(handler);
      return () => anyHandlers.delete(handler);
    },
    clear() {
      byType.clear();
      anyHandlers.clear();
    },
  };
}

/**
 * Converts an async iterable of text chunks (e.g. an LLM stream) into a
 * typed event array: { type: "delta" } per chunk, then { type: "done" },
 * or { type: "error" } on failure. Never throws.
 */
export async function streamToEvents(
  stream: AsyncIterable<string>,
): Promise<Array<{ type: "delta"; text: string } | { type: "done"; text: string } | { type: "error"; message: string }>> {
  const events: Array<{ type: "delta"; text: string } | { type: "done"; text: string } | { type: "error"; message: string }> = [];
  let text = "";
  try {
    for await (const chunk of stream) {
      text += chunk;
      events.push({ type: "delta", text: chunk });
    }
    events.push({ type: "done", text });
  } catch (err) {
    events.push({ type: "error", message: err instanceof Error ? err.message : String(err) });
  }
  return events;
}
