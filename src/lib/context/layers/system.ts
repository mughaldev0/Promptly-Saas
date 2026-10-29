import { buildSystemInstruction, type BuildOptions } from "../../agent/prompts/loader";
import type { ContextLayer } from "../types";

/**
 * The system layer: the (large) instruction as a cacheable, byte-stable
 * message, plus a tiny volatile footer carrying {{today}} so the stable part
 * never embeds a timestamp and provider prompt caching can hit.
 */
export function buildSystemLayer(opts: BuildOptions & { today?: string } = {}): {
  layer: ContextLayer;
  footer: ContextLayer;
  stats: { systemWords: number; systemTokens: number; version: string };
} {
  const { today = new Date().toISOString().slice(0, 10), ...rest } = opts;
  const built = buildSystemInstruction({
    ...rest,
    variables: { today: "see the footer", ...rest.variables },
  });
  const layer: ContextLayer = {
    name: "system",
    cacheable: true,
    messages: [{ role: "system", content: built.text }],
  };
  const footer: ContextLayer = {
    name: "system-footer",
    cacheable: false,
    messages: [{ role: "system", content: `Today's date: ${today}.` }],
  };
  return {
    layer,
    footer,
    stats: { systemWords: built.wordCount, systemTokens: built.tokenEstimate, version: built.version },
  };
}
