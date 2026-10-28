// Client-side prompt engine — no server, no API keys. Everything is generated from templates.

export type PromptMode = "rtc" | "chain" | "variations" | "linked";

export interface PromptInput {
  role: string;
  context: string;
  task: string;
  audience?: string;
  tone?: string;
  format?: string;
  constraints?: string;
}

export interface GeneratedPrompt {
  title: string;
  body: string;
}

const clean = (s?: string) => (s ?? "").trim();
const or = (s: string | undefined, fallback: string) => clean(s) || fallback;

export function buildRTC(i: PromptInput): string {
  const lines = [
    `# Role\nYou are ${or(i.role, "an expert assistant")}.`,
    `# Context\n${or(i.context, "No additional context provided.")}`,
    `# Task\n${or(i.task, "Describe the task here.")}`,
  ];
  if (clean(i.audience)) lines.push(`# Audience\n${clean(i.audience)}`);
  if (clean(i.tone)) lines.push(`# Tone\n${clean(i.tone)}`);
  lines.push(`# Output format\n${or(i.format, "Clear, well-structured markdown with headings and bullet points.")}`);
  if (clean(i.constraints)) lines.push(`# Constraints\n${clean(i.constraints)}`);
  lines.push(`Before answering, ask up to 3 clarifying questions if anything important is missing.`);
  return lines.join("\n\n");
}

const variationStyles: { title: string; apply: (i: PromptInput) => string }[] = [
  {
    title: "Concise",
    apply: (i) =>
      `Act as ${or(i.role, "an expert")}. ${or(i.context, "")}\nTask: ${or(i.task, "…")}\nKeep the answer under 150 words. ${clean(i.format) ? `Format: ${i.format}.` : ""}`.trim(),
  },
  {
    title: "Step-by-step reasoning",
    apply: (i) =>
      `${buildRTC(i)}\n\nWork through the problem step by step. List your assumptions first, then reason, then give the final answer under a "Final answer" heading.`,
  },
  {
    title: "Few-shot",
    apply: (i) =>
      `${buildRTC(i)}\n\n# Examples\nExample input: <insert a sample input>\nExample output: <insert the ideal output>\n\nFollow the style and structure of the example exactly.`,
  },
  {
    title: "Critic & improve",
    apply: (i) =>
      `${buildRTC(i)}\n\nFirst, write a draft. Then critique your draft as a demanding reviewer (list 3 weaknesses). Finally, rewrite an improved version.`,
  },
  {
    title: "Multiple options",
    apply: (i) =>
      `${buildRTC(i)}\n\nGive 3 distinct options with different approaches. For each, add a one-line pro and con, then recommend one.`,
  },
  {
    title: "Interview me first",
    apply: (i) =>
      `You are ${or(i.role, "an expert assistant")}. I need help with: ${or(i.task, "…")}.\nContext: ${or(i.context, "—")}\n\nDon't answer yet. Interview me one question at a time until you have enough detail, then produce the result.`,
  },
];

export function buildVariations(i: PromptInput, count = 4): GeneratedPrompt[] {
  return variationStyles.slice(0, count).map((v) => ({ title: v.title, body: v.apply(i) }));
}

export function buildChain(i: PromptInput): GeneratedPrompt[] {
  const role = or(i.role, "an expert assistant");
  const task = or(i.task, "the task");
  return [
    {
      title: "Step 1 · Research & clarify",
      body: `You are ${role}.\nContext: ${or(i.context, "—")}\n\nI want to: ${task}.\nList the key facts, unknowns and questions needed to do this well. Output as bullet lists under "Known", "Unknown", "Questions".`,
    },
    {
      title: "Step 2 · Outline",
      body: `Using the research from the previous answer, create a detailed outline for: ${task}.\nNumber each section and add one sentence describing its purpose.`,
    },
    {
      title: "Step 3 · Draft",
      body: `Using the outline above, write the full draft.${clean(i.tone) ? ` Tone: ${i.tone}.` : ""}${clean(i.audience) ? ` Audience: ${i.audience}.` : ""}\nFormat: ${or(i.format, "markdown")}.`,
    },
    {
      title: "Step 4 · Review",
      body: `Review the draft above as a strict editor. Check for accuracy, clarity, missing points${clean(i.constraints) ? ` and these constraints: ${i.constraints}` : ""}. List issues as a table: Issue | Why it matters | Fix.`,
    },
    {
      title: "Step 5 · Final polish",
      body: `Apply every fix from the review and output only the final, polished version.`,
    },
  ];
}

