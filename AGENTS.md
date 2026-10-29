# Agent rules

- The app is frontend-only: prompt generation, ideas and AI-stack search run client-side from `src/lib/prompts.ts`; login/signup use browser-only demo accounts in `src/contexts/AuthContext.tsx`. Why: the user asked to remove the backend entirely.
- Keep the original Cloudly visual design (colours, hero, layout); only change text/content unless asked. Why: the user explicitly rejected redesigns.
- /studio is a standalone full-height app (outside PublicLayout): chat flow driven by `src/lib/studio-reducer.ts`, mock chain content in `src/lib/chain.ts`, UI in `src/components/studio/`. Why: the spec requires a mock-only, single-reducer state machine.
- Studio colour tokens that collide with site tokens are prefixed `st-` (`--st-surface`, `--st-accent`, `shadow-st-card`). Why: the site's HSL `--surface`/`--accent` must stay untouched.
- Hero social proof uses a reusable UI component, the existing blur-reveal helper, and isolated proof colour tokens. Why: the added pill must not alter the original site theme.
- The landing Studio preview is DOM-only and isolated from real Studio state, with one demo reducer and a pausable scripted clock; copy lives in demo-script. Why: the self-playing preview must remain frontend-only and not affect the usable Studio.
- Docs is a standalone reading shell with the shared Navbar, typed static content and ordered navigation in docs.ts. Why: documentation needs independent scrolling and must accurately describe the frontend-only demo without adding integrations.
- Public content pages share PageShell for navbar clearance; Ideas metadata derives from the untouched original promptIdeas and browsing state syncs to URL/local storage. Why: consistent spacing and richer browsing must preserve existing content and frontend-only behavior.
- AI stacks derives metadata from the original aiStacks without mutating it; recommend.ts owns simulated keyword routing, use-stack owns local persistence, and Studio handoff uses its existing task query. Why: richer browsing must preserve data and remain frontend-only.
- AnimatedSearch is a generic UI primitive wrapped by IdeaSearch with unchanged defaults. Why: Stacks and Ideas share typing behavior without changing Ideas appearance.
- Studio cancellation and memory-only queues are reducer-owned; resumable node targets and cancellable timers stay in Studio, browser speech is shared by ChatPane, and composer keystrokes stay local. Why: cancellation must preserve finished nodes without coupling other demos or re-rendering chat during typing.
- Browsing agent lives in src/lib/agent (LangChain tools + provider interfaces + LocalMockTransport); the PromptBox "+" menu and Browsing chip are in chatgpt-prompt-input.tsx/browsing-chip.tsx, wired via use-browsing and Studio.tsx. Why: mock-only browsing must be swappable for a server-side /api/agent transport without touching UI.
- Context & history engine lives in src/lib/context (pure TS core: history tree, budget, trim strategies, serializers, middleware pipeline, mock model) with React bindings in src/hooks; Studio mirrors its chat into the "studio" conversation via use-studio-history and the dev-only inspector (Ctrl+Shift+K) sits in WorkspacePanel. Why: one swappable memory layer that stays frontend-only/mock until a server AgentTransport exists.
- Reply audio is on-demand only: use-message-audio owns inline browser listening through the shared single-playback engine; MessageActions swaps its speaker for the existing speech equalizer, while use-reply-export and ReplyExportBubble own file generation. Why: listening must not open a bubble or alter the separate download pipeline.
- Design tokens: `design/tokens.json` is the single source; `scripts/build-tokens.mjs` generates CSS, TS, the Tailwind extension and DESIGN.md via `src/lib/design/token-core.js`; `src/lib/design/check-core.js` is the one linter shared by the CLI, ESLint, Vitest and the agent `check_design` tool, with pre-existing violations locked in `design/baseline.json`. Why: one definition of values and rules that every author (human, Lovable, in-app agent) is checked against.
- Token Library lives in `src/lib/design/library` (pure model, validation, diff, IndexedDB/memory store, DOM-free importers/exporters, single `applyTokenSet` pipeline) with UI in `src/components/tokens` shared by the Studio Tokens tab and /tokens. Why: sets must be editable, importable and agent-selectable without a backend.

## Design rules (strict, mirrors .lovable/rules.md)

1. Read `design/DESIGN.md` before any UI change.
2. Only use tokens from `design/tokens.json` for color, type, spacing, radius, shadow and motion. No raw colors, arbitrary values, extra fonts, emoji icons or gradients.
3. Never edit `*.generated.*`, `src/lib/design/tokens.ts` or `design/DESIGN.md`. Change `design/tokens.json` (or `design/DESIGN.sections.md`) and run `npm run tokens:build`.
4. If a value is missing, add a token to `design/tokens.json` first and say so.
5. Run `npm run tokens:check` (and `npm test`) and fix every new violation before finishing. Existing code is locked in `design/baseline.json`; never add to it by hand.
6. Reuse existing components: `blur-reveal`, `thinking`, `approval-card`, `voice-bubble`, `PromptBox`, `components/tokens/parts`. Do not create look-alikes.
7. Match existing patterns. No layout or visual changes outside the task.
