/** Memory layer: renders recalled long-term facts within a token cap. */

import type { MemoryFact } from "../store/types";
import type { TokenCounter } from "../tokens/counter";

/** Renders memory facts as a compact system-side block. */
export function renderMemoryLayer(facts: MemoryFact[], capTokens: number, counter: TokenCounter): string {
  if (facts.length === 0 || capTokens <= 0) return "";
  const now = Date.now();
  const lines: string[] = [];
  let used = 0;
  for (const fact of facts) {
    if (fact.ttl !== undefined && fact.ttl <= now) continue;
    const line = `- ${fact.key}: ${fact.value}`;
    const tokens = counter.count(line) + 2;
    if (used + tokens > capTokens) break;
    lines.push(line);
    used += tokens;
  }
  return lines.length > 0 ? `Long-term memory:\n${lines.join("\n")}` : "";
}
