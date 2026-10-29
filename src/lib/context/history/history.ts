/**
 * ConversationHistory: one source of truth for a conversation.
 * Append-only message tree — editing or regenerating creates a sibling
 * branch, never rewrites. All mutations are immutable, bump `version`
 * (optimistic concurrency) and notify subscribers.
 */

import { createId } from "../ids";
import { contextBus } from "../events";
import { childrenOf, descendantsOf, getPath, naturalLeaf } from "./tree";
import type { ContentPart, Message, Role } from "../types";
import type { MemoryFact, StoredConversation } from "../store/types";
import { CURRENT_SCHEMA_VERSION } from "../store/types";

export interface AppendInput {
  role: Role;
  content: string | ContentPart[];
  pinned?: boolean;
  meta?: Message["meta"];
  /** Explicit parent; defaults to the active leaf. */
  parentId?: string | null;
}

export class ConversationHistory {
  readonly conversationId: string;
  private messages = new Map<string, Message>();
  private activeLeafId: string | null = null;
  private listeners = new Set<() => void>();
  /** Optimistic-concurrency counter for the store. */
  version = 0;
  /** Rolling summary of trimmed old turns (set by strategies). */
  summary: string | null = null;
  summarySignature: string | null = null;
  /** Long-term memory facts. */
  private memoryFacts: MemoryFact[] = [];

  constructor(conversationId: string) {
    this.conversationId = conversationId;
  }

  /** Subscribe to any mutation. Returns unsubscribe. */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private changed(): void {
    this.version += 1;
    contextBus.emit("history_changed", { conversationId: this.conversationId });
    for (const listener of this.listeners) listener();
  }

  /** Appends a message under the active leaf (or an explicit parent) and makes it the new leaf. */
  append(input: AppendInput): Message {
    const content: ContentPart[] =
      typeof input.content === "string" ? [{ type: "text", text: input.content }] : input.content;
    const message: Message = {
      id: createId(),
      parentId: input.parentId !== undefined ? input.parentId : this.activeLeafId,
      role: input.role,
      content,
      createdAt: Date.now(),
      ...(input.pinned ? { pinned: true } : {}),
      ...(input.meta ? { meta: input.meta } : {}),
    };
    this.messages.set(message.id, message);
    this.activeLeafId = message.id;
    this.changed();
    return message;
  }

  /**
   * Edits a user message by forking: the original stays untouched and a new
   * sibling branch becomes active. Returns the new message.
   */
  edit(id: string, newText: string): Message | null {
    const original = this.messages.get(id);
    if (!original) return null;
    return this.append({
      role: original.role,
      content: [{ type: "text", text: newText }],
      parentId: original.parentId,
      pinned: original.pinned,
      meta: original.meta,
    });
  }

  /** Deletes a message and its descendants; the active leaf moves to the nearest surviving ancestor. */
  delete(id: string): boolean {
    if (!this.messages.has(id)) return false;
    for (const descendant of descendantsOf(this.messages, id)) this.messages.delete(descendant);
    const parentId = this.messages.get(id)?.parentId ?? null;
    this.messages.delete(id);
    if (this.activeLeafId === id || !this.messages.has(this.activeLeafId ?? "")) {
      this.activeLeafId = parentId && this.messages.has(parentId) ? naturalLeaf(this.messages, parentId) : parentId;
    }
    this.changed();
    return true;
  }

  /** Points the active branch at `messageId`'s natural leaf (used after regenerate). */
  branch(messageId: string): boolean {
    if (!this.messages.has(messageId)) return false;
    this.activeLeafId = naturalLeaf(this.messages, messageId);
    this.changed();
    return true;
  }

  /** Alias for branch — switch to the branch containing `leafId`. */
  switchBranch(leafId: string): boolean {
    if (!this.messages.has(leafId)) return false;
    this.activeLeafId = leafId;
    this.changed();
    return true;
  }

  /** Forks a new empty branch from `messageId` (next append becomes its child). */
  fork(messageId: string): boolean {
    if (!this.messages.has(messageId)) return false;
    this.activeLeafId = messageId;
    this.changed();
    return true;
  }

  /** Moves the active leaf back to `messageId`, hiding (not deleting) everything after it. */
  rollback(messageId: string): boolean {
    if (!this.messages.has(messageId)) return false;
    this.activeLeafId = messageId;
    this.changed();
    return true;
  }

  pin(id: string): boolean {
    return this.setFlag(id, true);
  }

  unpin(id: string): boolean {
    return this.setFlag(id, false);
  }

  private setFlag(id: string, pinned: boolean): boolean {
    const message = this.messages.get(id);
    if (!message) return false;
    const copy: Message = { ...message, pinned };
    this.messages.set(id, copy);
    this.changed();
    return true;
  }

  /** The active linear history, oldest first. */
  getPath(leafId?: string | null): Message[] {
    return getPath(this.messages, leafId === undefined ? this.activeLeafId : leafId);
  }

  getActiveLeafId(): string | null {
    return this.activeLeafId;
  }

  get(id: string): Message | null {
    return this.messages.get(id) ?? null;
  }

  /** Sibling branches of a message (for regenerate / edit-and-resubmit UIs). */
  branchesOf(id: string): Message[] {
    const message = this.messages.get(id);
    if (!message) return [];
    if (message.parentId === null) {
      return [...this.messages.values()].filter((m) => m.parentId === null);
    }
    return childrenOf(this.messages, message.parentId);
  }

  /* ----- long-term memory ----- */

  remember(fact: MemoryFact): void {
    this.memoryFacts = [...this.memoryFacts.filter((f) => f.key !== fact.key), fact];
    this.changed();
  }

  forget(key: string): boolean {
    const before = this.memoryFacts.length;
    this.memoryFacts = this.memoryFacts.filter((f) => f.key !== key);
    const removed = this.memoryFacts.length !== before;
    if (removed) this.changed();
    return removed;
  }

  /** Simple keyword-overlap recall. A vector/embedding index can replace this later. */
  recall(query: string): MemoryFact[] {
    const now = Date.now();
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    return this.memoryFacts
      .filter((f) => f.ttl === undefined || f.ttl > now)
      .map((f) => {
        const haystack = `${f.key} ${f.value}`.toLowerCase();
        const score = terms.filter((t) => haystack.includes(t)).length;
        return { fact: f, score };
      })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((r) => r.fact);
  }

  allFacts(): MemoryFact[] {
    return [...this.memoryFacts];
  }

  /* ----- persistence ----- */

  /** Serializes to the stored form (version bumps happen on mutation, not here). */
  toJSON(): StoredConversation {
    return {
      id: this.conversationId,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      version: this.version,
      messages: [...this.messages.values()],
      activeLeafId: this.activeLeafId,
      summary: this.summary,
      summarySignature: this.summarySignature,
      memory: [...this.memoryFacts],
      updatedAt: Date.now(),
    };
  }

  /** Rehydrates a history from a stored record. */
  static fromJSON(record: StoredConversation): ConversationHistory {
    const history = new ConversationHistory(record.id);
    for (const message of record.messages) history.messages.set(message.id, message);
    history.activeLeafId = record.activeLeafId;
    history.version = record.version;
    history.summary = record.summary;
    history.summarySignature = record.summarySignature;
    history.memoryFacts = [...record.memory];
    return history;
  }
}
