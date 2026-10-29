# Context & history engine

- [x] Core types + zod schemas, ids, config, events bus (src/lib/context/)
- [x] Tokens: counter interface + estimate heuristic
- [x] Stores: memory + local (versioned, migrations, BroadcastChannel), getStore
- [x] History tree: append/edit/branch/fork/pin/rollback/getPath, immutable + versioned
- [x] Strategies: sliding-window, summarize (cached rolling summary), hybrid; tool-pair atomicity; pinned survive
- [x] Layers: system (template+version), project, chain, memory (remember/forget/recall), retrieval stub
- [x] Builder: budget plan, buildContext, explain
- [x] Serializers: langchain, openai, anthropic
- [x] Pipeline: validate/redact/inject-guard/budget/retry/timeout/stream/persist/telemetry, idempotency, concurrency, abort
- [x] Model: ChatModel interface, mock, langchain adapter, registry
- [x] Compat: keep engine.ts API working for executor.ts
- [x] React: use-conversation hook; Studio records chat into history (no visual change)
- [x] Dev inspector (Ctrl+Shift+K, dev-only) in workspace panel
- [x] Tests in tests/context/ + vitest include; docs/CONTEXT.md
