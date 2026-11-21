# How to work with design tokens — design context first

## Sources of truth

- `design/tokens.json`: canonical values/descriptions/light-dark variants.
- `design/DESIGN.sections.md`: human-authored design guide sections.
- `scripts/build-tokens.mjs` + `src/lib/design/token-core.js`: one generation path.
- Generated: `src/styles/tokens.generated.css`, `src/styles/tokens.tailwind.generated.ts`, `src/lib/design/tokens.ts`, `design/DESIGN.md`. Never hand-edit them.
- `src/lib/design/check-core.js`: one checker shared by CLI/ESLint/tests/agent `check_design`.
- `design/baseline.json`: locked pre-existing debt; never hand-add violations.
- `design/allowlist.json`: narrowly justified layout exceptions, not an escape hatch for raw styles.
- Library schema/validation/generation/apply in `src/lib/design/library/`; canvas refs/schema/validation in `src/lib/studio/`.

## Before AI authors a UI prompt or modifies UI

1. Authorize the project and load its **active** token set plus id/version/hash. A request-supplied token document alone is not trustworthy.
2. Read design rules, existing component patterns, relevant route layout and current files.
3. Build a structured design context: roles, token names, component recipes, motion refs, theme modes, responsive constraints and forbidden changes.
4. Preserve existing active set unless user specifically asks to change style. List/compare does not imply permission to apply.
5. Emit a plan/prompt referring to real tokens/components. Missing token? Propose source-token change, validate and regenerate; never invent a class.
6. Execute smallest allowed edits, call check_design on touched files, then validate both themes and requested interactions.

## Rules that must travel with generated prompts

Use semantic colors, spacing/radius/shadow/type/motion tokens only. No raw color CSS, arbitrary font/spacing/radius/shadow values, emoji icons or new fonts. Existing original public-site font/spacing/legacy baseline are preserved rather than “cleaned up” during migration. Preserve `st-` prefix separation from legacy HSL surface/accent tokens.

Allowed animation properties: transform, opacity, filter and grid-template-rows. Reuse `motion.duration`, `motion.ease`, `motion.spring`, blur-reveal and the outExpo curve (`cubic-bezier(0.23,1,0.32,1)`) through tokens. Reduced motion removes movement/blur. Existing radius/type choices are authoritative; do not apply generic design heuristics that alter them.

Gradient nuance: gradient **tokens** are permitted under v2 rules; raw gradient CSS/text/mesh remains banned. Canvas human-only raw paint is off-system warning data, **not permission for agents to generate raw styles**. Agent paint/gradient commands use refs only; server rejects human-only raw variants and invalid alpha steps.

## Library vs host source vs virtual project

`applyTokenSet` validates, swaps runtime CSS, writes virtual `design/tokens.json`, `src/tokens.css`, **`design/DESIGN-TOKENS.md`**, then stores active selection. The code does not overwrite the host repository or generate a production deployment. `design/DESIGN.md` is seeded separately as rules. Note this distinction when exporting and avoid relying on the older comment claiming DESIGN.md tables are written.

Production extension: make validated persistence transactional/versioned; failed virtual/remote writes must not be silently reported as a fully saved apply. Send canonical revision back, then update client CSS. Retain scoped draft preview and undo/redo; builtins remain read-only, duplicate to edit.

## Token constraints and checks

- Validate complete schema and contrast; keep AA reports and targeted fixes. General text threshold 4.5:1, large text 3:1; non-text relevant UI boundaries/focus must be checked too.
- Imported documents are untrusted; keep file/import caps, no eval/URL import, strip active content.
- Generation does not auto-apply themes; a draft can be compared and reviewed.
- Canvas v2 retains migrateDocument, atomic commands, revision conflicts, 500 nodes/60 widgets. Do not rewrite its store/history.
- Slop warnings are advisory fixes, not excuses to recolor or redesign unaffected pages.

```bash
npm run tokens:build   # only after intentional canonical token/guide edits
npm run tokens:check   # generated consistency and zero new violations
npm test              # retain all prior behavioral tests
```

When canvas code/spec changes: update both `docs/CANVAS_SPEC.md` and `design/CANVAS_SPEC.md` in the same change. Future model prompts must name these requirements explicitly, not just say “follow the design system”.
