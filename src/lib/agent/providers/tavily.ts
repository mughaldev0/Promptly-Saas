/**
 * Tavily search provider — STUB, not configured.
 *
 * Expected request shape (to run server-side in a Supabase Edge Function):
 *   POST https://api.tavily.com/search
 *   Authorization: Bearer <TAVILY_API_KEY>
 *   { "query": string, "max_results": number }
 * TODO: implement behind the Edge Function /api/agent once a key exists.
 */
import type { BrowsingProvider } from "./types";

export function createTavilyProvider(): BrowsingProvider {
  throw new Error("Not configured");
}
