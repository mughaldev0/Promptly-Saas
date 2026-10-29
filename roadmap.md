# Agent tool layer

- [ ] Virtual FS (src/lib/agent/fs/): types, config, path safety, language, diff, history (undo/redo/snapshots), memory + indexeddb stores, seed, getFs
- [ ] Tools (src/lib/agent/tools/): list/read/search/write/edit/rename/delete/mkdir, update_plan, ask_user_questions, finish + registry + names tuple
- [ ] Executor (src/lib/agent/executor.ts): zod validation, permission policy, events, idempotency, limits, abort, mock "build" + "bad calls" scenarios
- [ ] Context engine (src/lib/context/): atomic tool pairs, layers/system.ts, inspector stats
- [ ] System instruction: prompts/system-instruction.md (uploaded text + motion module), prompts/loader.ts
- [ ] UI: ToolCallCard, Files view in Artifacts tab, plan checklist in Agent tab, header undo/redo/copy/zip/reset, permission switch in settings
- [ ] Tests: path safety, write/edit/rename, undo/redo, ask-questions, tool names match, >=8000 words
