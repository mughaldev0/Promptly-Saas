/** Conversation registry: shared, store-backed ConversationHistory instances keyed by id. */

import { getStore } from "../store";
import { contextBus } from "../events";
import type { ConversationHistory } from "./history";
import { ConversationHistory as HistoryClass } from "./history";

const histories = new Map<string, ConversationHistory>();
const saving = new Map<string, Promise<void>>();

/** Returns the shared history for a conversation, rehydrating from the store on first access. */
export async function getConversation(id: string): Promise<ConversationHistory> {
  const existing = histories.get(id);
  if (existing) return existing;
  const stored = await getStore().load(id);
  const history = stored ? HistoryClass.fromJSON(stored) : new HistoryClass(id);
  histories.set(id, history);
  // Persist on every mutation (optimistic version check; conflicts are retried once after reload).
  history.subscribe(() => void persist(history));
  // Cross-tab sync: reload when another tab saves.
  getStore().subscribe?.((changedId) => {
    if (changedId !== id) return;
    void getStore()
      .load(id)
      .then((fresh) => {
        if (!fresh || fresh.version <= history.version) return;
        const rehydrated = HistoryClass.fromJSON(fresh);
        histories.set(id, rehydrated);
        contextBus.emit("history_changed", { conversationId: id });
      });
  });
  return history;
}

/** Synchronous access for an already-loaded conversation (undefined if never loaded). */
export function peekConversation(id: string): ConversationHistory | undefined {
  return histories.get(id);
}

/** Persists a history to the store with an optimistic version check. */
export async function persist(history: ConversationHistory): Promise<void> {
  const prior = saving.get(history.conversationId) ?? Promise.resolve();
  const next = prior.then(async () => {
    const record = history.toJSON();
    try {
      await getStore().save(record, record.version - 1);
    } catch {
      // Version conflict (another tab wrote first): reload, then save once more.
      const fresh = await getStore().load(history.conversationId);
      if (fresh) {
        const rehydrated = HistoryClass.fromJSON(fresh);
        rehydrated.version = history.version;
        histories.set(history.conversationId, rehydrated);
      }
      await getStore().save(history.toJSON());
    }
  });
  saving.set(history.conversationId, next.catch(() => undefined));
  await next;
}

/** Drops the in-memory copy (next access reloads from the store). */
export function unloadConversation(id: string): void {
  histories.delete(id);
}
