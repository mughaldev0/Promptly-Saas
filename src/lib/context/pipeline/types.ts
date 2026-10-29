/** Pipeline types shared by middleware. */

import type { ContextConfig } from "../config";
import type { ConversationHistory } from "../history/history";
import type { ChatModel } from "../model/types";
import type { ContextResult, Usage } from "../types";

export type PipelineEvent =
  | { type: "status"; status: "building_context" | "streaming" | "retrying" }
  | { type: "context_built"; totalTokens: number; dropped: number; summarized: boolean }
  | { type: "chunk"; text: string }
  | { type: "usage"; usage: Usage }
  | { type: "message"; messageId: string }
  | { type: "error"; name: string; message: string; retryable: boolean }
  | { type: "done"; messageId: string | null; usage: Usage | null; cancelled: boolean };

export interface RunRequestInput {
  conversationId: string;
  userInput: string;
  /** Attachments / voice transcripts etc. */
  attachments?: { type: "image" | "file"; url: string; alt?: string }[];
  source?: "typed" | "voice" | "web" | "file";
  options?: {
    /** What to do when a request is already in flight for this conversation. */
    onBusy?: "queue" | "replace" | "reject";
    idempotencyKey?: string;
    config?: Partial<ContextConfig>;
    signal?: AbortSignal;
    /** Layer inputs forwarded to the context builder. */
    layers?: Omit<import("../builder/context-builder").BuildContextInput, "history" | "userMessage" | "config" | "strategy" | "counter">;
  };
  /** Dependencies (injectable for tests). */
  history: ConversationHistory;
  model?: ChatModel;
}

export interface RequestResult {
  messageId: string | null;
  text: string;
  usage: Usage | null;
  cancelled: boolean;
  error: string | null;
}

/** Mutable state threaded through the middleware chain. */
export interface PipelineState {
  input: RunRequestInput;
  config: ContextConfig;
  history: ConversationHistory;
  model: ChatModel;
  signal: AbortSignal;
  requestId: string;
  emit: (event: PipelineEvent) => void;
  /** Set by the redact middleware when patterns matched. */
  redactionsApplied?: boolean;
  /** Set by the budget middleware. */
  context?: ContextResult;
  /** Set by the stream middleware. */
  text: string;
  usage: Usage | null;
  assistantMessageId: string | null;
  cancelled: boolean;
}

export type Middleware = (state: PipelineState, next: () => Promise<void>) => Promise<void>;
