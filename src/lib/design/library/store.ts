import type { TokenSet, TokenDoc } from "./types";
import { BUILTIN_SETS, DEFAULT_SET_ID, isBuiltin } from "./builtins";
import { normalizeDoc } from "./schema";

/** Sortable id: time prefix + random suffix. */
export function newSetId(): string {
  return `set-${Date.now().toString(36).padStart(9, "0")}-${Math.random().toString(36).slice(2, 8)}`;
}

export interface Draft { setId: string; tokens: TokenDoc; meta: Pick<TokenSet, "name" | "description" | "tags" | "mood">; savedAt: number }

export type NewSet = Omit<TokenSet, "id" | "createdAt" | "updatedAt" | "version"> & { id?: string };

export interface TokenLibraryStore {
  list(): Promise<TokenSet[]>;
  get(id: string): Promise<TokenSet | undefined>;
  create(input: NewSet): Promise<TokenSet>;
  update(id: string, patch: Partial<Omit<TokenSet, "id" | "source" | "createdAt">>): Promise<TokenSet>;
  duplicate(id: string, name?: string): Promise<TokenSet>;
  delete(id: string): Promise<TokenSet | undefined>;
  restore(set: TokenSet): Promise<void>;
  getActive(projectId?: string): Promise<string>;
  setActive(id: string, projectId?: string): Promise<void>;
  import(sets: NewSet[]): Promise<TokenSet[]>;
  export(ids?: string[]): Promise<TokenSet[]>;
  saveDraft(d: Draft): Promise<void>;
  getDraft(setId: string): Promise<Draft | undefined>;
  clearDraft(setId: string): Promise<void>;
  subscribe(fn: () => void): () => void;
}

export class ReadOnlySetError extends Error {
  code = "READ_ONLY";
  constructor(id: string) { super(`Set ${id} is builtin and read-only. Duplicate it to edit.`); }
}

/** Shared logic; subclasses only provide raw persistence. */
abstract class BaseStore implements TokenLibraryStore {
  private listeners = new Set<() => void>();
  protected abstract readAll(): Promise<TokenSet[]>;
  protected abstract write(set: TokenSet): Promise<void>;
  protected abstract remove(id: string): Promise<void>;
  protected abstract getMeta<T>(key: string): Promise<T | undefined>;
  protected abstract setMeta(key: string, value: unknown): Promise<void>;
  protected abstract delMeta(key: string): Promise<void>;

  protected emit() { this.listeners.forEach((fn) => fn()); }
  subscribe(fn: () => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }

  async list() {
    const favorites = (await this.getMeta<Record<string, { favorite: boolean; order?: number }>>("builtin-flags")) ?? {};
    const builtins = BUILTIN_SETS.map((s) => ({ ...s, ...favorites[s.id] }));
    return [...builtins, ...(await this.readAll())];
  }
  async get(id: string) { return (await this.list()).find((s) => s.id === id); }

  async create(input: NewSet) {
    const now = Date.now();
    const set: TokenSet = { ...input, id: input.id ?? newSetId(), tokens: normalizeDoc(input.tokens).doc, createdAt: now, updatedAt: now, version: 1 };
    await this.write(set);
    this.emit();
    return set;
  }

  async update(id: string, patch: Partial<Omit<TokenSet, "id" | "source" | "createdAt">>) {
    if (isBuiltin(id)) {
      // Builtins only accept favorite/order flags.
      const keys = Object.keys(patch);
      if (keys.some((k) => k !== "favorite" && k !== "order")) throw new ReadOnlySetError(id);
      const flags = (await this.getMeta<Record<string, object>>("builtin-flags")) ?? {};
      flags[id] = { ...flags[id], ...patch };
      await this.setMeta("builtin-flags", flags);
      this.emit();
      return (await this.get(id))!;
    }
    const cur = await this.get(id);
    if (!cur) throw new Error(`Set ${id} not found`);
    const next: TokenSet = { ...cur, ...patch, id, updatedAt: Date.now(), version: cur.version + 1 };
    await this.write(next);
    this.emit();
    return next;
  }

  async duplicate(id: string, name?: string) {
    const cur = await this.get(id);
    if (!cur) throw new Error(`Set ${id} not found`);
    return this.create({
      name: name ?? `${cur.name.replace(/ \(default\)$/, "")} copy`,
      description: cur.description,
      tags: [...cur.tags],
      mood: cur.mood ? [...cur.mood] : undefined,
      source: "manual",
      tokens: JSON.parse(JSON.stringify(cur.tokens)),
    });
  }

