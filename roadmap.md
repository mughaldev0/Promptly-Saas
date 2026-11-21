# Roadmap — Studio Settings + Real LLM Providers

## Current request — documentation only

- [ ] Create `ai-instructions/` with backend PRD, API, agent/tool, design-token and system/rules handoffs.
- [ ] Document external Next.js migration with page, styling, motion and demo-mode parity gates.
- [ ] Add ordered continuation steps, verification and known unfinished-work notes; preserve existing canvas handoff.

## Earlier implementation backlog — paused, not completed by this documentation request

- [x] Canvas builder Phases 0–1 (done previously; remaining phases handed off in next-step/)
- [ ] Phase 1: LLM core (src/lib/llm/ — types, SSE parser, OpenAI + Anthropic protocols, error normalization, client, capabilities, tool fallback, ChatModel adapter)
- [ ] Phase 2: Provider catalog + custom providers
- [ ] Phase 3: Key vault (session/encrypted/plain modes, redaction)
- [ ] Phase 4: Model catalog (fetch, cache, filters, compare, profiles)
- [ ] Phase 5: Test connection + diagnostics
- [ ] Phase 6: Routing, fallbacks, profiles, guards
- [ ] Phase 7: Transports + agent loop + proxy docs
- [ ] Phase 8: Settings UI (window, sections, wizard, header chip)
- [ ] Phase 9: Tests
- [ ] Docs: docs/MODELS.md
