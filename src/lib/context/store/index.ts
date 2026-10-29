/** Store access point: localStorage in the browser, in-memory elsewhere (tests). */

import { MemoryConversationStore } from "./memory";
import { LocalConversationStore } from "./local";
import type { ConversationStore } from "./types";

let active: ConversationStore | null = null;

/** Returns the shared conversation store. */
export function getStore(): ConversationStore {
  if (!active) {
    active = typeof localStorage !== "undefined" ? new LocalConversationStore() : new MemoryConversationStore();
  }
  return active;
}

/** Overrides the shared store (tests, future IndexedDB adapter). */
export function setStore(store: ConversationStore): void {
  active = store;
}

/** Resets to the default store (test cleanup). */
export function resetStore(): void {
  active = null;
}

export { MemoryConversationStore } from "./memory";
export { LocalConversationStore, migrate } from "./local";
export { CURRENT_SCHEMA_VERSION, type ConversationStore, type MemoryFact, type Migrations, type StoredConversation } from "./types";
