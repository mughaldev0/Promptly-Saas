import { it } from "vitest";
import { createMockProvider } from "@/lib/agent/providers/mock";
import { browsingTools } from "@/lib/agent/tools";
it("debug abort", async () => {
  const ctrl = new AbortController();
  const p = createMockProvider().search("x", { maxResults: 2, signal: ctrl.signal });
  ctrl.abort();
  try { await p; console.log("provider resolved?!"); } catch (e) { console.log("provider rejected:", (e as Error).name); }
  const c2 = new AbortController();
  const t = browsingTools[0].invoke({ query: "x" }, { signal: c2.signal } as never);
  c2.abort();
  try { await t; console.log("tool resolved?!"); } catch (e) { console.log("tool rejected:", (e as Error).name); }
}, 8000);
