import { z } from "zod";
import type { TokenDoc } from "./types";
import { defaultDoc } from "./builtins";

const modeValue = z.object({ light: z.string(), dark: z.string() });
const num = z.object({ value: z.number(), description: z.string().optional() });
const gradientValue = z.object({
  kind: z.enum(["linear", "radial", "conic"]),
  angle: z.number().optional(),
  stops: z
    .array(z.object({ color: z.string(), at: z.number().min(0).max(100), alpha: z.number().min(0).max(1).optional() }))
    .min(2)
    .max(5),
  interpolation: z.enum(["oklch", "srgb"]).optional(),
});

export const tokenDocSchema = z.object({
  $description: z.string().optional(),
  color: z.record(z.object({ value: z.union([modeValue, z.string()]), description: z.string().optional() })),
  gradient: z
    .record(
      z.object({
        value: z.object({
          light: gradientValue,
          dark: gradientValue,
        }),
        description: z.string().optional(),
      }),
    )
    .optional(),
  radius: z.record(num),
  shadow: z.record(z.object({ value: modeValue, description: z.string().optional() })),
  space: z.record(num),
  type: z.object({
    family: z.record(z.object({ value: z.string(), description: z.string().optional() })),
    size: z.record(z.object({ value: z.object({ size: z.number(), lineHeight: z.number(), tracking: z.number() }), description: z.string().optional() })),
    weight: z.record(num),
  }),
  motion: z.object({
    duration: z.record(num),
    ease: z.record(z.object({ value: z.array(z.number()).length(4), description: z.string().optional() })),
    spring: z.record(z.object({ value: z.object({ stiffness: z.number(), damping: z.number() }), description: z.string().optional() })),
    blurReveal: z.object({ value: z.object({ blur: z.number(), y: z.number(), staggerMin: z.number(), staggerMax: z.number() }), description: z.string().optional() }),
  }),
  z: z.record(num),
  breakpoint: z.record(num),
});

/** Dot paths of every token the default set defines; all sets must define them. */
export function requiredKeys(doc: TokenDoc = defaultDoc()): string[] {
  const keys: string[] = [];
  for (const k of Object.keys(doc.color)) keys.push(`color.${k}`);
  for (const k of Object.keys(doc.radius)) keys.push(`radius.${k}`);
  for (const k of Object.keys(doc.shadow)) keys.push(`shadow.${k}`);
  for (const k of Object.keys(doc.space)) keys.push(`space.${k}`);
  for (const g of ["family", "size", "weight"] as const) for (const k of Object.keys(doc.type[g])) keys.push(`type.${g}.${k}`);
  for (const g of ["duration", "ease", "spring"] as const) for (const k of Object.keys(doc.motion[g])) keys.push(`motion.${g}.${k}`);
  keys.push("motion.blurReveal");
  for (const k of Object.keys(doc.z)) keys.push(`z.${k}`);
  for (const k of Object.keys(doc.breakpoint)) keys.push(`breakpoint.${k}`);
  return keys;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getAt(obj: any, path: string): any {
  return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function setAt(obj: any, path: string, value: unknown): void {
  const parts = path.split(".");
  let o = obj;
  for (const p of parts.slice(0, -1)) o = o[p] ??= {};
  o[parts[parts.length - 1]] = value;
}

/**
 * Coerces partial or loose input into a complete TokenDoc. Missing keys are
 * filled from the default set and reported in `filled`.
 */
export function normalizeDoc(input: unknown): { doc: TokenDoc; filled: string[]; errors: string[] } {
  const base = defaultDoc();
  const errors: string[] = [];
  const src = (input && typeof input === "object" ? JSON.parse(JSON.stringify(input)) : {}) as Partial<TokenDoc>;
  const filled: string[] = [];
  const doc = JSON.parse(JSON.stringify(src)) as TokenDoc;
  for (const key of requiredKeys(base)) {
    if (getAt(doc, key) === undefined) {
      setAt(doc, key, JSON.parse(JSON.stringify(getAt(base, key))));
      filled.push(key);
    }
  }
  const parsed = tokenDocSchema.safeParse(doc);
  if (!parsed.success) for (const issue of parsed.error.issues.slice(0, 20)) errors.push(`${issue.path.join(".")}: ${issue.message}`);
  return { doc, filled, errors };
}
