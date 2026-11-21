# Product requirements — backend-enabled Promptly

## Problem and desired outcome

Promptly turns an idea into precise linked prompts, variations and agent-ready implementation instructions. Users can browse prompt ideas, compare AI stacks, manage design tokens and use Studio to refine a project. The backend should make work durable and enable real, evidence-based AI execution **without redesigning the app or removing the offline demo**.

## Users and journeys

- Founder: describe an idea → choose role/context/task → obtain a structured chain → save, revise and export it.
- Designer: select an existing token set → generate constrained prompts → inspect token references/contrast → preview changes before applying.
- Builder: supply a project brief → agent reads authorized project context → calls scoped tools → verifies changes → returns evidence and files.
- Returning user: sign in → reopen conversation/project and versions → continue from saved state.
- Unconfigured visitor: use current mock Studio and local libraries without login, provider keys or required network requests.

## Release scope

### R0 — baseline and preservation

Repair unfinished LLM-core defects, capture route/visual/interaction baselines, secure boundaries, keep demo mode default. No framework or theme replacement.

### R1 — cloud persistence and real AI

1. Real accounts with confirmed email policy, existing login/signup/reset pages retained; no anonymous signup or auto-confirm unless explicitly approved.
2. Owned projects with conversation branches, messages/tool pairs, prompt chains, token-set versions, virtual files and canvas snapshots.
3. Server-owned provider credentials; real streaming model requests through an authenticated, rate-limited transport.
4. Real tool round trips using the existing manifest/router/schema/scheduler/command architecture.
5. Version-checked writes, server-recorded usage, recoverable cancellation and authorized trace viewing.
6. Design-context-first prompt packages and honest final status with checks and limitations.

### R2 — controlled provider settings

Provider/custom catalog, models/cache/capability tests, profiles, first-match routing, free-only mode, cost/token guards, visible fallbacks. Direct browser BYOK stays an explicit optional testing mode; no secret persistence by default. Do not promise free availability or current model ids without provider metadata.

### R3 — external Next.js parity migration

Move framework shells only after R1 verification. All current paths, assets, typography, token cascade, motion, theme behavior and responsive states must match the captured baseline. Existing canvas backlog stays a separate extension, not a justification for redesign.

## Functional requirements

| ID | Requirement | Observable acceptance |
| --- | --- | --- |
| F01 | Demo is independent | No provider configured: existing mock flows work with no required model/cloud calls. |
| F02 | Authorized persistence | User A cannot read/write user B's project through API, database or storage. |
| F03 | Prompt chains | Role, context, task, inputs, boundaries, negatives, output and handoff persist as structured nodes. |
| F04 | Agent execution | Model-generated tool calls invoke registered tools only; every call has a matching result. |
| F05 | Evidence | File/source claims cite tool results; completion requires validation evidence. |
| F06 | Design context | Active token revision and rules are loaded before UI prompt authoring or UI mutations. |
| F07 | Token safety | Agent uses token refs only; unknown refs/erroring sets block writes; no baseline expansion. |
| F08 | Cancellation | Stop aborts streams/tools; completed edits survive; incomplete atomic batch is not committed. |
| F09 | Usage | Reported provider counts distinguished from estimates; cost unknown is not zero/free. |
| F10 | Privacy | Keys absent from prompts, exports, logs, diagnostics and tool-visible files. |
| F11 | Compatibility | Existing listening/export pipeline and standalone Studio/canvas layouts stay intact. |
| F12 | Migration | Every route and tested viewport meets approved visual and interaction parity. |

## Non-functional requirements

- Runtime schemas at every external boundary; bounded tool rounds, byte limits, timeouts and retries.
- Existing pointer-event canvas interactions, springs, blur-reveal and reduced-motion semantics retained.
- RLS, explicit grants, private storage, verified sessions, immutable server usage and isolated run state.
- Migrations are versioned/reversible where feasible; preserve history/tool-pair atomicity and document v1→v2 migration.
- Sustainable streaming host; asynchronous resumable jobs when function duration is insufficient.
- Use existing dependencies first. New framework/server adapters require phase-specific review, not an unbounded install.

## Not in the first backend release

Billing, live multi-user canvas editing, public marketplace, unrestricted code execution, automated publishing, arbitrary shell/SQL tools, hidden chain-of-thought inspection and completing all canvas features. The agent can generate source artifacts; running generated code requires a separately secured sandbox.

## Product success and measurement

Measure completed/failed/cancelled runs, time to first token, tool failure classes, save/readback success and adoption of saved projects. Collect content-free metrics by default. Numeric performance/SLA/budget targets are rollout configuration to approve after real load tests, not invented promises.

“No hallucinations” is not a guarantee any model can provide. Reduce risk through retrieval, typed tools, server permissions, verification gates and explicit uncertainty; never market absolute correctness.
