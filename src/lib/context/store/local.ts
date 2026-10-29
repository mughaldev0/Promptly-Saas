/** localStorage-backed conversation store: versioned schema, migrations, cross-tab sync via BroadcastChannel. */

import { VersionConflictError } from "../types";
import {
  CURRENT_SCHEMA_VERSION,
  type ConversationStore,
  type Migrations,
  type StoredConversation,
} from "./types";

const KEY_PREFIX = "promptly.ctx.v";
const CHANNEL_NAME = "promptly-ctx-sync";

const keyFor = (id: string) => `${KEY_PREFIX}${CURRENT_SCHEMA_VERSION}.${id}`;

/** Upgrades a stored payload step by step to CURRENT_SCHEMA_VERSION. */
export function migrate(data: Record<string, unknown>, migrations: Migrations): Record<string, unknown> {
  let current = data;
  let version = typeof current.schemaVersion === "number" ? current.schemaVersion : 0;
  while (version < CURRENT_SCHEMA_VERSION) {
    const step = migrations[version];
    if (!step) break;
    current = step(current);
    version = typeof current.schemaVersion === "number" ? current.schemaVersion : version + 1;
  }
  current.schemaVersion = CURRENT_SCHEMA_VERSION;
  return current;
}

export class LocalConversationStore implements ConversationStore {
  private listeners = new Set<(id: string) => void>();
  private channel: BroadcastChannel | null = null;
  private migrations: Migrations;

  constructor(migrations: Migrations = {}) {
    this.migrations = migrations;
    if (typeof BroadcastChannel !== "undefined") {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
      this.channel.onmessage = (event: MessageEvent<{ id?: string }>) => {
        const id = event.data?.id;
        if (typeof id === "string") for (const listener of this.listeners) listener(id);
      };
    }
  }

  private readRaw(id: string): StoredConversation | null {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(keyFor(id));
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      return migrate(parsed, this.migrations) as unknown as StoredConversation;
    } catch {
      return null;
    }
  }

  async load(id: string): Promise<StoredConversation | null> {
    const record = this.readRaw(id);
    return record ? structuredClone(record) : null;
  }

  async save(record: StoredConversation, expectedVersion?: number): Promise<void> {
    if (typeof localStorage === "undefined") return;
    const existing = this.readRaw(record.id);
    if (expectedVersion !== undefined && existing && existing.version !== expectedVersion) {
      throw new VersionConflictError(
        `Conversation "${record.id}" is at version ${existing.version}, expected ${expectedVersion}`,
      );
    }
    localStorage.setItem(keyFor(record.id), JSON.stringify(record));
    this.channel?.postMessage({ id: record.id });
    for (const listener of this.listeners) listener(record.id);
  }

  async delete(id: string): Promise<void> {
    if (typeof localStorage !== "undefined") localStorage.removeItem(keyFor(id));
  }

  async list(): Promise<string[]> {
    if (typeof localStorage === "undefined") return [];
    const ids: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(KEY_PREFIX)) ids.push(key.slice(key.indexOf(".", KEY_PREFIX.length) + 1));
    }
    return ids;
  }

  subscribe(listener: (id: string) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
