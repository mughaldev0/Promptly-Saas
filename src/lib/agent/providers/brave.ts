/**
 * Brave Search provider — STUB, not configured.
 *
 * Expected request shape (to run server-side in a Supabase Edge Function):
 *   GET https://api.search.brave.com/res/v1/web/search?q=<query>&count=<n>
 *   X-Subscription-Token: <BRAVE_API_KEY>
 * TODO: implement behind the Edge Function /api/agent once a key exists.
 */
import type { BrowsingProvider } from "./types";

export function createBraveProvider(): BrowsingProvider {
  throw new Error("Not configured");
}
