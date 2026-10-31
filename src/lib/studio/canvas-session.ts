/**
 * Shared in-memory canvas session. The builder page and the design agent
 * tools operate on the SAME document: commits from either side notify every
 * subscriber, so agent edits appear live on the canvas and manual edits are
 * visible to design_get_tree. Session lifetime is the SPA session — no
 * backend, nothing persisted.
 */
import { commit, createHistory, redo, undo, type BatchResult, type Command, type History } from "./canvas-doc";
import type { Scene } from "./scene";
import { sceneRegistry } from "./import-ready";
import { defaultDoc } from "@/lib/design/library/builtins";
import type { TokenDoc } from "@/lib/design/library/types";

export const CANVAS_SCENE_ID = "canvas";

const tokens: TokenDoc = defaultDoc();

export function getCanvasTokens(): TokenDoc {
  return tokens;
}

let history: History = createHistory({ name: "Untitled design", revision: 0, frames: [] });
const listeners = new Set<() => void>();

const notify = () => listeners.forEach((fn) => fn());

/** Subscribe to canvas changes. Returns an unsubscribe function. */
export function subscribeCanvas(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Current document history (stable reference until the next commit). */
export function getCanvasHistory(): History {
  return history;
}

/** Replace the history (used by the editor for undo/redo/reset). Notifies. */
export function setCanvasHistory(next: History): void {
  history = next;
  notify();
}

/** Apply one atomic batch through the shared history. Notifies on success. */
export function commitCanvas(label: string, ops: Command[], ifRevision?: number): BatchResult {
  const { history: next, result } = commit(history, tokens, label, ops, ifRevision);
  if (result.ok) {
    history = next;
    notify();
  }
  return result;
}

export const undoCanvas = () => setCanvasHistory(undo(history));
export const redoCanvas = () => setCanvasHistory(redo(history));
export const resetCanvas = () => setCanvasHistory(createHistory({ name: "Untitled design", revision: 0, frames: [] }));

/** Snapshot the current document as a Scene and register it for view_design. */
export function exportCanvasScene(): Scene {
  const scene: Scene = { id: CANVAS_SCENE_ID, frames: structuredClone(history.doc.frames), tokensSetId: "current" };
  sceneRegistry.set(scene.id, scene);
  return scene;
}
