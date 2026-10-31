# Design System — How It Works and Its Hard Rules

Any AI continuing this project MUST follow this file. It mirrors `design/DESIGN.md`, `.lovable/rules.md`, and the design rules in root `AGENTS.md`.

## Single source of truth

- `design/tokens.json` is the ONLY source for color, type, spacing, radius, shadow and motion values.
- `scripts/build-tokens.mjs` (run via `npm run tokens:build`) generates the CSS variables, `src/lib/design/tokens.ts`, the Tailwind extension, and `design/DESIGN.md` through `src/lib/design/token-core.js`.
- **Never edit** generated files (`*.generated.*`, `src/lib/design/tokens.ts`, `design/DESIGN.md`). Change `design/tokens.json` (or `design/DESIGN.sections.md` for prose) and run `npm run tokens:build`.
- If a value is missing, **add a token first** and say so — never hardcode a value.

## Enforcement

- `src/lib/design/check-core.js` is the one linter, shared by the CLI (`npm run tokens:check`), ESLint, Vitest, and the in-app agent's `check_design` tool.
- Pre-existing violations in older code are locked in `design/baseline.json`. Never add to it by hand. Your changes must introduce **0 new violations**.
- Layout-only arbitrary sizes need an entry with a reason in `design/allowlist.json`.

## Allowed / banned (summary — full text in `design/DESIGN.md`)

Allowed:
- Colors via token classes (`bg-st-surface`, `text-ink-2`, `border-line`) or `color.*` from `@/lib/design/tokens`.
- Type sizes `text-micro` … `text-display`; weights 400/500/600 only; sans and mono families only.
- Radii `rounded-chip`, `rounded-control`, `rounded-card`, `rounded-window`, `rounded-pill` (max 3 per component file).
- Shadows `shadow-st-btn`, `shadow-st-card`, `shadow-st-hairline`, `shadow-st-popover` only.
- Spacing on the 4px scale (Tailwind steps 0,1,2,3,4,5,6,8,10,12,16,20,24).
- Motion only from `motion.duration.*`, `motion.ease.*`, `motion.spring.*` (`var(--st-dur-*)`, `var(--st-ease-*)`). Animate only `transform`, `opacity`, `filter`, `grid-template-rows`.

Banned (lint-enforced):
- Raw colors (hex/rgb/hsl/oklch literals, named colors, Tailwind palette classes like `bg-blue-500`, `text-white`).
- Arbitrary values (`text-[13px]`, `p-[13px]`, `z-[999]`).
- Off-scale spacing (`p-1.5`, `gap-7`).
- Extra fonts or weights.
- Raw gradient CSS, gradient text, mesh blobs. **Gradient tokens** (`bg-st-gradient-*`, `--st-gradient-*`) are allowed; raw gradients in source stay banned until the Phase 3 Gradient Guard.
- Emoji as icons (use lucide), inline motion values, animating layout properties, non-token shadows, placeholder copy, missing `aria-label`/`alt`/`focus-visible`.

## Component recipes and reuse

`design/DESIGN.md` defines recipes for Button, Input, Chip, Card, Popover, Tabs (sliding indicator), Accordion, Tooltip, toast-free feedback, Voice bubble — every listed state (hover/active/disabled/loading/error/focus-visible) is required. Reuse existing components: `blur-reveal`, `thinking`, `approval-card`, `voice-bubble`, `PromptBox`, `src/components/tokens/parts.tsx`. Do not create look-alikes.

## Studio token namespace

Studio-scoped tokens that would collide with site tokens are prefixed `st-` (`--st-surface`, `--st-accent`, `shadow-st-card`). The site's HSL `--surface`/`--accent` must stay untouched.

## Token Library

- Lives in `src/lib/design/library` (pure model, validation, diff, IndexedDB/memory store, DOM-free importers/exporters, single `applyTokenSet` pipeline); UI in `src/components/tokens` shared by the Studio Tokens tab and `/tokens`.
- Built-in sets (Current, Quiet Mono, Warm Editorial) are read-only and duplicable; built-ins are never edited in place.
- Token creation (Quick create, Describe it, Remix) goes through pure `src/lib/design/library/generate.ts`; every generated set must be complete and WCAG AA-valid.
- AI-slop advisory rules live in `src/lib/design/library/slop.ts` (radius ≤ 16, shadow/motion/type caps), surfaced as Fix-able warnings in the Token Editor; the full skill text is `design/NO-SLOP.md`.

## Visual identity (do not change)

Calm and expensive: quiet surfaces, hairline borders, small shadows, precise motion, generous whitespace. One primary action per screen. 8px vertical rhythm (8/16/24/32/48; 4 and 12 only inside dense controls). Max text width 65ch. The original Cloudly look (colours, fonts, hero, layout) is locked — content changes only, unless the user explicitly asks.
