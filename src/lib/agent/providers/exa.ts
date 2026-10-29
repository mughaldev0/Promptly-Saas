/**
 * Exa search provider — STUB, not configured.
 *
 * Expected request shape (to run server-side in a Supabase Edge Function):
 *   POST https://api.exa.ai/search
 *   x-api-key: <EXA_API_KEY>
 *   { "query": string, "numResults": number, "contents": { "text": true } }
 * TODO: implement behind the Edge Function /api/agent once a key exists.
 */
import type { BrowsingProvider } from "./types";

export function createExaProvider(): BrowsingProvider {
  throw new Error("Not configured");
}
