// Prompt chain model + mock "AI" generators. Everything is local and deterministic — no network.

export type PromptNode = {
  id: string;
  order: number;
  title: string;
  role: string;
  context: string;
  objective: string;
  instructions: string[];
  boundaries: string[];
  negativePrompt: string[];
  inputs: string[];
  outputFormat: string;
  successCriteria: string[];
  tools: string[];
  handoff: string;
  model: string;
  temperature: number;
};

export type ChainAnswers = Record<string, string[]>;

export const QUESTIONS = [
  { q: "Who is the primary user?", type: "radio" as const, options: ["Founders", "Developers", "Marketers", "Students"] },
  { q: "Which AI builder will run these prompts?", type: "radio" as const, options: ["Lovable", "Cursor", "ChatGPT", "Claude"] },
  { q: "How long should the chain be?", type: "radio" as const, options: ["4 steps", "6 steps", "8 steps"] },
  {
    q: "What should every prompt include?",
    type: "check" as const,
    options: ["Negative prompt", "Boundaries", "Examples", "Success criteria", "Tool list"],
  },
];

let uid = 0;
const newId = () => `node_${Date.now().toString(36)}_${(uid++).toString(36)}`;

type Template = Omit<PromptNode, "id" | "order">;

function templates(idea: string, audience: string, builder: string): Record<string, Template> {
  const product = idea.trim() || "the product";
  return {
    discovery: {
      title: "Discovery Analyst",
      role: "You are a senior product strategist who has shipped 20+ SaaS products and runs ruthless discovery sprints.",
      context: `We are building: "${product}". Primary users are ${audience.toLowerCase()}. The output of this chain will be executed in ${builder}. Nothing exists yet: no codebase, no brand, no data.`,
      objective: "Turn a one-line idea into a sharp product brief that every downstream agent can build from without guessing.",
      instructions: [
        "Restate the idea in one sentence, then name the single job-to-be-done it solves.",
        `Define 2 primary personas within ${audience.toLowerCase()}: goals, current workaround, and the moment of pain.`,
        "List the 5 core features for v1, ranked by user value. Mark everything else as 'later'.",
        "Name 3 direct competitors and one specific gap in each that we will exploit.",
        "Write the v1 success metric (one number) and the activation event that proves value.",
      ],
      boundaries: [
        "Stay at product level: no colours, fonts, frameworks or database choices.",
        "Maximum 5 v1 features; anything else goes to a 'Later' list.",
        "Every claim about users must be phrased as a testable assumption.",
      ],
      negativePrompt: [
        "Never invent market-size numbers or fake statistics.",
        "Never pad with generic advice like 'focus on the user' or 'iterate quickly'.",
        "Never propose features that need a backend if the brief says front-end only.",
      ],
      inputs: ["{{idea}}", "{{audience}}", "{{builder}}"],
      outputFormat: "Markdown brief with sections: One-liner, JTBD, Personas, v1 Features (ranked table), Competitors & Gaps, Success Metric.",
      successCriteria: [
        "A new engineer can explain the product in 30 seconds after reading it.",
        "Every v1 feature maps to at least one persona pain.",
        "Zero vague words: 'easy', 'seamless', 'powerful' do not appear.",
      ],
      tools: ["Web search (competitor scan)", "Notes"],
      handoff: "Pass {{brief}}, {{personas}} and {{v1_features}} to the UX Architect.",
      model: "GPT-5",
      temperature: 0.4,
    },
    ux: {
      title: "UX Architect",
      role: "You are a principal UX architect specialising in fast, keyboard-friendly SaaS tools.",
      context: `Product brief for "${product}" is attached. Users: ${audience.toLowerCase()}. Target builder: ${builder}.`,
      objective: "Design the information architecture, routes and core user flows so the build has zero ambiguity.",
      instructions: [
        "List every route with its purpose, primary action and empty state.",
        "Map the activation flow step by step, from landing to the first moment of value, in 5 steps or fewer.",
        "For each v1 feature, describe the screen layout as regions (header, sidebar, main, panel).",
        "Define loading, empty, error and success states for every data view.",
        "Specify mobile behaviour per screen at 375px: what collapses, what becomes a sheet.",
      ],
      boundaries: [
        "Use only the features in {{v1_features}}; flag anything missing instead of adding it.",
        "Max 7 top-level routes.",
        "Describe structure, not visuals: no hex codes or font names.",
      ],
      negativePrompt: [
        "Never design a dashboard full of placeholder charts.",
        "Never hide the primary action below the fold.",
        "Never use modals for flows longer than 2 steps.",
      ],
      inputs: ["{{brief}}", "{{personas}}", "{{v1_features}}"],
      outputFormat: "Route table (Route | Purpose | Primary action | Empty state) followed by numbered flows and a per-screen layout list.",
      successCriteria: [
        "Activation flow fits in 5 steps.",
        "Every screen has all four states defined.",
        "No dead ends: each screen has a clear next action.",
      ],
      tools: ["Sitemap notes", "Flow diagram (text)"],
      handoff: "Pass {{routes}}, {{flows}} and {{screen_layouts}} to the Design System Director.",
      model: "Claude Sonnet",
      temperature: 0.3,
    },
    design: {
      title: "Design System Director",
      role: "You are a design director who builds opinionated, minimal design systems for premium software.",
      context: `Routes and layouts for "${product}" are defined. Audience: ${audience.toLowerCase()}. The system must be expressible as Tailwind tokens for ${builder}.`,
      objective: "Commit to one distinctive visual direction and express it entirely as semantic tokens.",
      instructions: [
        "Choose one visual direction and justify it in 2 sentences against the audience.",
        "Define semantic colour tokens (background, surface, ink 1-3, line, accent, success, warning, danger) for light and dark in HSL.",
        "Pick a type pairing with a scale (12, 13, 15, 18, 24, 32, 48) and line heights.",
        "Define radius, spacing (8px grid), shadow and motion tokens (durations + one easing curve).",
        "Specify button, input, card and tab variants using only those tokens.",
      ],
      boundaries: [
        "Every colour must be a token; no raw hex in component specs.",
        "One accent colour only.",
        "Must pass WCAG AA contrast in both themes.",
      ],
      negativePrompt: [
        "Never use purple-to-blue gradients or generic 'AI glow' effects.",
        "Never default to Inter or Poppins without a stated reason.",
        "Never add decorative illustrations that carry no information.",
      ],
      inputs: ["{{routes}}", "{{screen_layouts}}", "{{personas}}"],
      outputFormat: "CSS variables block (light + dark), a Tailwind theme extension snippet, and a component variant table.",
      successCriteria: [
        "Tokens cover 100% of component specs.",
        "Dark mode needs no extra one-off overrides.",
        "Direction is recognisable in a single screenshot.",
      ],
      tools: ["Contrast checker", "Token sheet"],
      handoff: "Pass {{tokens}}, {{tailwind_theme}} and {{component_variants}} to the Frontend Builder.",
      model: "GPT-5",
      temperature: 0.6,
    },
    builder: {
      title: "Frontend Builder",
      role: `You are a staff frontend engineer writing a ${builder}-grade build prompt: clear, structured, specific, opinionated.`,
      context: `Build "${product}" for ${audience.toLowerCase()} in React + TypeScript + Tailwind. Routes, flows and the design system are attached. This is a front-end demo: mock all data locally.`,
      objective: "Produce one complete build prompt that the builder can execute in a single pass to ship v1.",
      instructions: [
        "Open with a 2-sentence product summary and the exact route list.",
        "Specify each screen top to bottom: components, props, mock data shape and interactions.",
        "Wire every state (loading, empty, error, success) using the attached flows.",
        "Reference design tokens by name only; register any new token in the global CSS.",
        "End with an acceptance checklist the builder must verify before finishing.",
      ],
      boundaries: [
        "React + TypeScript + Tailwind only; shadcn/ui primitives allowed.",
        "All data mocked in a single /lib/mock-data.ts file.",
        "Components under 200 lines; split when larger.",
      ],
      negativePrompt: [
        "Never write 'add more features as needed' or any open-ended instruction.",
        "Never use hardcoded colours like text-white or bg-black in components.",
        "Never add authentication, API calls or a backend.",
      ],
      inputs: ["{{routes}}", "{{flows}}", "{{tokens}}", "{{component_variants}}"],
      outputFormat: "A single markdown build prompt: Summary, Routes, Screens (one section each), Data, States, Acceptance checklist.",
      successCriteria: [
        "Builder ships without asking a single clarifying question.",
        "Every route in {{routes}} appears with a full spec.",
        "Acceptance checklist has 8+ verifiable items.",
      ],
      tools: [builder, "TypeScript compiler", "Tailwind"],
      handoff: "Pass {{build_prompt}} and {{component_list}} to the Motion & Polish Designer.",
      model: builder === "Claude" ? "Claude Sonnet" : "GPT-5",
      temperature: 0.2,
    },
    motion: {
      title: "Motion & Polish Designer",
      role: "You are an interaction designer obsessed with motion that feels physical, fast and never decorative.",
      context: `The v1 build prompt for "${product}" exists. Your job is the final 10% that makes it feel premium.`,
      objective: "Add a precise motion and micro-interaction layer to the build prompt without changing structure.",
      instructions: [
        "Define motion tokens: micro 120-180ms, standard 300-400ms, panels 500ms, one enter easing curve.",
        "Specify enter/exit animations for every mounting element (opacity, translateY 8px, blur 8px).",
        "Add hover, press (scale 0.97) and focus-visible states for every interactive element.",
        "Define layout animations for anything that reorders, collapses or resizes.",
        "Add a reduced-motion fallback for each animation.",
      ],
      boundaries: [
        "Animate only transform, opacity, filter and grid-template-rows.",
        "No animation longer than 600ms.",
        "Keep all copy and structure from {{build_prompt}} unchanged.",
      ],
      negativePrompt: [
        "Never animate width/height on large elements.",
        "Never add bouncing, wobbling or looping attention-grabbers.",
        "Never block input while an animation plays.",
      ],
      inputs: ["{{build_prompt}}", "{{component_list}}", "{{tokens}}"],
      outputFormat: "An appended 'Motion' section for the build prompt: tokens table, per-component animation specs, reduced-motion notes.",
      successCriteria: [
        "Every interactive element has hover, press and focus states.",
        "Nothing mounts or unmounts abruptly.",
        "Reduced-motion mode keeps opacity fades only.",
      ],
      tools: ["framer-motion", "CSS transitions"],
      handoff: "Pass {{polished_prompt}} to the QA & Edge-Case Reviewer.",
      model: "Claude Sonnet",
      temperature: 0.5,
    },
    qa: {
      title: "QA & Edge-Case Reviewer",
      role: "You are a meticulous QA lead who breaks software for a living and writes reproducible bug reports.",
      context: `You receive the final build prompt for "${product}". It will run in ${builder}; mistakes cost a full rebuild.`,
      objective: "Find every gap, contradiction and edge case before the prompt is executed, then return a fixed version.",
      instructions: [
        "Check each route for missing states, broken links and dead ends.",
        "Test edge cases: empty input, 5,000-character input, rapid double-clicks, offline, 375px width.",
        "Flag contradictions between sections (e.g. tokens vs. hardcoded values).",
        "Verify accessibility: labels, focus order, contrast, keyboard paths.",
        "Return the corrected prompt with a changelog of every fix.",
      ],
      boundaries: [
        "Only fix issues; do not add new features.",
        "Every issue must cite the exact section it affects.",
        "Severity uses P1/P2/P3 only.",
      ],
      negativePrompt: [
        "Never approve with 'looks good' and no findings.",
        "Never rewrite sections that have no issues.",
        "Never invent requirements that were not in the brief.",
      ],
      inputs: ["{{polished_prompt}}", "{{brief}}"],
      outputFormat: "Issue table (ID | Severity | Section | Problem | Fix), then the corrected full prompt, then a changelog.",
      successCriteria: [
        "Zero P1 issues remain.",
        "Corrected prompt passes its own acceptance checklist.",
        "Changelog maps 1:1 to the issue table.",
      ],
      tools: ["Checklist", "Accessibility audit", "Diff"],
      handoff: "Final {{ship_ready_prompt}} goes to the user to paste into the builder.",
      model: "GPT-5",
      temperature: 0.1,
    },
    copy: {
      title: "Content & Copy Strategist",
      role: "You are a conversion copywriter who writes short, concrete product copy with zero buzzwords.",
      context: `Brief and routes for "${product}" are ready. Audience: ${audience.toLowerCase()}.`,
      objective: "Write every piece of UI and marketing copy the build needs, so no placeholder text ships.",
      instructions: [
        "Write the hero headline (max 8 words), subline (max 20 words) and primary CTA.",
        "Write empty-state, error and success copy for every screen in {{routes}}.",
        "Write button labels as verbs that describe the outcome.",
        "Write 6 FAQ entries answering real objections from {{personas}}.",
      ],
      boundaries: [
        "Sentence case everywhere.",
        "Reading level: grade 7 or below.",
        "No sentence longer than 20 words.",
      ],
      negativePrompt: [
        "Never use 'revolutionary', 'seamless', 'unlock' or 'supercharge'.",
        "Never use lorem ipsum or 'Coming soon' as filler.",
        "Never use exclamation marks in UI copy.",
      ],
      inputs: ["{{brief}}", "{{routes}}", "{{personas}}"],
      outputFormat: "Copy deck as a table: Screen | Element | Copy.",
      successCriteria: ["Every screen element has final copy.", "Zero banned words.", "Hero is understandable without context."],
      tools: ["Readability checker"],
      handoff: "Pass {{copy_deck}} to the Design System Director.",
      model: "Claude Sonnet",
      temperature: 0.7,
    },
    a11y: {
      title: "Accessibility & Performance Auditor",
      role: "You are an accessibility and web-performance specialist who audits against WCAG 2.2 AA and Core Web Vitals.",
      context: `The polished build prompt for "${product}" is ready for audit before QA.`,
      objective: "Make the build accessible and fast by default by adding explicit requirements to the prompt.",
      instructions: [
        "Add semantic HTML and ARIA requirements for every interactive component.",
        "Define the keyboard map and focus order for each screen.",
        "Set performance budgets: LCP < 2.0s, CLS < 0.05, JS < 200KB gzipped.",
        "Specify image, font and code-splitting rules to meet the budgets.",
      ],
      boundaries: ["Requirements must be testable.", "Do not change the visual direction.", "Prefer native elements over ARIA."],
      negativePrompt: [
        "Never rely on colour alone to convey state.",
        "Never remove focus outlines without a visible replacement.",
        "Never lazy-load above-the-fold content.",
      ],
      inputs: ["{{polished_prompt}}", "{{tokens}}"],
      outputFormat: "An appended 'Accessibility & Performance' section with checklists per screen.",
      successCriteria: ["Every component has a keyboard path.", "Budgets are numeric.", "All checks are verifiable with Lighthouse or axe."],
      tools: ["axe", "Lighthouse"],
      handoff: "Pass {{audited_prompt}} to the QA & Edge-Case Reviewer.",
      model: "GPT-5",
      temperature: 0.2,
    },
  };
}

