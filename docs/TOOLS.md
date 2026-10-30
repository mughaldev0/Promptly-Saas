# Agent tools

The agent's tools live in `src/lib/agent/tools/` (built-ins) and are described
to the model by manifests in `src/lib/agent/engine/manifest.ts`. The engine
(`src/lib/agent/engine/`) routes, validates, schedules and shapes every call.

## Anatomy of a tool

Each tool is a LangChain `tool()` with a zod schema, plus a manifest entry:

```ts
// src/lib/agent/tools/my-tool.ts
import { tool } from "@langchain/core/tools";
import { z } from "zod";

export const wordCountTool = tool(
  async ({ text }) => JSON.stringify({ ok: true, words: text.split(/\s+/).length }),
  {
    name: "word_count",
    description: "Count the words in a text. Returns { ok:true, words }.",
    schema: z.object({ text: z.string().min(1).describe("The text to count.") }),
  },
);
```

```ts
// src/lib/agent/engine/manifest.ts — META table
word_count: {
  tags: ["text", "count"],
  sideEffects: "read",        // none | read | write | destructive
  costHint: "low",            // low | med | high
  idempotent: true,
  cacheTtlMs: 60_000,
  examples: [{ input: { text: "hello world" }, output: { ok: true, words: 2 } }],
},
```

The manifest drives routing (tags + keyword match), validation (schema +
`examples[0].input` is sent back when arguments are invalid), scheduling
(sideEffects decide parallel vs sequential; idempotent + cacheTtlMs enable
caching) and budgets.

## Adding tools

1. Built-in: create the tool in `src/lib/agent/tools/`, add it to
   `fileTools`/the registry, add its `META` entry. Done — it is routable.
2. Plugin: call `registerTool(manifest, handler)` or
   `registerToolPack(name, tools[])` from `src/lib/agent/engine/plugins.ts`.
3. External MCP: `fromMcpTools(toolsList, invoke)` registers foreign tools
   with `sideEffects: "write"` by default.

## Guarantees

- Arguments are repaired before rejection (type coercion, path
  normalization, unknown keys stripped, defaults filled). Unrepairable calls
  return `{ ok:false, code:"BAD_ARGS", fieldErrors, example }` — never thrown.
- Identical calls in one turn are deduped; idempotent reads are cached per
  TTL; A-B-A-B loops and repeated failures stop the turn with LOOP_DETECTED.
- Budgets (max steps, max calls per tool, max total tokens) return a clear
  BUDGET_REACHED tool result.
- Large results are summarized for the model and stored in the result store
  (`resultRef`) for the Thinking tab.
