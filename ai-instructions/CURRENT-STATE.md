# Current state and evidence

Snapshot: 2026-11-21. Source inspection, not proof of hosted backend configuration.

## Implemented surfaces

- React 18 + Vite 5 + TypeScript + Tailwind 3 + shadcn/Radix + Framer Motion; route table in `src/App.tsx`.
- Prompt creation, chain/variation demos, Ideas and AI stacks are client-side. Preserve original content and public pages.
- Studio uses `src/lib/studio-reducer.ts`, chat/workspace components, cancellation/queues and local context/history.
- `ChatModel` supports `invoke` and text/usage/done streaming. Registry defaults to `MockChatModel`; no configured production provider selection exists.
- LangChain tools, manifests, schema repair, scheduler, executor, virtual filesystem, traces and usage already exist.
- `AgentTransport` exposes `run`; `LocalMockTransport` runs demo browsing. **HttpSseTransport is a throwing stub**, not a deployed endpoint.
- Token Library has local persistence, import/export, contrast validation, generation and an apply pipeline. The apply pipeline writes **virtual project** files, not the host repository.
- Private builder shares an in-memory canvas session between editor and tools; schemaVersion 2 and v1 migration exist. Transforms are partial; see `next-step/03-current-state.md` for remaining Phase 1 gaps and Phase 2–5 specs.
- Listen is inline browser speech; audio export is a separate real synthesis/encoding pipeline. The HTTP TTS provider is unconfigured; local neural voice supports English; WAV fallback is supported.

## Important unfinished work

The previous provider request produced `src/lib/llm/` and five `tests/llm/` files, but Phase 1 was not accepted. Inspected defects still present:

1. `protocols/openai.ts` exports `LlmError` without importing/declaring it.
2. `chat-model-adapter.ts` builds a spread from `LlmSystem` (`string | LlmSystemBlock[]`) without narrowing it to an array. Normalize both sources with `systemToBlocks` and explicitly type the result.
3. `client.ts` reads `ev.name` on `tool_call_end`; this event has no name. Track names by id from `tool_call_start`.

These are source-observed issues, not an exhaustive compiler audit. Recover baseline first. Do not infer current build health from the older green canvas handoff. No framework migration or runtime repair is included in this documentation change.

Further audit items before server reuse:

- Current executor counters/replay map and scheduler caches are module-scoped. Isolate by user/project/turn in server execution to prevent cross-tenant leakage.
- `ChatModel` does not carry native tool call chunks, and the partial adapter does not preserve all assistant tool-call metadata. Real agent round trips need a lossless tool-aware event boundary; a text adapter alone is insufficient.
- `design_get_tree` currently returns summary/tokens, not a complete structured scene; `design_apply` has a broad operation schema. Tighten at the production boundary without rewriting atomic commands.
- Browser demo authentication stores passwords locally in plaintext. It is **not production authentication**; never upload/import these passwords into real auth.
- Traces contain userMessage and args today. That is not a safe shape for content-free production telemetry. Separate authorized workspace detail from sanitized diagnostics.
- Local builder visibility flags are convenience gates, **not authorization**.
- Existing global CSS includes a remote font import; a future migration must use a supported head/font loader with identical family/weights/metrics, not substitute a new font.

## Not implemented/deployed

Backend tables, verified auth, durable agent jobs, production proxy, provider catalog/settings, key vault, connection wizard, role routing, cloud sync, external Next.js runtime, complete canvas Phases 1–5 and production sandbox execution are proposed work. Backend hosting may exist, but schema/auth/provider settings were not inspected in this task.

## Prior provider backlog to preserve

Phase 1 core repair → provider/custom catalog → optional test-only vault → model catalog → diagnostics → routing/fallbacks/profiles → transport/real loop → Settings UI → full tests and docs. New plan prioritizes secure server/proxy for production rather than treating browser BYOK as production-ready. Do not erase the previous acceptance requirements.
