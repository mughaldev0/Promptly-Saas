/** Validates the raw request input before anything else runs. */

import { z } from "zod";
import { ValidationError } from "../../types";
import type { Middleware } from "../types";

const inputSchema = z.object({
  conversationId: z.string().min(1),
  userInput: z.string(),
});

/** Zod validation + size caps. Throws ValidationError on failure. */
export const validateMiddleware: Middleware = async (state, next) => {
  const parsed = inputSchema.safeParse({ conversationId: state.input.conversationId, userInput: state.input.userInput });
  if (!parsed.success) {
    throw new ValidationError(`Invalid request: ${parsed.error.issues.map((i) => i.message).join("; ")}`);
  }
  if (parsed.data.userInput.length > state.config.maxInputChars) {
    throw new ValidationError(`Message exceeds the ${state.config.maxInputChars} character limit`);
  }
  await next();
};
