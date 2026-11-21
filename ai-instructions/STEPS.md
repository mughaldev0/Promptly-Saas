# Steps — execution checklist

## Documentation handoff (this request)

- [x] Backend/product requirements, data/API design and secure agent/tool plan written.
- [x] Design-token-first prompting and complete system/rules templates written.
- [x] External Next.js preservation plan and existing canvas continuation linked.
- [x] Source-inspected unfinished LLM issues recorded; no runtime implementation claimed.

## Phase 0 — baseline (not implemented by these documents)

- [ ] Fix undeclared LlmError export, LlmSystem array normalization and tool-call name tracking.
- [ ] Audit lossless assistant/tool parts, abort/retry and model-finish event ordering.
- [ ] Run all current tests and token checks; address actual runtime/build diagnostics.
- [ ] Capture all-route desktop/mobile/theme/motion/demo baselines.

## Phase 1 — cloud foundation

- [ ] Inspect schema/auth/staging and approve migrations/backup.
- [ ] Profiles, protected user_roles, owned projects: explicit grants + RLS.
- [ ] Private storage policies and two-user denial tests.
- [ ] Real auth adapter/callback/reset; preserve demo forms/mode; no password migration.
- [ ] Verify actual sign-in → save → reload → readback.

## Phase 2 — persistence

- [ ] Remote adapters for conversation tree/tool pairs/chains/files/tokens/canvas.
- [ ] Server-scoped state, version conflicts, transaction boundaries and v1→v2 migration.
- [ ] Consent-based local-content import; no automatic upload.
- [ ] Verify reload, branch/pins, undo and atomic failure.

## Phase 3 — model server boundary

- [ ] Server secrets and authenticated request authorization/rate limits.
- [ ] Tool-aware streaming transport without breaking text ChatModel.
- [ ] Capability routing, error sanitization, cancellation and quotas.
- [ ] Real model streaming E2E; no secret in context/diagnostics/export.

## Phase 4 — tools

- [ ] Authorized registry/schema generation and per-run engine state.
- [ ] OpenAI + Anthropic tool round trips and labeled JSON fallback.
- [ ] Scoped virtual/canvas commands, durable dedupe, exact-action approvals.
- [ ] Real usage ledger and sanitized Thinking events.
- [ ] Stop, reconnect, forbidden tool, cross-user and conflict tests.

## Phase 5 — design-first agents

- [ ] Required active token/rules/component context before UI prompting.
- [ ] Structured chain/package validator and provenance.
- [ ] Reviewed subordinate RULES.md/SYSTEM.md generation.
- [ ] Real verification handlers; completion cannot be model-forged.
- [ ] Prompt package/agent edit/check/readback E2E.

## Phase 6 — provider settings

- [ ] Versioned provider/custom catalog and safe curl parser (never executes).
- [ ] Optional device test vault/security controls; production proxy remains default cloud lane.
- [ ] Model catalog/cache/capability diagnostics and connection test stages.
- [ ] First-match routing/roles, free-only, fallbacks/breaker, guards and profiles.
- [ ] Accessible token-compliant Settings/window/header chip/wizard and actual model selection flow.

## Phase 7 — external Next.js

- [ ] External environment/framework compatibility approved; current Vite preview retained.
- [ ] Thin route shells and route/deep-link coverage.
- [ ] Same CSS order/font/token/theme/motion/hover/asset behavior.
- [ ] Client-safe auth/IndexedDB/worker/speech and raw import replacements.
- [ ] External build/types and every-route visual/interaction parity approved.

## Phase 8 — rollout

- [ ] Security/load/backups/restore/retention and deletion/export checks.
- [ ] Durable worker/event stream behavior verified on actual host.
- [ ] Staging full flow, limited rollout and rollback ready.

## Separate canvas checklist

- [ ] Finish `next-step/03-current-state.md` Phase 1 gaps.
- [ ] Canvas Phase 2 Layers tree.
- [ ] Canvas Phase 3 color/palettes/gradient Guard.
- [ ] Canvas Phase 4 widgets/Library/drop.
- [ ] Canvas Phase 5 advisor/Health/skills.

## Evidence register

For each completed phase append: date/environment, tests/token/build result, real flow/readback, screenshots/trace artifact ids, unverified surfaces and blocker/owner. No credentials or private chat. This package has not completed any backend/provider/migration phase above.
