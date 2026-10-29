/** Groups a linear message path into indivisible trim units (tool pairs stay together). */

import { hasToolCall, hasToolResult, type Message } from "../types";
import type { TokenCounter } from "../tokens/counter";
import type { HistoryUnit } from "./types";

/**
 * Builds trim units from an ordered path. An assistant message carrying
 * tool_call parts absorbs the immediately following tool messages carrying
 * the matching tool_result parts, so strategies can never orphan a result.
 */
export function toUnits(path: Message[], counter: TokenCounter): HistoryUnit[] {
  const units: HistoryUnit[] = [];
  const firstUserId = path.find((m) => m.role === "user")?.id;
  let i = 0;
  while (i < path.length) {
    const message = path[i];
    const group: Message[] = [message];
    if (message.role === "assistant" && hasToolCall(message)) {
      const callIds = new Set(
        message.content.filter((p) => p.type === "tool_call").map((p) => (p.type === "tool_call" ? p.toolCallId : "")),
      );
      let j = i + 1;
      while (j < path.length && path[j].role === "tool" && hasToolResult(path[j])) {
        const resultIds = path[j].content
          .filter((p) => p.type === "tool_result")
          .map((p) => (p.type === "tool_result" ? p.toolCallId : ""));
        if (!resultIds.some((id) => callIds.has(id))) break;
        group.push(path[j]);
        j++;
      }
      i = j;
    } else {
      i++;
    }
    const tokens = counter.countMessages(group);
    const pinned = group.some((m) => m.pinned) || group.some((m) => m.id === firstUserId);
    units.push({ messages: group, tokens, pinned, isToolGroup: group.length > 1 });
  }
  return units;
}

/** Stable signature of a set of units — used to reuse cached summaries. */
export function unitSignature(units: HistoryUnit[]): string {
  return units.flatMap((u) => u.messages.map((m) => m.id)).join(",");
}

/** Units containing one of the last `n` user messages — kept verbatim as a summary-drift guard. */
export function lastUserUnits(units: HistoryUnit[], n: number): Set<HistoryUnit> {
  const userUnits = units.filter((u) => u.messages.some((m) => m.role === "user"));
  return new Set(userUnits.slice(-n));
}
