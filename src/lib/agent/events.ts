/** Typed event stream emitted by the browsing agent so the UI can render a trace. */
import type { SearchResult } from "./providers/types";

export type AgentEvent =
  | { type: "tool_start"; tool: "web_search" | "read_page" | "extract_facts"; input: Record<string, unknown> }
  | { type: "tool_result"; tool: "web_search" | "read_page" | "extract_facts"; results?: SearchResult[]; title?: string }
  | { type: "tool_error"; tool: string; message: string }
  | { type: "final"; answer: string; sources: SearchResult[] };

export type AgentEventHandler = (event: AgentEvent) => void;
