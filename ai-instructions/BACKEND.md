# Backend — setup, persistence and authorization

This is a **proposed** managed Postgres/Auth/Storage backend plan for Lovable Cloud. The same database/RLS concepts and existing `@supabase/supabase-js` interfaces can be adapted in an independently owned external environment. No schema or hosted settings were inspected or changed for this document.

## Choose deployment lane

- **Current preview:** React/Vite calls hosted functions through an injected transport; no persistent Node server in this sandbox. Use managed platform secrets and controls; do not edit auto-generated connection files/settings.
- **External Next.js:** authenticated Route Handlers or a hosted agent service call the database and model providers. This needs compatible external hosting and separately configured environment/secret management. Do not require inaccessible managed service credentials; server calls can forward the verified user's token for RLS-scoped operations.

## Setup sequence

1. Confirm which environment is staging vs production and inspect existing schema/configuration before applying any SQL.
2. Export a backup of existing user-owned data; create numbered migrations for application tables in `public`.
3. Implement profiles and server-owned authorization first. Keep auth provider tables managed.
4. Configure email confirmation/reset flows and Google/Lovable sign-in where supported; actually enable providers before showing working actions. Provider setup is a separate implementation task, not completed here.
5. Add project-scoped repositories and private buckets, then test grants **and** RLS with two independent identities.
6. Set model/search/TTS secrets through managed secret controls, not environment files committed to Git.
7. Deploy authenticated streaming transport; verify login → save → reload → readback and a real tool round trip.
8. Only then offer cloud mode. Keep local demo adapter and do not auto-upload local history.

## Proposed minimum data model

All rows use UUID ids, server timestamps and explicit version counters where mutable. Project-bearing child rows require a foreign key to `public.projects`, indexed project_id and permission checks through the owning project. Owner ids are plain UUIDs or reference `public.profiles`, never new foreign keys to `auth.users` except profiles/user_roles.

| Table | Essential fields | Write authority |
| --- | --- | --- |
| profiles | id, display_name, created_at | User edits their allowed presentation fields only. |
| user_roles | user_id, role; unique pair | Server/admin only; read own granted roles if needed. |
| projects | id, owner_id, name, version, active_token_set_id | Owner; later membership-aware policy. |
| project_settings | project_id, safe provider refs/routing, version | Owner; no keys/header secrets. |
| conversations | project_id, root/active branch refs, version | Owner with optimistic concurrency. |
| messages | conversation_id, project_id, parent_id, role, parts, sequence | Owner intent validated; system/tool messages server-controlled in production. |
| prompt_chains | project_id, title, structured nodes, version | Owner/authorized agent. |
| token_sets | project_id, metadata, full TokenDoc, version | Owner; builtins never mutable. |
| token_set_versions | token_set_id, project_id, version, snapshot | Append-only via validated save transaction. |
| project_files | project_id, normalized_path, content/blob_ref, hash, version | Scoped file adapter; path unique per project. |
| canvas_documents | project_id, scene_id, schema_version, revision, document | Version-checked atomic command service. |
| agent_runs | project_id, conversation_id, state, idempotency_key, policy_version | Server-created/updated. |
| tool_calls | run_id, project_id, call_id, status, result_ref, commit_id | Server-only; unique per run/call. |
| approvals | run_id, project_id, action_hash, approved_by, state, expiry | Server policy; user can approve their pending request via API. |
| run_events | run_id, project_id, sequence, sanitized event | Server-only insert; authorized read. |
| usage_events | user_id, project_id, run_id, provider/model, reported counts | Server-only append; own authorized read. |

Use composite relationships/checks to prevent a message, tool result or approval attaching to a conversation/run in another project. Decide branch/message storage format from existing context store types, not this summary table. An active-token pointer must refer to a set in the same project or a known read-only builtin.

## Illustrative owner-only migration pattern

This is a pattern for a **new** table, not an instruction to execute blindly or a complete schema migration:

```sql
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  name text not null check (char_length(name) between 1 and 200),
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.projects to authenticated;
grant all on public.projects to service_role;
alter table public.projects enable row level security;
create policy projects_read on public.projects for select to authenticated
  using (owner_id = (select auth.uid()));
create policy projects_create on public.projects for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy projects_update on public.projects for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy projects_delete on public.projects for delete to authenticated
  using (owner_id = (select auth.uid()));
create index projects_owner_idx on public.projects(owner_id);
```

Every new public table: **CREATE → explicit GRANT → enable RLS → policies in the same migration**. Grants must match policies. No anonymous grants for private project data. Server-only ledgers get no client insert/update/delete grants. Explicitly restrict SECURITY DEFINER function execution, set a safe search_path and authorize caller parameters; avoid recursive membership policies.

Roles live in protected `public.user_roles`, never profile fields, localStorage or user-editable metadata. For a later team release use protected project membership and invitation functions; the client cannot self-assign a role. Do not expand first release to teams without approval.

## Auth use and local-account transition

Replace only the internals behind the existing AuthContext contract when implementing cloud auth. Use verified hosted sessions, loading/session hydration and safe callback redirects. Store intended destination separately from OAuth callback; allow only same-origin paths. Do not log tokens. Never migrate the plaintext passwords from browser demo accounts; ask users to create/reset a real account through hosted auth. Local content import requires explicit consent and ownership assignment.

## Storage and concurrency

Private buckets for attachments, exports and large snapshots; paths scoped to user/project, storage policies aligned with project authorization. Short-lived signed URLs, server-enforced MIME/size limits, attachment hashes. URLs in exports must not expose private signed tokens.

Versioned update: authorize → read expected version → validate complete candidate → conditional update/transaction → increment revision → record event. Return 409 on conflict with no partial changes. Each canvas batch remains one undo entry. Persist committed snapshots and bounded command metadata; a rejected batch creates neither history nor content.

No migration should alter managed `auth`, `storage`, `vault` or other reserved schema internals. App-owned signup lifecycle triggers are the narrowly allowed exception and require signup-failure tests. Use supported storage controls instead of modifying storage's tables.
