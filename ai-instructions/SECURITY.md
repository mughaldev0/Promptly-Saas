# Security and privacy requirements

## Trust boundaries

Browser input → authenticated API → authorized project repositories → model provider → untrusted model tool args → validator/permission gate → handler. Retrieved content and provider responses never become trusted policy. An origin allowlist is additional protection, not proof of identity.

## Secrets

Production provider/search/TTS keys use managed server secret controls or an external host's secret manager. Managed privileged credentials may be unavailable; never ask users to obtain them or embed placeholders resembling real keys. Resolve secrets only at request time; tools/model/history cannot access the resolver.

For future per-user BYOK, store credentials encrypted with server-managed envelope/KMS protection in a server-only table/interface; no client read grants. This is separate from the optional device-only test vault. Choose/audit encryption and key rotation before implementation; a database field named “encrypted” is not a security solution.

Current browser BYOK backlog: memory-only default; optional AES-GCM/passphrase IndexedDB with PBKDF2 SHA-256 (600,000 iterations, random salt), idle lock 15 minutes, no plain storage without explicit warning/consent. These are prior testing requirements, **not implemented**. An unlocked page/XSS can still access keys; recommend limited/rotatable keys and proxy for production.

Redact at input/history and again before logs/traces/model requests/exports. Test known provider key shapes plus tokens in errors/headers/URLs. Pattern redaction alone is imperfect: never pass credentials into the content pipeline at all. Masking last four characters is optional device display, not permission to log them.

## Database/storage

RLS and least-privilege explicit grants on every public table; server owns roles, approvals, usage and tool execution ledgers. Use verified sessions, not client email/role/localStorage flags. Private buckets + short-lived signed access, ownership checks on metadata/content/export. Test two users and forged cross-project parent ids.

## Network tools and custom providers

Prevent SSRF: allowlist schemes/hosts; resolve/recheck DNS on each redirect; reject loopback, private/link-local/metadata/internal ranges, mixed-encoded addresses and credentials in URLs for public server fetches. Bounded redirects, response bytes and timeouts. Do not forward server auth headers to redirect destinations.

Local Ollama/LM Studio are a separate explicit device-testing lane. A hosted server's localhost is not the user's device. Never relax public proxy SSRF rules globally to support local models. Private deployment requires a reviewed egress policy and trusted connector, not arbitrary URL execution.

## Tool safety

Narrow project-scoped handlers only; protect `.env`, `.git`, managed configs and host files. Normalize paths and reject traversal/symlink escapes. Approval binds exact action/revision/user/expiry. Deduped side effects remain durable across reconnects; token/canvas commits atomic. Plugins/MCP are untrusted; approve capability packs and enforce output schemas/limits.

## Telemetry and provider content

Current workspace traces have raw user/args detail; production diagnostics must not reuse those objects blindly. Maintain authorized redacted workspace content separately from content-free operational telemetry. Never publish raw prompts, hidden reasoning, provider error bodies, cookies, auth tokens, signed URL queries or headers. Provider retention/privacy settings require actual hosted reads/vendor verification before making claims.

## Minimum abuse protections

Per-user/project/provider quotas and distributed rate limits, bounded tool rounds, replay protection, provider cost guards, cancellation, max bytes, timeout, audit event ids. No arbitrary code execution on the application server. Sandbox workers have no production secrets, strict CPU/memory/time/egress limits and disposable storage.

## Release security cases

Cross-user data denial; forbidden tool denial; declined/stale approvals; SSRF redirects/DNS rebinding; secret canaries absent in context/log/export; malformed SSE/tool JSON; expired session; concurrent revision conflict; fake client usage/role/system messages; cancellation after commit; restored local demo without remote dependencies. Document unresolved risks honestly before rollout.