export function buildLinked(i: PromptInput): GeneratedPrompt[] {
  const role = or(i.role, "an expert assistant");
  return [
    {
      title: "Prompt A · Generate",
      body: `You are ${role}. ${or(i.context, "")}\nTask: ${or(i.task, "…")}.\nReturn your result inside <output_a></output_a> tags.`,
    },
    {
      title: "Prompt B · Uses output of A",
      body: `You are a senior reviewer. Here is a result from a previous step:\n<output_a>{{paste output A}}</output_a>\n\nExtract the 5 most important points and score each 1–10 for quality. Return inside <output_b></output_b>.`,
    },
    {
      title: "Prompt C · Uses outputs of A + B",
      body: `Original result:\n<output_a>{{paste output A}}</output_a>\nReview:\n<output_b>{{paste output B}}</output_b>\n\nRewrite the original so every point scores 9 or higher. Format: ${or(i.format, "markdown")}.`,
    },
  ];
}

export function generate(mode: PromptMode, i: PromptInput, variationCount = 4): GeneratedPrompt[] {
  switch (mode) {
    case "rtc":
      return [{ title: "Role · Context · Task prompt", body: buildRTC(i) }];
    case "chain":
      return buildChain(i);
    case "linked":
      return buildLinked(i);
    case "variations":
      return buildVariations(i, variationCount);
  }
}

// ---------- Ideas ----------
export interface PromptIdea {
  category: string;
  role: string;
  context: string;
  task: string;
}

export const promptIdeas: PromptIdea[] = [
  { category: "Marketing", role: "a senior growth marketer", context: "We are launching a new productivity app for freelancers.", task: "Write 5 launch email subject lines and a short email body." },
  { category: "Marketing", role: "a brand strategist", context: "A local coffee shop wants to stand out from big chains.", task: "Create a brand positioning statement and 3 taglines." },
  { category: "Coding", role: "a senior TypeScript engineer", context: "I have a React app with slow re-renders on a large list.", task: "Explain the likely causes and show code fixes." },
  { category: "Coding", role: "a code reviewer", context: "I'll paste a function below.", task: "Review it for bugs, readability and performance, then rewrite it." },
  { category: "Writing", role: "a bestselling non-fiction editor", context: "I'm writing a blog post about remote work burnout.", task: "Give me a compelling outline and an opening paragraph." },
  { category: "Writing", role: "a copywriter", context: "Product: noise-cancelling headphones for students.", task: "Write a 100-word product description." },
  { category: "Business", role: "a startup advisor", context: "I'm validating a B2B SaaS idea for dental clinics.", task: "List the riskiest assumptions and a test for each." },
  { category: "Business", role: "a financial analyst", context: "Small online store, $20k monthly revenue.", task: "Suggest 5 ways to improve profit margin." },
  { category: "Education", role: "a patient tutor", context: "The student is 14 and struggles with fractions.", task: "Explain fractions with everyday examples and 3 practice questions." },
  { category: "Design", role: "a UX designer", context: "A checkout page has a high drop-off rate.", task: "Audit the likely friction points and suggest improvements." },
  { category: "Image", role: "an art director", context: "A poster for a jazz night in a rooftop bar.", task: "Write a detailed image-generation prompt with style, lighting and composition." },
  { category: "Productivity", role: "a personal productivity coach", context: "I juggle a full-time job and a side project.", task: "Design a weekly schedule template." },
];

// ---------- AI stacks ----------
export interface AIStack {
  name: string;
  category: string;
  description: string;
  bestFor: string[];
  tags: string[];
  url: string;
  pricing: "Free" | "Freemium" | "Paid";
}

