import { promptIdeas, buildRTC, type PromptIdea } from "./prompts";
export const CATEGORIES = ["All", "Marketing", "Coding", "Writing", "Business", "Education", "Design", "Image", "Productivity"];
export const BUILDERS = ["Lovable", "Cursor", "Bolt", "ChatGPT", "Claude"];
export type Idea = PromptIdea & { id: string; difficulty: string; steps: number; minutes: number; builders: string[]; chainPreview: string[]; badge?: string; uses: number; added: number };
export const ideas: Idea[] = promptIdeas.map((idea, i) => ({ ...idea, id: `idea-${i + 1}`, difficulty: i % 5 === 2 ? "Advanced" : i % 3 === 1 ? "Intermediate" : "Beginner", steps: [4, 6, 8][i % 3], minutes: 3 + i % 3, builders: idea.category === "Coding" || idea.category === "Design" ? BUILDERS : ["ChatGPT", "Claude"], chainPreview: ["Discovery", "Outline", "Draft", "Review", "Polish", "Handoff"].slice(0, i % 3 === 0 ? 4 : 6), badge: i === 0 || i === 2 ? "Popular" : i === 10 ? "New" : undefined, uses: 120 - i * 7, added: i }));
export type IdeaFilters = { q: string; cat: string; len: string; builders: string[]; level: string; savedOnly: boolean; sort: string };
export const DEFAULT_FILTERS: IdeaFilters = { q: "", cat: "All", len: "Any", builders: [], level: "Any", savedOnly: false, sort: "Featured" };
export function filterIdeas(filters: IdeaFilters, saved: string[]): Idea[] {
  const list = ideas.filter(idea => `${idea.role} ${idea.context} ${idea.task} ${idea.category}`.toLowerCase().includes(filters.q.trim().toLowerCase()) && (filters.cat === "All" || idea.category === filters.cat) && (filters.len === "Any" || idea.steps === Number(filters.len)) && (filters.level === "Any" || idea.difficulty === filters.level) && (!filters.builders.length || filters.builders.some(builder => idea.builders.includes(builder))) && (!filters.savedOnly || saved.includes(idea.id)));
  return list.sort((a, b) => filters.sort === "A-Z" ? a.task.localeCompare(b.task) : filters.sort === "Newest" ? b.added - a.added : filters.sort === "Most used" ? b.uses - a.uses : a.added - b.added);
}
export function ideaStudioUrl(idea: PromptIdea): string { return `/studio?${new URLSearchParams({ role: idea.role, context: idea.context, task: idea.task })}`; }
export const ideaPrompt = buildRTC;
export function readFilters(search: string): IdeaFilters {
  const p = new URLSearchParams(search);
  return { q: p.get("q") ?? "", cat: CATEGORIES.includes(p.get("cat") ?? "") ? p.get("cat") ?? "All" : "All", len: ["4", "6", "8"].includes(p.get("len") ?? "") ? p.get("len") ?? "Any" : "Any", builders: (p.get("builder") ?? "").split(",").filter(b => BUILDERS.includes(b)), level: ["Beginner", "Intermediate", "Advanced"].includes(p.get("level") ?? "") ? p.get("level") ?? "Any" : "Any", savedOnly: p.get("saved") === "1", sort: ["Featured", "Newest", "Most used", "A-Z"].includes(p.get("sort") ?? "") ? p.get("sort") ?? "Featured" : "Featured" };
}