import { aiStacks, type AIStack } from "./prompts";
export interface Tool extends AIStack {
  id: string;
  rating: number;
  users: string;
  traits: string;
  strengths: { writing: number; reasoning: number; speed: number };
  facets: string[];
  openSource: boolean;
  added: number;
  badge?: string;
  tone: number;
}
export const categories = [
  "All",
  "Chat & writing",
  "Research",
  "Image",
  "Coding",
  "Video",
  "Audio",
  "Productivity",
  "Design",
];
export const bestOptions = [
  "Writing",
  "Research",
  "Coding",
  "Images",
  "Video",
  "Audio",
  "Automation",
  "Teams",
];
export const tools: Tool[] = aiStacks.map((tool, i) => ({
  ...tool,
  id: tool.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-$/, ""),
  rating:
    [
      4.8, 4.9, 4.6, 4.7, 4.8, 4.5, 4.7, 4.8, 4.6, 4.8, 4.6, 4.9, 4.5, 4.4, 4.6,
      4.7,
    ][i] ?? 4.5,
  users: ["2M+", "1M+", "2M+", "800K+"][i % 4],
  traits: i % 3 === 1 ? "Deep" : "Fast",
  strengths: {
    writing:
      [95, 97, 88, 76, 35, 40, 48, 68, 64, 70, 32, 66, 58, 86, 81, 60][i] ?? 70,
    reasoning:
      [92, 98, 91, 94, 40, 55, 53, 87, 89, 95, 62, 46, 42, 76, 73, 54][i] ?? 70,
    speed: 72 + ((i * 7) % 25),
  },
  facets: bestOptions
    .filter((f) =>
      [tool.category, ...tool.bestFor, ...tool.tags]
        .join(" ")
        .toLowerCase()
        .includes(f === "Images" ? "image" : f.toLowerCase()),
    )
    .concat(tool.category === "Productivity" ? ["Automation", "Teams"] : []),
  openSource: false,
  added: i,
  badge:
    i === 1 || i === 7 ? "Top pick" : i === 6 || i === 12 ? "New" : undefined,
  tone: i % 4,
}));
export const toolById = (id: string) => tools.find((t) => t.id === id);
export type ToolFilters = {
  q: string;
  cat: string;
  price: string;
  best: string[];
  rating: string;
  sort: string;
  open: boolean;
};
export const defaultToolFilters: ToolFilters = {
  q: "",
  cat: "All",
  price: "Any",
  best: [],
  rating: "Any",
  sort: "Featured",
  open: false,
};
export function readToolFilters(search: string): ToolFilters {
  const p = new URLSearchParams(search);
  const valid = (key: string, choices: string[], fallback: string) =>
    choices.includes(p.get(key) ?? "") ? (p.get(key) ?? fallback) : fallback;
  return {
    q: p.get("q") ?? "",
    cat: valid("cat", categories, "All"),
    price: valid("price", ["Any", "Free", "Freemium", "Paid"], "Any"),
    best: (p.get("best") ?? "")
      .split(",")
      .filter((x) => bestOptions.includes(x)),
    rating: valid("rating", ["Any", "4+", "4.5+"], "Any"),
    sort: valid("sort", ["Featured", "Top rated", "Newest", "A-Z"], "Featured"),
    open: p.get("open") === "1",
  };
}
export function filterTools(f: ToolFilters): Tool[] {
  const q = f.q.trim().toLowerCase();
  const result = tools.filter(
    (t) =>
      (f.cat === "All" || t.category === f.cat) &&
      (f.price === "Any" || t.pricing === f.price) &&
      f.best.every((b) => t.facets.includes(b)) &&
      (f.rating === "Any" || t.rating >= parseFloat(f.rating)) &&
      (!f.open || t.openSource) &&
      (!q ||
        [t.name, t.category, t.description, ...t.tags, ...t.bestFor]
          .join(" ")
          .toLowerCase()
          .includes(q)),
  );
  return result.sort((a, b) =>
    f.sort === "Top rated"
      ? b.rating - a.rating
      : f.sort === "Newest"
        ? b.added - a.added
        : f.sort === "A-Z"
          ? a.name.localeCompare(b.name)
          : a.added - b.added,
  );
}
export interface StackEntry {
  id: string;
  role: string;
}
export function addStackEntries(
  entries: StackEntry[],
  ids: string[],
): StackEntry[] {
  return [
    ...entries,
    ...Array.from(new Set(ids))
      .filter((id) => toolById(id) && !entries.some((e) => e.id === id))
      .map((id) => ({ id, role: toolById(id)?.bestFor[0] ?? "" })),
  ];
}
export function toggleComparison(ids: string[], id: string): string[] {
  return ids.includes(id)
    ? ids.filter((x) => x !== id)
    : ids.length < 3 && toolById(id)
      ? [...ids, id]
      : ids;
}
export function stackMarkdown(entries: StackEntry[]): string {
  return (
    "# My AI stack\n\n" +
    entries
      .map((e, i) => {
        const t = toolById(e.id);
        return t ? `${i + 1}. [${t.name}](${t.url}) — ${e.role}` : "";
      })
      .filter(Boolean)
      .join("\n")
  );
}
export const stackStudioUrl = (entries: StackEntry[]) =>
  `/studio?task=${encodeURIComponent("Create a prompt chain using this AI stack:\n" + stackMarkdown(entries))}`;
