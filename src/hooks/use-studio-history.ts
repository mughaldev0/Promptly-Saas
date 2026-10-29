/**
 * Records the existing Studio chat (reducer-driven, fully local) into the
 * context engine's ConversationHistory. Purely additive: the Studio UI keeps
 * its own state; this mirrors messages, answers and nodes into the engine so
 * history, branching, budgeting and the dev inspector work on real data.
 */

import { useEffect, useRef, useState } from "react";
import type { StudioState } from "@/lib/studio-reducer";
import {
  getConversation,
  type ContentPart,
  type ConversationHistory,
} from "@/lib/context";

export const STUDIO_CONVERSATION_ID = "studio";

function toParts(m: StudioState["messages"][number]): ContentPart[] | null {
  switch (m.kind) {
    case "user":
      return [{ type: "text", text: m.text }];
    case "user-voice":
      return [{ type: "audio_transcript", text: "(voice message)" }];
    case "assistant": {
      const parts: ContentPart[] = [];
      if (m.text) parts.push({ type: "text", text: m.text });
      if (m.browsing) {
        parts.push({
          type: "tool_result",
          toolCallId: `browse_${m.id}`,
          name: "web_search",
          result: m.browsing.error ?? m.browsing.sources.map((s) => `${s.title} — ${s.url}`).join("\n"),
          ok: !m.browsing.error,
        });
      }
      return parts.length > 0 ? parts : null;
    }
    default:
      return null; // thinking / approval cards are UI state, not history
  }
}

function toRole(m: StudioState["messages"][number]): "user" | "assistant" | null {
  if (m.kind === "user" || m.kind === "user-voice") return "user";
  if (m.kind === "assistant") return "assistant";
  return null;
}

/** Mirrors Studio state into the shared history. Returns the history once loaded. */
export function useStudioHistory(state: StudioState): ConversationHistory | null {
  const [history, setHistory] = useState<ConversationHistory | null>(null);
  const historyRef = useRef<ConversationHistory | null>(null);
  const seen = useRef<Map<string, string>>(new Map()); // studio message id -> engine message id
  const mirroredNodes = useRef(0);

  useEffect(() => {
    let alive = true;
    void getConversation(STUDIO_CONVERSATION_ID).then((h) => {
      if (!alive) return;
      historyRef.current = h;
      setHistory(h);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!history) return;
    historyRef.current = history;

    // Fresh chat: clear the mirrored history too.
    if (state.messages.length === 0 && seen.current.size > 0) {
      seen.current.clear();
      mirroredNodes.current = 0;
      for (const m of history.getPath()) history.delete(m.id);
      history.summary = null;
      history.summarySignature = null;
      return;
    }

    for (const m of state.messages) {
      if (seen.current.has(m.id)) continue;
      const role = toRole(m);
      const parts = toParts(m);
      if (!role || !parts) {
        seen.current.set(m.id, "skipped");
        continue;
      }
      const appended = history.append({
        role,
        content: parts,
        meta: { source: m.kind === "user-voice" ? "voice" : m.kind === "assistant" && m.browsing ? "web" : "typed" },
      });
      // The first user message states the idea — never let a strategy drop it.
      if (role === "user" && ![...seen.current.values()].some((v) => v !== "skipped")) {
        history.pin(appended.id);
      }
      seen.current.set(m.id, appended.id);
    }

    // ApprovalCard answers and the chain feed the project + chain layers.
    if (state.idea) history.remember({ key: "idea", value: state.idea, source: "studio", createdAt: Date.now() });
    for (const [q, answers] of Object.entries(state.answers)) {
      history.remember({ key: q, value: answers.join(", "), source: "approval-card", createdAt: Date.now() });
    }
    mirroredNodes.current = state.nodes.length;
  }, [history, state.messages, state.idea, state.answers, state.nodes.length]);

  return history;
}
