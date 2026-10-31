# Promptly Design System

Read this file and `design/tokens.json` before writing any UI. Tokens are the only allowed source of color, type, spacing, radius, shadow and motion values. This file is generated: edit `design/DESIGN.sections.md` or `design/tokens.json`, then run `npm run tokens:build`.

## Principles

- Hierarchy first. Decide what the eye reads first, second, third, then style. Size and weight carry hierarchy before color does.
- One primary action per screen. Everything else is outline or ghost.
- Restraint over decoration. If an element does not inform or act, remove it.
- Calm and expensive. Quiet surfaces, hairline borders, small shadows, precise motion, generous whitespace.

## Allowed

- Colors via token classes (`bg-st-surface`, `text-ink-2`, `border-line`) or `color.*` from `@/lib/design/tokens`.
- Type sizes `text-micro`, `text-ui-sm`, `text-ui`, `text-body`, `text-lead`, `text-h3`, `text-h2`, `text-h1`, `text-display`. Weights `font-normal`, `font-medium`, `font-semibold`.
- Families: sans and mono tokens only.
- Radii `rounded-chip`, `rounded-control`, `rounded-card`, `rounded-window`, `rounded-pill`. Three or fewer per component file.
- Shadows `shadow-st-btn`, `shadow-st-card`, `shadow-st-hairline`, `shadow-st-popover`.
- Spacing on the 4px scale (Tailwind steps 0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24).
- Motion values from `motion.duration.*`, `motion.ease.*`, `motion.spring.*`; CSS via `var(--st-dur-*)` and `var(--st-ease-*)`.
- Animating `transform`, `opacity`, `filter`, `grid-template-rows` only.
- Layout-only arbitrary sizes listed in `design/allowlist.json` with a reason.

## Banned

- `no-raw-color`: hex, rgb(), hsl() with literals, oklch(), named colors, Tailwind palette classes (`bg-blue-500`, `text-gray-600`, `text-white`).
- `no-arbitrary-value`: arbitrary color, font size, radius, shadow, spacing or z-index (`text-[13px]`, `p-[13px]`, `z-[999]`, `[#fff]`).
- `no-off-scale-spacing`: spacing off the 4px scale (`p-1.5`, `gap-7`, `padding: 13px`).
- `no-extra-font`: any other family; weights other than 400, 500, 600.
- `no-gradient-slop`: raw gradient CSS, gradient text, mesh blobs. Gradient tokens (`bg-st-gradient-*`, `--st-gradient-*` variables) are allowed; the Gradient Guard governs them. Only the allowlisted `input-fade` otherwise.
- `no-emoji-ui`: emoji as icons or decoration. Use lucide icons.
- `no-raw-motion`: inline durations, easings, spring numbers.
- `no-animate-layout`: animating width, height, top, left, margin, padding.
- `no-heavy-shadow`: any shadow not from the shadow tokens, glows, drop shadows.
- `no-placeholder-copy`: Lorem ipsum, John Doe, Acme, "Your text here", "Click here", invented stats, unless marked `data-placeholder`.
- `a11y-basics`: icon-only buttons without `aria-label`, images without `alt`, clickable `div`/`span`, custom controls without `focus-visible` styles.
- `radius-consistency`: more than three radius tokens in one component file (warning).

## Component recipes

Every state listed is required. Focus-visible is always `outline-none ring-2 ring-st-focus-ring`. Disabled is always `opacity-50 pointer-events-none`.

### Button
- Primary: `bg-st-accent text-ui font-medium rounded-control h-8 px-3`, text color surface. Hover: brightness via `bg-accent-ink`. Active: `scale-[0.98]` via transform. Loading: label stays, spinner replaces icon, `aria-busy`. Error: never colors the button; show the message beside it.
- Outline: `bg-st-surface shadow-st-btn text-ink`. Hover `bg-hover`. Active `bg-hover-2`.
- Ghost: transparent, `text-ink-2`. Hover `bg-hover text-ink`.
- Icon: `size-8 rounded-control`, `aria-label` required, ghost colors.
- Motion: colors transition `duration-micro ease-out-expo`; press scale uses `motion.spring.snappy`.

