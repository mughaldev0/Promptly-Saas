/**
 * Strict zod validation for tool arguments, with a repair pass before
 * giving up. Repairs: coerce "5"->5 and "true"->true, trim strings, fix
 * common path mistakes (leading "/", "./", backslashes), strip unknown
 * keys, fill defaults. If still invalid, returns a model-readable
 * BAD_ARGS error including a valid example from the manifest.
 */
import { z } from "zod";
import type { ToolManifest } from "./manifest";

export interface ValidationOk {
  ok: true;
  args: Record<string, unknown>;
  /** Human-readable repairs applied, e.g. "coerced maxResults from string". */
  repairs: string[];
}

export interface ValidationFail {
  ok: false;
  code: "BAD_ARGS";
  message: string;
  fieldErrors: Record<string, string>;
  example?: Record<string, unknown>;
}

export type ValidationResult = ValidationOk | ValidationFail;

const PATH_KEYS = /^(path|from|to|glob|filePath|dir)$/i;

function coerceValue(expected: z.ZodTypeAny, value: unknown, repairs: string[], label: string): unknown {
  const inner = unwrap(expected);
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed !== value) repairs.push(`trimmed ${label}`);
    if (inner instanceof z.ZodNumber) {
      const n = Number(trimmed);
      if (trimmed !== "" && !Number.isNaN(n)) {
        repairs.push(`coerced ${label} from string to number`);
        return n;
      }
    }
    if (inner instanceof z.ZodBoolean) {
      if (/^(true|yes|1)$/i.test(trimmed)) {
        repairs.push(`coerced ${label} from string to boolean`);
        return true;
      }
      if (/^(false|no|0)$/i.test(trimmed)) {
        repairs.push(`coerced ${label} from string to boolean`);
        return false;
      }
    }
    if (PATH_KEYS.test(label)) {
      let p = trimmed.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
      if (p !== trimmed) repairs.push(`normalized path ${label}`);
      return p;
    }
    return trimmed;
  }
  return value;
}

function unwrap(schema: z.ZodTypeAny): z.ZodTypeAny {
  let s = schema;
  // Peel optional/nullable/default/effects wrappers.
  for (;;) {
    const t = s._def?.typeName as string | undefined;
    if (t === "ZodOptional" || t === "ZodNullable" || t === "ZodDefault" || t === "ZodEffects" || t === "ZodBranded" || t === "ZodReadonly") {
      s = (s._def.innerType ?? s._def.schema ?? s._def.type) as z.ZodTypeAny;
      if (!s) break;
      continue;
    }
    break;
  }
  return s;
}

/** Applies non-schema repairs to a raw args object. Mutates a copy. */
export function repairArgs(args: Record<string, unknown>, schema?: z.ZodTypeAny): { args: Record<string, unknown>; repairs: string[] } {
  const repairs: string[] = [];
  let next: Record<string, unknown> = { ...args };
  const shape = unwrap(schema ?? (undefined as unknown as z.ZodTypeAny));
  const fields = shape instanceof z.ZodObject ? (shape.shape as Record<string, z.ZodTypeAny>) : undefined;

  if (fields) {
    // Strip unknown keys.
    for (const key of Object.keys(next)) {
      if (!(key in fields)) {
        delete next[key];
        repairs.push(`stripped unknown key ${key}`);
      }
    }
    // Coerce each known field.
    for (const [key, fieldSchema] of Object.entries(fields)) {
      if (key in next) next[key] = coerceValue(fieldSchema, next[key], repairs, key);
    }
    // Fill defaults for missing fields.
    for (const [key, fieldSchema] of Object.entries(fields)) {
      if (!(key in next) && fieldSchema._def?.typeName === "ZodDefault") {
        next[key] = fieldSchema._def.defaultValue();
        repairs.push(`filled default for ${key}`);
      }
    }
  } else {
    for (const [key, value] of Object.entries(next)) next[key] = coerceValue(z.any(), value, repairs, key);
  }
  return { args: next, repairs };
}

function fieldErrorsOf(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "(root)";
    out[key] = issue.message;
  }
  return out;
}

/**
 * Validates raw args against the manifest schema, repairing first.
 * Never throws — a failure is a model-readable BAD_ARGS result.
 */
export function validateArgs(manifest: ToolManifest, rawArgs: Record<string, unknown>): ValidationResult {
  const schema = manifest.schema ? unwrap(manifest.schema) : undefined;
  if (!schema || !(schema instanceof z.ZodObject)) {
    return { ok: true, args: rawArgs, repairs: [] };
  }
  const direct = schema.safeParse(rawArgs);
  if (direct.success) return { ok: true, args: direct.data as Record<string, unknown>, repairs: [] };

  const { args: repaired, repairs } = repairArgs(rawArgs, manifest.schema);
  const second = schema.safeParse(repaired);
  if (second.success) return { ok: true, args: second.data as Record<string, unknown>, repairs };

  return {
    ok: false,
    code: "BAD_ARGS",
    message: `Invalid arguments for ${manifest.name}`,
    fieldErrors: fieldErrorsOf(second.error),
    example: manifest.examples[0]?.input,
  };
}
