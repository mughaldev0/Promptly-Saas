/**
 * React binding for the context engine. Tear-free reads via
 * useSyncExternalStore against the shared ConversationHistory.
 */

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  getConversation,
  getTokenCounter,
  makeBudgetPlan,
  runRequest,
  textOf,
  type ConversationHistory,
  type Message,
  type RequestResult,
  type Usage,
} from "@/lib/context";

export type ConversationStatus = "idle" | "building_context" | "streaming" | "error";

export interface UseConversation {
  messages: Message[];
  status: ConversationStatus;
  usage: { usedTokens: number; budgetTokens: number; last: Usage | null };
  history: ConversationHistory | null;
  send: (text: string, opts?: { source?: "typed" | "voice"; idempotencyKey?: string }) => Promise<RequestResult>;
  stop: () => void;
  regenerate: (messageId: string) => Promise<RequestResult | null>;
  editAndResubmit: (messageId: string, newText: string) => Promise<RequestResult | null>;
  pin: (messageId: string) => void;
  branch: (messageId: string) => void;
  clear: () => void;
}

const EMPTY: Message[] = [];

/** Binds a conversation id to the engine: history, sending, streaming, branching. */
export function useConversation(conversationId: string): UseConversation {
  const [history, setHistory] = useState<ConversationHistory | null>(null);
  const [status, setStatus] = useState<ConversationStatus>("idle");
  const [lastUsage, setLastUsage] = useState<Usage | null>(null);
  const cancelRef = useRef<(() => void) | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    void getConversation(conversationId).then((h) => {
      if (!alive) return;
      setHistory(h);
      // Re-render on any history mutation (covered by useSyncExternalStore below,
      // but history instance identity changes on cross-tab reload).
      setTick((t) => t + 1);
    });
    return () => {
      alive = false;
    };
  }, [conversationId]);

  const subscribe = useCallback(
    (onChange: () => void) => history?.subscribe(onChange) ?? (() => undefined),
    [history],
  );
  void tick;
  const messages = useSyncExternalStore(
    subscribe,
    () => history?.getPath() ?? EMPTY,
    () => EMPTY,
  );

  const run = useCallback(
    async (input: Parameters<typeof runRequest>[0]): Promise<RequestResult> => {
      setStatus("building_context");
      const request = runRequest(input);
      cancelRef.current = request.cancel;
      // Consume the event stream to drive status and usage.
      void (async () => {
        for await (const event of request.events) {
          if (event.type === "status") setStatus(event.status === "streaming" ? "streaming" : "building_context");
          else if (event.type === "usage") setLastUsage(event.usage);
          else if (event.type === "error") setStatus("error");
          else if (event.type === "done") setStatus((s) => (s === "error" ? s : "idle"));
        }
      })();
      const result = await request.result;
      cancelRef.current = null;
      setStatus((s) => (s === "error" ? s : "idle"));
      return result;
    },
    [],
  );

  const send = useCallback<UseConversation["send"]>(
    (text, opts) => {
      if (!history) return Promise.resolve({ messageId: null, text: "", usage: null, cancelled: false, error: "not ready" });
      return run({
        conversationId,
        userInput: text,
        history,
        options: {
          onBusy: "replace",
          ...(opts?.source ? { source: opts.source } : {}),
          ...(opts?.idempotencyKey ? { idempotencyKey: opts.idempotencyKey } : {}),
        },
      });
    },
    [conversationId, history, run],
  );

  const stop = useCallback(() => cancelRef.current?.(), []);

  const regenerate = useCallback<UseConversation["regenerate"]>(
    async (messageId) => {
      if (!history) return null;
      const path = history.getPath();
      const target = path.find((m) => m.id === messageId);
      if (!target) return null;
      // Roll back to the user turn before this assistant message and resend it.
      const index = path.indexOf(target);
      const userTurn = [...path.slice(0, index)].reverse().find((m) => m.role === "user");
      if (!userTurn) return null;
      history.rollback(userTurn.id);
      return send(textOf(userTurn));
    },
    [history, send],
  );

  const editAndResubmit = useCallback<UseConversation["editAndResubmit"]>(
    async (messageId, newText) => {
      if (!history) return null;
      const forked = history.edit(messageId, newText);
      if (!forked) return null;
      return send(newText);
    },
    [history, send],
  );

  const pin = useCallback(
    (messageId: string) => {
      const message = history?.get(messageId);
      if (!message || !history) return;
      if (message.pinned) history.unpin(messageId);
      else history.pin(messageId);
    },
    [history],
  );

  const branch = useCallback((messageId: string) => history?.branch(messageId), [history]);

  const clear = useCallback(() => {
    if (!history) return;
    const path = history.getPath();
    for (let i = path.length - 1; i >= 0; i--) history.delete(path[i].id);
    history.summary = null;
    history.summarySignature = null;
  }, [history]);

  const plan = makeBudgetPlan();
  const usedTokens = history ? getTokenCounter().countMessages(messages) : 0;

  return {
    messages,
    status,
    usage: { usedTokens, budgetTokens: plan.available, last: lastUsage },
    history,
    send,
    stop,
    regenerate,
    editAndResubmit,
    pin,
    branch,
    clear,
  };
}
