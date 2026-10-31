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

### Color

| Token | Light | Dark | CSS | Use |
| --- | --- | --- | --- | --- |
| `page` | `#fafafb` | `#17181a` | `--page` | Outermost app background behind the Studio window. |
| `canvas` | `#f1f2f3` | `#1c1d1f` | `--canvas` | Workspace background. |
| `surface` | `#ffffff` | `#232427` | `--st-surface` | Cards, panels, popovers. |
| `inset` | `#f7f8f9` | `#1f2022` | `--inset` | Recessed areas inside a surface. |
| `hover` | `#f4f5f6` | `#2a2b2e` | `--hover` | Hover fill for rows and ghost buttons. |
| `hover-2` | `#e7e9eb` | `#313236` | `--hover-2` | Pressed / stronger hover fill. |
| `ink` | `#1f2124` | `#f2f3f4` | `--ink` | Primary text. |
| `ink-2` | `#62656b` | `#a5a8ad` | `--ink-2` | Secondary text. |
| `ink-3` | `#9a9da3` | `#6c6f75` | `--ink-3` | Tertiary text, icons, placeholders. |
| `line` | `#ecedef` | `#2e3033` | `--line` | Hairline borders. |
| `line-strong` | `#e0e2e5` | `#3a3c40` | `--line-strong` | Control borders. |
| `field` | `#f2f2f3` | `#2b2c2f` | `--field` | Input fill. |
| `accent` | `#0285ff` | `#3d9aff` | `--st-accent` | The single accent. Primary action fill. |
| `on-accent` | `#ffffff` | `#ffffff` | `--st-on-accent` | Text and icons on the accent fill. |
| `accent-ink` | `#0170dd` | `#7ec0ff` | `--accent-ink` | Accent used as text or icon on surfaces. |
| `green` | `#189a4d` | `#3dbb72` | `--green` | Positive state. |
| `orange` | `#ef720c` | `#f68f3c` | `--orange` | Caution state. |
| `red` | `#e3474c` | `#ee5c61` | `--red` | Error / destructive state. |
| `overlay` | `#10182866` | `#00000099` | `--st-overlay` | Scrim behind modals and sheets. |
| `focus-ring` | `#0285ff66` | `#3d9aff66` | `--st-focus-ring` | Focus-visible ring. |
| `success` | `#189a4d` | `#3dbb72` | `--st-success` | Alias of green. |
| `warning` | `#ef720c` | `#f68f3c` | `--st-warning` | Alias of orange. |
| `danger` | `#e3474c` | `#ee5c61` | `--st-danger` | Alias of red. |

### Radius

| Token | Value | Class | Use |
| --- | --- | --- | --- |
| `chip` | 6px | `rounded-chip` | Chips, small icon buttons, list rows. |
| `control` | 8px | `rounded-control` | Buttons, inputs. |
| `card` | 10px | `rounded-card` | Cards, popovers. |
| `window` | 14px | `rounded-window` | Panels and windows. |
| `pill` | 9999px | `rounded-pill` | Fully rounded pills and avatars. |

### Shadow

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `hairline` | `0 0 0 1px var(--line)` | `0 0 0 1px var(--line)` | Border drawn as a shadow. |
| `btn` | `0 0 0 1px var(--line-strong), 0 1px 2px #1018280d` | `0 0 0 1px var(--line-strong), 0 1px 2px #0000004d` | Outline buttons. |
| `card` | `0 0 0 1px var(--line), 0 1px 2px #1018280a, 0 2px 6px #10182808` | `0 0 0 1px var(--line), 0 1px 2px #0003, 0 2px 6px #0003` | Cards and panels. |
| `popover` | `0 0 0 1px var(--line), 0 8px 24px #1018281a` | `0 0 0 1px var(--line), 0 8px 24px #00000066` | Floating menus and popovers. |

### Space (4px scale)

| Step | px |
| --- | --- |
| `0` | 0 |
| `1` | 4 |
| `2` | 8 |
| `3` | 12 |
| `4` | 16 |
| `5` | 20 |
| `6` | 24 |
| `8` | 32 |
| `10` | 40 |
| `12` | 48 |
| `16` | 64 |
| `20` | 80 |
| `24` | 96 |

### Type sizes

| Token | Size | Line height | Tracking | Class |
| --- | --- | --- | --- | --- |
| `micro` | 11.5px | 16px | 0px | `text-micro` |
| `ui-sm` | 12.5px | 18px | 0px | `text-ui-sm` |
| `ui` | 13px | 20px | 0px | `text-ui` |
| `body` | 14px | 22px | 0px | `text-body` |
| `lead` | 16px | 26px | -0.1px | `text-lead` |
| `h3` | 20px | 28px | -0.2px | `text-h3` |
| `h2` | 28px | 36px | -0.4px | `text-h2` |
| `h1` | 40px | 48px | -0.8px | `text-h1` |
| `display` | 56px | 60px | -1.2px | `text-display` |

### Families and weights

| Token | Value |
| --- | --- |
| family.sans | `Inter, system-ui, -apple-system, sans-serif` |
| family.mono | `ui-monospace, SFMono-Regular, Menlo, monospace` |
| weight.regular | 400 |
| weight.medium | 500 |
| weight.semibold | 600 |

### Motion

| Token | Value | Import |
| --- | --- | --- |
| duration.micro | 140ms | `motion.duration.micro` |
| duration.base | 320ms | `motion.duration.base` |
| duration.panel | 500ms | `motion.duration.panel` |
| duration.exit | 160ms | `motion.duration.exit` |
| ease.out-expo | `cubic-bezier(0.23, 1, 0.32, 1)` | `motion.ease.outExpo` |
| ease.link | `cubic-bezier(0.16, 1, 0.3, 1)` | `motion.ease.link` |
| spring.snappy | 500 / 38 | `motion.spring.snappy` |
| spring.soft | 400 / 32 | `motion.spring.soft` |
| blurReveal | blur 8px, y 8px, stagger 40-70ms | `motion.blurReveal` |

### Gradients

| Token | Kind | CSS | Use |
| --- | --- | --- | --- |
| `soft-surface` | linear | `--st-gradient-soft-surface` / `bg-st-gradient-soft-surface` | Quiet top-to-bottom surface wash for large panels. |
| `accent-glow` | radial | `--st-gradient-accent-glow` / `bg-st-gradient-accent-glow` | Faint radial accent tint behind hero content; never behind body text. |

### Z-index and breakpoints

| Token | Value |
| --- | --- |
| z.base | 0 |
| z.sticky | 10 |
| z.popover | 40 |
| z.modal | 50 |
| z.toast | 60 |
| breakpoint.sm | 640px |
| breakpoint.md | 768px |
| breakpoint.lg | 1024px |
| breakpoint.xl | 1280px |
