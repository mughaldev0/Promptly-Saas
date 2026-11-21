# Repository map

Generated path inventory from the checkout for this documentation handoff. Core architecture files were read; this is **not** a claim that every listed file was individually audited. Read affected files and their callers/tests before implementation. No environment values, private metadata or credentials are included.

## Important entry points

| Path | Responsibility |
| --- | --- |
| `src/App.tsx` | Authoritative current routes and public/standalone layout boundaries. |
| `src/main.tsx` | React entry, global CSS order and active token restoration. |
| `src/contexts/AuthContext.tsx` | Browser-only demo accounts; not secure production auth. |
| `src/pages/Studio.tsx` | Studio reducer orchestration and context/tool/UI integration. |
| `src/components/tokens/CanvasPreview.tsx` | Private canvas pointer interactions, layers/properties/toolbar. |
| `src/lib/agent/agent.ts` | AgentTransport boundary, local mock and HTTP stub. |
| `src/lib/agent/executor.ts` | Tool calls, permission preset, validation and turn execution. |
| `src/lib/agent/prompts/loader.ts` | Vite raw instruction import, modules/catalog/version assembly. |
| `src/lib/context/model/types.ts` | Text/usage/done ChatModel interface. |
| `src/lib/context/model/registry.ts` | Mock default; injected model registration. |
| `src/lib/design/library/apply.ts` | Validate/runtime CSS/virtual file apply and active set persistence. |
| `src/lib/studio/canvas-doc.ts` | Pure commands, v2 migration, atomic history and conflicts. |
| `src/lib/studio/canvas-session.ts` | Shared editor/agent in-memory document subscription/commit. |
| `design/tokens.json` | Canonical token source; only deliberate token changes. |
| `design/DESIGN.md` | Generated authoritative design guide; read, do not hand-edit. |
| `design/DESIGN.sections.md` | Editable design guide section source. |
| `design/baseline.json` | Locked prior design violations; do not extend manually. |
| `scripts/build-tokens.mjs` | Generate/check token outputs. |
| `scripts/check-tokens.mjs` | Design violation gate. |
| `tailwind.config.ts` | Legacy plus generated token extension. |
| `vite.config.ts` | Supported preview configuration, alias and module workers. |
| `package.json` | Installed dependencies and test/token scripts. |
| `AGENTS.md` | Current architecture/preservation rules. |
| `roadmap.md` | Current documentation request and paused implementation backlog. |

## Routes and screen implementations

Existing page layouts and route behavior; preserve styling.

- `src/pages/BuilderPreview.tsx` — Read this module and direct callers before changing this feature.
- `src/pages/DesignSystem.tsx` — Read this module and direct callers before changing this feature.
- `src/pages/Docs.tsx` — Read this module and direct callers before changing this feature.
- `src/pages/Ideas.tsx` — Read this module and direct callers before changing this feature.
- `src/pages/Info.tsx` — Read this module and direct callers before changing this feature.
- `src/pages/Landing.tsx` — Read this module and direct callers before changing this feature.
- `src/pages/NotFound.tsx` — Read this module and direct callers before changing this feature.
- `src/pages/Stacks.tsx` — Read this module and direct callers before changing this feature.
- `src/pages/Studio.tsx` — Studio reducer orchestration and context/tool/UI integration.
- `src/pages/Tokens.tsx` — Read this module and direct callers before changing this feature.
- `src/pages/auth/ForgotPassword.tsx` — Read this module and direct callers before changing this feature.
- `src/pages/auth/Login.tsx` — Read this module and direct callers before changing this feature.
- `src/pages/auth/ResetPassword.tsx` — Read this module and direct callers before changing this feature.
- `src/pages/auth/Signup.tsx` — Read this module and direct callers before changing this feature.

## UI and feature components

Existing reusable UI/feature view; inspect before creating substitutes.