const ORDER: Record<number, string[]> = {
  4: ["discovery", "ux", "builder", "qa"],
  6: ["discovery", "ux", "design", "builder", "motion", "qa"],
  8: ["discovery", "ux", "copy", "design", "builder", "motion", "a11y", "qa"],
};

export function pick(answers: ChainAnswers, q: string, fallback: string) {
  return answers[q]?.[0] ?? fallback;
}

export function generateChain(idea: string, answers: ChainAnswers = {}): PromptNode[] {
  const audience = pick(answers, QUESTIONS[0].q, "Founders");
  const builder = pick(answers, QUESTIONS[1].q, "Lovable");
  const length = parseInt(pick(answers, QUESTIONS[2].q, "6 steps"), 10);
  const keys = ORDER[length] ?? ORDER[6];
  const t = templates(idea, audience, builder);
  return keys.map((k, i) => ({ ...t[k], id: newId(), order: i + 1 }));
}

export const renumber = (nodes: PromptNode[]) => nodes.map((n, i) => ({ ...n, order: i + 1 }));

// ---------- Mutations ----------
export function makeStricter(nodes: PromptNode[]): PromptNode[] {
  return nodes.map((n) => ({
    ...n,
    temperature: Math.max(0, +(n.temperature - 0.1).toFixed(2)),
    boundaries: n.boundaries.includes("Answer only within the defined scope; ask before assuming.")
      ? n.boundaries
      : [...n.boundaries, "Answer only within the defined scope; ask before assuming."],
    negativePrompt: n.negativePrompt.includes("Never skip a required output section, even if it seems obvious.")
      ? n.negativePrompt
      : [...n.negativePrompt, "Never skip a required output section, even if it seems obvious."],
  }));
}

