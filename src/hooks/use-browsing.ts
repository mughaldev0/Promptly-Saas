import { useCallback, useEffect, useRef, useState } from "react";
import type { AgentEvent } from "@/lib/agent/events";

export type BrowsingStatus = "idle" | "searching" | "reading" | "answering";

const STORAGE_KEY = "promptly:browsing";

/**
 * Single source of truth for the Browsing chip, globe spin and trace state.
 * `enabled` persists in localStorage; `status` reflects live agent events.
 */
export function useBrowsing() {
  const [enabled, setEnabled] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [status, setStatus] = useState<BrowsingStatus>("idle");

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, enabled ? "1" : "0");
    } catch {
      /* storage unavailable */
    }
  }, [enabled]);

  const toggle = useCallback(() => setEnabled((e) => !e), []);

  const handleEvent = useCallback((event: AgentEvent) => {
    switch (event.type) {
      case "tool_start":
        setStatus(event.tool === "web_search" ? "searching" : "reading");
        break;
      case "tool_result":
        setStatus(event.tool === "web_search" ? "reading" : "answering");
        break;
      case "tool_error":
      case "final":
        setStatus("idle");
        break;
    }
  }, []);

  const resetStatus = useCallback(() => setStatus("idle"), []);

  return { enabled, toggle, status, handleEvent, resetStatus };
}

export type Browsing = ReturnType<typeof useBrowsing>;
