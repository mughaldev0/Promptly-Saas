/** Default mock model: deterministic, offline, streams plausible chunks with fake usage. */

import type { BaseMessage } from "@langchain/core/messages";
import { AbortedError } from "../types";
import { estimateTokens } from "../tokens/estimate";
import type { ChatModel, ModelChunk, ModelResult } from "./types";

function lastUserText(messages: BaseMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m._getType() === "human") {
      const content = typeof m.content === "string" ? m.content : JSON.stringify(m.content);
      if (content.trim()) return content;
    }
  }
  return "";
}

export interface MockModelOptions {
  /** Milliseconds between streamed chunks. */
  chunkDelayMs?: number;
  /** Override the reply text (tests). */
  reply?: string;
}

export class MockChatModel implements ChatModel {
  readonly name = "mock";
  private options: MockModelOptions;

  constructor(options: MockModelOptions = {}) {
    this.options = options;
  }

  private replyFor(messages: BaseMessage[]): string {
    if (this.options.reply !== undefined) return this.options.reply;
    const user = lastUserText(messages);
    const excerpt = user.length > 80 ? `${user.slice(0, 80)}…` : user;
    return `Here's a mock response to "${excerpt}". This reply was generated locally by the mock model — no network call was made.`;
  }

  private usageFor(messages: BaseMessage[], reply: string, startedAt: number) {
    const inputTokens = messages.reduce((s, m) => {
      const content = typeof m.content === "string" ? m.content : JSON.stringify(m.content);
      return s + estimateTokens(content) + 4;
    }, 0);
    return { inputTokens, outputTokens: estimateTokens(reply), latencyMs: Date.now() - startedAt };
  }

  private throwIfAborted(signal?: AbortSignal): void {
    if (signal?.aborted) throw new AbortedError();
  }

  async invoke(messages: BaseMessage[], signal?: AbortSignal): Promise<ModelResult> {
    const startedAt = Date.now();
    this.throwIfAborted(signal);
    const text = this.replyFor(messages);
    return { text, usage: this.usageFor(messages, text, startedAt) };
  }

  async *stream(messages: BaseMessage[], signal?: AbortSignal): AsyncIterable<ModelChunk> {
    const startedAt = Date.now();
    this.throwIfAborted(signal);
    const text = this.replyFor(messages);
    const words = text.split(/(\s+)/); // keep whitespace so chunks reassemble exactly
    for (const word of words) {
      this.throwIfAborted(signal);
      if (this.options.chunkDelayMs) {
        await new Promise((resolve) => setTimeout(resolve, this.options.chunkDelayMs));
        this.throwIfAborted(signal);
      }
      yield { type: "text", text: word };
    }
    yield { type: "usage", usage: this.usageFor(messages, text, startedAt) };
    yield { type: "done" };
  }
}