  async delete(id: string) {
    if (isBuiltin(id)) throw new ReadOnlySetError(id);
    const cur = await this.get(id);
    await this.remove(id);
    if ((await this.getActive()) === id) await this.setActive(DEFAULT_SET_ID);
    this.emit();
    return cur;
  }

  async restore(set: TokenSet) { await this.write(set); this.emit(); }

  async getActive(projectId = "default") { return (await this.getMeta<string>(`active:${projectId}`)) ?? DEFAULT_SET_ID; }
  async setActive(id: string, projectId = "default") { await this.setMeta(`active:${projectId}`, id); this.emit(); }

  async import(sets: NewSet[]) { const out: TokenSet[] = []; for (const s of sets) out.push(await this.create(s)); return out; }
  async export(ids?: string[]) { const all = await this.list(); return ids ? all.filter((s) => ids.includes(s.id)) : all; }

  async saveDraft(d: Draft) { await this.setMeta(`draft:${d.setId}`, d); }
  async getDraft(setId: string) { return this.getMeta<Draft>(`draft:${setId}`); }
  async clearDraft(setId: string) { await this.delMeta(`draft:${setId}`); }
}

export class MemoryTokenLibraryStore extends BaseStore {
  private sets = new Map<string, TokenSet>();
  private meta = new Map<string, unknown>();
  protected async readAll() { return [...this.sets.values()].sort((a, b) => a.id.localeCompare(b.id)); }
  protected async write(s: TokenSet) { this.sets.set(s.id, JSON.parse(JSON.stringify(s))); }
  protected async remove(id: string) { this.sets.delete(id); }
  protected async getMeta<T>(k: string) { const v = this.meta.get(k); return v === undefined ? undefined : (JSON.parse(JSON.stringify(v)) as T); }
  protected async setMeta(k: string, v: unknown) { this.meta.set(k, JSON.parse(JSON.stringify(v))); }
  protected async delMeta(k: string) { this.meta.delete(k); }
}

const DB_NAME = "promptly-token-library";
/** Schema history: v1 sets + meta stores. Bump and add a step to migrate. */
const DB_VERSION = 1;
const MIGRATIONS: Record<number, (db: IDBDatabase) => void> = {
  1: (db) => {
    db.createObjectStore("sets", { keyPath: "id" });
    db.createObjectStore("meta");
  },
};

export class IdbTokenLibraryStore extends BaseStore {
  private dbp: Promise<IDBDatabase>;
  private channel: BroadcastChannel | null = null;
  constructor() {
    super();
    this.dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        for (let v = (e.oldVersion || 0) + 1; v <= DB_VERSION; v++) MIGRATIONS[v]?.(req.result);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    if (typeof BroadcastChannel !== "undefined") {
      this.channel = new BroadcastChannel(DB_NAME);
      this.channel.onmessage = () => super.emit();
    }
  }
  protected emit() { super.emit(); this.channel?.postMessage("changed"); }
  private async tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await this.dbp;
    return new Promise((resolve, reject) => {
      const req = fn(db.transaction(store, mode).objectStore(store));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  protected async readAll() { return ((await this.tx("sets", "readonly", (s) => s.getAll())) as TokenSet[]).sort((a, b) => a.id.localeCompare(b.id)); }
  protected async write(set: TokenSet) { await this.tx("sets", "readwrite", (s) => s.put(set)); }
  protected async remove(id: string) { await this.tx("sets", "readwrite", (s) => s.delete(id)); }
  protected async getMeta<T>(k: string) { return (await this.tx("meta", "readonly", (s) => s.get(k))) as T | undefined; }
  protected async setMeta(k: string, v: unknown) { await this.tx("meta", "readwrite", (s) => s.put(v, k)); }
  protected async delMeta(k: string) { await this.tx("meta", "readwrite", (s) => s.delete(k)); }
}

let instance: TokenLibraryStore | null = null;
export function getTokenLibrary(): TokenLibraryStore {
  if (!instance) instance = typeof indexedDB !== "undefined" ? new IdbTokenLibraryStore() : new MemoryTokenLibraryStore();
  return instance;
}
export function setTokenLibraryForTests(store: TokenLibraryStore) { instance = store; }
