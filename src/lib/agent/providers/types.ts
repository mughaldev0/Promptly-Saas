/**
 * Provider interfaces for the browsing agent.
 *
 * Tools talk ONLY to these interfaces, never to a vendor SDK. Swapping a real
 * provider in later is a one-line change in config.ts.
 */

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
  publishedAt?: string;
}

export interface PageContent {
  url: string;
  title: string;
  /** Clean markdown text, capped at 20,000 chars. */
  text: string;
}

export interface SearchProvider {
  search(query: string, opts: { maxResults: number; signal?: AbortSignal }): Promise<SearchResult[]>;
}

export interface PageReader {
  read(url: string, opts?: { signal?: AbortSignal }): Promise<PageContent>;
}

export interface BrowsingProvider extends SearchProvider, PageReader {}
