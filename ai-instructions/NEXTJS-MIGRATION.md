# External Next.js migration without a redesign

## Platform boundary

Next.js is not supported by this running Lovable Classic/Vite preview. This is an **external migration playbook**, not an instruction to replace the preview's package scripts or start a Next server here. Use a clean exported source checkout without repository metadata/dependencies/generated build artifacts; keep the current preview until external acceptance.

Perfect preservation is a test target, not a promise. Framework/font/cascade/hydration changes can alter pixels or behavior; capture baselines and validate before switching traffic.

## Strategy

Keep components/domain logic/assets initially in their existing `src` paths. Add thin App Router shells around them, not a rewritten design system. Retain Tailwind 3 during the first parity pass. Choose mutually compatible supported Next/React/Node versions in the external project after checking dependencies; avoid a simultaneous Tailwind or UI-library upgrade.

### Stage 1 — reference baseline

Archive route table, query/deep links, screenshot/element geometry, typography, computed token variables, hover/focus/pressed states, animation trajectories and reduced-motion states. Test 375/768/1068/1280 widths and the user's 1068×682 viewport, plus 1280×1800 standard captures. Keep tokens/assets content hashes. Include empty/long/content-filled states.

### Stage 2 — smallest framework shell

Use a root layout and a client Providers boundary for existing AuthContext, TooltipProvider, theme and client query state. Keep Studio/token builder outside public navbar/footer wrappers. Port **one public route** first; pass parity before the next. Existing React Router links/hooks require adapters/migration: do not accidentally keep a nested BrowserRouter owning the same URLs.

### Stage 3 — explicit route mapping

| Current path | External App Router shell | Preserve |
| --- | --- | --- |
| / | app/(public)/page.tsx | Original full landing, hero media, demo animation. |
| /ideas | app/(public)/ideas/page.tsx | Original ideas/filter URL and storage semantics. |
| /stacks | app/(public)/stacks/page.tsx | Tools/compare/tray/advisor behavior. |
| /pricing, /faq, /guide, /about, /contact | Matching (public) pages | Existing PageShell/navbar/footer and content. |
| /studio | app/studio/page.tsx | Standalone full-height reducer app; no outer scrolling. |
| /tokens | app/tokens/page.tsx | Existing library/edit/import/export. |
| /tokens/studio/builder | app/tokens/studio/builder/page.tsx | Same-tab private full-height canvas; server access gate. |
| /docs, /docs/:slug | app/docs/page.tsx + app/docs/[slug]/page.tsx | Standalone Navbar/read shell, sidebar, anchors. |
| /login, /signup, /forgot-password, /reset-password | Matching auth pages | Same forms/layout; real auth adapter only when approved. |
| /design-system (dev only) | Guarded development route | Never public by accident. |
| unmatched | app/not-found.tsx | Existing not-found design. |
| /studio/settings (planned) | app/studio/settings/page.tsx later | Not an existing route; separate feature, not migration parity. |

Route groups do not change URLs. Preserve `?task=`, `?design=canvas`, Ideas filter/query state, Docs slugs/anchors and auth intended destinations.

### Stage 4 — CSS/font/token parity

Current entry import order: generated token CSS → `src/index.css` → token-library CSS. Preserve this cascade plus feature CSS (`docs`, `ideas`, `stacks`, landing demo, Studio enhancements, browsing) in an equivalent intentional order. Import globals only through valid framework boundaries. Keep legacy site HSL tokens and prefixed Studio tokens separate.

Keep family/weights/line heights and current letter spacing identical, even when they are legacy baseline debt. The existing remote font CSS import needs a supported document-head/font loader; do not add a new remote @import or substitute a font. If using next/font, inspect applied class/reset/fallback metrics before acceptance. Do not apply generic zero-tracking or “modernize typography” rules during parity migration.

Tailwind content includes new app shells and existing source; preserve generated extension and darkMode class. Keep token generation/check scripts as the single source pipeline. Never manually copy generated values into a second config/theme file.

### Stage 5 — browser-only and hydration work

- Browser auth initializes localStorage during render today: isolate behind client-safe hydration and explicitly maintain demo behavior. No access during SSR.
- IndexedDB/token CSS restore after mount; select a stable initial theme/set snapshot to avoid flash/layout mismatch. Don't hide the whole page to suppress hydration warnings.
- `window`, speechSynthesis, Web Audio/WebCodecs, Workers, pointer capture and BroadcastChannel remain client-only with cleanup.
- Replace `import.meta.env` only at configuration seams; secrets must never become NEXT_PUBLIC variables. Keep public/backend config separately typed.
- Replace Vite `?raw` markdown/JSON imports in loader/seed via build-time generated plain modules or server-loaded trusted content; no unvalidated remote runtime prompt fetch. Keep demo loader's content/version semantics.
- Preserve ES-module TTS worker dynamic imports/model assets, WASM/WebGPU support and optional downloads. Test local voice generation in the target bundler before claiming support.
- Static image imports may become objects in Next: preserve URL handling. Do not blanket-convert to next/image if sizing/cropping/loading changes; match existing elements first.
- Framer Motion stays in client boundaries; preserve spring/ease/AnimatePresence/layoutId scopes and keys. No layout/key rewrite that resets animations/history when navigating.

### Stage 6 — backend/auth and production rollout

Apply verified server/session adapters through existing seams; no theme work. OAuth callbacks same-origin; session hydration before protected navigation; original pages still reachable in intended demo/cloud modes. Keep private builder server-protected and unpublished until permitted.

## Acceptance and rollback

Run all behavioral tests, token check, external type/build checks, desktop/mobile interactions and authenticated readback. Verify panel toggle no bottom/right page scrollbars, equal Studio panel spacing, circle ghost outline, drag/resize/rotate/undo, inline Listen and separate audio export. Compare screenshots and computed geometry with baseline in both themes/reduced motion; investigate every meaningful drift.

Staging → limited rollout → production only after explicit parity sign-off. Preserve pre-migration code/deployment and data compatibility. If failing, return traffic to the previous deployment via host release controls; do not rewrite data backwards destructively. No migration completion checkbox until actual external-host evidence exists.
