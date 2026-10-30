/**
 * Plugin registration: drop in new tools with one call.
 * Registered tools join the manifest registry and become routable
 * alongside the built-in tools.
 */
import type { StructuredToolInterface } from "@langchain/core/tools";
import { manifestFor, type ToolManifest } from "./manifest";

export interface PluginTool {
  manifest: Partial<Omit<ToolManifest, "tool" | "name" | "description" | "schema">> & Pick<ToolManifest, "name" | "description">;
  handler: StructuredToolInterface;
}

export interface ToolPack {
  name: string;
  tools: PluginTool[];
  registeredAt: number;
}

const packs = new Map<string, ToolPack>();
const pluginManifests = new Map<string, ToolManifest>();

/** Registers a single tool. Returns its manifest. */
export function registerTool(manifest: PluginTool["manifest"], handler: StructuredToolInterface): ToolManifest {
  const m = manifestFor(handler, { ...manifest, tags: manifest.tags ?? ["plugin"] });
  pluginManifests.set(m.name, m);
  return m;
}

/** Registers a named pack of tools in one call. */
export function registerToolPack(name: string, tools: PluginTool[]): ToolPack {
  for (const t of tools) registerTool(t.manifest, t.handler);
  const pack: ToolPack = { name, tools, registeredAt: Date.now() };
  packs.set(name, pack);
  return pack;
}

export function getPluginManifests(): ToolManifest[] {
  return [...pluginManifests.values()];
}

export function listToolPacks(): ToolPack[] {
  return [...packs.values()];
}

/** Test helper: drops all registered plugins. */
export function clearPlugins(): void {
  packs.clear();
  pluginManifests.clear();
}
