# Design Canvas Spec (v2)

The design canvas is a non-public builder preview (`/tokens/studio/builder`, gated by `builder-access.ts`). Frontend-only, no API keys. `design/CANVAS_SPEC.md` is a seeded copy of this file; update both in the same change as the code.

## Architecture (do not rewrite — extend)

- `src/lib/studio/scene.ts` — scene graph schema (zod). All paint, radius, type and spacing values reference design tokens.
- `src/lib/studio/canvas-doc.ts` — pure document engine. One atomic batch per `applyBatch` = one undo step. Raw values snap to the nearest token and are reported; unknown tokens fail with `TOKEN_UNKNOWN`; a stale `ifRevision` fails with `CONFLICT`.
- `src/lib/studio/canvas-session.ts` — shared in-memory session; the editor and the agent tools operate on the same document.
- `src/lib/studio/canvas-view.ts` — pure pan/zoom/grid math.
- `src/components/tokens/CanvasPreview.tsx` — the editor UI.

## Document v2

`CanvasDoc { name, revision, frames, schemaVersion: 2, meta: { ignores: { rule, nodeId }[] } }`. `meta.ignores` records dismissed advisor suggestions. v1 documents (no `schemaVersion`) migrate with no data loss via `migrateDocument` in `canvas-doc.ts`; every `commit` upgrades first.

### Paint model (0.1, 0.2)

`fill` on frame, rect and ellipse is `ColorRef | RawColor | GradientRef | "none" | null` (`null` is accepted and stored as `"none"`).

- `ColorRef = { token: "color.<name>", alpha? }` — alpha in steps of 0.05 for humans; the agent is limited to 0.04, 0.08, 0.12, 0.16, 0.24, 0.4, 0.6, 0.8 (`AGENT_ALPHA_STEPS`).
- `RawColor = { raw: "<css color>" }` — human-only, flagged off-system.
- `GradientRef = { gradient: "<name>" } | { rawGradient: GradientDef }` — the agent may use gradient **tokens** only; raw gradients are human-only and flagged off-system.

`GradientDef { kind: "linear"|"radial"|"conic", angle?, center?, shape?, stops: { color: ColorRef | RawColor, at: 0..100 }[] (2..5), interpolation: "oklch"|"srgb" }`.

Gradients exist ONLY as (a) gradient tokens (the `gradient` group in `design/tokens.json`, light and dark variants, stops referencing color tokens) and (b) human-only raw gradients flagged off-system. Gradient text stays banned. Raw gradient CSS in source stays banned by `no-gradient-slop`; gradient tokens (the `--st-gradient-*` variables and `bg-st-gradient-*` classes) are allowed. The Gradient Guard (Phase 3) replaces the blanket ban.

### Widget nodes (0.3)

`{ type: "widget", widget: { widgetId, widgetVersion, props, trigger: "load"|"hover"|"inView"|"click"|"manual" } }`. No children. Props are validated by the Widget Registry schema (`src/lib/canvas/widgets/registry.ts`). An unknown id returns `WIDGET_UNKNOWN`; a version mismatch runs the widget's `migrate()`. Widgets count toward the 500 node cap; max 60 widgets per document. Sizing works like other nodes.

### Style presets and macros (0.4, 0.5)

`StylePreset { id, name, description, fill, stroke, radius, shadow, textColor, mutedTextColor }` derived from the ACTIVE token set (`src/lib/studio/presets.ts`). Macro commands expand into `update` ops inside one atomic batch (one undo step):

- `apply_preset { ids, presetId }`
- `tidy { ids, mode: "rhythm" | "match-siblings" | "density", density?: "compact"|"comfortable"|"airy" }`

### Validation (0.8)

`validateDocument` (`src/lib/studio/validate.ts`) checks schema, the 500 node / 60 widget caps, widget ids against the registry (`WIDGET_UNKNOWN`, version migrate), alpha steps, gradient stop counts and unknown gradient tokens. Raw paints and raw gradients are reported as off-system warnings.

## Non-goals (unchanged)

Skew, flip, scale-children (creates off-scale values), boolean ops, components and variants, keyframe timelines. Gradient **text** stays banned.

## Phase 1 — Free transform (implemented)

- `src/lib/studio/transform.ts` (pure): `resizeRect` (8 handles, Shift keeps ratio, Alt from center, 8px minimum), `rotationAt` (Shift snaps 15°), `marqueeHits`, `alignOps` (left/center/right/top/middle/bottom, distribute ≥3), `nudgeOps` (1px / Shift = grid step).
- Editor: Shift-click toggles multi-selection, empty-canvas drag draws a marquee, Ctrl/Cmd+A selects all frames, arrows nudge, Delete removes the selection, top-level frames get resize handles and a rotate knob. Every gesture commits one atomic batch (one undo step) through the existing session.
- Properties shows an Align toolbar when two or more frames are selected.
