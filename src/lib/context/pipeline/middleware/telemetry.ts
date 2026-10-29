/** Telemetry middleware: timings and counts only — never message content. */

import { contextBus } from "../../events";
import type { Middleware } from "../types";

export const telemetryMiddleware: Middleware = async (state, next) => {
  const startedAt = Date.now();
  const requestId = state.requestId;
  contextBus.emit("request_start", { conversationId: state.input.conversationId, requestId });
  try {
    await next();
    contextBus.emit("done", { requestId, latencyMs: Date.now() - startedAt });
  } catch (error) {
    contextBus.emit("error", {
      requestId,
      name: error instanceof Error ? error.name : "Error",
      retryable: error instanceof Error && "retryable" in error ? Boolean(error.retryable) : false,
    });
    throw error;
  }
};
