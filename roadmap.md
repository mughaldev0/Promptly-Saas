# Context & history engine

- [ ] Core types + zod schemas, ids, config, events bus (src/lib/context/)
- [ ] Tokens: counter interface + estimate heuristic
- [ ] Stores: memory + local (versioned, migrations, BroadcastChannel), getStore
- [ ] History tree: append/edit/branch/fork/pin/rollback/getPath, immutable + versioned
- [ ] Strategies: sliding-window, summarize (cached rolling summary), hybrid; tool-pair atomicity; pinned survive
- [ ] Layers: system (template+version), project, chain, memory (remember/forget/recall), retrieval stub
- [ ] Builder: budget plan, buildContext, explain
- [ ] Serializers: langchain, openai, anthropic
- [ ] Pipeline: validate/redact/inject-guard/budget/retry/timeout/stream/persist/telemetry, idempotency, concurrency, abort
- [ ] Model: ChatModel interface, mock, langchain adapter, registry
- [ ] Compat: keep engine.ts API working for executor.ts
- [ ] React: use-conversation hook; Studio records chat into history (no visual change)
- [ ] Dev inspector (Ctrl+Shift+K, dev-only) in workspace panel
- [ ] Tests in tests/context/ + vitest include; docs/CONTEXT.md
