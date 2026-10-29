import type { VirtualFileSystem } from "./types";
import { MemoryFileSystem } from "./memory";

let instance: VirtualFileSystem | null = null;
let opening: Promise<VirtualFileSystem> | null = null;

/**
 * Picks the virtual FS implementation: in-memory under tests (deterministic),
 * IndexedDB in the browser (persistent across reloads), memory as fallback.
 */
export function getFs(): VirtualFileSystem {
  if (instance) return instance;
  const isTest = typeof import.meta !== "undefined" && import.meta.env?.MODE === "test";
  const hasIdb = typeof indexedDB !== "undefined";
  if (isTest || !hasIdb) {
    instance = new MemoryFileSystem(true);
    return instance;
  }
  // Browser: hand back a seeded memory FS immediately and hot-swap to the
  // persistent one once IndexedDB has loaded, so callers never await.
  const memory = new MemoryFileSystem(true);
  instance = memory;
  opening = import("./indexeddb")
    .then(async ({ IndexedDbFileSystem }) => {
      const persistent = await IndexedDbFileSystem.open();
      instance = persistent;
      return persistent;
    })
    .catch(() => memory);
  return memory;
}

/** Resolves once the persistent store (if any) has loaded. */
export async function whenFsReady(): Promise<VirtualFileSystem> {
  getFs();
  return (await opening) ?? instance!;
}

/** Test hook: replace the singleton with a fresh in-memory FS. */
export function setFsForTests(fs: VirtualFileSystem | null): void {
  instance = fs;
  opening = null;
}

export * from "./types";
export * from "./config";
export * from "./path";
export * from "./language";
export * from "./diff";
export * from "./seed";
export { MemoryFileSystem } from "./memory";
export { History } from "./history";
