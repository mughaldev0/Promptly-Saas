# AI instructions — backend and agent handoff

**Status: documentation only.** This package describes the next architecture; it does not connect authentication, deploy functions, complete provider settings, or migrate the running app. The existing React/Vite preview and demo remain unchanged.

## Read in this order

1. [CURRENT-STATE.md](CURRENT-STATE.md): what exists and what is unfinished.
2. [PRD.md](PRD.md): requirements and release boundaries.
3. [RULES.md](RULES.md): non-negotiable preservation/security rules.
4. [ARCHITECTURE.md](ARCHITECTURE.md) and [REPOSITORY-MAP.md](REPOSITORY-MAP.md): current modules and extension points.
5. [BACKEND.md](BACKEND.md), [API.md](API.md), [LANGCHAIN.md](LANGCHAIN.md): persistence, transport, model/tool loop.
6. [HOW-TO-WORK-WITH-TOOLS.md](HOW-TO-WORK-WITH-TOOLS.md) and [HOW-TO-WORK-WITH-DESIGN-TOKENS.md](HOW-TO-WORK-WITH-DESIGN-TOKENS.md).
7. [PROMPT-GENERATION.md](PROMPT-GENERATION.md), [SYSTEM.md](SYSTEM.md), [SECURITY.md](SECURITY.md).
8. [NEXTJS-MIGRATION.md](NEXTJS-MIGRATION.md), [TESTING.md](TESTING.md), [DEPLOYMENT.md](DEPLOYMENT.md).
9. [NEXT-STEPS.md](NEXT-STEPS.md) and [STEPS.md](STEPS.md): execution order and progress checklist.

## Scope and authority

This is the new backend/agent plan. `next-step/` remains the detailed **canvas** handoff. Its frontend-only/dependency restrictions still govern those canvas phases; they do not prohibit this separately approved future server architecture. Neither handoff authorizes an immediate implementation in this documentation task.

Root `AGENTS.md`, the actual source contracts, `design/DESIGN.md`, and `design/tokens.json` remain authoritative. Proposed contracts in this folder are explicitly labeled. Update documentation alongside implementations; do not silently replace existing APIs with these examples.

Next.js is an **external migration target**. This Lovable Classic preview supports React/Vite, not a Next.js runtime. Carry out that migration in a clean external source checkout and compatible host; keep this preview working until independent parity approval.

## Give another AI this starting instruction

> Read ai-instructions/README.md, CURRENT-STATE.md, RULES.md and STEPS.md before changing anything. Then read the files for the selected phase. Start with baseline recovery, not a framework rewrite. Preserve all routes, the original visual design, motion, hover behavior, responsive layouts, demo model and local data. Extend existing reducers, context, tools and token pipelines. Treat every unchecked feature as unfinished. Implement one phase, verify it, update STEPS.md with evidence, and stop if the gate fails. Never retrieve, print or commit secrets.

No credentials, production identifiers, private URLs or vault contents belong in this folder.
