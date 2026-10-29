/** Context engine types — every request assembles its context from layers. */

export type MessageRole = "user" | "assistant" | "system" | "tool";

export interface ContextMessage {
  role: MessageRole;
  content: string;
}

/** A tool call and its result are stored atomically — never one without the other. */
export interface ToolPair {
  toolCallId: string;
  name: string;
  args: Record<string, unknown>;
  result: string;
  ok: boolean;
  at: number;
}

export interface ContextLayer {
  name: string;
  /** Cacheable layers are byte-stable between requests so prompt caching works. */
  cacheable: boolean;
  messages: ContextMessage[];
}

export interface ContextResult {
  messages: ContextMessage[];
  layers: ContextLayer[];
  totalTokens: number;
  budget: number;
  stats: { systemWords: number; systemTokens: number };
}
