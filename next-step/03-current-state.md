# Current State (as of handoff)

Baseline: 281+ tests passing, `npm run tokens:check` clean (0 new; pre-existing violations locked in `design/baseline.json`), typecheck and build green.

## Done

- **Phase 0 — spec + document v2:** `docs/CANVAS_SPEC.md` + seeded copy `design/CANVAS_SPEC.md`; schemaVersion 1→2 `migrateDocument` (no data loss); `meta.ignores`; fills = `ColorRef (alpha) | RawColor | GradientRef | "none"`; gradient token group in `design/tokens.json` (+ generated CSS utilities, Token Library category, lint update); widget node type + registry validation (`WIDGET_UNKNOWN`, version migrate); 500-node/60-widget caps; 8 token-derived card presets; `apply_preset` / `tidy` macros (one undo step each); `validateDocument`; tests.
- **Phase 1 — free transform (partial, see gaps below):** `transform.ts` pure math; Shift-click multi-select, marquee, Ctrl/Cmd+A, arrow nudge, Delete; 8 resize handles (Shift ratio, Alt center), rotate knob (Shift 15°); Align toolbar in Properties for 2+ frames; each gesture = one atomic batch.

## Known Phase 1 gaps (finish these FIRST, they belong to Phase 1)

- Transforms and marquee support **top-level frames only** (not children inside a frame).
- Resize preview: outline tracks the pointer; geometry commits on pointer release.
- Not done: toolbar cleanup (remove duplicate rectangle icon, tooltips with shortcuts, sliding layoutId active indicator), "View" menu (grid lines/dots/off, snap, rulers, Preview mode), full text-tool rewrite (1.4), TokenPicker popover replacing every native `<select>` in Properties (1.5), pivot dot, live size badge, rotation hover zones, auto-pan during marquee, double-click to enter a frame / Esc to go up.

## Not started

- Phase 2 — Layers tree (see `phase-2-layers-tree.md`).
- Phase 3 — color lib, color popover, card palettes UI, gradient model editor + Guard, `design_gradient` (see `phase-3-color-gradient.md`).
- Phase 4 — right-side tabs, widget registry + ~28 widget catalog, Library tab, drag & drop (see `phase-4-widgets-library.md`).
- Phase 5 — advisor/Health/Tidy, rhythm config, skills plumbing, agent tools, system instruction (see `phase-5-advisor-agent.md`).

## Standing warnings

- The builder must stay hidden from the published site (`builder-access.ts` gate).
- `design/CANVAS_SPEC.md` is a seeded copy of `docs/CANVAS_SPEC.md` — update both in the same change.
- `AGENTS.md` is near its size budget: replace rules instead of appending; merge outdated ones.
