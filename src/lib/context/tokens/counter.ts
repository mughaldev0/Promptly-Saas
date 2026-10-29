/** TokenCounter abstraction — swap in a real tokenizer later without touching the engine. */

import type { Message } from "../types";
import { textOf } from "../types";

export interface TokenCounter {
  /** Estimated tokens for a piece of text. */
  count(text: string): number;
  /** Estimated tokens for a message, including per-message overhead. */
  countMessage(message: Message): number;
  /** Estimated tokens for a list of messages. */
  countMessages(messages: Message[]): number;
}

/** Per-message framing overhead (role tags, separators). */
export const MESSAGE_OVERHEAD_TOKENS = 4;

/** Creates a TokenCounter from a text-counting function. */
export function makeTokenCounter(countText: (text: string) => number): TokenCounter {
  return {
    count: countText,
    countMessage(message) {
      const cached = message.tokens;
      if (typeof cached === "number") return cached;
      return countText(textOf(message)) + MESSAGE_OVERHEAD_TOKENS;
    },
    countMessages(messages) {
      return messages.reduce((sum, m) => sum + this.countMessage(m), 0);
    },
  };
}
