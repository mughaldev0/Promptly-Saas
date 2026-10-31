# Phase 2 — Layers Tree

Goal: a full Figma-style Layers panel on the left, built on shared sidebar primitives extracted from the existing Docs navigation panel — **without changing how that panel looks**.

## 2.1 Shared primitives first

- Find the existing left-side Docs/navigation panel (animated window with spring open/close and smooth item motion).
- Extract its shell, row and motion into `src/components/ui/`: `SidebarShell`, `SidebarRow`, `useSidebarMotion`. The Docs panel must look identical after extraction.
- Rebuild the Layers panel on these primitives.

## 2.2 Rows

- 32px rows, 12px indent per level, faint guide lines.
- Each row: chevron (rotates with a spring; children collapse via `grid-template-rows` 0fr→1fr), type icon (lucide: Frame, Square, Circle, Type, Image, Puzzle for widget), name, optional role badge, and on hover/active an eye (visibility) and lock toggle (stays visible once toggled).
- "Agent touched" dot after agent edits.
- Selected row uses a sliding pill (shared `layoutId`, `motion.spring.snappy`) that glides between selections; hovering a row syncs the canvas hover outline.

## 2.3 Behavior

- Click selects; Shift selects a range; Cmd/Ctrl toggles.
- Double-click or F2 renames inline (Enter saves, Esc cancels, unique-name rule applies).
- Drag to reorder and reparent with pointer events: insertion line + nest indicator, auto-scroll while dragging, dropping into an auto-layout frame inserts at the correct index. No drag-and-drop library.
- Keyboard navigation: arrows, Left/Right collapse/expand, Home, End. Selection auto-scrolls into view.
- Search filters and highlights matches; "Collapse all"; breadcrumb of the selected node's path at the top; sticky headers for top-level frames; virtualize past 200 rows.

## 2.4 Context menu

Rename, Duplicate, Delete, Lock, Hide, Wrap in frame, Toggle auto layout, Select children, Copy as JSX, Detach widget (only for detachable widgets), Apply card palette.

## 2.5 Polish

Blur-reveal on first open, reduced motion respected, all text via tokens.

## Tests (vitest)

- Reorder and reparent produce `move_node` ops (one atomic batch each).
- Rename uniqueness enforced.
- Virtualization renders at most the visible rows.

## Acceptance

Layers tree matches the left sidebar motion, with indent, icons, visibility and lock, drag reorder and nesting, search and context menu.
