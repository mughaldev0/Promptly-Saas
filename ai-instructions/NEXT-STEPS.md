# Next steps — phase order and deliverables

Do not implement every phase in one unverified rewrite. Each phase needs tests/token checks and relevant browser/host evidence before proceeding. `STEPS.md` is the checklist, this file explains execution.

## Phase 0 — recover baseline and inventory

Fix the three source-observed LLM defects and any actual diagnostics failures; retain behavior. Audit lossless tool parts, cancellation/retry/stream ordering and global state. Run complete tests/token checks. Capture routes/design/motion/demo baselines. Deliver a truthful verified baseline, not old test counts.

## Phase 1 — secure cloud foundation

Inspect hosted schema/auth settings, choose staging, add profiles/protected roles/owner-only projects, explicit grants/RLS and private storage. Implement real AuthContext adapter while preserving demo adapter and existing forms. No auto-import of local passwords/content. Deliver two-user authorization tests and real sign-in/save/readback.

## Phase 2 — versioned persistence adapters

Conversation tree/tool pairs, chain nodes, token sets/versions, scoped virtual files and canvas v2 snapshots. Extend existing repository interfaces and commit engine; isolated project state, atomic version checks/conflicts. Deliver reload/recovery/conflict tests and local offline compatibility.

## Phase 3 — server model/proxy boundary

Repair/reuse protocol adapters or compatible LangChain model adapter; choose one orchestrator boundary. Implement authenticated intent API, server secrets, model capabilities, streaming adapter, budgets/quotas and sanitized errors. No real tool writes yet. Deliver real streaming + Stop + secret-canary tests; keep demo default.

## Phase 4 — real tool loop and approvals

Generate authorized manifest schemas; full assistant tool parts/results; existing validator/scheduler/executor with per-run scoped state; durable replay/approvals, actual results, sanitized traces, usage ledger. Deliver native OpenAI/Anthropic round trips and explicit JSON fallback, safe cancellation and cross-tenant isolation.

## Phase 5 — design-first prompt packages

Load validated active tokens/rules/components before UI prompts; schema-validated chains, deterministic token/path checks, generated subordinate RULES.md/SYSTEM.md, review/apply gates and real verification tools. Deliver a prompt package that another agent can execute without guessing and cannot use to elevate permissions.

## Phase 6 — provider/settings backlog

Complete prior catalog/custom URL, optional testing vault, model catalog, connection diagnostics, roles/rules/fallbacks/free-only/cost guards/profiles and Settings UI. Preserve original PromptBox and use real existing sidebar parts or extract shared ones where absent; do not assume SidebarShell/SidebarRow already exist. Proxy is production path, browser BYOK optional testing. Deliver actual selected-model tool flow and visible routing decisions.

## Phase 7 — external Next.js parity

Clean external checkout, baseline-first App Router shells, same CSS/token/font/motion/assets, client-only boundaries and route/deep-link adapters. Move one route at a time. Do not change the live preview runtime. Deliver all-route parity, external-host build/types and authenticated full flow before traffic switch.

## Phase 8 — hardening and release

Rate/security/load/cancellation tests, backup/restore, worker limits, retention/export/deletion semantics and monitored rollout. Do not claim production ready if actual hosted settings or external parity remain unverified.

## Canvas track — preserved separately

After baseline recovery, finish the **remaining** canvas Phase 1 interaction gaps before `next-step/phase-2-layers-tree.md` → phase 3 color/gradient → phase 4 Library/widgets → phase 5 advisor/skills. Keep private access gates, same-tab page, fixed toolbar, pointer events, schema v2, token refs and one-batch undo. Update both canvas spec copies with code. Backend work is not a reason to rewrite canvas architecture or skip these acceptance gates.

## Stop conditions

Missing credentials/approval, unsupported host runtime, failed tests/design gate, inability to authenticate/read back a real flow, unverified authorization, unsafe secret boundary, incomplete tool protocol or meaningful visual drift. Record exactly what is missing and its owner; no unchecked feature quietly considered done.
