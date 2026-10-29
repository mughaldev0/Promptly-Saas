/** Model registry: defaults to the offline mock. A real model is injected by the caller (server transport later). */

import { MockChatModel } from "./mock";
import type { ChatModel } from "./types";

let active: ChatModel | null = null;

/** Returns the active chat model — the mock unless one was registered. */
export function getModel(): ChatModel {
  if (!active) active = new MockChatModel();
  return active;
}

/** Registers a model instance (constructed by the caller — never by the frontend bundle). */
export function setModel(model: ChatModel): void {
  active = model;
}

/** Resets to the mock (test cleanup). */
export function resetModel(): void {
  active = null;
}
