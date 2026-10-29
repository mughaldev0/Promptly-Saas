/**
 * Browsing agent.
 *
 * PRODUCTION PLAN — read before wiring real providers:
 * Real browsing must run SERVER-SIDE (a Supabase Edge Function or similar):
 *  1. Browsers block most cross-origin page fetches (CORS), so read_page
 *     cannot fetch arbitrary sites from the frontend.
 *  2. Provider API keys (Tavily, Brave, Serper, Exa, Firecrawl) must stay
 *     secret — never ship them in the frontend bundle. They live as Edge
 *     Function secrets.
 * The frontend will call ONE endpoint, POST /api/agent, and stream events
 * back over SSE. The AgentTransport interface below models that boundary:
 * LocalMockTransport (default) runs the scripted mock in-browser;
 * HttpSseTransport is the stub for the real endpoint. Swapping transports is
 * a one-line change — no other code changes.
 */
import { browsingConfig } from "./config";
import type { AgentEvent, AgentEventHandler } from "./events";
import type { SearchResult } from "./providers/types";
import { browsingTools } from "./tools";

export interface RunAgentInput {
  messages: { role: "user" | "assistant"; content: string }[];
  browsing: boolean;
  onEvent: AgentEventHandler;
  signal?: AbortSignal;
}

export interface AgentTransport {
  run(input: RunAgentInput): Promise<void>;
}

/**
 * Stub for the real server transport. Will POST /api/agent and read an SSE
 * stream of AgentEvent objects from the Edge Function.
 */
export class HttpSseTransport implements AgentTransport {
  async run(_input: RunAgentInput): Promise<void> {
    throw new Error("Not configured: /api/agent endpoint not deployed yet");
  }
}

const abort = (signal?: AbortSignal) => {
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
};

/** Default in-browser transport: a scripted mock "model" that calls the real tools. */
export class LocalMockTransport implements AgentTransport {
  async run({ messages, browsing, onEvent, signal }: RunAgentInput): Promise<void> {
    const question = messages.filter((m) => m.role === "user").at(-1)?.content ?? "";
    abort(signal);

    if (!browsing) {
      // No tools bound: the model answers from its own knowledge.
      onEvent({
        type: "final",
        answer: "Browsing is off, so I answered from general knowledge only. Turn on Browsing to search the web for current sources.",
        sources: [],
      });
      return;
    }

    // Guardrail: cap tool calls per step and total steps.
    const tools = browsingTools.slice(0, browsingConfig.maxToolCallsPerStep);
    const [webSearch, readPage] = tools;
    const timeout = setTimeout(() => onEvent({ type: "tool_error", tool: "agent", message: "Timed out" }), browsingConfig.timeoutMs);

    try {
      // Step 1 — the mock model decides to search.
      onEvent({ type: "tool_start", tool: "web_search", input: { query: question } });
      const raw = await webSearch.invoke({ query: question }, { signal } as never);
      abort(signal);
      const results = JSON.parse(raw) as SearchResult[];
      if ("error" in (results as unknown as Record<string, unknown>)) throw new Error("Search failed");
      onEvent({ type: "tool_result", tool: "web_search", results });

      // Step 2 — read the top result.
      const top = results[0];
      let pageTitle = top.title;
      if (top) {
        onEvent({ type: "tool_start", tool: "read_page", input: { url: top.url } });
        const pageRaw = await readPage.invoke({ url: top.url }, { signal } as never);
        abort(signal);
        const page = JSON.parse(pageRaw) as { title?: string; error?: string };
        if (page.error) throw new Error(page.error);
        pageTitle = page.title ?? top.title;
        onEvent({ type: "tool_result", tool: "read_page", title: pageTitle });
      }

      // Step 3 — the mock model writes an answer with numbered citations.
      const citations = results.slice(0, 3);
      const answer = [
        `Based on a quick web search, here's what I found about “${question}”:`,
        "",
        ...citations.map((r, i) => `${i + 1}. ${r.snippet} [${i + 1}]`),
        "",
        `The most detailed source was “${pageTitle}” [1]. These are mock results from the local demo provider — wire up a real search provider server-side to get live data.`,
      ].join("\n");
      onEvent({ type: "final", answer, sources: results });
    } catch (err) {
      if ((err as Error)?.name === "AbortError" || signal?.aborted) return;
      onEvent({ type: "tool_error", tool: "agent", message: (err as Error)?.message ?? "Browsing failed" });
    } finally {
      clearTimeout(timeout);
    }
  }
}

const transport: AgentTransport = new LocalMockTransport();

/** Runs the browsing agent. Emits tool_start/tool_result/tool_error/final events. */
export async function runAgent(input: RunAgentInput): Promise<void> {
  return transport.run(input);
}
