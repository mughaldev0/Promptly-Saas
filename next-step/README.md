# Next Step — Handoff for the Canvas Builder

This folder is the continuation plan for the design canvas builder (`/tokens/studio/builder`). It exists so **any AI or developer can pick up the work without breaking the design system**.

Read these files in order before writing any code:

1. [`01-design-system.md`](./01-design-system.md) — the token system and its hard rules. Non-negotiable.
2. [`02-architecture.md`](./02-architecture.md) — the app and canvas architecture map. Extend, never rewrite.
3. [`03-current-state.md`](./03-current-state.md) — what is done, what is missing, known limitations.
4. Then the phase files, **in order**:
   - [`phase-2-layers-tree.md`](./phase-2-layers-tree.md)
   - [`phase-3-color-gradient.md`](./phase-3-color-gradient.md)
   - [`phase-4-widgets-library.md`](./phase-4-widgets-library.md)
   - [`phase-5-advisor-agent.md`](./phase-5-advisor-agent.md)

Also read before touching canvas code: `docs/CANVAS_SPEC.md` (and keep its seeded copy `design/CANVAS_SPEC.md` in sync in the SAME change as any code).

## Ground rules (apply to every phase)

- **Frontend only.** No backend, no API keys in the client.
- **Extend, don't rewrite** the store, commands, history, or token architecture.
- **Tokens only.** `npm run tokens:check` must stay clean (0 new violations; existing ones are locked in `design/baseline.json` — never edit that file by hand).
- **No new runtime dependencies** except optionally `culori` for color math (Phase 3). **No drag-and-drop library** — use pointer events.
- Use the existing motion system (springs, blur-reveal, `cubic-bezier(0.23,1,0.32,1)`), respect reduced motion, and support light and dark mode.
- **Build phases in order.** After each phase run the full test suite (`npm test`), `npm run tokens:check`, and fix every failure before starting the next phase. If a phase cannot be completed, stop and report exactly what is missing.
- Update `docs/CANVAS_SPEC.md` AND `design/CANVAS_SPEC.md` in the same change as the code. Update `roadmap.md` checkboxes. Add or replace the matching rule in root `AGENTS.md` when a structural decision changes.
- Never change the original site visual design (colours, hero, layout) or remove pages.

## Verification commands

```bash
npm test                 # full vitest suite (must stay green)
npm run tokens:check     # design lint (0 new violations)
npm run tokens:build     # regenerate after editing design/tokens.json
```
