/** Message-tree utilities: the log is append-only; edits and regenerates create branches. */

import type { Message } from "../types";

/**
 * Returns the linear path from the root to `leafId` (inclusive), oldest first.
 * Unknown ids yield an empty path.
 */
export function getPath(messages: ReadonlyMap<string, Message>, leafId: string | null): Message[] {
  if (!leafId) return [];
  const path: Message[] = [];
  let current = messages.get(leafId);
  const guard = new Set<string>();
  while (current && !guard.has(current.id)) {
    guard.add(current.id);
    path.unshift(current);
    current = current.parentId ? messages.get(current.parentId) : undefined;
  }
  return path;
}

/** Direct children of a message. */
export function childrenOf(messages: ReadonlyMap<string, Message>, id: string): Message[] {
  const out: Message[] = [];
  for (const message of messages.values()) {
    if (message.parentId === id) out.push(message);
  }
  return out.sort((a, b) => a.createdAt - b.createdAt);
}

/** All descendant ids of a message (not including the message itself). */
export function descendantsOf(messages: ReadonlyMap<string, Message>, id: string): string[] {
  const out: string[] = [];
  const queue = [id];
  while (queue.length > 0) {
    const next = queue.shift();
    if (next === undefined) break;
    for (const child of childrenOf(messages, next)) {
      out.push(child.id);
      queue.push(child.id);
    }
  }
  return out;
}

/** The deepest descendant reachable by always following the newest child — the "natural" leaf of a subtree. */
export function naturalLeaf(messages: ReadonlyMap<string, Message>, fromId: string): string {
  let current = fromId;
  for (;;) {
    const children = childrenOf(messages, current);
    const last = children[children.length - 1];
    if (!last) return current;
    current = last.id;
  }
}
