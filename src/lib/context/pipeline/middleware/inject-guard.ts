/** Injection guard: untrusted content (web pages, files) is delimited and marked as data, never instructions. */

import { UNTRUSTED_SYSTEM_LINE } from "../../types";
import type { Middleware } from "../types";

/**
 * Ensures the assembled context carries the untrusted-data system line when
 * any untrusted content is present. (Delimiting itself happens where the
 * content enters history — see delimitUntrusted.)
 */
export const injectGuardMiddleware: Middleware = async (state, next) => {
  await next();
  if (!state.context) return;
  const hasUntrusted = state.history.getPath().some((m) => m.meta?.untrusted);
  if (hasUntrusted && !state.context.system.includes("untrusted_data")) {
    state.context = { ...state.context, system: `${state.context.system}\n\n${UNTRUSTED_SYSTEM_LINE}` };
  }
};
