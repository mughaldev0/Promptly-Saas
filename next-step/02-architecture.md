# Architecture Map

Frontend-only React 18 + Vite 5 + Tailwind v3 + TypeScript 5 app ("Promptly"). No server code; login uses browser-only demo accounts (`src/contexts/AuthContext.tsx`); prompt generation runs client-side (`src/lib/prompts.ts`).

## Canvas builder (the system these phases extend)

| File | Role |
|---|---|
| `src/lib/studio/scene.ts` | Scene graph schema (zod). Document v2: `CanvasDoc { name, revision, frames, schemaVersion: 2, meta: { ignores } }`. All paint/radius/type/spacing values reference design tokens. |
| `src/lib/studio/canvas-doc.ts` | Pure document engine. `applyBatch` = one atomic batch = one undo step. Raw values snap to the nearest token (reported); unknown tokens fail `TOKEN_UNKNOWN`; stale `ifRevision` fails `CONFLICT`. `migrateDocument` upgrades v1 docs with no data loss. Macros `apply_preset` and `tidy` expand into `update` ops inside one batch. |
| `src/lib/studio/canvas-session.ts` | Shared in-memory session (subscribe + commit). The editor UI and the agent tools operate on the SAME document through this. |
| `src/lib/studio/canvas-view.ts` | Pure pan/zoom/grid math (cursor-anchored wheel zoom, grid snap). |
| `src/lib/studio/transform.ts` | Pure Phase 1 interaction math: `resizeRect` (8 handles, Shift ratio, Alt center, 8px min), `rotationAt` (Shift 15°), `marqueeHits`, `alignOps`, `nudgeOps`. |
| `src/lib/studio/paint.ts` | Paint model helpers: `ColorRef { token, alpha? }`, `RawColor { raw }` (human-only), `GradientRef { gradient } | { rawGradient }`; `null` fill normalizes to `"none"`. Agent alpha steps: 0.04/0.08/0.12/0.16/0.24/0.4/0.6/0.8. |
| `src/lib/studio/presets.ts` | `StylePreset` derived from the ACTIVE token set (never hardcoded hex). |
| `src/lib/studio/validate.ts` | `validateDocument`: schema, 500-node / 60-widget caps, widget registry (`WIDGET_UNKNOWN`, version migrate), alpha steps, gradient stop counts, unknown gradient tokens. Raw paints reported as off-system warnings. |
| `src/lib/studio/design-tools.ts` | Agent tools `design_get_tree` / `design_apply`, registered only behind `studioFlags.enabled` (`src/lib/studio/flags.ts`). |
| `src/lib/studio/export-for-ai.ts` | Token-only scene export for the agent. |
| `src/lib/studio/builder-access.ts` | Gate: builder is non-public (editor preview/localhost or device flag). Route `/tokens/studio/builder`, page `src/pages/BuilderPreview.tsx`. |
| `src/components/tokens/CanvasPreview.tsx` | The editor UI: collapsible layers, drag-to-move, click-drag shape drawing with snapped ghost, right-click create menu, fixed top toolbar, full properties panel (fill/stroke/radius/shadow/rotation/font/layout/gap/padding/margin), marquee select, resize/rotate handles, duplicate/delete, JSON export, "Send to chat". |

Caps: 500 nodes per document, max 60 widgets. Widget nodes: `{ type: "widget", widget: { widgetId, widgetVersion, props, trigger } }`, no children, sizing like other nodes. Widget registry stub: `src/lib/canvas/widgets/registry.ts`.

Non-goals (keep them): skew, flip, scale-children, boolean ops, components/variants, keyframe timelines, gradient TEXT.

## Agent engine

- Precise tool-call engine (manifests, router, validate/repair, scheduler, result shaper, provider adapters, plugins) integrated into `src/lib/agent/executor.ts`.
- Studio chat ↔ canvas co-editing: "Send to chat" in the builder navigates to `/studio?design=canvas` with a `DesignChip`; chat edits flow through `design_apply` and render live on the open canvas. Tool calls appear in the Thinking tab trace.
- Browsing agent in `src/lib/agent` is mock-only (LocalMockTransport), swappable for a server transport later without touching UI.

## Other major systems (do not regress)

- `/studio`: standalone full-height app, chat flow in `src/lib/studio-reducer.ts` (single-reducer state machine, mock-only), UI in `src/components/studio/`.
- Token Library: `src/lib/design/library` + `src/components/tokens` (see 01-design-system.md).
- Context/history engine: `src/lib/context` (pure core) + `src/hooks` bindings; dev inspector Ctrl+Shift+K.
- TTS reply export: `src/lib/tts`, `src/hooks/use-reply-export.ts`, `ReplyExportBubble.tsx`. Listen uses browser speech inline; download pipeline is separate.
- Docs (`docs/`, standalone shell), Ideas, AI stacks — frontend-only, preserve original content.

## Conventions

- Pure logic in `src/lib/**` (DOM-free, unit-testable); React bindings in components/hooks.
- Every gesture that changes the document commits ONE atomic batch (one undo step) through `canvas-session.ts`.
- Feature-gated work goes behind `src/lib/studio/flags.ts`.
- Tests live in `tests/` (vitest). Every new rule/behavior gets a test with concrete values.
