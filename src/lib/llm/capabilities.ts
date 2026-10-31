/** Per-model capabilities: learned from provider metadata, user overrides and connection tests. */

export interface ModelCapabilities {
  streaming: boolean;
  tools: boolean;
  vision: boolean;
  json: boolean;
  reasoning: boolean;
  /** Whether the provider accepts a system role/message. */
  systemRole: boolean;
}

export const DEFAULT_CAPABILITIES: ModelCapabilities = {
  streaming: true,
  tools: true,
  vision: false,
  json: true,
  reasoning: false,
  systemRole: true,
};

export type CapabilityOverrides = Partial<ModelCapabilities>;

export function mergeCapabilities(base: ModelCapabilities, override?: CapabilityOverrides): ModelCapabilities {
  return { ...base, ...(override ?? {}) };
}

/**
 * Best-effort capabilities from provider model metadata (OpenRouter-style
 * `modalities`/`supported_parameters`, or nothing). Unknown stays default.
 */
export function capabilitiesFromMetadata(meta: Record<string, unknown> | undefined): CapabilityOverrides {
  if (!meta) return {};
  const out: CapabilityOverrides = {};
  const modalities = meta.modalities ?? (meta.architecture as Record<string, unknown> | undefined)?.modality;
  if (typeof modalities === "string") {
    out.vision = modalities.includes("image");
  }
  const inputMods = (meta.architecture as Record<string, unknown> | undefined)?.input_modalities;
  if (Array.isArray(inputMods)) out.vision = inputMods.includes("image");
  const supported = meta.supported_parameters;
  if (Array.isArray(supported)) {
    out.tools = supported.includes("tools");
    out.reasoning = supported.includes("reasoning");
    out.json = supported.includes("response_format") || supported.includes("structured_outputs");
  }
  return out;
}

export interface ModelRef {
  providerId: string;
  modelId: string;
}

/** Parses "providerId::modelId". */
export function parseModelRef(ref: string): ModelRef | null {
  const sep = ref.indexOf("::");
  if (sep <= 0 || sep === ref.length - 2) return null;
  return { providerId: ref.slice(0, sep), modelId: ref.slice(sep + 2) };
}

export function formatModelRef(ref: ModelRef): string {
  return `${ref.providerId}::${ref.modelId}`;
}