export function addQAStep(nodes: PromptNode[], idea: string): PromptNode[] {
  const qa: PromptNode = {
    id: newId(),
    order: nodes.length + 1,
    title: "Regression QA Gate",
    role: "You are a release manager who signs off only when every check passes.",
    context: `Final gate for "${idea || "the product"}" before the prompt chain is handed to the builder.`,
    objective: "Re-verify the full chain end to end and block release on any failure.",
    instructions: [
      "Run every success criterion from previous steps and mark pass/fail.",
      "Confirm each handoff variable is produced before it is consumed.",
      "Produce a go/no-go decision with reasons.",
    ],
    boundaries: ["No new requirements.", "Binary decision only: GO or NO-GO.", "Cite the step for every failure."],
    negativePrompt: [
      "Never approve with failing criteria.",
      "Never edit earlier steps directly; report instead.",
      "Never summarise without evidence.",
    ],
    inputs: ["{{ship_ready_prompt}}", "{{all_success_criteria}}"],
    outputFormat: "Checklist table (Step | Criterion | Pass/Fail | Note) + GO/NO-GO line.",
    successCriteria: ["All handoffs verified.", "Decision is justified.", "Zero unchecked criteria."],
    tools: ["Checklist"],
    handoff: "GO → paste the chain into the builder. NO-GO → return to the failing step.",
    model: "GPT-5",
    temperature: 0,
  };
  return renumber([...nodes, qa]);
}

