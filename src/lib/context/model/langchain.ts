/**
 * LangChain adapter: wraps any BaseChatModel into the vendor-neutral
 * ChatModel. No providers are instantiated here — the caller constructs the
 * model (on the server, later) and passes it in.
 */

import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import type { BaseMessage } from "@langchain/core/messages";
import { estimateTokens } from "../tokens/estimate";
import type { ChatModel, ModelChunk, ModelResult } from "./types";

function contentToText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && "text" in part && typeof part.text === "string") return part.text;
        return "";
      })
      .join("");
  }
  return JSON.stringify(content);
}

/** Wraps a caller-provided LangChain chat model. */
export function fromLangChainModel(model: BaseChatModel, name = "langchain"): ChatModel {
  return {
    name,
    async invoke(messages: BaseMessage[], signal?: AbortSignal): Promise<ModelResult> {
      const startedAt = Date.now();
      const response = await model.invoke(messages, { signal });
      const text = contentToText(response.content);
      const inputTokens = messages.reduce((s, m) => s + estimateTokens(contentToText(m.content)) + 4, 0);
      return { text, usage: { inputTokens, outputTokens: estimateTokens(text), latencyMs: Date.now() - startedAt } };
    },
    async *stream(messages: BaseMessage[], signal?: AbortSignal): AsyncIterable<ModelChunk> {
      const startedAt = Date.now();
      let text = "";
      const stream = await model.stream(messages, { signal });
      for await (const chunk of stream) {
        const piece = contentToText(chunk.content);
        text += piece;
        if (piece) yield { type: "text", text: piece };
      }
      const inputTokens = messages.reduce((s, m) => s + estimateTokens(contentToText(m.content)) + 4, 0);
      yield { type: "usage", usage: { inputTokens, outputTokens: estimateTokens(text), latencyMs: Date.now() - startedAt } };
      yield { type: "done" };
    },
  };
}
