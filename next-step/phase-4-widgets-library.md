# Phase 4 — Right Side Tabs and the Library

## 4.1 Right-side tabs

The right side becomes tabs with the sliding spring indicator and blur cross-fade (existing Tabs recipe): **Design (Properties) | Library | Health** (Health lands in Phase 5). Collapsible, same panel motion as Layers.

## 4.2 Widget registry

`src/lib/canvas/widgets/`: `WidgetDef { id, name, category, tags, version, mode: "layers" | "widget", defaultSize, propsSchema (zod), defaults, controls: ControlSpec[], component, renderStatic(props), toCode(props) -> { jsx, css?, imports[] }, buildTree?(props), detachable?, migrate? }`.
- Controls generate the tweak UI automatically: segmented, slider, toggle, text, token picker, easing picker, spring editor (stiffness 200–700, damping 20–50), duration slider (80–1200 ms).
- Every widget must use motion tokens and honor `prefers-reduced-motion` (reduced motion renders the final state).
- Phase 0 validation already enforces `WIDGET_UNKNOWN`, version `migrate()`, the 60-widget cap — wire the registry into it.

## 4.3 Initial catalog (~28; reuse existing components where they exist)

- Buttons: Primary, Outline, Ghost, Icon, Expanding pill, Loading button.
- Loaders: Spinner ring, Three dots, Bars, Shimmer text, Skeleton lines, Progress line, Thinking trace (the four `thinking.tsx` variants), Voice bubble (light and dark).
- Motion: Blur-reveal text (word or letter), Fade-up stagger list, Spring pop, Sliding tab indicator, Accordion item, Toggle morph, Count-up number, Social-proof pill.
- Feedback: Success check pop, Tooltip, Approval card.
- Inputs: Text field with floating label, Search field, Checkbox, Segmented control.
- Cards: Pricing card, Feature card, Stat card (static compositions).

Buttons, inputs and cards use mode `"layers"` (inserted as normal editable nodes through `create_tree`) and are detachable. Animated pieces use mode `"widget"`.

## 4.4 Library tab

Search, category chips, favorites (local), recent. Each tile shows a live preview that animates only on hover or when its Play button is pressed (one at a time; IntersectionObserver pauses off-screen tiles). Selecting a tile opens a TWEAK panel under it: generated controls, trigger select, big Play/Replay with loop toggle, Reset, "Copy code" (from `toCode`). Changing a value updates the preview live.

## 4.5 Drag and drop (pointer events — no library)

Dragging a tile creates a ghost following the pointer; the stage highlights the target frame; inside auto layout an insertion line shows the index; dropping creates the element in ONE transaction (`create_tree` for layers mode, `create_node` type widget for widget mode), selects it, plays a one-time highlight. Click/Enter on a tile adds it into the selected frame, or at viewport center in a new frame. Dropping outside any frame creates a new top-level frame around it. Esc cancels a drag.

## 4.6 Widget on canvas

Static poster when idle (animations paused in Edit mode); small Play button on hover/selection; Preview mode plays all by trigger. Properties show generated controls plus trigger, "Detach to layers" (if detachable), "Copy code". Widgets are atoms in the Layers tree and lint.

## Tests

- Every registered widget validates its defaults, renders statically, produces code, respects reduced motion.
- Drag and drop creates exactly one transaction.
- Layers-mode widgets detach correctly.

## Acceptance

Right side has Design, Library and Health tabs; I can preview loaders and buttons with Play, tweak values, drag them onto the canvas, and tweak them again there.