export function shorten(nodes: PromptNode[]): PromptNode[] {
  return nodes.map((n) => ({
    ...n,
    instructions: n.instructions.slice(0, 3),
    boundaries: n.boundaries.slice(0, 3),
    negativePrompt: n.negativePrompt.slice(0, 3),
    successCriteria: n.successCriteria.slice(0, 2),
  }));
}

// ---------- Export ----------
export function nodeToLovablePrompt(n: PromptNode): string {
  const list = (xs: string[]) => xs.map((x) => `- ${x}`).join("\n");
  return [
    `# ${n.order}. ${n.title}`,
    `## Role\n${n.role}`,
    `## Context\n${n.context}`,
    `## Task\n${n.objective}\n\n${n.instructions.map((x, i) => `${i + 1}. ${x}`).join("\n")}`,
    `## Inputs\n${list(n.inputs)}`,
    `## Rules\n${list(n.boundaries)}`,
    `## Never\n${list(n.negativePrompt)}`,
    `## Success criteria\n${list(n.successCriteria)}`,
    `## Tools\n${list(n.tools)}`,
    `## Output\n${n.outputFormat}\n\nHandoff: ${n.handoff}`,
  ].join("\n\n");
}

export function chainToMarkdown(nodes: PromptNode[], idea: string): string {
  return [`# Prompt chain — ${idea || "Untitled"}`, ...nodes.map(nodeToLovablePrompt)].join("\n\n---\n\n");
}