- `src/components/NavLink.tsx` — Read this module and direct callers before changing this feature.
- `src/components/docs/DocBlocks.tsx` — Read this module and direct callers before changing this feature.
- `src/components/docs/DocPage.tsx` — Read this module and direct callers before changing this feature.
- `src/components/docs/DocPagination.tsx` — Read this module and direct callers before changing this feature.
- `src/components/docs/DocsSidebar.tsx` — Read this module and direct callers before changing this feature.
- `src/components/docs/DocsTopBar.tsx` — Read this module and direct callers before changing this feature.
- `src/components/docs/OnThisPage.tsx` — Read this module and direct callers before changing this feature.
- `src/components/docs/SidebarSearch.tsx` — Read this module and direct callers before changing this feature.
- `src/components/docs/SidebarTree.tsx` — Read this module and direct callers before changing this feature.
- `src/components/docs/docs.css` — Read this module and direct callers before changing this feature.
- `src/components/ideas/ActiveFilters.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ideas/BlobSelect.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ideas/ChipMultiSelect.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ideas/EmptyState.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ideas/FilterPanel.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ideas/IdeaCard.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ideas/IdeaGrid.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ideas/IdeaSearch.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ideas/ideas.css` — Read this module and direct callers before changing this feature.
- `src/components/landing/DemoChat.tsx` — Read this module and direct callers before changing this feature.
- `src/components/landing/DemoCursor.tsx` — Read this module and direct callers before changing this feature.
- `src/components/landing/DemoWindow.tsx` — Read this module and direct callers before changing this feature.
- `src/components/landing/DemoWorkspace.tsx` — Read this module and direct callers before changing this feature.
- `src/components/landing/LiveDemo.tsx` — Read this module and direct callers before changing this feature.
- `src/components/landing/live-demo.css` — Read this module and direct callers before changing this feature.
- `src/components/layout/Footer.tsx` — Read this module and direct callers before changing this feature.
- `src/components/layout/Navbar.tsx` — Read this module and direct callers before changing this feature.
- `src/components/layout/PublicLayout.tsx` — Read this module and direct callers before changing this feature.
- `src/components/layout/page-shell.tsx` — Read this module and direct callers before changing this feature.
- `src/components/stacks/CompareModal.tsx` — Read this module and direct callers before changing this feature.
- `src/components/stacks/Recommender.tsx` — Read this module and direct callers before changing this feature.
- `src/components/stacks/StackDrawer.tsx` — Read this module and direct callers before changing this feature.
- `src/components/stacks/StackTray.tsx` — Read this module and direct callers before changing this feature.
- `src/components/stacks/StarterStacks.tsx` — Read this module and direct callers before changing this feature.
- `src/components/stacks/SuggestToolModal.tsx` — Read this module and direct callers before changing this feature.
- `src/components/stacks/ToolCard.tsx` — Read this module and direct callers before changing this feature.
- `src/components/stacks/ToolFilters.tsx` — Read this module and direct callers before changing this feature.
- `src/components/stacks/ToolGrid.tsx` — Read this module and direct callers before changing this feature.
- `src/components/stacks/ToolVisuals.tsx` — Read this module and direct callers before changing this feature.
- `src/components/stacks/stacks.css` — Read this module and direct callers before changing this feature.
- `src/components/studio/AgentFeed.tsx` — Read this module and direct callers before changing this feature.
- `src/components/studio/ChainView.tsx` — Read this module and direct callers before changing this feature.
- `src/components/studio/ChatPane.tsx` — Read this module and direct callers before changing this feature.
- `src/components/studio/ContextInspector.tsx` — Read this module and direct callers before changing this feature.
- `src/components/studio/DesignChip.tsx` — Read this module and direct callers before changing this feature.
- `src/components/studio/FilesView.tsx` — Read this module and direct callers before changing this feature.
- `src/components/studio/InputsView.tsx` — Read this module and direct callers before changing this feature.
- `src/components/studio/MessageActions.tsx` — Read this module and direct callers before changing this feature.
- `src/components/studio/NodeCard.tsx` — Read this module and direct callers before changing this feature.
- `src/components/studio/PlanChecklist.tsx` — Read this module and direct callers before changing this feature.
- `src/components/studio/QueuePills.tsx` — Read this module and direct callers before changing this feature.
- `src/components/studio/ReplyAudioBubble.tsx` — Read this module and direct callers before changing this feature.
- `src/components/studio/ReplyExportBubble.tsx` — Read this module and direct callers before changing this feature.
- `src/components/studio/ThinkingView.tsx` — Read this module and direct callers before changing this feature.
- `src/components/studio/ToolCallCard.tsx` — Read this module and direct callers before changing this feature.
- `src/components/studio/TurnSummaryLine.tsx` — Read this module and direct callers before changing this feature.
- `src/components/studio/WorkspacePanel.tsx` — Read this module and direct callers before changing this feature.
- `src/components/studio/chat-enhancements.css` — Read this module and direct callers before changing this feature.
- `src/components/studio/primitives.tsx` — Read this module and direct callers before changing this feature.
- `src/components/tokens/CanvasPreview.tsx` — Private canvas pointer interactions, layers/properties/toolbar.
- `src/components/tokens/ImportFlow.tsx` — Read this module and direct callers before changing this feature.
- `src/components/tokens/LibraryGrid.tsx` — Read this module and direct callers before changing this feature.
- `src/components/tokens/PreviewStrip.tsx` — Read this module and direct callers before changing this feature.
- `src/components/tokens/QuickCreate.tsx` — Read this module and direct callers before changing this feature.
- `src/components/tokens/SetSwitcher.tsx` — Read this module and direct callers before changing this feature.
- `src/components/tokens/StudioSoon.tsx` — Read this module and direct callers before changing this feature.
- `src/components/tokens/TokenEditor.tsx` — Read this module and direct callers before changing this feature.
- `src/components/tokens/TokenLibrary.tsx` — Read this module and direct callers before changing this feature.
- `src/components/tokens/parts.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/accordion-feature-section.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/accordion.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/alert-dialog.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/alert.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/animated-caret-field.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/animated-group.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/animated-letters.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/animated-search.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/approval-card.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/aspect-ratio.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/avatar.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/badge.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/bento-grid.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/blur-reveal.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/breadcrumb.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/browsing-chip.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/browsing.css` — Read this module and direct callers before changing this feature.
- `src/components/ui/button.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/calendar.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/card.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/carousel.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/chart.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/chatgpt-prompt-input.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/checkbox.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/collapsible.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/command.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/context-menu.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/dialog.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/drawer.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/dropdown-menu.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/form.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/hover-card.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/input-otp.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/input.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/label.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/letter-reveal.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/menubar.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/navigation-menu.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/pagination.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/popover.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/progress.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/radio-group.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/resizable.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/scroll-area.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/select.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/separator.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/sheet.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/sidebar.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/skeleton.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/slider.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/social-proof-pill.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/sonner.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/switch.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/table.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/tabs.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/testimonials-columns.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/text-reveal-faqs.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/textarea.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/thinking.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/toast.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/toaster.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/toggle-group.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/toggle.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/tooltip.tsx` — Read this module and direct callers before changing this feature.
- `src/components/ui/use-toast.ts` — Read this module and direct callers before changing this feature.
- `src/components/ui/voice-bubble.tsx` — Read this module and direct callers before changing this feature.

