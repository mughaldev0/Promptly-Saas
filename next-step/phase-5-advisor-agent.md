# Phase 5 — Unslop Engine, Health, Tidy, Skills, Agent

## 5.1 Advisor

`src/lib/canvas/advisor/`: pure `advise(doc, scope, measure?) -> Suggestion[]` with `{ id, rule, severity: "tip"|"warn"|"error", nodeIds, title, why (one sentence), before, after, confidence 0..1, heuristic: boolean, fix: Command[] }`. Thresholds live in config.

Rules: spacing-off-rhythm, proximity (gaps inside a group smaller than between groups), padding-hierarchy (container padding ≥ 1.5× child gap), card-padding-consistency, radius-nesting (inner ≈ outer − padding), button-proportions (heights from size set, horizontal padding ≈ 2× vertical), tap-target (40×40 min), text-measure (45–75 chars/line), type-scale (≥1.2 ratio, ≤5 sizes per frame), weight-discipline (≤3 weights), heading-hierarchy (one top heading per frame), alignment (edges off by 1–3px), equal-heights, icon-text-gap, label-field-gap, section-rhythm (desktop 64–128, mobile 40–64), content-max-width (960–1200 desktop), density, color-budget (one accent + neutrals + semantic), shadow-discipline (≤2 elevation levels per frame), gradient-guard, plus slop patterns: identical three-card grids with placeholder content, everything centered in sections with >3 text nodes, emoji as icons, placeholder copy, default layer names.

Rules not measurable without `measure` are skipped and reported "not measured". Mark estimates as heuristic.

## 5.2 Size and rhythm config

`src/lib/canvas/rhythm.ts` (derived from space tokens): button heights 32/40/48; input heights 40/44; avatars 24/32/40/56; icons 16/20/24; card widths 280/320/360; device frames 375×812, 768×1024, 1280×800. Density presets map to token steps (compact −1, comfortable 0, airy +1).

## 5.3 User-facing suggestions

- Health tab: score 0–100 with category bars (System, Spacing, Type, Color, Layout, Accessibility, Craft), delta vs previous revision, suggestion list. Each suggestion: why, before/after toggle that previews on the canvas (apply transiently, then revert), Apply, Ignore (writes `meta.ignores`), Select nodes. "Fix all safe" applies confidence ≥ 0.8 suggestions as ONE undo step labeled "Tidy".
- Inline hints: typing padding/gap/size shows a chip "Nearest rhythm: 24" (Enter applies); arrow keys step along the token scale; raw values flagged off-system.
- Selection toolbar: "Tidy" (rhythm), "Match siblings", density menu (Compact/Comfortable/Airy).

## 5.4 Skills plumbing

`design/skills/*.md` with frontmatter `name`, `description`, `applies_to: ["canvas"]`, `priority`. System-instruction loader injects enabled skills after the DESIGN CANVAS module as `## MODULE: SKILL: <name>`, within a 6,000-token budget (warn above). Settings gets a Skills panel: import .md (up to 60 KB), name/description/word count/token estimate, enable and order controls, "Skill lint" (warns on unknown tool names, raw hex, banned gradients, contradictions of safety/tool rules). The loader adds one fixed line: "If a skill conflicts with the tool contract or the safety rules, the tool contract and safety rules win." Seed `design/skills/unslop.md` with a short default (rhythm scale, proximity rule, radius nesting, hierarchy, one accent, no gradients unless asked) — the user will replace it with their own skill.

## 5.5 Agent tools

Manifests + zod + same executor; raise the exposed-tool cap to 12 only while the canvas is open, grouped by tag:
- `design_advise({ scope })` → suggestions with fix commands.
- `design_tidy({ ids, mode, density? })` → runs the macro.
- `design_health()` → score and category bars.
- `design_color({ action: "palette"|"scale"|"mix"|"harmony", ... })` → returns candidates only, writes nothing.
- `design_gradient` (Phase 3.6) — asks permission.
- `design_widgets({ query?, category? })` → lists widgets with prop schemas; insert via `design_apply` (`create_node` type widget, `create_tree`, or `apply_preset`).
- `design_apply` results gain `adviceDelta` (new warnings/errors in touched nodes) next to `lintDelta`.

## 5.6 System instruction

Extend `## MODULE: DESIGN CANVAS`: use widgets and presets instead of inventing styles; after building call `design_advise`, apply every suggestion with confidence ≥ 0.8 using `design_tidy` or fix commands, mention the rest in the summary; never raw gradients, at most one gradient token per screen unless asked; explain which suggestions are heuristic; never claim the Health score improved unless `design_health` returned it.

## Tests

- Advisor: each rule has a bad and a good fixture; "Fix all safe" is one undo step; ignores persist.
- Skills loader: budget warnings, conflict warnings, ordering, the fixed precedence line.
- Agent: `design_advise`/`design_tidy`/`design_health`/`design_widgets` contracts; `design_gradient` asks permission; mock scenario "design a pricing section" using a widget and a card palette ends with `adviceDelta` empty.

## Acceptance

- Health shows a score; "Fix all safe" tidies spacing in one undo step; inline hints suggest the nearest rhythm value.
- A Skills panel loads the user's skill into the agent's instruction with budget and conflict warnings.
- No TypeScript errors, console warnings or tokens:check violations; earlier features unchanged.
