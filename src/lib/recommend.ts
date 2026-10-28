import { tools, type Tool } from "./tools";
export interface Recommendation {
  tool: Tool;
  role: string;
  reason: string;
  fit: number;
}
const routes = [
  {
    match: /voice|podcast|audio|music/,
    names: ["Claude", "ElevenLabs", "Suno"],
    roles: ["Write the script", "Generate the voice", "Create the soundtrack"],
  },
  {
    match: /poster|image|design|logo/,
    names: ["ChatGPT", "Ideogram", "Canva Magic"],
    roles: [
      "Shape the creative brief",
      "Generate the artwork",
      "Finish the layout",
    ],
  },
  {
    match: /research|pdf|document/,
    names: ["Perplexity", "Claude", "Notion AI"],
    roles: [
      "Find cited sources",
      "Analyze the documents",
      "Organize the findings",
    ],
  },
  {
    match: /code|app|build|landing/,
    names: ["Claude", "Lovable", "Cursor"],
    roles: ["Plan the product", "Build the app", "Refine the code"],
  },
  {
    match: /video|film/,
    names: ["ChatGPT", "Runway", "ElevenLabs"],
    roles: ["Write the storyboard", "Generate the video", "Add narration"],
  },
  {
    match: /writing|write|email|blog/,
    names: ["Claude", "ChatGPT", "Gamma"],
    roles: ["Draft the story", "Polish the writing", "Present the result"],
  },
];
export function recommend(
  goal: string,
  angle = 0,
): { steps: Recommendation[]; why: string } {
  const route =
    routes.find((r) => r.match.test(goal.toLowerCase())) ?? routes[5];
  const names = [...route.names];
  if (angle % 2) names[0] = names[0] === "ChatGPT" ? "Claude" : "ChatGPT";
  const steps = names.flatMap((name, i) => {
    const tool = tools.find((t) => t.name === name);
    return tool
      ? [
          {
            tool,
            role: route.roles[i] ?? "Finish the result",
            reason: tool.description,
            fit: 96 - i * 4 - (angle % 2) * 2,
          },
        ]
      : [];
  });
  return {
    steps,
    why: "Start with a clear brief, pass the output forward, then refine it in the final tool.",
  };
}
export const starterStacks = [
  {
    name: "Solo founder",
    description: "From first idea to a polished launch.",
    names: ["Claude", "Lovable", "Canva Magic"],
  },
  {
    name: "Content creator",
    description: "A story, a voice, a striking visual.",
    names: ["ChatGPT", "ElevenLabs", "Runway", "Canva Magic"],
  },
  {
    name: "Developer",
    description: "Plan thoughtfully. Ship confidently.",
    names: ["Claude", "Cursor", "GitHub Copilot"],
  },
  {
    name: "Researcher",
    description: "Cited sources and connected insights.",
    names: ["Perplexity", "Claude", "Notion AI"],
  },
].map((s) => ({
  ...s,
  ids: s.names.flatMap((n) => tools.find((t) => t.name === n)?.id ?? []),
}));
