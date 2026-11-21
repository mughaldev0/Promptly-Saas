# Verification plan

## Existing gates

```bash
npm test
npm run tokens:check
```

Run after each implemented phase. Token build is generation only after canonical changes, not a workaround to hide checker failures. The current preview harness owns build/type checks; do not manually run its builds/typechecks. In an external Next.js workspace use its supported type/build commands and CI separately.

## Existing tests to retain

`tests/llm/`: SSE, OpenAI, Anthropic, errors, JSON fallback. `tests/context/`: history/branching, budget/trim, pipeline, serializers. `tests/engine/`: schema/routing/scheduling. `tests/trace/`: trace accounting. `tests/design/`: token/library/generation/slop/canvas v2/tools/view/agent checks. `tests/studio/transform.test.ts`: transform math. `tests/tts/export.test.tsx`: real-export state/pipeline. Also discover colocated src tests before changing affected behavior; the repository map lists them.

Do not delete/skip old tests because new architecture is easier to implement without them. A test count in older docs is not proof of today's pass state.

## New tests by phase

- Baseline: normalized LlmSystem blocks; tool names tracked by id; tool-aware assistant/result preservation; no browser model call in demo mode.
- Auth/RLS: A vs B project/message/files/token/canvas/usage read/write; fake owner/role; expired session; signup lifecycle and reset/callback behavior. Test grants and RLS separately.
- Persistence: version conflicts, atomic tool-pair save/trim, branch/pins/reload, migration v1→v2, library builtins, exactly one undo per batch.
- Transport: split SSE/UTF-8/CRLF/comments/multiline/unterminated event; errors before/after tokens; disconnect/cancel; reconnect without executing writes again; terminal state exactly once.
- Loop: both native protocols + JSON fallback; parallel independent reads/order of writes; unknown/forbidden tools; BAD_ARGS; result refs scoped; replay keys isolated across users and projects.
- Providers: capability test updates, model listing/cache/manual ids, CORS diagnostics, first-match routing, free-only blocks unknown pricing, 3 failures/60 s breaker opens 2 minutes, 80% warning/hard budget stop, no retry after partial output.
- Design-first prompts: missing context blocks UI generation; unknown refs fail; active revision stale/conflict; generated rules cannot elevate permissions; token/gradient human-only variants rejected for agents; check_design gate cannot be faked.
- Secrets: deterministic secret canary absent from history/context/logs/errors/trace/export; credentials never appear in tool schemas/results; optional vault wrong-passphrase/lock/wipe.
- SSRF: private/metadata/loopback, redirects and DNS rebinding; allowed public targets; browser-local testing does not weaken proxy policy.

Use mocked provider fetches in unit suites; never spend real provider credits in CI. Separate explicit consented staging E2E checks for real hosted provider calls.

## End-to-end flows

1. Unconfigured: open Studio → complete original mock chain → edit/export → no required backend/model request.
2. Cloud: real sign-in → create project/conversation → save → reload → read back through UI → second user denied.
3. Real agent: task → model tool call → authorized file/token read → validated write → readback → Thinking result/usage → verified summary.
4. Cancellation: Stop mid-stream/tool; committed work retained, incomplete batch absent; retry on current revision.
5. Design task: existing tokens loaded first → precise prompt package → review → scoped atomic edit → token check + UI evidence.
6. Audio: Listen inline spectrum/stop/end reset without popup; separate export progress/cancel/file-ready/play/download, real waveform/duration, WAV label if fallback.
7. Migration: every route, deep link, interaction, viewport, theme, reduced motion and empty/long-content state compared to original.

## Evidence format in STEPS.md

Record command/check, date, environment, outcome, artifact/trace ref, unverified areas and blocker. Never record tokens/credentials/raw private chat. Screenshot baselines are for visual QA only; do not replace behavioral security tests with snapshots. Model-written “tests passed” is not verification evidence.