export const aiStacks: AIStack[] = [
  { name: "ChatGPT", category: "Chat & writing", description: "General-purpose assistant for writing, reasoning and analysis.", bestFor: ["writing", "brainstorming", "analysis", "coding"], tags: ["chat", "text", "general"], url: "https://chat.openai.com", pricing: "Freemium" },
  { name: "Claude", category: "Chat & writing", description: "Strong at long documents, careful reasoning and nuanced writing.", bestFor: ["long documents", "writing", "coding", "research"], tags: ["chat", "text", "long context"], url: "https://claude.ai", pricing: "Freemium" },
  { name: "Gemini", category: "Chat & writing", description: "Google's multimodal assistant with search and workspace integration.", bestFor: ["research", "multimodal", "google workspace"], tags: ["chat", "multimodal", "search"], url: "https://gemini.google.com", pricing: "Freemium" },
  { name: "Perplexity", category: "Research", description: "Answer engine that cites live web sources.", bestFor: ["research", "fact checking", "news"], tags: ["search", "citations"], url: "https://perplexity.ai", pricing: "Freemium" },
  { name: "Midjourney", category: "Image", description: "High-quality artistic image generation.", bestFor: ["art", "posters", "concept art"], tags: ["image", "art"], url: "https://midjourney.com", pricing: "Paid" },
  { name: "DALL·E", category: "Image", description: "Image generation and editing from text prompts.", bestFor: ["illustration", "marketing images"], tags: ["image"], url: "https://openai.com/dall-e-3", pricing: "Freemium" },
  { name: "Ideogram", category: "Image", description: "Image generation that handles text in images well.", bestFor: ["logos", "posters with text"], tags: ["image", "typography"], url: "https://ideogram.ai", pricing: "Freemium" },
  { name: "Lovable", category: "Coding", description: "Build full web apps by chatting.", bestFor: ["web apps", "prototyping", "coding"], tags: ["code", "apps", "no-code"], url: "https://lovable.dev", pricing: "Freemium" },
  { name: "GitHub Copilot", category: "Coding", description: "AI pair programmer inside your editor.", bestFor: ["coding", "autocomplete"], tags: ["code", "ide"], url: "https://github.com/features/copilot", pricing: "Paid" },
  { name: "Cursor", category: "Coding", description: "AI-first code editor.", bestFor: ["coding", "refactoring"], tags: ["code", "ide"], url: "https://cursor.com", pricing: "Freemium" },
  { name: "Runway", category: "Video", description: "AI video generation and editing.", bestFor: ["video", "editing", "effects"], tags: ["video"], url: "https://runwayml.com", pricing: "Freemium" },
  { name: "ElevenLabs", category: "Audio", description: "Realistic text-to-speech and voice cloning.", bestFor: ["voiceover", "podcasts", "audio"], tags: ["audio", "voice"], url: "https://elevenlabs.io", pricing: "Freemium" },
  { name: "Suno", category: "Audio", description: "Generate full songs from a prompt.", bestFor: ["music", "jingles"], tags: ["audio", "music"], url: "https://suno.com", pricing: "Freemium" },
  { name: "Notion AI", category: "Productivity", description: "AI inside your notes and docs.", bestFor: ["notes", "summaries", "docs"], tags: ["productivity", "docs"], url: "https://notion.so/product/ai", pricing: "Paid" },
  { name: "Gamma", category: "Productivity", description: "Generate presentations and docs from a prompt.", bestFor: ["presentations", "slides"], tags: ["slides", "design"], url: "https://gamma.app", pricing: "Freemium" },
  { name: "Canva Magic", category: "Design", description: "AI design tools inside Canva.", bestFor: ["social posts", "design", "marketing images"], tags: ["design", "image"], url: "https://canva.com", pricing: "Freemium" },
];

export function searchStacks(query: string, category = "All"): AIStack[] {
  const q = query.trim().toLowerCase();
  return aiStacks.filter((s) => {
    if (category !== "All" && s.category !== category) return false;
    if (!q) return true;
    return [s.name, s.category, s.description, ...s.bestFor, ...s.tags].join(" ").toLowerCase().includes(q);
  });
}

/** Suggest stacks for a free-text task by keyword scoring. */
export function suggestStacks(task: string, limit = 3): AIStack[] {
  const words = task.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2);
  if (!words.length) return [];
  const scored = aiStacks.map((s) => {
    const hay = [s.name, s.category, s.description, ...s.bestFor, ...s.tags].join(" ").toLowerCase();
    const score = words.reduce((n, w) => n + (hay.includes(w) ? 1 : 0), 0);
    return { s, score };
  });
  return scored.filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, limit).map((x) => x.s);
}
