# Design rules (strict)

1. Read `design/DESIGN.md` before any UI change.
2. Only use tokens from `design/tokens.json` for color, type, spacing, radius, shadow and motion. No raw colors, arbitrary values, extra fonts, emoji icons or gradients.
3. Never edit `*.generated.*`, `src/lib/design/tokens.ts` or `design/DESIGN.md`. Change `design/tokens.json` (or `design/DESIGN.sections.md`) and run `npm run tokens:build`.
4. If a value is missing, add a token to `design/tokens.json` first and say so.
5. Run `npm run tokens:check` (and `npm test`) and fix every new violation before finishing. Existing code is locked in `design/baseline.json`; never add to it by hand.
6. Reuse existing components: `blur-reveal`, `thinking`, `approval-card`, `voice-bubble`, `PromptBox`, `components/tokens/parts`. Do not create look-alikes.
7. Match existing patterns. No layout or visual changes outside the task.
