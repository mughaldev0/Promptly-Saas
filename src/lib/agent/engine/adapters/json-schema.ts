/**
 * Minimal zod (v3) -> JSON Schema converter for tool parameters.
 * Covers the subset our tools use: objects, strings, numbers, booleans,
 * enums, arrays, optionals/nullables/defaults and .describe(). No deps.
 */
import { z } from "zod";

export type JsonSchema = Record<string, unknown>;

function unwrap(schema: z.ZodTypeAny): { inner: z.ZodTypeAny; optional: boolean; def?: unknown } {
  let s = schema;
  let optional = false;
  let def: unknown;
  for (;;) {
    const t = s._def?.typeName as string | undefined;
    if (t === "ZodOptional" || t === "ZodNullable") {
      optional = true;
      s = s._def.innerType as z.ZodTypeAny;
    } else if (t === "ZodDefault") {
      optional = true;
      def = s._def.defaultValue();
      s = s._def.innerType as z.ZodTypeAny;
    } else if (t === "ZodEffects" || t === "ZodBranded" || t === "ZodReadonly") {
      s = (s._def.innerType ?? s._def.schema) as z.ZodTypeAny;
    } else {
      break;
    }
  }
  return { inner: s, optional, def };
}

export function toJsonSchema(schema: z.ZodTypeAny): JsonSchema {
  const { inner, optional, def } = unwrap(schema);
  const out: JsonSchema = {};
  if (schema.description) out.description = schema.description;
  if (def !== undefined) out.default = def;

  if (inner instanceof z.ZodObject) {
    out.type = "object";
    const properties: Record<string, JsonSchema> = {};
    const required: string[] = [];
    for (const [key, fieldSchema] of Object.entries(inner.shape as Record<string, z.ZodTypeAny>)) {
      properties[key] = toJsonSchema(fieldSchema);
      if (!unwrap(fieldSchema).optional) required.push(key);
    }
    out.properties = properties;
    if (required.length) out.required = required;
    return out;
  }
  if (inner instanceof z.ZodString) {
    out.type = "string";
    for (const check of inner._def.checks ?? []) {
      if (check.kind === "min") out.minLength = check.value;
      if (check.kind === "max") out.maxLength = check.value;
      if (check.kind === "url") out.format = "uri";
    }
    return out;
  }
  if (inner instanceof z.ZodNumber) {
    out.type = inner._def.checks?.some((c) => c.kind === "int") ? "integer" : "number";
    for (const check of inner._def.checks ?? []) {
      if (check.kind === "min") out.minimum = check.value;
      if (check.kind === "max") out.maximum = check.value;
    }
    return out;
  }
  if (inner instanceof z.ZodBoolean) return { ...out, type: "boolean" };
  if (inner instanceof z.ZodEnum) return { ...out, type: "string", enum: inner._def.values };
  if (inner instanceof z.ZodArray) return { ...out, type: "array", items: toJsonSchema(inner._def.type) };
  if (inner instanceof z.ZodUnion) return { ...out, anyOf: (inner._def.options as z.ZodTypeAny[]).map(toJsonSchema) };
  if (inner instanceof z.ZodLiteral) return { ...out, const: inner._def.value };
  return { ...out, type: optional ? ["string", "null"] : "object" };
}
