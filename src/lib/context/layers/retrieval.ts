/** Retrieval layer: stub for future RAG. Snippets arrive pre-fetched; this layer only renders them with citations. */

import { delimitUntrusted } from "../types";
import type { TokenCounter } from "../tokens/counter";

export interface RetrievedSnippet {
  text: string;
  /** Where the snippet came from (URL, file path, doc id). */
  source: string;
  /** Retrieval score, highest first. */
  score: number;
  /** Retrieved content is untrusted by default. */
  untrusted?: boolean;
}

/**
 * Renders retrieved snippets within a token cap. Snippets are wrapped in
 * untrusted-data delimiters so page/file text can never act as instructions.
 */
export function renderRetrievalLayer(snippets: RetrievedSnippet[], capTokens: number, counter: TokenCounter): string {
  if (snippets.length === 0 || capTokens <= 0) return "";
  const sorted = [...snippets].sort((a, b) => b.score - a.score);
  const blocks: string[] = [];
  let used = 0;
  for (const snippet of sorted) {
    const body = snippet.untrusted === false ? snippet.text : delimitUntrusted(snippet.text, snippet.source);
    const block = `[${blocks.length + 1}] ${body}\nSource: ${snippet.source}`;
    const tokens = counter.count(block) + 4;
    if (used + tokens > capTokens) break;
    blocks.push(block);
    used += tokens;
  }
  return blocks.length > 0 ? `Retrieved context:\n${blocks.join("\n\n")}` : "";
}