## Hooks and contexts

Client state/persistence/playback binding; preserve public contracts.

- `src/hooks/use-browsing.ts` — Read this module and direct callers before changing this feature.
- `src/hooks/use-conversation.ts` — Read this module and direct callers before changing this feature.
- `src/hooks/use-idea-filters.ts` — Read this module and direct callers before changing this feature.
- `src/hooks/use-message-audio.ts` — Read this module and direct callers before changing this feature.
- `src/hooks/use-mobile.tsx` — Read this module and direct callers before changing this feature.
- `src/hooks/use-reply-export.ts` — Read this module and direct callers before changing this feature.
- `src/hooks/use-speech.ts` — Read this module and direct callers before changing this feature.
- `src/hooks/use-stack.ts` — Read this module and direct callers before changing this feature.
- `src/hooks/use-studio-history.ts` — Read this module and direct callers before changing this feature.
- `src/hooks/use-toast.ts` — Read this module and direct callers before changing this feature.
- `src/hooks/use-token-library.ts` — Read this module and direct callers before changing this feature.
- `src/hooks/use-tool-filters.ts` — Read this module and direct callers before changing this feature.
- `src/hooks/use-trace.ts` — Read this module and direct callers before changing this feature.

## Agent execution

Tool/transport/context/tracing boundary; do not replace engine.

