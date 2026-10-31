# Phase 3 — Color, Mixer, Gradient Generator, Card Palettes

Optional new dependency: `culori` for color math. Nothing else.

## 3.1 Color library

`src/lib/color/` — pure, typed, tested: OKLCH/sRGB/HSL/HEX conversions, `mix(a, b, t, space = "oklch")`, `scale(base, steps = 11)` (tints/shades, constant hue), `tintNeutral(accent)`, `harmony(base, kind)` (complementary | analogous | triadic | split; lightness and chroma locked to base), `contrast(a, b)`, `nearestToken`, gamut clamping.

## 3.2 Color popover (opens from every color field)

Tabs: **Tokens | Palette | Custom | Mix | Gradient**.
- Tokens: active-set swatches grouped by surfaces, ink, accent, semantic, each with an AA badge against its context.
- Palette: card palettes (style presets) plus a generated 11-step accent scale and accent-tinted neutral scale. Clicking applies a token when one exists; otherwise a custom value flagged off-system, with "Add to token set" (creates a token in a DUPLICATE of the active set — built-ins are never edited).
- Custom: saturation/value area, hue slider, alpha slider (0.05 steps), HEX/RGB/HSL/OKLCH inputs, EyeDropper (feature-detected, Chromium only, hide elsewhere), 12 recent colors, saved swatches (local), paste any CSS color, contrast chips against neighbors, "Snap to nearest token", "Add as token".
- Mix: two colors, ratio slider, OKLCH/sRGB toggle, 3–9 step swatches; Tint/Shade/Tone quick generators (mix with white/black/grey 10–90%); harmony generator. Every swatch can be applied, saved, or added as a token.

## 3.3 Card palettes

Presets generated from the ACTIVE token set (never hard-coded hex): Neutral, Inset, Outline, Inverted, Accent tint, Success tint, Warning tint, Danger tint. Tints = `mix` at 8–12% into the surface; missing tokens offered as draft tokens. Every preset must pass AA for its text colors — test in light AND dark. Palette strip in Properties for frames/rects/cards; clicking applies via `apply_preset` (one undo step). "Save current style as preset" stores locally.

## 3.4 Gradient model (already partly in place from Phase 0)

`GradientDef { kind: linear|radial|conic, angle (linear snaps to 15°, free for humans), center/shape (radial), stops: { color: ColorRef|RawColor, at: 0..100 }[] (2–5), interpolation: "oklch"|"srgb" (default oklch) }`. `GradientRef = { gradient: "name" } | { rawGradient }` — raw is human-only, flagged off-system. Phase 0 already added the `gradient` token group, generated CSS, Token Library category, DTCG import/export, and lint; verify all of it end-to-end here.

## 3.5 Gradient editor (Gradient tab + Token Library)

- Preview bar with draggable stops (click bar to add; drag out or Delete to remove; max 5), per-stop color picker and position field, angle dial with snapping, radial center picker, type switch, Reverse and Rotate 90 buttons, interpolation toggle (OKLCH recommended), live preview on a sample card and button.
- Presets from the active token set (no hard-coded hex): Soft surface, Accent glow (radial, low alpha), Duotone ink, Subtle sheen, Dawn. "Save as gradient token" asks for a name.
- **Gradient Guard** (runs live, as a lint rule, and on token creation; thresholds in config): flag purple→blue (OKLCH hues ~240–310, chroma > 0.12, differing hue), pink→orange (~340–60), rainbow (≥3 stops spanning > 90° hue), lightness delta > 30% (humans warned; agents blocked above 18%), any gradient behind text failing AA at worst-case luminance. Each finding says why and offers a one-click fix.
- Rendering: `linear-gradient(<angle>deg in oklch, ...)` plus a computed 8-stop sRGB fallback. The rasterizer and JSX/Tailwind export use the same output.

## 3.6 Agent permissions

Agent may use gradient TOKENS only. New tool `design_gradient({ name, preset | stops })` proposes a gradient token, runs the Guard, requires user confirmation (permission `ask`) with a before/after preview card.

## Tests

- mix/scale/harmony/contrast against known values; gamut clamping.
- Every card palette passes AA in light and dark for several token sets.
- Guard fixtures (purple-blue, pink-orange, rainbow, big lightness delta, text-over-gradient failing AA) each flagged; good gradients pass; agents cannot use raw gradients; CSS output includes the `in oklch` form and the sRGB fallback.

## Acceptance

I can color a card with a Card palette, a custom color, a mixed color or a gradient, and save any of them as a token. Gradient generator works with draggable stops and OKLCH interpolation; bad gradients are flagged with one-click fixes.
