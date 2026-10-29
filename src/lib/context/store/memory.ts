/** In-memory conversation store — the default for tests and non-browser runs. */

import { VersionConflictError } from "../types";
import type { ConversationStore, StoredConversation } from "./types";

export class MemoryConversationStore implements ConversationStore {
  private records = new Map<string, StoredConversation>();
  private listeners = new Set<(id: string) => void>();

  async load(id: string): Promise<StoredConversation | null> {
    const record = this.records.get(id);
    return record ? structuredClone(record) : null;
  }

  async save(record: StoredConversation, expectedVersion?: number): Promise<void> {
    const existing = this.records.get(record.id);
    if (expectedVersion !== undefined && existing && existing.version !== expectedVersion) {
      throw new VersionConflictError(
        `Conversation "${record.id}" is at version ${existing.version}, expected ${expectedVersion}`,
      );
    }
    this.records.set(record.id, structuredClone(record));
    for (const listener of this.listeners) listener(record.id);
  }

  async delete(id: string): Promise<void> {
    this.records.delete(id);
  }

  async list(): Promise<string[]> {
    return [...this.records.keys()];
  }

  subscribe(listener: (id: string) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
