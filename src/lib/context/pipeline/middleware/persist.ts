/** Persist middleware: writes the user + assistant messages into history atomically. */

import type { Middleware } from "../types";

/**
 * Appends the user message before the model call and the assistant message
 * after it. On cancellation the partial assistant text is saved with
 * meta.error = "cancelled".
 */
export const persistMiddleware: Middleware = async (state, next) => {
  const parts: import("../../types").ContentPart[] = [{ type: "text", text: state.input.userInput }];
  for (const attachment of state.input.attachments ?? []) {
    parts.push(
      attachment.type === "image"
        ? { type: "image", url: attachment.url, ...(attachment.alt ? { alt: attachment.alt } : {}) }
        : { type: "file_ref", path: attachment.url, ...(attachment.alt ? { name: attachment.alt } : {}) },
    );
  }
  state.history.append({
    role: "user",
    content: parts,
    ...(state.input.source ? { meta: { source: state.input.source } } : {}),
  });

  try {
    await next();
    const assistant = state.history.append({
      role: "assistant",
      content: state.text,
      meta: { model: state.model.name, ...(state.usage ? { usage: state.usage } : {}) },
    });
    state.assistantMessageId = assistant.id;
  } catch (error) {
    const cancelled = state.signal.aborted || (error instanceof Error && error.name === "AbortedError");
    if (cancelled && state.text) {
      const partial = state.history.append({
        role: "assistant",
        content: state.text,
        meta: { model: state.model.name, error: "cancelled" },
      });
      state.assistantMessageId = partial.id;
      state.cancelled = true;
    }
    if (cancelled) return; // swallowed — the pipeline reports a cancelled result
    throw error;
  }
};