### Input
- `bg-field rounded-control h-8 px-3 text-ui text-ink placeholder:text-ink-3`. Hover `shadow-st-hairline`. Focus-visible ring. Error: `shadow` of `--red` via token ring and helper text `text-micro text-red`. Disabled as above. Loading: trailing spinner.

### Chip
- `rounded-chip bg-inset text-micro text-ink-2 px-2 h-6`. Hover `bg-hover`. Selected `bg-st-surface shadow-st-btn text-ink`. Enter with blur-reveal.

### Card
- `bg-st-surface rounded-card shadow-st-card p-4`. Hover (if interactive) `bg-inset`, no lift larger than 1px. Loading: skeleton bars in `bg-inset`. Error: inline `text-red` line, no red borders.

### Popover
- `bg-st-surface rounded-card shadow-st-popover p-1`, `z-popover`. Enter: opacity 0 to 1, scale 0.97 to 1, blur 4px to 0, `motion.duration.base`, `motion.ease.outExpo`. Exit `motion.duration.exit`.

### Tabs with sliding indicator
- Track `bg-inset rounded-control p-1`. Tab `text-ui text-ink-2`, active `text-ink`. Indicator is a `layoutId` element `bg-st-surface shadow-st-btn rounded-chip` moving with `motion.spring.snappy`. Content cross-fades with blur-reveal.

### Accordion
- Header `text-ui font-medium`, chevron rotates via transform. Body animates `grid-template-rows` 0fr to 1fr with `motion.duration.base` and `motion.ease.outExpo`. One open at a time unless stated.

### Tooltip
- `bg-ink text-micro rounded-chip px-2 py-1`, surface-colored text, delay 400ms, opacity and 2px y only.

### Toast-free feedback
- Confirm in place: the control morphs (label to check icon) for 1.5s, or a short inline line blur-reveals next to the action. Use `aria-live="polite"`. No toasts.

### Voice bubble
- Reuse `components/ui/voice-bubble.tsx`. `bg-inset rounded-card`, play control is an icon button with `aria-label`, spectrum bars use `bg-ink-3` filling to `bg-ink`. Bars animate transform scaleY only.

## Layout rules

- 8px rhythm: vertical gaps use 8, 16, 24, 32, 48. Use 4 and 12 only inside dense controls.
- Max text width 65ch.
- Mobile first. Test every screen at 375, 768 and 1280.
- Left-align reading content. Center only short hero statements.

## Motion rules

- Blur-reveal on every new section: blur 8px to 0, y 8px to 0, `motion.duration.base`, stagger 40-70ms.
- Only transform, opacity, filter and grid-template-rows animate.
- Exits are shorter than enters (`motion.duration.exit`).
- Honor reduced motion: opacity-only fades, no transforms, no blur.

## Copywriting rules

- Buttons start with a verb: "Save set", "Import tokens", "Run check".
- No exclamation marks. No buzzwords. No invented stats, logos or testimonials.
- Plain, specific sentences. Say what happens.

## Anti-slop checklist (never)

- No purple-to-blue or pink-to-orange gradient heroes.
- No glassmorphism blobs or mesh gradients.
- No centered-everything layout with three identical feature cards and emoji icons.
- No random drop shadows or colored glows.
- No mixed radii.
- No more than one accent color.
- No stock headlines: "Revolutionize your workflow", "Supercharge", "Unlock the power of".

## How to add a new token

1. Edit `design/tokens.json` and give the token a description.
2. Run `npm run tokens:build`.
3. Use the generated class or import from `@/lib/design/tokens`.
4. Never edit `*.generated.*`, `src/lib/design/tokens.ts` or `design/DESIGN.md` by hand.

## Token tables

{{TOKEN_TABLES}}
