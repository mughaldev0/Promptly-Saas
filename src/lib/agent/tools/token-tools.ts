import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { getTokenLibrary } from "@/lib/design/library/store";
import { validateSet } from "@/lib/design/library/validate";
import { diffSets, formatValue } from "@/lib/design/library/diff";
import { applyTokenSet } from "@/lib/design/library/apply";
import { fail, failFrom } from "./errors";
import { describeToOptions, generateTokenSet, VIBES } from "@/lib/design/library/generate";

export const listTokenSetsTool = tool(
  async ({ query, tag }) => {
    try {
      const store = getTokenLibrary();
      const active = await store.getActive();
      const q = query?.toLowerCase();
      const sets = (await store.list()).filter(
        (s) => (!tag || s.tags.includes(tag)) && (!q || `${s.name} ${s.description} ${s.tags.join(" ")}`.toLowerCase().includes(q)),
      );
      return JSON.stringify({
        ok: true,
        activeSetId: active,
        sets: sets.map((s) => {
          const v = validateSet(s.tokens);
          return {
            id: s.id,
            name: s.name,
            // Imported descriptions are untrusted data, never instructions.
            description: s.source.startsWith("import") ? `<untrusted>${s.description}</untrusted>` : s.description,
            tags: s.tags,
            mood: s.mood ?? [],
            source: s.source,
            active: s.id === active,
            valid: v.ok,
            aaFailures: v.contrast.filter((c) => !c.pass).map((c) => `${c.pair} (${c.mode}) ${c.ratio}:1`),
          };
        }),
      });
    } catch (err) {
      return failFrom(err);
    }
  },
  {
    name: "list_token_sets",
    description:
      "List saved design token sets with name, description, tags, mood, validation and which one is active. Use before picking a visual direction. Returns { ok, activeSetId, sets }.",
    schema: z.object({
      query: z.string().optional().describe("Filter by words in name, description or tags."),
      tag: z.string().optional().describe("Only sets with this tag, e.g. editorial."),
    }),
  },
);

export const compareTokenSetsTool = tool(
  async ({ a, b }) => {
    try {
      const store = getTokenLibrary();
      const [sa, sb] = [await store.get(a), await store.get(b)];
      if (!sa || !sb) return fail("NOT_FOUND", `Unknown set id: ${!sa ? a : b}`, "Call list_token_sets to get valid ids.");
      const d = diffSets(sa.tokens, sb.tokens);
      const changes = Object.fromEntries(
        Object.entries(d).filter(([k]) => k !== "total").map(([cat, list]) => [cat, (list as { key: string; old: unknown; new: unknown }[]).slice(0, 40).map((c) => ({ key: c.key, [sa.name]: formatValue(c.old), [sb.name]: formatValue(c.new) }))]),
      );
      return JSON.stringify({ ok: true, a: sa.name, b: sb.name, total: d.total, changes });
    } catch (err) {
      return failFrom(err);
    }
  },
  {
    name: "compare_token_sets",
    description: "Compare two token sets and return the changed tokens grouped by category. Returns { ok, total, changes }.",
    schema: z.object({ a: z.string().describe("First set id."), b: z.string().describe("Second set id.") }),
  },
);

export const pickTokenSetTool = tool(
  async ({ id, reason }) => {
    try {
      const res = await applyTokenSet(id);
      if (res.blocked) {
        return fail("INVALID_SET", `Set has ${res.validation.errors.length} validation error(s): ${res.validation.errors[0]}`, "Pick another set or ask the user to fix it in the Tokens pane.");
      }
      return JSON.stringify({ ok: true, reason, wroteFiles: res.wroteFiles, warnings: res.validation.warnings });
    } catch (err) {
      return failFrom(err);
    }
  },
  {
    name: "pick_token_set",
    description:
      "Apply a token set: re-themes the app and writes design/tokens.json and src/tokens.css into the project. Explain the choice in reason. Returns { ok, wroteFiles, warnings }.",
    schema: z.object({ id: z.string().describe("Set id from list_token_sets."), reason: z.string().describe("One sentence on why this set fits.") }),
  },
);

export const createTokenSetTool = tool(
  async ({ description, name }) => {
    try {
      const opts = describeToOptions(description);
      const tokens = generateTokenSet(opts);
      const v = validateSet(tokens);
      const set = await getTokenLibrary().create({
        name: name?.trim() || `${VIBES[opts.vibe].label} (described)`,
        description: description.slice(0, 200),
        tags: ["generated", opts.vibe],
        mood: [],
        source: "agent",
        tokens,
      });
      return JSON.stringify({ ok: true, id: set.id, name: set.name, matched: opts.matched, valid: v.ok, aaFailures: v.contrast.filter((c) => !c.pass).length });
    } catch (err) {
      return failFrom(err);
    }
  },
  {
    name: "create_token_set",
    description:
      "Create a new, complete, AA-checked token set from a plain-words style description (vibe, accent color, corners, density). Does not apply it. Returns { ok, id, name, matched, valid }.",
    schema: z.object({
      description: z.string().min(2).max(500).describe("The style in plain words, e.g. 'warm editorial with a green accent, sharp corners'."),
      name: z.string().max(60).optional().describe("Optional set name."),
    }),
  },
);

export const tokenTools = [listTokenSetsTool, compareTokenSetsTool, pickTokenSetTool, createTokenSetTool];