- `src/lib/agent/agent.ts` — AgentTransport boundary, local mock and HTTP stub.
- `src/lib/agent/builder.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/config.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/engine/adapters/anthropic.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/engine/adapters/index.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/engine/adapters/internal.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/engine/adapters/json-schema.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/engine/adapters/langchain.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/engine/adapters/mcp.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/engine/adapters/openai.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/engine/index.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/engine/manifest.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/engine/plugins.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/engine/result-shaper.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/engine/router.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/engine/scheduler.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/engine/validate.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/events.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/executor.ts` — Tool calls, permission preset, validation and turn execution.
- `src/lib/agent/fs/config.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/fs/diff.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/fs/history.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/fs/index.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/fs/indexeddb.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/fs/language.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/fs/memory.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/fs/path.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/fs/seed.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/fs/types.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/plan.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/prompts/loader.ts` — Vite raw instruction import, modules/catalog/version assembly.
- `src/lib/agent/prompts/system-instruction.md` — Read this module and direct callers before changing this feature.
- `src/lib/agent/providers/brave.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/providers/exa.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/providers/firecrawl.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/providers/mock.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/providers/registry.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/providers/serper.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/providers/tavily.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/providers/types.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/tools/ask-user.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/tools/design-tools.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/tools/errors.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/tools/extract.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/tools/file-tools.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/tools/index.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/tools/read-page.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/tools/registry.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/tools/token-tools.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/tools/web-search.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/trace.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/ui-bridge.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/usage.ts` — Read this module and direct callers before changing this feature.
- `src/lib/agent/zip.ts` — Read this module and direct callers before changing this feature.

## Context engine

Pure history/layer/budget/pipeline/model/store module.

- `src/lib/context/builder/budget.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/builder/context-builder.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/builder/explain.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/config.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/engine.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/events.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/history/history.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/history/manager.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/history/tree.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/ids.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/index.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/layers/chain.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/layers/memory.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/layers/project.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/layers/retrieval.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/layers/system.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/model/langchain.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/model/mock.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/model/registry.ts` — Mock default; injected model registration.
- `src/lib/context/model/types.ts` — Text/usage/done ChatModel interface.
- `src/lib/context/pipeline/index.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/pipeline/middleware/budget.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/pipeline/middleware/inject-guard.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/pipeline/middleware/persist.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/pipeline/middleware/redact.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/pipeline/middleware/retry.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/pipeline/middleware/stream.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/pipeline/middleware/telemetry.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/pipeline/middleware/timeout.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/pipeline/middleware/validate.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/pipeline/pipeline.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/pipeline/types.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/serialize/anthropic.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/serialize/index.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/serialize/langchain.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/serialize/openai.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/store/index.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/store/local.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/store/memory.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/store/types.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/strategies/hybrid.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/strategies/index.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/strategies/sliding-window.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/strategies/summarize.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/strategies/types.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/strategies/units.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/tokens/counter.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/tokens/estimate.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/tokens/index.ts` — Read this module and direct callers before changing this feature.
- `src/lib/context/types.ts` — Read this module and direct callers before changing this feature.

## Partial LLM core

Incomplete provider protocol/client module; baseline recovery first.

- `src/lib/llm/capabilities.ts` — Read this module and direct callers before changing this feature.
- `src/lib/llm/chat-model-adapter.ts` — Read this module and direct callers before changing this feature.
- `src/lib/llm/client.ts` — Read this module and direct callers before changing this feature.
- `src/lib/llm/index.ts` — Read this module and direct callers before changing this feature.
- `src/lib/llm/normalize-errors.ts` — Read this module and direct callers before changing this feature.
- `src/lib/llm/protocols/anthropic.ts` — Read this module and direct callers before changing this feature.
- `src/lib/llm/protocols/openai.ts` — Read this module and direct callers before changing this feature.
- `src/lib/llm/sse.ts` — Read this module and direct callers before changing this feature.
- `src/lib/llm/tool-fallback.ts` — Read this module and direct callers before changing this feature.
- `src/lib/llm/types.ts` — Read this module and direct callers before changing this feature.

## Design/token domain

Canonical generation/check/library logic or generated token bindings.

