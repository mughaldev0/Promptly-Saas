/** Stream middleware: calls the model and normalizes chunks into typed pipeline events. */

import { toLangChainMessages } from "../../serialize/langchain";
import { AbortedError } from "../../types";
import type { Middleware } from "../types";

/** Streams the model reply, emitting chunk events and collecting text + usage. */
export const streamMiddleware: Middleware = async (state, next) => {
  if (!state.context) throw new Error("stream middleware requires the budget middleware to run first");
  state.emit({ type: "status", status: "streaming" });

  const messages = toLangChainMessages(state.context);
  let text = "";
  try {
    for await (const chunk of state.model.stream(messages, state.signal)) {
      if (state.signal.aborted) throw new AbortedError();
      if (chunk.type === "text") {
        text += chunk.text;
        state.emit({ type: "chunk", text: chunk.text });
      } else if (chunk.type === "usage") {
        state.usage = chunk.usage;
        state.emit({ type: "usage", usage: chunk.usage });
      }
    }
  } catch (error) {
    // Preserve the partial text so the persist middleware can save it.
    state.text = text;
    throw error;
  }
  state.text = text;
  await next();
};
