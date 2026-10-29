import { executeTurn, type ExecutorContext, type ToolCall } from "./executor";

let seq = 0;
const id = () => `call-${++seq}`;

/** Scripted "build" scenario: plan → ask → write x3 → edit → rename(refs) → finish. */
export function buildScenario(idea: string): ToolCall[] {
  const title = idea.split("\n")[0].slice(0, 48) || "Untitled feature";
  return [
    {
      toolCallId: id(),
      name: "update_plan",
      args: {
        steps: [
          { id: "step-1", title: "Confirm scope", status: "in_progress" },
          { id: "step-2", title: "Scaffold feature files", status: "pending" },
          { id: "step-3", title: "Wire into the app", status: "pending" },
          { id: "step-4", title: "Design check", status: "pending" },
          { id: "step-5", title: "Verify and report", status: "pending" },
        ],
      },
    },
    {
      toolCallId: id(),
      name: "ask_user_questions",
      args: {
        reason: "A few choices change what I build.",
        questions: [
          {
            id: "scope",
            header: "Scope",
            question: "How complete should the first version be?",
            type: "radio",
            options: [
              { label: "Minimal working version", description: "Core flow only, fastest to try", recommended: true },
              { label: "Polished version", description: "Adds empty states, loading and edge cases" },
            ],
          },
          {
            id: "style",
            header: "Style",
            question: "Which visual style should it follow?",
            type: "radio",
            options: [
              { label: "Match the existing design", recommended: true },
              { label: "Introduce a fresh look" },
            ],
          },
          {
            id: "extras",
            header: "Extras",
            question: "Which extras should be included?",
            type: "check",
            options: [
              { label: "Animations" },
              { label: "Keyboard shortcuts" },
              { label: "Mobile layout" },
            ],
          },
        ],
      },
    },
    {
      toolCallId: id(),
      name: "write_file",
      args: {
        path: "src/features/feature.ts",
        description: "Feature logic",
        content: `/** ${title} — core logic (generated demo). */\nexport function getSummary(): string {\n  return ${JSON.stringify(title)};\n}\n`,
      },
    },
    {
      toolCallId: id(),
      name: "write_file",
      args: {
        path: "src/features/FeatureCard.tsx",
        description: "Feature UI component",
        content: `import { getSummary } from "./feature";\n\nexport function FeatureCard() {\n  return <section className="card"><h2>{getSummary()}</h2></section>;\n}\n`,
      },
    },
    {
      toolCallId: id(),
      name: "write_file",
      args: {
        path: "src/features/README.md",
        description: "Feature notes",
        content: `# ${title}\n\nScaffolded by the agent. Edit freely.\n`,
      },
    },
    {
      toolCallId: id(),
      name: "edit_file",
      args: {
        path: "README.md",
        edits: [{ oldText: "## Structure", newText: `## Features\n\n- ${title} — see src/features/\n\n## Structure` }],
      },
    },
    {
      toolCallId: id(),
      name: "rename_file",
      args: { from: "src/features/feature.ts", to: "src/features/core.ts", updateReferences: true },
    },
    {
      toolCallId: id(),
      name: "check_design",
      args: { paths: ["src/features/FeatureCard.tsx"] },
    },
    {
      toolCallId: id(),
      name: "finish",
      args: {
        summary: `Scaffolded "${title}": created the feature module, card component and notes, linked it from the README, and renamed the core module with imports updated.`,
        filesChanged: ["src/features/core.ts", "src/features/FeatureCard.tsx", "src/features/README.md", "README.md"],
        followUps: ["Wire FeatureCard into App.tsx", "Add tests for getSummary"],
      },
    },
  ];
}

/** Second scenario: deliberate bad calls to prove model-facing errors work. */
export function badCallsScenario(): ToolCall[] {
  return [
    {
      toolCallId: id(),
      name: "edit_file",
      args: { path: "src/App.tsx", edits: [{ oldText: "main", newText: "div" }] }, // AMBIGUOUS or NOT_FOUND
    },
    {
      toolCallId: id(),
      name: "write_file",
      args: { path: "README.md", content: "# Replaced\n", description: "Should fail" }, // FILE_EXISTS
    },
    {
      toolCallId: id(),
      name: "finish",
      args: { summary: "Demonstrated error handling: ambiguous edits and unsafe overwrites were rejected with actionable hints.", filesChanged: [] },
    },
  ];
}

/** Runs a scripted scenario through the real executor. */
export async function runScenario(calls: ToolCall[], ctx: ExecutorContext) {
  return executeTurn(calls, ctx);
}
