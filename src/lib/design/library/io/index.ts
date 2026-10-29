import { unzipSync, strFromU8 } from "fflate";
import type { TokenDoc, TokenSet, TokenSetSource } from "../types";
import { parseCss } from "./css";
import { parseDtcg, isNativeDoc } from "./dtcg";
import { parseFigma, isFigmaVariables, isTokensStudio } from "./figma";
import { parseTailwind } from "./tailwind";
import { buildFromEntries, type ForeignEntry, type Mapping, type MappedRow } from "./mapping";
import { assertLimits, sanitizeDescription, sanitizeText, MAX_FILE_BYTES, MAX_FILES, ImportLimitError } from "./sanitize";
import { normalizeDoc } from "../schema";

export * from "./mapping";
export * from "./export";
export { parseCss, parseDtcg, parseFigma, parseTailwind, sanitizeText, MAX_FILE_BYTES, MAX_FILES, ImportLimitError };

export interface ImportResult {
  set: Pick<TokenSet, "name" | "description" | "tags" | "source" | "tokens">;
  mapped: MappedRow[];
  unmapped: ForeignEntry[];
  warnings: string[];
  /** Raw foreign entries, kept so the review step can re-map without re-parsing. */
  entries: ForeignEntry[];
  native: boolean;
}

const baseName = (n: string) => n.replace(/^.*\//, "").replace(/\.[^.]+$/, "");
const titleCase = (s: string) => s.replace(/[-_.]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim();

function detect(name: string, text: string): { source: TokenSetSource; entries: ForeignEntry[]; warnings: string[]; native?: TokenDoc; description?: string } {
  const lower = name.toLowerCase();
  if (lower.endsWith(".css")) return { source: "import-css", ...parseCss(text) };
  if (/\.(m?js|cjs|ts)$/.test(lower)) return { source: "import-tailwind", ...parseTailwind(text) };
  let json: unknown;
  try { json = JSON.parse(sanitizeText(text)); } catch {
    if (/@theme|:root|--[\w-]+\s*:/.test(text)) return { source: "import-css", ...parseCss(text) };
    if (/theme\s*:|extend\s*:|colors\s*:/.test(text)) return { source: "import-tailwind", ...parseTailwind(text) };
    return { source: "import-dtcg", entries: [], warnings: [`${name}: not valid JSON, CSS or a Tailwind config`] };
  }
  if (isNativeDoc(json)) {
    const desc = (json as { $description?: string }).$description;
    return { source: "import-dtcg", entries: [], warnings: [], native: json, description: desc };
  }
  if (isTokensStudio(json) || isFigmaVariables(json)) return { source: "import-figma", ...parseFigma(json) };
  return { source: "import-dtcg", ...parseDtcg(json) };
}

/** Parses one file's text. Pure: no DOM, safe for the agent on virtual files. */
export function importText(name: string, text: string, mapping: Mapping = {}, addAsNew: string[] = []): ImportResult {
  if (text.length > MAX_FILE_BYTES) throw new ImportLimitError(`${name} is larger than 500 KB.`);
  const d = detect(name, text);
  const setName = titleCase(baseName(name)) || "Imported set";
  if (d.native) {
    const { doc, filled } = normalizeDoc(d.native);
    return {
      set: { name: setName, description: sanitizeDescription(d.description) || `Imported from ${name}.`, tags: ["imported"], source: d.source, tokens: doc },
      mapped: [], unmapped: [], entries: [], native: true,
      warnings: filled.length ? [`${filled.length} missing token(s) filled from the default set`] : [],
    };
  }
  const built = buildFromEntries(d.entries, mapping, addAsNew, d.source === "import-dtcg" || d.source === "import-figma");
  return {
    set: { name: setName, description: `Imported from ${baseName(name)}.`, tags: ["imported"], source: d.source, tokens: built.tokens },
    mapped: built.mapped, unmapped: built.unmapped, entries: d.entries, native: false,
    warnings: [...d.warnings, ...built.warnings],
  };
}

/** Re-runs mapping for a parsed file after the user edits the table. */
export function remap(result: ImportResult, mapping: Mapping, addAsNew: string[] = []): ImportResult {
  if (result.native) return result;
  const built = buildFromEntries(result.entries, mapping, addAsNew, result.set.source === "import-dtcg" || result.set.source === "import-figma");
  return { ...result, set: { ...result.set, tokens: built.tokens }, mapped: built.mapped, unmapped: built.unmapped, warnings: built.warnings };
}

/** Expands .zip archives into text files, enforcing the same limits. */
export function expandFiles(files: { name: string; bytes: Uint8Array }[]): { name: string; text: string }[] {
  assertLimits(files.map((f) => ({ name: f.name, size: f.bytes.length })));
  const out: { name: string; text: string }[] = [];
  for (const f of files) {
    if (f.name.toLowerCase().endsWith(".zip")) {
      const entries = Object.entries(unzipSync(f.bytes)).filter(([n]) => /\.(json|css|m?js|cjs|ts)$/i.test(n) && !n.startsWith("__MACOSX"));
      assertLimits(entries.map(([n, b]) => ({ name: n, size: b.length })));
      for (const [n, b] of entries) out.push({ name: n, text: strFromU8(b) });
    } else {
      if (!/\.(json|css|m?js|cjs|ts)$/i.test(f.name)) throw new ImportLimitError(`${f.name}: only .json, .css, .js, .ts and .zip files are accepted.`);
      out.push({ name: f.name, text: strFromU8(f.bytes) });
    }
  }
  if (out.length > MAX_FILES) throw new ImportLimitError(`At most ${MAX_FILES} files per import.`);
  return out;
}
