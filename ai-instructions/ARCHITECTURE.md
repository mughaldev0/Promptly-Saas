# Architecture — extend existing seams

## Current flow

```text
React Studio → studio reducer / hooks → context history / layers / budgets
                  ├─ MockChatModel (registry default)
                  ├─ LocalMockTransport (demo browsing)
                  └─ virtual FS + manifest/router/validator/scheduler/executor
                        ├─ token library + check_design
                        ├─ shared canvas-session → canvas-doc atomic commands
                        └─ trace store → Thinking UI
```

## Proposed production flow

```text
unchanged client UI
  → authenticated same-origin AgentTransport adapter
  → request schema + verified identity + project capability policy
  → per-run context builder + server-owned instructions + active token revision
  → model adapter (LangChain-compatible or existing LLM protocol adapter)
  → validated model tool call
  → existing engine with injected project-scoped repositories
  → atomic database/file/canvas commit
  → tool result appended to conversation as an atomic pair
  → model next round → streamed final + usage + verification summary
```

One orchestrator owns the loop; LangChain is a model/tool interoperability layer, not a second executor. Preserve internal/OpenAI/Anthropic/LangChain/MCP protocol adapters. Do not wrap the scheduler in a second independent retry/mutation loop.

## State ownership

| Layer | Owner | Production extension |
| --- | --- | --- |
| Composer, panels, animation | Existing React components | Remain client-side; unchanged visual DOM. |
| Conversation tree/trim/pins | Context core | Inject remote store; retain local adapter for demo. |
| Provider credentials | Server secret store | Resolve at HTTP call boundary only. |
| Manifests | Code registry | Generate authorized per-run schema catalog. |
| Tool dedupe/counters/cache | Current engine | Scope by tenant/project/run and version; never shared global state. |
| Project files | Current virtual FS interfaces | Durable text/blob adapter; no access to host filesystem. |
| Token library | Pure library + local store | Authorized versioned remote adapter; keep builtins read-only. |
| Canvas document | canvas-doc/session | Validate and commit same commands; persist versioned snapshots. |
| Usage/rate limits | Server ledger | Append-only; browser cannot set authoritative totals. |
| Thinking view | Existing read-only trace consumer | Sanitize event adapter; no direct execution permissions. |

## Required boundaries

- Client sends intent/ids/revisions, not authoritative system text, membership, price, role or tool catalog.
- Server rebuilds context and authorized tools from persisted project state. Any direct/proxy client payload is untrusted.
- Repository interfaces remain DOM-free. `window`, IndexedDB, speech and canvas pointer code stay outside server imports.
- Client bundle must not transitively import credential resolvers, privileged DB adapters or model execution secrets.
- Feature flags select Demo/Proxy explicitly. No configured provider means local demo; a configured provider failure is shown, not silently replaced with mock success.
- Collaboration is later: a cloud snapshot adapter does not make local session state multi-user realtime.

## Compatibility warning

`AgentEvent`, `ExecutorEvent`, `ModelChunk` and `LlmEvent` are distinct types. Translate at one boundary with tests, rather than casting one to another. `ChatModel` is text-oriented today. Retain that public interface while introducing an additive tool-aware transport/event bridge; do not silently discard native tool parts.
