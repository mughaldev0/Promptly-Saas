import { it } from "vitest";
import { LocalMockTransport } from "@/lib/agent/agent";
it("debug run abort", async () => {
  const ctrl = new AbortController();
  const events: string[] = [];
  const run = new LocalMockTransport().run({
    messages: [{ role: "user", content: "x" }],
    browsing: true,
    signal: ctrl.signal,
    onEvent: (e) => { events.push(e.type); console.log("event", e.type); },
  });
  run.then(() => console.log("run settled"), (e) => console.log("run rejected", (e as Error).name));
  ctrl.abort();
  console.log("aborted");
  await run;
  console.log("done", events.join(","));
}, 8000);
