/**
 * Firecrawl page-reader provider — STUB, not configured.
 *
 * Expected request shape (to run server-side in a Supabase Edge Function):
 *   POST https://api.firecrawl.dev/v1/scrape
 *   Authorization: Bearer <FIRECRAWL_API_KEY>
 *   { "url": string, "formats": ["markdown"] }
 * TODO: implement behind the Edge Function /api/agent once a key exists.
 */
import type { BrowsingProvider } from "./types";

export function createFirecrawlProvider(): BrowsingProvider {
  throw new Error("Not configured");
}