- `src/lib/design/check-core.d.ts` — Read this module and direct callers before changing this feature.
- `src/lib/design/check-core.js` — Read this module and direct callers before changing this feature.
- `src/lib/design/check.ts` — Read this module and direct callers before changing this feature.
- `src/lib/design/library/apply.ts` — Validate/runtime CSS/virtual file apply and active set persistence.
- `src/lib/design/library/builtins.ts` — Read this module and direct callers before changing this feature.
- `src/lib/design/library/color.ts` — Read this module and direct callers before changing this feature.
- `src/lib/design/library/diff.ts` — Read this module and direct callers before changing this feature.
- `src/lib/design/library/generate.ts` — Read this module and direct callers before changing this feature.
- `src/lib/design/library/index.ts` — Read this module and direct callers before changing this feature.
- `src/lib/design/library/io/css.ts` — Read this module and direct callers before changing this feature.
- `src/lib/design/library/io/dtcg.ts` — Read this module and direct callers before changing this feature.
- `src/lib/design/library/io/export.ts` — Read this module and direct callers before changing this feature.
- `src/lib/design/library/io/figma.ts` — Read this module and direct callers before changing this feature.
- `src/lib/design/library/io/index.ts` — Read this module and direct callers before changing this feature.
- `src/lib/design/library/io/mapping.ts` — Read this module and direct callers before changing this feature.
- `src/lib/design/library/io/sanitize.ts` — Read this module and direct callers before changing this feature.
- `src/lib/design/library/io/tailwind.ts` — Read this module and direct callers before changing this feature.
- `src/lib/design/library/schema.ts` — Read this module and direct callers before changing this feature.
- `src/lib/design/library/slop.ts` — Read this module and direct callers before changing this feature.
- `src/lib/design/library/store.ts` — Read this module and direct callers before changing this feature.
- `src/lib/design/library/types.ts` — Read this module and direct callers before changing this feature.
- `src/lib/design/library/validate.ts` — Read this module and direct callers before changing this feature.
- `src/lib/design/token-core.d.ts` — Read this module and direct callers before changing this feature.
- `src/lib/design/token-core.js` — Read this module and direct callers before changing this feature.
- `src/lib/design/tokens.ts` — Generated; never hand-edit.

## Canvas domain

Shared schema/commands/session/math and private access controls.

- `src/lib/studio/builder-access.ts` — Read this module and direct callers before changing this feature.
- `src/lib/studio/canvas-doc.ts` — Pure commands, v2 migration, atomic history and conflicts.
- `src/lib/studio/canvas-session.ts` — Shared editor/agent in-memory document subscription/commit.
- `src/lib/studio/canvas-view.ts` — Read this module and direct callers before changing this feature.
- `src/lib/studio/design-tools.ts` — Read this module and direct callers before changing this feature.
- `src/lib/studio/export-for-ai.ts` — Read this module and direct callers before changing this feature.
- `src/lib/studio/fixtures.ts` — Read this module and direct callers before changing this feature.
- `src/lib/studio/flags.ts` — Read this module and direct callers before changing this feature.
- `src/lib/studio/import-ready.ts` — Read this module and direct callers before changing this feature.
- `src/lib/studio/mock-design-agent.ts` — Read this module and direct callers before changing this feature.
- `src/lib/studio/paint.ts` — Read this module and direct callers before changing this feature.
- `src/lib/studio/presets.ts` — Read this module and direct callers before changing this feature.
- `src/lib/studio/scene.ts` — Read this module and direct callers before changing this feature.
- `src/lib/studio/transform.ts` — Read this module and direct callers before changing this feature.
- `src/lib/studio/validate.ts` — Read this module and direct callers before changing this feature.
- `src/lib/studio/view-design-tool.ts` — Read this module and direct callers before changing this feature.

## Widgets

Widget registry scaffold; full catalog is backlog.

- `src/lib/canvas/widgets/registry.ts` — Read this module and direct callers before changing this feature.

## Speech/export

Actual export synthesis/encoding/worker module; browser-only boundaries.

- `src/lib/tts/browser.ts` — Read this module and direct callers before changing this feature.
- `src/lib/tts/demo-export.ts` — Read this module and direct callers before changing this feature.
- `src/lib/tts/encode.ts` — Read this module and direct callers before changing this feature.
- `src/lib/tts/engine.ts` — Read this module and direct callers before changing this feature.
- `src/lib/tts/export-reducer.ts` — Read this module and direct callers before changing this feature.
- `src/lib/tts/export.ts` — Read this module and direct callers before changing this feature.
- `src/lib/tts/index.ts` — Read this module and direct callers before changing this feature.
- `src/lib/tts/peaks.ts` — Read this module and direct callers before changing this feature.
- `src/lib/tts/prepare.ts` — Read this module and direct callers before changing this feature.
- `src/lib/tts/providers.ts` — Read this module and direct callers before changing this feature.
- `src/lib/tts/registry.ts` — Read this module and direct callers before changing this feature.
- `src/lib/tts/text.ts` — Read this module and direct callers before changing this feature.
- `src/lib/tts/tts-worker.ts` — Read this module and direct callers before changing this feature.
- `src/lib/tts/types.ts` — Read this module and direct callers before changing this feature.

## Tests

