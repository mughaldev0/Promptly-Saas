/**
 * Implements the context engine's ChatModel interface on top of the LLM
 * client, so the engine, executor, scheduler and Thinking tab work
 * unchanged with real providers. The mock model stays registered as
 * provider "demo".
 */

import type { BaseMessage } from "@langchain/core/messages";
import type { Usage } from "@/lib/context/types";
import type { ChatModel, ModelChunk, ModelResult } from "@/lib/context/model/types";
import { chat, streamChat, type LlmClientOptions } from "./client";
import type { LlmContentPart, LlmMessage, LlmSystem } from "./types";

export interface LlmChatModelOptions {
  providerId: string;
  model: string;
  client: LlmClientOptions;
  system?: LlmSystem;
  temperature?: number;
  maxTokens?: number;
}

function baseMessageToParts(m: BaseMessage): LlmContentPart[] {
  const content = m.content;
  if (typeof content === "string") return content ? [{ type: "text", text: content }] : [];
  const parts: LlmContentPart[] = [];
  for (const block of content as Record<string, unknown>[]) {
    if (block.type === "text" && typeof block.text === "string") parts.push({ type: "text", text: block.text });
    else if (block.type === "image_url") {
      const url = (block.image_url as Record<string, unknown> | undefined)?.url;
      if (typeof url === "string") parts.push({ type: "image", mimeType: "image/png", url });
    }
  }
  return parts;
}

function toLlmMessages(messages: BaseMessage[]): { system: LlmSystem; messages: LlmMessage[] } {
  const systemBlocks: { text: string; cacheable?: boolean }[] = [];
  const out: LlmMessage[] = [];
  for (const m of messages) {
    const type = m._getType();
    const parts = baseMessageToParts(m);
    if (type === "system") {
      for (const p of parts) if (p.type === "text") systemBlocks.push({ text: p.text });
    } else if (type === "ai") {
      out.push({ role: "assistant", parts });
    } else if (type === "tool") {
      const toolMsg = m as BaseMessage & { tool_call_id?: string; name?: string };
      out.push({
        role: "tool",
        parts: [
          {
            type: "tool_result",
            id: toolMsg.tool_call_id ?? "call_unknown",
            name: toolMsg.name ?? "tool",
            ok: true,
            content: parts.map((p) => (p.type === "text" ? p.text : "")).join(""),
          },
        ],
      });
    } else {
      out.push({ role: "user", parts });
    }
  }
  return { system: systemBlocks, messages: out };
}

export class LlmChatModel implements ChatModel {
  readonly name: string;
  private options: LlmChatModelOptions;

  constructor(options: LlmChatModelOptions) {
    this.options = options;
    this.name = `${options.providerId}::${options.model}`;
  }

  private buildRequest(messages: BaseMessage[], signal?: AbortSignal) {
    const { system, messages: llmMessages } = toLlmMessages(messages);
    const ownSystem = this.options.system;
    const own: Array<string | { text: string; cacheable?: boolean }> =
      typeof ownSystem === "string" ? (ownSystem ? [ownSystem] : []) : ((ownSystem ?? []) as Array<string | { text: string; cacheable?: boolean }>);
    const systemBlocks: { text: string; cacheable?: boolean }[] = [
      ...own.map((b) => (typeof b === "string" ? { text: b } : b)),
      ...(Array.isArray(system) ? system : system ? [system] : []).map((b) => (typeof b === "string" ? { text: b } : b)),
    ];
    return {
      providerId: this.options.providerId,
      model: this.options.model,
      system: systemBlocks,
      messages: llmMessages,
      temperature: this.options.temperature,
      maxTokens: this.options.maxTokens,
      signal,
    };
  }

  async invoke(messages: BaseMessage[], signal?: AbortSignal): Promise<ModelResult> {
    const result = await chat(this.buildRequest(messages, signal), this.options.client);
    return {
      text: result.text,
      usage: {
        inputTokens: result.usage?.inputTokens ?? 0,
        outputTokens: result.usage?.outputTokens ?? 0,
      } as Usage,
    };
  }

  async *stream(messages: BaseMessage[], signal?: AbortSignal): AsyncIterable<ModelChunk> {
    for await (const ev of streamChat(this.buildRequest(messages, signal), this.options.client)) {
      if (ev.type === "text_delta") yield { type: "text", text: ev.text };
      else if (ev.type === "usage") {
        yield {
          type: "usage",
          usage: { inputTokens: ev.usage.inputTokens, outputTokens: ev.usage.outputTokens } as Usage,
        };
      } else if (ev.type === "error") {
        throw Object.assign(new Error(ev.error.message), { llmError: ev.error });
      }
    }
    yield { type: "done" };
  }
}
