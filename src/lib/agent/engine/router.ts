/**
 * Tool router: per turn, expose only the relevant tools to the model (max 8),
 * chosen by tags, current mode (browsing on/off, permission policy) and a
 * keyword match against the user's latest message. A search_tools meta-tool
 * lets the model load more on demand.
 */
import { tool, type StructuredToolInterface } from "@langchain/core/tools";
import { z } from "zod";
import type { PermissionPolicy } from "../executor";
import { manifestFor, type ToolManifest } from "./manifest";

export interface RouterContext {
  /** The user's latest message — drives keyword matching. */
  message: string;
  browsing?: boolean;
  policy?: PermissionPolicy;
  /** Max tools to expose per turn (search_tools is added on top). */
  maxTools?: number;
}

const DEFAULT_MAX = 8;

/** Tools the model must always see, regardless of keyword match. */
const ALWAYS = new Set(["finish", "update_plan", "ask_user_questions"]);

const STOPWORDS = new Set(["the", "a", "an", "and", "or", "to", "of", "in", "on", "for", "with", "is", "it", "my", "me"]);

function keywords(message: string): string[] {
  return message
    .toLowerCase()
    .split(/[^a-z0-9_]+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

/** Scores a manifest against the message keywords and current mode. */
export function scoreTool(manifest: ToolManifest, words: string[]): number {
  if (words.length === 0) return 0;
  let score = 0;
  const haystack = `${manifest.name} ${manifest.tags.join(" ")}`.toLowerCase();
  for (const w of words) {
    if (manifest.name.includes(w)) score += 3;
    else if (manifest.tags.some((t) => t.includes(w))) score += 2;
    else if (haystack.includes(w)) score += 1;
  }
  return score;
}

function allowedByMode(m: ToolManifest, ctx: RouterContext): boolean {
  if (m.requires?.includes("browsing") && !ctx.browsing) return false;
  if (ctx.policy === "readonly" && (m.sideEffects === "write" || m.sideEffects === "destructive")) return false;
  return true;
}

/**
 * Picks the relevant subset for one turn. Always-visible tools (finish,
 * update_plan, ask_user_questions) are kept; the rest are ranked by keyword
 * score, with file tools as a low-score baseline so simple edit requests
 * still work. search_tools is appended separately and does not count
 * against the cap.
 */
export function routeTools(manifests: ToolManifest[], ctx: RouterContext): ToolManifest[] {
  const max = ctx.maxTools ?? DEFAULT_MAX;
  const words = keywords(ctx.message);
  const eligible = manifests.filter((m) => allowedByMode(m, ctx) && m.name !== "search_tools");

  const always = eligible.filter((m) => ALWAYS.has(m.name));
  const ranked = eligible
    .filter((m) => !ALWAYS.has(m.name))
    .map((m) => ({ m, score: scoreTool(m, words) }))
    .sort((a, b) => b.score - a.score || a.m.name.localeCompare(b.m.name));

  const picked: ToolManifest[] = [...always];
  for (const { m, score } of ranked) {
    if (picked.length >= max) break;
    if (score <= 0 && picked.length >= max - 2) break; // keep 2 slots for baseline file tools
    picked.push(m);
  }
  // Baseline: if nothing scored, a coding assistant still needs the core file tools.
  if (ranked.every((r) => r.score === 0)) {
    for (const name of ["list_files", "read_file", "edit_file"]) {
      const m = eligible.find((x) => x.name === name);
      if (m && !picked.includes(m) && picked.length < max) picked.push(m);
    }
  }
  return picked;
}

export interface SearchToolsDeps {
  manifests: ToolManifest[];
  /** Returns manifests currently exposed; search_tools adds to this set. */
  load: (names: string[]) => ToolManifest[];
}

/**
 * The search_tools meta-tool: the model queries for a capability and gets
 * back matching tool names + summaries; matched tools become available.
 */
export function createSearchToolsTool(deps: SearchToolsDeps): StructuredToolInterface {
  return tool(
    async ({ query }) => {
      const words = keywords(query);
      const scored = deps.manifests
        .map((m) => ({ m, score: scoreTool(m, words) }))
        .filter((s) => s.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);
      const loaded = deps.load(scored.map((s) => s.m.name));
      return JSON.stringify({
        ok: true,
        tools: loaded.map((m) => ({
          name: m.name,
          description: m.description.slice(0, 160),
          sideEffects: m.sideEffects,
          example: m.examples[0]?.input,
        })),
        hint: loaded.length ? "These tools are now available for the rest of this turn." : "No tools matched; rephrase the query.",
      });
    },
    {
      name: "search_tools",
      description:
        "Discover more tools when the ones you have cannot do the job. Pass a short query like 'rename' or 'theme'. Matching tools become available immediately. Do NOT call repeatedly with the same query.",
      schema: z.object({ query: z.string().min(2).describe("Capability you are looking for, e.g. 'move a file'.") }),
    },
  );
}

/** Manifest for the search_tools meta-tool itself. */
export function searchToolsManifest(deps: SearchToolsDeps): ToolManifest {
  return manifestFor(createSearchToolsTool(deps));
}