Existing deterministic regression suite; keep and extend.

- `tests/context/budget.test.ts` — Behavior regression test; run when changing related logic.
- `tests/context/history.test.ts` — Behavior regression test; run when changing related logic.
- `tests/context/pipeline.test.ts` — Behavior regression test; run when changing related logic.
- `tests/context/serialize.test.ts` — Behavior regression test; run when changing related logic.
- `tests/design/agent-design.test.ts` — Behavior regression test; run when changing related logic.
- `tests/design/canvas-doc.test.ts` — Behavior regression test; run when changing related logic.
- `tests/design/canvas-tools.test.ts` — Behavior regression test; run when changing related logic.
- `tests/design/canvas-v2.test.ts` — Behavior regression test; run when changing related logic.
- `tests/design/canvas-view.test.ts` — Behavior regression test; run when changing related logic.
- `tests/design/generate.test.ts` — Behavior regression test; run when changing related logic.
- `tests/design/library.test.ts` — Behavior regression test; run when changing related logic.
- `tests/design/slop.test.ts` — Behavior regression test; run when changing related logic.
- `tests/design/tokens.test.ts` — Behavior regression test; run when changing related logic.
- `tests/engine/engine.test.ts` — Behavior regression test; run when changing related logic.
- `tests/llm/anthropic.test.ts` — Behavior regression test; run when changing related logic.
- `tests/llm/errors.test.ts` — Behavior regression test; run when changing related logic.
- `tests/llm/openai.test.ts` — Behavior regression test; run when changing related logic.
- `tests/llm/sse.test.ts` — Behavior regression test; run when changing related logic.
- `tests/llm/tool-fallback.test.ts` — Behavior regression test; run when changing related logic.
- `tests/studio/transform.test.ts` — Behavior regression test; run when changing related logic.
- `tests/trace/trace.test.ts` — Behavior regression test; run when changing related logic.
- `tests/tts/export.test.tsx` — Behavior regression test; run when changing related logic.

## Design documents

Token rules/spec/enforcement source; generated outputs not hand-edited.

- `design/CANVAS_SPEC.md` — Read this module and direct callers before changing this feature.
- `design/DESIGN.md` — Generated authoritative design guide; read, do not hand-edit.
- `design/DESIGN.sections.md` — Editable design guide section source.
- `design/NO-SLOP.md` — Read this module and direct callers before changing this feature.
- `design/REPORT.md` — Read this module and direct callers before changing this feature.
- `design/allowlist.json` — Read this module and direct callers before changing this feature.
- `design/baseline.json` — Locked prior design violations; do not extend manually.
- `design/tokens.json` — Canonical token source; only deliberate token changes.

## Existing documentation

Behavior/spec reference; keep both canvas specs synchronized.

- `docs/BROWSING.md` — Read this module and direct callers before changing this feature.
- `docs/CANVAS_SPEC.md` — Read this module and direct callers before changing this feature.
- `docs/CONTEXT.md` — Read this module and direct callers before changing this feature.
- `docs/TOOLS.md` — Read this module and direct callers before changing this feature.
- `docs/VOICE.md` — Read this module and direct callers before changing this feature.

## Canvas handoff

Detailed unfinished canvas phase instructions.

- `next-step/01-design-system.md` — Read this module and direct callers before changing this feature.
- `next-step/02-architecture.md` — Read this module and direct callers before changing this feature.
- `next-step/03-current-state.md` — Read this module and direct callers before changing this feature.
- `next-step/README.md` — Read this module and direct callers before changing this feature.
- `next-step/phase-2-layers-tree.md` — Read this module and direct callers before changing this feature.
- `next-step/phase-3-color-gradient.md` — Read this module and direct callers before changing this feature.
- `next-step/phase-4-widgets-library.md` — Read this module and direct callers before changing this feature.
- `next-step/phase-5-advisor-agent.md` — Read this module and direct callers before changing this feature.

## Token/motion styles

Generated token output or scoped token library styling.

- `src/styles/token-library.css` — Read this module and direct callers before changing this feature.
- `src/styles/tokens.generated.css` — Generated; never hand-edit.
- `src/styles/tokens.tailwind.generated.ts` — Generated; never hand-edit.

## Scripts

Existing generator/check command implementation.

- `scripts/build-tokens.mjs` — Generate/check token outputs.
- `scripts/check-tokens.mjs` — Design violation gate.

## Other source modules

