import { docToCssVars, renderCss, renderTokenTables } from "@/lib/design/token-core.js";
import type { TokenDoc } from "./types";
import { getTokenLibrary } from "./store";
import { validateSet, type ValidationResult } from "./validate";
import { DEFAULT_SET_ID } from "./builtins";

const STYLE_ID = "token-library-active";
const FADE_CLASS = "token-theme-fade";

/** CSS text that overrides :root / .dark at runtime. Empty for the default set. */
export function runtimeCss(doc: TokenDoc): string {
  return renderCss(doc).replace(/^\/\*.*\*\/\n/, "").replace(/^:root/m, ":root:root").replace(/^\.dark/m, ":root.dark");
}

/** Inline style object scoping a doc's variables to one element (draft preview). */
export function scopedVars(doc: TokenDoc, mode: "light" | "dark"): Record<string, string> {
  const { light, dark } = docToCssVars(doc);
  return mode === "dark" ? { ...light, ...dark } : light;
}

/** Swaps CSS variables on :root with a short color-only cross-fade. Browser only. */
export function applyDocToDocument(doc: TokenDoc | null): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (!reduce) {
    root.classList.add(FADE_CLASS);
    window.setTimeout(() => root.classList.remove(FADE_CLASS), 360);
  }
  let el = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!doc) { el?.remove(); return; }
  if (!el) {
    el = document.createElement("style");
    el.id = STYLE_ID;
    document.head.appendChild(el);
  }
  el.textContent = runtimeCss(doc);
}

export interface ApplyResult { ok: boolean; blocked?: boolean; validation: ValidationResult; wroteFiles: string[] }

/**
 * Single pipeline for applying a set:
 * 1. validate (block on errors unless force; AA failures always warn),
 * 2. swap runtime CSS variables,
 * 3. write design/tokens.json, design/DESIGN.md tables and src/tokens.css into the virtual project,
 * 4. persist activeSetId.
 */
export async function applyTokenSet(id: string, opts: { force?: boolean; projectId?: string } = {}): Promise<ApplyResult> {
  const store = getTokenLibrary();
  const set = await store.get(id);
  if (!set) throw new Error(`Token set ${id} not found`);
  const validation = validateSet(set.tokens);
  if (!validation.ok && !opts.force) return { ok: false, blocked: true, validation, wroteFiles: [] };

  applyDocToDocument(id === DEFAULT_SET_ID ? null : set.tokens);

  const wroteFiles: string[] = [];
  try {
    const { getFs } = await import("@/lib/agent/fs");
    const vfs = getFs() as unknown as { write: (p: string, c: string) => Promise<unknown> };
    const files: Record<string, string> = {
      "design/tokens.json": JSON.stringify({ $description: `${set.name}. ${set.description}`, ...set.tokens }, null, 2) + "\n",
      "src/tokens.css": renderCss(set.tokens),
      "design/DESIGN-TOKENS.md": `# Active token set: ${set.name}\n\n${set.description}\n\n${renderTokenTables(set.tokens)}\n`,
    };
    for (const [p, c] of Object.entries(files)) { await vfs.write(p, c); wroteFiles.push(p); }
  } catch {
    /* virtual FS unavailable (tests without FS) — runtime apply still succeeded */
  }
  await store.setActive(id, opts.projectId);
  return { ok: true, validation, wroteFiles };
}

/** Re-applies the persisted active set on app start. */
export async function restoreActiveSet(): Promise<void> {
  const store = getTokenLibrary();
  const id = await store.getActive();
  if (id === DEFAULT_SET_ID) return;
  const set = await store.get(id);
  if (set) applyDocToDocument(set.tokens);
}
