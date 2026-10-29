/** Conversation persistence abstraction. */

import type { Message } from "../types";

export interface MemoryFact {
  key: string;
  value: string;
  source: string;
  createdAt: number;
  /** Epoch ms after which the fact is forgotten. Undefined = forever. */
  ttl?: number;
}

/** The persisted form of one conversation. */
export interface StoredConversation {
  id: string;
  /** Schema version — migrations upgrade older payloads on load. */
  schemaVersion: number;
  /** Optimistic-concurrency counter, bumped on every save. */
  version: number;
  messages: Message[];
  activeLeafId: string | null;
  summary: string | null;
  summarySignature: string | null;
  memory: MemoryFact[];
  updatedAt: number;
}

export interface ConversationStore {
  load(id: string): Promise<StoredConversation | null>;
  /**
   * Saves the record. If expectedVersion is given and the stored version
   * differs, rejects with VersionConflictError (prevents lost updates
   * across tabs).
   */
  save(record: StoredConversation, expectedVersion?: number): Promise<void>;
  delete(id: string): Promise<void>;
  list(): Promise<string[]>;
  /** Subscribe to external changes (other tabs). Returns unsubscribe. */
  subscribe?(listener: (id: string) => void): () => void;
}

export const CURRENT_SCHEMA_VERSION = 1;

/** Migrations keyed by the version they upgrade FROM. */
export type Migrations = Record<number, (data: Record<string, unknown>) => Record<string, unknown>>;
