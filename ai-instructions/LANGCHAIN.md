# LangChain and the real agent loop

Existing dependencies: `@langchain/core` and `@langchain/langgraph`. Pin compatible versions before implementing any new provider adapter; verify APIs against installed types and current official documentation. Do not invent SDK calls or introduce a second tool runtime.

## What talks to what

1. User enters a task in existing PromptBox.
2. Transport submits redacted intent to the server.
3. Server assembles stable system rules, project facts, token context and authorized manifests through existing context-layer logic.
4. LangChain-compatible model or existing protocol adapter receives messages **and** JSON-schema tool definitions.
5. Provider returns text and/or native tool calls. A tool call is a request, not proof of execution.
6. Adapter collects complete names/arguments/call ids. Router/validator/permission gate/scheduler/executor invoke real handlers.
7. Actual results are appended as matching tool-result messages. Model sees those results in the next round and can answer or request more work.
8. Server terminates within budgets and streams a verified summary to Studio/Thinking.

LangChain provides typed messages/tool wrappers/model adapters. LangGraph may represent resumable run states and approvals; use it only where it adds durable state. Existing context history, canvas undo, FS turns and scheduler remain the authorities for their own responsibilities.

## Orchestration pseudocode (not drop-in SDK code)

```text
run = authorizeAndCreateRun(session, intent, idempotencyKey)
context = loadContext(run.project, selectedBranch)
tools = manifestsFilteredByServerPolicy(run)
for round in boundedRounds:
    modelEvents = streamSelectedModel(context, tools, signal)
    response = assembleLosslessly(modelEvents)
    if signal.aborted: cancelWithoutLosingCommittedEdits()
    if response.toolCalls.empty:
        verifyCompletionEvidence(response)
        finishRun(response)
        break
    calls = validateCompleteCalls(response.toolCalls)
    results = existingEngineExecute(calls, projectScopedContext)
    appendAssistantCallsAndResultsAtomically(context, response, results)
    persistRunProgressAndUsage()
otherwise: stopWithBudgetReachedAndPartialProgress()
```

## Native and JSON fallback modes

- Native: map schema through existing adapters; preserve assistant tool parts and tool_call_id pairing. OpenAI uses assistant tool_calls + role tool; Anthropic uses assistant tool_use + user tool_result blocks with alternation rules.
- JSON: only when selected model capability lacks native tools and user enables fallback; parse the strict single object, repair syntax conservatively, validate via executor, label “tool call via JSON fallback”. Malformed output remains text or a structured error, not fabricated execution.
- Off: expose no tools; answer from authorized context only. Never claim browsing/file changes occurred.

## Extend rather than replace

Text-only `ChatModel` remains for existing summary/chat APIs. Add a tool-aware adapter that carries all `LlmEvent` parts into agent execution; do not force tool calls through `ModelChunk.text`. The partial `LlmChatModel` needs baseline repairs and lossless assistant metadata handling before reuse.

Generate schemas from `buildManifests` and authorized `getTools`, not a hand-maintained prompt catalog. Native schema support varies by provider; constrain and test dialect conversion with real installed adapters. Unknown/disallowed tool names fail without execution.

## Grounding and verification

Treat web pages, token descriptions and uploaded files as untrusted data. Ground source claims in read/search results. A planning response is not a successful edit. Verification tools must really run checks; `finish` reporting does not compile/run code itself. No model can eliminate all hallucinations; typed execution and explicit evidence are the controls.

## Routing, caches and budget

Keep stable policy prefix byte-identical; volatile date, project revisions and per-run catalogs are separate blocks. Anthropic cache hints only on suitable stable blocks. Cache with tenant/project/version identity; never share user material by prompt text alone.

Preserve prior defaults as configurable/tested: first-byte 20 s, idle 30 s, total 120 s; per-provider concurrency 4. Production rate limits additionally live server-side. Do not retry a partially emitted tool response; recover step state and dedupe commits. Stop/cancellation propagates to model, tools and pending approval wait.

Thinking shows safe plans, tool actions, routing and verification summaries. Do not solicit or expose private hidden chain-of-thought; provider-exposed reasoning metadata is optional and privacy-filtered.
