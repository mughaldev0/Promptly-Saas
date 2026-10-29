import { FsError } from "../fs/types";

/** Compact, model-readable failure. Tools return these; they never throw to the UI. */
export interface ToolFailure {
  ok: false;
  code: string;
  message: string;
  hint?: string;
}

export function fail(code: string, message: string, hint?: string): string {
  const failure: ToolFailure = { ok: false, code, message };
  if (hint) failure.hint = hint;
  return JSON.stringify(failure);
}

export function failFrom(err: unknown): string {
  if (err instanceof FsError) return fail(err.code, err.message, err.hint);
  return fail("INTERNAL", err instanceof Error ? err.message : String(err));
}
