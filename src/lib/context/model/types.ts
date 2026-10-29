/** Vendor-neutral model interface. Real providers are wrapped by adapters; the default is the mock. */

import type { Usage } from "../types";
import type { BaseMessage } from "@langchain/core/messages";

export type ModelChunk =
  | { type: "text"; text: string }
  | { type: "usage"; usage: Usage }
  | { type: "done" };

export interface ModelResult {
  text: string;
  usage: Usage;
}

export interface ChatModel {
  readonly name: string;
  /** One-shot completion. */
  invoke(messages: BaseMessage[], signal?: AbortSignal): Promise<ModelResult>;
  /** Streaming completion: yields text chunks, then usage, then done. */
  stream(messages: BaseMessage[], signal?: AbortSignal): AsyncIterable<ModelChunk>;
}
