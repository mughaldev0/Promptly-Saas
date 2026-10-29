/**
 * The request pipeline: validate → redact → inject-guard → budget →
 * retry → timeout → stream → persist → telemetry. Returns an async iterable
 * of typed events and resolves to a final RequestResult.
 *
 * Idempotency: duplicate idempotency keys within 2s are ignored.
 * Concurrency: one in-flight request per conversation; onBusy decides
 * whether later calls queue, replace or reject.
 */

import { createId } from "../ids";
import { DEFAULT_CONFIG, type ContextConfig } from "../config";
import { getModel } from "../model/registry";
import { AbortedError, ContextError } from "../types";
import { validateMiddleware } from "./middleware/validate";
import { redactMiddleware } from "./middleware/redact";
import { injectGuardMiddleware } from "./middleware/inject-guard";
import { budgetMiddleware } from "./middleware/budget";
import { retryMiddleware } from "./middleware/retry";
import { timeoutMiddleware } from "./middleware/timeout";
import { streamMiddleware } from "./middleware/stream";
import { persistMiddleware } from "./middleware/persist";
import { telemetryMiddleware } from "./middleware/telemetry";
import type { Middleware, PipelineEvent, PipelineState, RequestResult, RunRequestInput } from "./types";

/** Composes middleware into a single runnable function (first = outermost). */
export function composeMiddleware(middleware: Middleware[]): Middleware {
  return middleware.reduceRight<Middleware>(
    (next, mw) => (state, _next) => mw(state, () => next(state, _next)),
    async () => undefined,
  );
}

const PIPELINE: Middleware = composeMiddleware([
  telemetryMiddleware,
  validateMiddleware,
  redactMiddleware,
  injectGuardMiddleware,
  // persist wraps the model stages so the user message is written once and a
  // cancelled stream still saves the partial assistant reply.
  persistMiddleware,
  budgetMiddleware,
  retryMiddleware,
  timeoutMiddleware,
  streamMiddleware,
]);

/* ----- idempotency + per-conversation concurrency ----- */

const recentKeys = new Map<string, number>();
const inFlight = new Map<string, AbortController>();

/** True when this idempotency key was already seen within the window. */
export function isDuplicate(key: string, windowMs: number): boolean {
  const now = Date.now();
  for (const [k, at] of recentKeys) if (now - at > windowMs) recentKeys.delete(k);
  if (recentKeys.has(key)) return true;
  recentKeys.set(key, now);
  return false;
}

/** Test hook: clears idempotency + concurrency state. */
export function resetPipelineState(): void {
  recentKeys.clear();
  for (const controller of inFlight.values()) controller.abort();
  inFlight.clear();
}

export interface RunningRequest {
  events: AsyncIterable<PipelineEvent>;
  result: Promise<RequestResult>;
  cancel: () => void;
}

/**
 * Starts a request. Events stream through `events`; `result` resolves when
 * the request finishes (including cancellation and handled errors).
 */
export function runRequest(input: RunRequestInput): RunningRequest {
  const config: ContextConfig = { ...DEFAULT_CONFIG, ...input.options?.config };
  const idempotencyKey = input.options?.idempotencyKey ?? createId("req");

  // Duplicate submissions within the window are ignored.
  if (isDuplicate(idempotencyKey, config.idempotencyWindowMs)) {
    return {
      events: (async function* () {
        yield { type: "done", messageId: null, usage: null, cancelled: false } satisfies PipelineEvent;
      })(),
      result: Promise.resolve({ messageId: null, text: "", usage: null, cancelled: false, error: "duplicate" }),
      cancel: () => undefined,
    };
  }

  // One in-flight request per conversation.
  const busy = inFlight.get(input.conversationId);
  const onBusy = input.options?.onBusy ?? "replace";
  if (busy) {
    if (onBusy === "reject") {
      return {
        events: (async function* () {
          yield { type: "error", name: "BusyError", message: "A request is already running", retryable: false } satisfies PipelineEvent;
        })(),
        result: Promise.resolve({ messageId: null, text: "", usage: null, cancelled: false, error: "busy" }),
        cancel: () => undefined,
      };
    }
    // "replace" (and "queue" until the current finishes — here: abort then run).
    busy.abort();
    inFlight.delete(input.conversationId);
  }

  const controller = new AbortController();
  const external = input.options?.signal;
  const onExternalAbort = () => controller.abort(external?.reason);
  if (external?.aborted) controller.abort(external.reason);
  else external?.addEventListener("abort", onExternalAbort, { once: true });
  inFlight.set(input.conversationId, controller);

  // Simple async queue bridging the push-based middleware and the pull-based consumer.
  const queue: PipelineEvent[] = [];
  let wake: (() => void) | null = null;
  let finished = false;
  const emit = (event: PipelineEvent) => {
    queue.push(event);
    wake?.();
  };

  const state: PipelineState = {
    input,
    config,
    history: input.history,
    model: input.model ?? getModel(),
    signal: controller.signal,
    requestId: idempotencyKey,
    emit,
    text: "",
    usage: null,
    assistantMessageId: null,
    cancelled: false,
  };

  const result: Promise<RequestResult> = (async () => {
    try {
      await PIPELINE(state, () => Promise.resolve());
      const done: PipelineEvent = {
        type: "done",
        messageId: state.assistantMessageId,
        usage: state.usage,
        cancelled: state.cancelled,
      };
      emit(done);
      return {
        messageId: state.assistantMessageId,
        text: state.text,
        usage: state.usage,
        cancelled: state.cancelled,
        error: null,
      };
    } catch (error) {
      const cancelled =
        controller.signal.aborted || error instanceof AbortedError || (error instanceof Error && error.name === "AbortedError");
      const name = error instanceof Error ? error.name : "Error";
      const message =
        error instanceof ContextError ? error.userMessage : error instanceof Error ? error.message : String(error);
      emit({ type: "error", name, message, retryable: error instanceof ContextError ? error.retryable : false });
      emit({ type: "done", messageId: state.assistantMessageId, usage: state.usage, cancelled });
      return { messageId: state.assistantMessageId, text: state.text, usage: state.usage, cancelled, error: message };
    } finally {
      finished = true;
      wake?.();
      external?.removeEventListener("abort", onExternalAbort);
      if (inFlight.get(input.conversationId) === controller) inFlight.delete(input.conversationId);
    }
  })();

  const events: AsyncIterable<PipelineEvent> = {
    [Symbol.asyncIterator]() {
      let index = 0;
      return {
        async next(): Promise<IteratorResult<PipelineEvent>> {
          while (index >= queue.length && !finished) {
            await new Promise<void>((resolve) => {
              wake = resolve;
            });
          }
          if (index < queue.length) {
            const value = queue[index];
            index += 1;
            return { value, done: false };
          }
          return { value: undefined, done: true };
        },
      };
    },
  };

  return { events, result, cancel: () => controller.abort() };
}
