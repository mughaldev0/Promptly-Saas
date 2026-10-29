/**
 * Serper (Google) search provider — STUB, not configured.
 *
 * Expected request shape (to run server-side in a Supabase Edge Function):
 *   POST https://google.serper.dev/search
 *   X-API-KEY: <SERPER_API_KEY>
 *   { "q": string, "num": number }
 * TODO: implement behind the Edge Function /api/agent once a key exists.
 */
import type { BrowsingProvider } from "./types";

export function createSerperProvider(): BrowsingProvider {
  throw new Error("Not configured");
}
