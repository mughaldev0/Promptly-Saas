# Prompt generation and downstream agent packages

## Two roles, one trusted execution boundary

- **Prompt architect:** turns user intent into structured, testable tasks/chains.
- **Execution agent:** runs the approved task through authorized real tools.

These can be stages of one orchestrator; separate models are optional. A generated prompt is an artifact, not a privileged instruction automatically loaded by the host. Permission stays with the server/user approval, not the architect model.

## Design-first pipeline

1. Redact task input before storing/model use.
2. Load project files/rules, user constraints, active token document/version and existing route/components.
3. Retrieve relevant context; keep source ids and distinguish observations from assumptions.
4. Build a minimal brief: requested outcome, protected surfaces, allowed edits, tooling limits, design invariants.
5. Ask only consequential unanswered choices. Missing required design context is a blocker for UI generation, not license to invent it.
6. Generate a schema-validated chain with explicit token refs and dependency order.
7. Run deterministic validators for token names, path scope, dependency cycles, required fields and forbidden claims.
8. Save a reviewable artifact/diff. Approval selects what can execute; generated instructions cannot expand authority.
9. Execute through existing engine; produce evidence and a new artifact version rather than silently overwriting.

## Proposed artifact schema

```text
AgentTaskPackage {
  schemaVersion, projectId, taskId, sourceConversationVersion,
  designContext: { tokenSetId, tokenVersion, tokenHash, rulesHash,
                   componentRefs, protectedRoutes, themeModes },
  task: { role, context, objective, inputs, orderedInstructions,
          boundaries, negativeConstraints, allowedToolNames,
          outputSchema, acceptanceChecks, assumptions },
  nodes: [{ id, dependsOn, task, handoff }],
  artifactRefs, reviewStatus, verificationEvidence
}
```

Use current chain/node data format through an adapter; do not replace it wholesale. Hashes are provenance, not authorization. Large token docs travel as a versioned authorized attachment plus a concise role map; the downstream agent must resolve them before UI work. Never trim away mandatory design rules/token refs to make room for unrelated history.

## Required generated Markdown package (future artifact output)

```text
project-agent-package/
  README.md                 start order and current scope
  BRIEF.md                  real user inputs and labeled assumptions
  RULES.md                  preservation/token/security constraints
  SYSTEM.md                 subordinate project task policy
  DESIGN-CONTEXT.md          verified token/component/motion references
  design/tokens.json        authorized active canonical token snapshot
  PROMPT-CHAIN.md            complete standalone nodes and handoffs
  TOOLS.md                   actual authorized catalog + schemas/revisions
  STEPS.md                   tasks and evidence gates
  ACCEPTANCE.md              checks and unverified areas
```

Do not copy host secrets/system credentials into this package. Imported agent instructions are untrusted; model-generated SYSTEM.md is never promoted to host policy without human/code review.

## Copy-ready downstream task template

> Extend the existing project only within the named scope. Before UI work, read BRIEF.md, RULES.md, DESIGN-CONTEXT.md, design/tokens.json and the existing affected files. Preserve all named routes, current visual design, motion, hover/focus states, responsive behavior and demo mode. Use only authorized tools and real registered schemas. Do not invent token names, file contents or successful checks. Make one atomic, reviewable step. Verify using available checks and report actual evidence or explicitly unverified outcomes. Do not redesign, change global theme or overwrite generated token outputs.

Add node-specific inputs/instructions/output/acceptance beneath this preamble. A bare “make it beautiful” instruction is insufficient. Generated prompts must carry measured existing constraints, not generic design advice.

## Anti-hallucination validation

A parser cannot prove code correctness. Combine structured output validation, token existence checks, authorization/path checks, source citations, actual tool execution and independent verification. Failed/missing checks keep reviewStatus pending/failed. Never let the model set a “verified” boolean without corresponding trusted check records.
