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
