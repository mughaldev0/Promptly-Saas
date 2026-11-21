# How to work with tools

## Actual registry and names

Read `src/lib/agent/tools/registry.ts`, `engine/manifest.ts`, `engine/adapters/`, `executor.ts` and handler schemas. The active per-run list, not this reference, determines availability.

| Tools | Purpose | Required guard |
| --- | --- | --- |
| list_files, read_file, search_files | Explore sandbox project | Scoped paths, byte/range bounds; no environment/host files. |
| write_file, edit_file, rename_file, create_directory | Source artifact edits | Read-before-edit, authorized project, conditional version, atomic turn. |
| delete_file | Destruction | Bound approval even if a permissive client preset exists. |
| update_plan, finish | Plan/status | Cannot manufacture verification or success. |
| check_design | Shared design checker | Touched files only/new violations blocked; baseline unchanged. |
| list_token_sets, compare_token_sets | Inspect themes | Same-project library/builtins; descriptions untrusted. |
| create_token_set | Generate a draft | Complete schema + AA check; save does not apply. |
| pick_token_set | Apply selection | Explicit user scope; validate; do not redesign unrelated pages. |
| ask_user_questions | Human choices | Existing question schema; stop/decline respected. |
| web_search, read_page, extract_facts | Optional browsing | Browsing permission, server-held keys, SSRF/sanitization controls. |
| view_design, design_get_tree, design_apply | Private canvas | Currently flag-gated; production server authorization additionally required. |

`search_tools` has metadata in the manifest source but is not guaranteed in `getTools()`. Do not advertise it until a real registered handler exists. Likewise future advisor/gradient/verification tools are **proposals**, not available now.

## Registration recipe

1. Implement a narrowly scoped LangChain `tool()` with a zod schema and plain description.
2. Add metadata: tags, required capabilities, side effect level, idempotency, timeout/cost hints, valid examples.
3. Add to actual registry and native/JSON schema adapters as needed.
4. Bind handler to server-injected identity/project repositories, never model-supplied user ids.
5. Add deterministic schema, authorization, failure, cancellation and isolation tests.
6. Generate catalog from registered/authorized tools. Keep prompt/registry tests aligned.

## Call lifecycle

**Discover → authorize → assemble full args → validate/repair → approve if required → schedule → execute → record actual result → append atomic tool pair → verify.**

Repairs may normalize safe paths, trim/coerce expected types and strip unknown keys. They cannot invent intent, change identity, substitute an unrelated resource or bypass approval. Invalid args return BAD_ARGS with safe hints/examples; no fabricated success.

Read-only independent calls may run in parallel. Dependent reads and all mutations are ordered. Current executor limits are 12 calls/turn, 40/segment, at most 2 question calls/turn; scheduler has its own budgets. Preserve tests and harmonize their scope before making server quotas configurable.

## Tool policy is enforced in code

Production policy intersects authenticated permissions, project permissions, enabled capabilities and human approval. Client “auto” cannot grant deletion, token-theme changes, network credentials, deployment, shell or SQL rights. Approval binds canonical action hash, resource revision, approving user and expiry; any changed args/revision require a new approval.

Per-run replay keys include tenant/project/run/toolCallId. Result caches additionally include relevant file/token/canvas revisions and must invalidate after mutations. Module-scoped demo maps/counters must become injected isolated state on the server.

## Current tools do not edit the host application

File tools operate on the virtual FS. Generated `src/App.tsx` in that FS is an artifact, not the running `/dev-server/src/App.tsx`. Design tools update the authorized canvas session. Do not claim code was deployed or browser-tested merely because these handlers returned ok.

## Future verification tool pack (not implemented)

Propose narrow `validate_prompt_chain`, `validate_token_set`, `run_project_checks`, `capture_project_preview` and `verify_artifact` tools only after implementing handlers. Builds/screenshots require an isolated unprivileged worker with allowlisted commands, resource limits and no deployment/network secrets. No arbitrary `exec`, `sql` or browser cookie tool exposed to models.

## Failure examples

- UNKNOWN_TOOL: reload authorized catalog; do not guess aliases.
- READONLY/FORBIDDEN: explain missing permission; do not route through a different tool to bypass it.
- CONFLICT: re-read affected resource and rebase the requested atomic batch.
- TOKEN_UNKNOWN/DESIGN_VIOLATIONS: inspect tokens, fix refs and recheck; never expand baseline.
- LOOP_DETECTED/BUDGET_REACHED: summarize committed progress and stop.
- CANCELLED: completed commits retained; unfinished batch absent; retry needs current revisions.
