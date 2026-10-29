/**
 * System layer: base prompt template with variables and a version string.
 * The large instruction text stays byte-stable between requests (cacheable);
 * volatile values like {{today}} live in a small footer.
 */

import { buildSystemInstruction, type BuildOptions } from "../../agent/prompts/loader";

export interface SystemLayerResult {
  /** The cacheable, byte-stable system prompt. */
  text: string;
  /** Small volatile footer (date etc.) appended after the stable part. */
  footer: string;
  version: string;
  wordCount: number;
  tokenEstimate: number;
}

/** Legacy shape kept for the compat engine (engine.ts). */
export interface LegacyContextLayer {
  name: string;
  cacheable: boolean;
  messages: { role: "system" | "user" | "assistant" | "tool"; content: string }[];
}

export function buildSystemLayer(opts: BuildOptions & { today?: string } = {}): {
  layer: LegacyContextLayer;
  footer: LegacyContextLayer;
  stats: { systemWords: number; systemTokens: number; version: string };
} {
  const { today = new Date().toISOString().slice(0, 10), ...rest } = opts;
  const built = buildSystemInstruction({ ...rest, variables: { today: "see the footer", ...rest.variables } });
  return {
    layer: { name: "system", cacheable: true, messages: [{ role: "system", content: built.text }] },
    footer: { name: "system-footer", cacheable: false, messages: [{ role: "system", content: `Today's date: ${today}.` }] },
    stats: { systemWords: built.wordCount, systemTokens: built.tokenEstimate, version: built.version },
  };
}

/**
 * Builds the system layer for the context builder. Substitutes
 * {{audience}}, {{builder}}, {{tone}} (and the loader's own variables).
 */
export function buildSystemText(opts: BuildOptions & { today?: string } = {}): SystemLayerResult {
  const { today = new Date().toISOString().slice(0, 10), ...rest } = opts;
  const built = buildSystemInstruction({ ...rest, variables: { today: "see the footer", ...rest.variables } });
  return {
    text: built.text,
    footer: `Today's date: ${today}.`,
    version: built.version,
    wordCount: built.wordCount,
    tokenEstimate: built.tokenEstimate,
  };
}
