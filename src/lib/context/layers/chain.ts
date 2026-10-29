/** Chain layer: serializes the current PromptNode chain compactly, ordered by relevance to the latest user message. */

import type { PromptNode } from "../../chain";
import type { TokenCounter } from "../tokens/counter";

/** Terse one-node block: title, role, boundaries, negative prompt. */
export function serializeNode(node: PromptNode, maxChars: number): string {
  const lines = [
    `# ${node.order}. ${node.title} (${node.role})`,
    node.objective ? `Goal: ${node.objective}` : "",
    node.boundaries.length > 0 ? `Boundaries: ${node.boundaries.join("; ")}` : "",
    node.negativePrompt.length > 0 ? `Never: ${node.negativePrompt.join("; ")}` : "",
  ].filter(Boolean);
  const text = lines.join("\n");
  return text.length > maxChars ? `${text.slice(0, maxChars - 1)}…` : text;
}

/** Keyword-overlap relevance score between a node and the user's latest message. */
export function relevanceScore(node: PromptNode, query: string): number {
  if (!query.trim()) return 0;
  const terms = query.toLowerCase().split(/\s+/).filter((t) => t.length > 2);
  const haystack = `${node.title} ${node.role} ${node.objective} ${node.instructions.join(" ")}`.toLowerCase();
  return terms.filter((t) => haystack.includes(t)).length;
}

/**
 * Renders the chain layer within its token cap: nodes are sorted by
 * relevance to `latestUserMessage` (ties keep chain order) and each node is
 * truncated to fit.
 */
export function renderChainLayer(
  nodes: PromptNode[],
  capTokens: number,
  counter: TokenCounter,
  latestUserMessage = "",
): string {
  if (nodes.length === 0 || capTokens <= 0) return "";
  const sorted = [...nodes].sort((a, b) => {
    const diff = relevanceScore(b, latestUserMessage) - relevanceScore(a, latestUserMessage);
    return diff !== 0 ? diff : a.order - b.order;
  });
  const perNodeCap = Math.max(80, Math.floor((capTokens * 4) / nodes.length));
  const blocks: string[] = [];
  let used = 0;
  for (const node of sorted) {
    const block = serializeNode(node, perNodeCap);
    const tokens = counter.count(block) + 4;
    if (used + tokens > capTokens) break;
    blocks.push(block);
    used += tokens;
  }
  return blocks.length > 0 ? `Current prompt chain (most relevant first):\n${blocks.join("\n\n")}` : "";
}
