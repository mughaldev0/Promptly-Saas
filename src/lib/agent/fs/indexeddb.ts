import { MemoryFileSystem } from "./memory";
import type { VirtualFile } from "./types";

const DB_NAME = "promptly-vfs";
const DB_VERSION = 1;
const STORE = "files";

/**
 * Persistent virtual file system backed by IndexedDB.
 *
 * Schema v1: one object store "files" keyed by path. Migrations run in
 * onupgradeneeded — bump DB_VERSION and extend the upgrade path there.
 * State is kept in memory (superclass) and flushed to IndexedDB after every
 * mutation group, so all VirtualFileSystem methods stay fast and the
 * in-memory implementation remains the single source of logic.
 */
export class IndexedDbFileSystem extends MemoryFileSystem {
  private db: IDBDatabase | null = null;
  private flushTimer: number | null = null;

  static async open(): Promise<IndexedDbFileSystem> {
    const fs = new IndexedDbFileSystem(false);
    fs.db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: "path" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const stored = await fs.readAll();
    if (stored.length > 0) {
      for (const file of stored) {
        fs.files.set(file.path, file);
        fs["ensureDirs"](file.path);
      }
    } else {
      // First run: seed the starter project.
      const seeded = new MemoryFileSystem(true);
      for (const file of await seeded.list()) fs.files.set(file.path, file);
      for (const d of seeded.listDirs()) fs.dirs.add(d);
      await fs.flushNow();
    }
    return fs;
  }

  private readAll(): Promise<VirtualFile[]> {
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => resolve(req.result as VirtualFile[]);
      req.onerror = () => reject(req.error);
    });
  }

  private flushNow(): Promise<void> {
    if (!this.db) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      store.clear();
      for (const file of this.files.values()) store.put(file);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  private scheduleFlush(): void {
    if (this.flushTimer !== null) window.clearTimeout(this.flushTimer);
    this.flushTimer = window.setTimeout(() => {
      this.flushTimer = null;
      void this.flushNow().catch(() => undefined);
    }, 250);
  }

  endTurn(): void {
    super.endTurn();
    this.scheduleFlush();
  }
}
