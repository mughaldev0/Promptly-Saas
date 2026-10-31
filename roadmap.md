# Roadmap

## Design token system and Token Library
- [x] design/tokens.json, generator (CSS, TS, Tailwind extension, DESIGN.md), tokens:build / tokens:check
- [x] checkDesign linter (12 rules), ESLint rule, Vitest gate, REPORT.md, baseline lock-in of existing code
- [x] Safe migration of one-off sizes, radii and motion values (identical look)
- [x] Agent: check_design tool, finish gate, Design check plan step, red/green card, Files badges, DESIGN TOKENS module, seeded token files
- [x] .lovable/rules.md, AGENTS.md, CLAUDE.md; dev-only /design-system style guide
- [x] Token Library: model, store (IndexedDB + memory), validation with auto-fix, diff, importers/exporters, applyTokenSet, agent list/compare/pick tools
- [x] Tokens tab in Studio workspace and /tokens page
- [ ] Gradually clean the 875 locked-in violations in older pages (only when asked)

## Agent engine + Thinking tab + Token creation (spec: pasted-7.md)
- [x] Part A: precise tool-call engine (manifest, router, validate, scheduler, result-shaper, adapters, plugins, utils/ai, tests)
- [x] Part B: Thinking tab (trace store, timeline, usage, filters, chat summary line)
- [x] Part C: easier token creation (quick create, describe-it, remix, inline fixes) + Token Studio coming-soon + handoff contract
- [x] Suggest core features to add (final reply)

## Canvas agent (uploaded spec)
- [x] Builder preview button + basic canvas editor, atomic batches, snapping, conflicts, undo, mock pricing agent
- [x] Builder opens in a new tab (/tokens/studio/builder), still gated by builder-access
- [x] Full editor: collapsible layers, drag & drop + tool placement, bottom toolbar, top bar, full properties (fill/stroke/radius/size/layout/gap/padding/margin), duplicate/delete, export
- [x] Figma-style canvas: infinite pan/zoom (canvas-view.ts), grid + snapping, click-drag shape drawing, right-click create menu, card tool with shadow tokens, same-tab open, fixed top toolbar
- [x] Kill-AI-Slop skill (design/NO-SLOP.md) wired as advisory slop warnings + one-click fixes in the Token Editor (slop.ts)
- [x] Real agent tools: design_get_tree + design_apply on a shared canvas session (canvas-session.ts), registered behind the canvas flag; tool calls flow into the Thinking trace like any other tool
- [x] Chat handoff: builder "Send to chat" snapshots the scene and opens /studio?design=canvas with a Design reference chip (DesignChip)
- [ ] Live Studio↔canvas co-editing demo (agent-driven design_apply visible on the open builder)
