/** Budget middleware: builds the layered context and attaches it to the pipeline state. */

import { buildContext } from "../../builder/context-builder";
import { ContextOverflowError } from "../../types";
import type { Middleware } from "../types";

/**
 * Assembles the context. If it still exceeds the model limit, retries once
 * with a stricter budget (halved history share), then fails with
 * ContextOverflowError.
 */
export const budgetMiddleware: Middleware = async (state, next) => {
  state.emit({ type: "status", status: "building_context" });
  const layerInputs = state.input.options?.layers;

  const build = (historyBudgetScale: number) =>
    buildContext({
      history: state.history.getPath(),
      systemText: layerInputs?.systemText ?? "You are a helpful assistant.",
      ...layerInputs,
      config: {
        ...state.input.options?.config,
        maxContextTokens: Math.floor(state.config.maxContextTokens * historyBudgetScale),
      },
      counter: undefined,
    });

  let context = await build(1);
  const limit = state.config.maxContextTokens;
  if (context.tokens.total > limit) {
    // Auto-shrink once with a stricter budget.
    context = await build(0.5);
    if (context.tokens.total > limit) {
      throw new ContextOverflowError(
        `Context is ~${context.tokens.total} tokens after auto-shrink; limit is ${limit}`,
      );
    }
  }

  state.context = context;
  state.history.summary = context.summary ?? state.history.summary;
  state.history.summarySignature = context.summarySignature ?? state.history.summarySignature;
  state.emit({
    type: "context_built",
    totalTokens: context.tokens.total,
    dropped: context.dropped.length,
    summarized: context.dropped.some((d) => d.reason === "summarized"),
  });
  await next();
};
