# API contracts — proposed, version 1

No endpoints below are currently deployed. Keep wire formats versioned and translate them to existing internal events. Examples contain no credentials and ids are illustrative, not existing records.

## Common rules

- Same-origin authenticated endpoints for production; verify hosted session server-side. Cookie clients need CSRF protection/origin checks on mutations; bearer clients need scoped token verification. CORS is not authentication.
- Validate every request and enforce resource ownership before reads or writes.
- Server derives user_id, authorization, provider configuration, system instructions and tool registry.
- Mutations carry Idempotency-Key and/or expectedVersion; preserve request hashes so reuse with different content fails.
- Proposed initial limits: 256 KiB JSON run body and 64 KiB sanitized text input, configurable and tested. Separate attachments/imports have their own limits; existing token import stays 500 KB/file, max 40 files.
- Error envelope: `{ "ok": false, "error": { "code": "CONFLICT", "message": "Document changed", "retryable": false }, "requestId": "request-id" }`. No raw provider body, headers, queries or secret-bearing URLs.

## Resource endpoints

| Method/path | Purpose | Contract |
| --- | --- | --- |
| GET/POST /api/projects | List owned/create project | Server derives owner; schema + name limits. |
| GET/PATCH /api/projects/:id | Read/update settings | expectedVersion; 409 if stale. |
| GET/POST /api/projects/:id/conversations | List/create | Existing conversation tree shape. |
| GET /api/conversations/:id | Read authorized branch/history | Cursor/limit; atomic tool pairs. |
| POST /api/projects/:id/token-sets | Validated new/duplicate set | Full schema, AA report, expected library version. |
| POST /api/projects/:id/token-sets/:setId/apply | Apply approved set | expectedVersion; validate → transaction → client CSS update. |
| GET /api/projects/:id/files | List/read scoped virtual files | Normalized allowlisted paths; never host files. |
| POST /api/projects/:id/canvas/commands | One atomic batch | ifRevision, label, validated ops; migrated v2 document. |
| POST /api/agent | Start/attach streaming run | Intent contract below. |
| GET /api/agent/runs/:id | Inspect run/verification | Authorized state + sanitized summary. |
| GET /api/agent/runs/:id/events?after=N | Resume safe event stream | Durable sequence; never replay mutations. |
| POST /api/agent/runs/:id/cancel | Cancel | Idempotent cancellation state. |
| POST /api/agent/runs/:id/approvals/:approvalId | Human decision | approval bound to user, action hash, resource revision and expiry. |
| GET /api/models | Authorized model metadata | Server catalog, timestamp/capabilities, no keys. |
| POST /api/providers/:id/test | Staged connection check | Admin/owner permission, budgets, sanitized results. |
| GET /api/usage | Own usage aggregates | Server ledger, reported vs estimated. |
| POST /api/tts | Actual audio bytes | Auth/rate limits; explicit format/MIME; not speechSynthesis capture. |

Deletion/archive endpoints need confirmation, retention and ownership semantics before implementation; no blanket destructive route implied.

## Start agent request

```json
{
  "schemaVersion": 1,
  "projectId": "project-id",
  "conversationId": "conversation-id",
  "input": { "text": "Generate an implementation prompt for the existing pricing page", "attachmentIds": [] },
  "mode": "prompt-chain",
  "browsing": false,
  "profileId": "profile-id",
  "expectedConversationVersion": 4,
  "designContext": { "tokenSetId": "current", "expectedTokenVersion": 2, "sceneId": null }
}
```

Server validates referenced ids and reloads tokens/rules. `designContext` is an expected pointer, not authority. Do not accept client role/system/tool messages in this production intent endpoint. A legacy normalized `LlmRequest` proxy can be supported for testing only with strict server overrides and no privileged client-supplied tools/system policy.

## Streaming protocol

Use fetch + ReadableStream for authenticated POST SSE. Native EventSource does not support this POST contract. Headers: `Content-Type: text/event-stream`, `Cache-Control: no-cache, no-transform`; allow only configured origins for cross-origin clients. Abort disconnect signals into active provider/tool work, unless an explicitly durable background run was requested.

```text
id: 12
 event: agent_event
 data: {"schemaVersion":1,"runId":"run-id","seq":12,"type":"text_delta","text":"Prepared the prompt."}

```

The leading spaces above are illustrative indentation only; actual wire fields start at column zero. Each event is terminated by a blank line. Parser must tolerate split UTF-8/chunks, CRLF, multiline data, comments and final unterminated events.

| Event type | Payload / rule |
| --- | --- |
| run_started | runId, selected model metadata, safe policy/context versions. |
| routing_decision | candidate/from/to + sanitized reason; no silent fallback. |
| text_delta | user-visible assistant text, not tool argument fragments. |
| tool_call_start | call id/name; collected args still untrusted. |
| tool_call_args_delta | protocol-internal; do not expose secrets or execute fragments. |
| tool_start/progress | authorized safe action label; schema-validated args only. |
| tool_result/error | matching call id, ok/code, compact redacted result/ref. |
| awaiting_user | approval/question id; no live secret material. |
| usage | input/output/cached tokens + source reported/estimate. |
| verification | checks actually run, success/fail/unverified, artifact refs. |
| run_completed/cancelled/failed | terminal state; exactly one per run. |

Map old `final` browsing events to this protocol in an adapter, not a breaking replacement. `LlmEvent.finish` is **end of a model response**, not end of an agent run: tool calls can follow it in the current parser. Buffer until tool assembly is complete; execute, append results and continue until explicit run completion.

## Tool result envelope

```json
{ "toolCallId": "call-id", "name": "read_file", "ok": true, "data": { "path": "src/App.tsx", "revision": 3 }, "resultRef": "authorized-result-id" }
```

Internal executor still expects compact JSON strings; translate envelope fields losslessly. Failure includes code/message/hint. Large results live behind authorized refs, never public URLs. Approval and result refs are not transferable capabilities on their own.

## Retry/cancellation semantics

Before any output or side effect: bounded retry for retryable errors. After text/tool fragments or a commit: no invisible restart. Cancel stops work, records completed commit refs, discards incomplete batch and gives a resumable state. Reconnecting only replays persisted events, never already-executed tool writes. Return 401/403 for auth/access, 409 stale version, 413 oversized input, 429 quota with Retry-After, 502/503 upstream failure with sanitized hints.
