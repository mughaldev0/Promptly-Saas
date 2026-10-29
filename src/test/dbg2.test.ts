import { expect, it } from "vitest";
import { LocalMockTransport } from "@/lib/agent/agent";
import type { AgentEvent } from "@/lib/agent/events";
it("stops cleanly on abort", async () => {
  const ctrl = new AbortController();
  const events: AgentEvent[] = [];
  const run = new LocalMockTransport().run({
    messages: [{ role: "user", content: "anything" }],
    browsing: true,
    signal: ctrl.signal,
    onEvent: (e) => events.push(e),
  });
  ctrl.abort();
  await run;
  expect(events.some((e) => e.type === "final")).toBe(false);
});