- `src/App.css` — Shared source/data/style; inspect affected consumers before edits.
- `src/assets/cloudly-calendar.png` — Original media/pointer asset; preserve byte content and rendered framing.
- `src/assets/cloudly-files.png` — Original media/pointer asset; preserve byte content and rendered framing.
- `src/assets/cloudly-team.png` — Original media/pointer asset; preserve byte content and rendered framing.
- `src/assets/hero-clouds-bg.png` — Original media/pointer asset; preserve byte content and rendered framing.
- `src/assets/hero-dashboard-frame.png` — Original media/pointer asset; preserve byte content and rendered framing.
- `src/assets/social-proof-alex.asset.json` — Original media/pointer asset; preserve byte content and rendered framing.
- `src/assets/social-proof-jordan.asset.json` — Original media/pointer asset; preserve byte content and rendered framing.
- `src/assets/social-proof-sam.asset.json` — Original media/pointer asset; preserve byte content and rendered framing.
- `src/assets/social-proof-taylor.asset.json` — Original media/pointer asset; preserve byte content and rendered framing.
- `src/index.css` — Shared source/data/style; inspect affected consumers before edits.
- `src/integrations/supabase/client.ts` — Managed generated integration; do not hand-edit or read credentials into exports.
- `src/integrations/supabase/previewAuthStorage.ts` — Managed generated integration; do not hand-edit or read credentials into exports.
- `src/integrations/supabase/types.ts` — Managed generated integration; do not hand-edit or read credentials into exports.
- `src/lib/chain.ts` — Shared source/data/style; inspect affected consumers before edits.
- `src/lib/demo-script.ts` — Shared source/data/style; inspect affected consumers before edits.
- `src/lib/demo-timeline.ts` — Shared source/data/style; inspect affected consumers before edits.
- `src/lib/docs.ts` — Shared source/data/style; inspect affected consumers before edits.
- `src/lib/ideas.ts` — Shared source/data/style; inspect affected consumers before edits.
- `src/lib/prompts.ts` — Shared source/data/style; inspect affected consumers before edits.
- `src/lib/recommend.ts` — Shared source/data/style; inspect affected consumers before edits.
- `src/lib/studio-reducer.ts` — Shared source/data/style; inspect affected consumers before edits.
- `src/lib/tools.ts` — Shared source/data/style; inspect affected consumers before edits.
- `src/lib/utils/ai/async.ts` — Shared source/data/style; inspect affected consumers before edits.
- `src/lib/utils/ai/events.ts` — Shared source/data/style; inspect affected consumers before edits.
- `src/lib/utils/ai/hash.ts` — Shared source/data/style; inspect affected consumers before edits.
- `src/lib/utils/ai/index.ts` — Shared source/data/style; inspect affected consumers before edits.
- `src/lib/utils/ai/json.ts` — Shared source/data/style; inspect affected consumers before edits.
- `src/lib/utils/ai/redact.ts` — Shared source/data/style; inspect affected consumers before edits.
- `src/lib/utils/ai/tokens.ts` — Shared source/data/style; inspect affected consumers before edits.
- `src/lib/utils.ts` — Shared source/data/style; inspect affected consumers before edits.
- `src/tailwind.config.lov.json` — Shared source/data/style; inspect affected consumers before edits.
- `src/test/agent-tools.test.ts` — Colocated regression test; discover/run with related changes.
- `src/test/browsing.test.ts` — Colocated regression test; discover/run with related changes.
- `src/test/demo-script.test.ts` — Colocated regression test; discover/run with related changes.
- `src/test/docs.test.ts` — Colocated regression test; discover/run with related changes.
- `src/test/example.test.ts` — Colocated regression test; discover/run with related changes.
- `src/test/ideas.test.ts` — Colocated regression test; discover/run with related changes.
- `src/test/prompts.test.ts` — Colocated regression test; discover/run with related changes.
- `src/test/reply-audio.test.tsx` — Colocated regression test; discover/run with related changes.
- `src/test/setup.ts` — Shared source/data/style; inspect affected consumers before edits.
- `src/test/speech.test.ts` — Colocated regression test; discover/run with related changes.
- `src/test/studio-reducer.test.ts` — Colocated regression test; discover/run with related changes.
- `src/test/tools.test.ts` — Colocated regression test; discover/run with related changes.
- `src/vite-env.d.ts` — Shared source/data/style; inspect affected consumers before edits.
