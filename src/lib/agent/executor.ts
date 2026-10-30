import { z } from "zod";
import { getTools, READ_ONLY_TOOLS, ASK_TOOLS } from "./tools/registry";
import { buildManifests, type ToolManifest } from "./engine/manifest";
import { getPluginManifests } from "./engine/plugins";
import { validateArgs } from "./engine/validate";
import { shapeResult } from "./engine/result-shaper";
import { ToolScheduler, DEFAULT_BUDGETS, type ScheduledCall } from "./engine/scheduler";
import { estimateTokens } from "@/lib/utils/ai";
import { askSchema, type AskRequest, type AskResult } from "./tools/ask-user";
import { getFs } from "./fs";
import type { MemoryFileSystem } from "./fs/memory";
import { contextEngine } from "../context/engine";

export type PermissionPolicy = "auto" | "ask" | "readonly";

export interface ToolCall {
  toolCallId: string;
  name: string;
  args: Record<string, unknown>;
}

export interface ToolResult {
  toolCallId: string;
  name: string;
  /** Compact JSON string returned to the model. */
  result: string;
  ok: boolean;
}

export type ExecutorEvent =
  | { type: "tool_start"; toolCallId: string; name: string; args: Record<string, unknown> }
  | { type: "tool_progress"; toolCallId: string; message: string }
  | { type: "tool_result"; toolCallId: string; name: string; ok: boolean; result: string }
  | { type: "tool_error"; toolCallId: string; name: string; message: string }
  | { type: "awaiting_user"; toolCallId: string; request: AskRequest }
  | { type: "usage"; toolCallId: string; name: string; inputTokens: number; outputTokens: number; source: "model" | "estimate" }
  | { type: "tool_repaired"; toolCallId: string; name: string; repairs: string[] }
  | { type: "cache_hit"; toolCallId: string; name: string }
  | { type: "page_visit"; toolCallId: string; url: string; title?: string; ok: boolean; status?: number; bytes?: number };

export interface ExecutorContext {
  policy: PermissionPolicy;
  browsing?: boolean;
  signal?: AbortSignal;
  onEvent?: (event: ExecutorEvent) => void;
  /** Resolves a pending ask_user_questions call with the user's response. */
  askUser?: (request: AskRequest, toolCallId: string) => Promise<AskResult>;
  /** Resolves a pending destructive-action confirmation. */
  confirm?: (message: string) => Promise<boolean>;
  /** True if the question id was already answered in the project layer. */
  isAnswered?: (questionId: string) => boolean;
  onAskAnswered?: (request: AskRequest, result: AskResult) => void;
}

let manifestCache: { browsing: boolean; map: Map<string, ToolManifest> } | undefined;

/** Manifest lookup for validation, cached per browsing mode. */
function manifestByName(name: string, browsing = false): ToolManifest | undefined {
  if (!manifestCache || manifestCache.browsing !== browsing) {
    manifestCache = {
      browsing,
      map: new Map([...buildManifests({ browsing }), ...getPluginManifests()].map((m) => [m.name, m])),
    };
  }
  return manifestCache.map.get(name);
}

/** Minimal manifest for a tool missing from the registry (should not happen). */
function fallbackManifest(name: string, rawTool: unknown): ToolManifest {
  const t = rawTool as { description?: string; schema?: z.ZodTypeAny };
  return {
    name,
    description: t.description ?? "",
    tags: [],
    sideEffects: "write",
    costHint: "med",
    idempotent: false,
    examples: [],
    schema: t.schema,
    tool: rawTool as ToolManifest["tool"],
  };
}

export const EXECUTOR_LIMITS = {
  maxCallsPerTurn: 12,
  maxCallsPerSegment: 40,
  maxAskPerTurn: 2,
} as const;

const completed = new Map<string, ToolResult>();
let segmentCalls = 0;
let turnCalls = 0;
let turnAsks = 0;

export function resetExecutorCounters(): void {
  segmentCalls = 0;
  turnCalls = 0;
  turnAsks = 0;
}

export function beginTurn(): void {
  turnCalls = 0;
  turnAsks = 0;
}

const failResult = (call: ToolCall, code: string, message: string, hint?: string): ToolResult => ({
  toolCallId: call.toolCallId,
  name: call.name,
  result: JSON.stringify({ ok: false, code, message, ...(hint ? { hint } : {}) }),
  ok: false,
});

function needsConfirmation(name: string, args: Record<string, unknown>, policy: PermissionPolicy): boolean {
  if (policy === "auto") return false;
  if (ASK_TOOLS.has(name)) return true;
  if (name === "write_file" && args.overwrite === true) return true;
  return false;
}

/**
 * Validates and runs one tool call against the virtual FS, honoring the
 * permission policy, abort signal, per-turn limits and idempotency.
 * Errors are returned as model-readable results — never thrown to the UI.
 */
export async function executeToolCall(call: ToolCall, ctx: ExecutorContext): Promise<ToolResult> {
  // Idempotent: a repeated toolCallId replays its original result.
  const replay = completed.get(call.toolCallId);
  if (replay) return replay;

  const emit = ctx.onEvent ?? (() => undefined);
  const finish = (r: ToolResult): ToolResult => {
    completed.set(call.toolCallId, r);
    if (r.ok) emit({ type: "tool_result", toolCallId: call.toolCallId, name: call.name, ok: true, result: r.result });
    else emit({ type: "tool_error", toolCallId: call.toolCallId, name: call.name, message: r.result });
    // Token accounting: with the mock model everything is an estimate.
    emit({
      type: "usage",
      toolCallId: call.toolCallId,
      name: call.name,
      inputTokens: estimateTokens(JSON.stringify(call.args)),
      outputTokens: estimateTokens(r.result),
      source: "estimate",
    });
    return r;
  };

  if (ctx.signal?.aborted) return failResult(call, "CANCELLED", "The turn was cancelled");
  if (turnCalls >= EXECUTOR_LIMITS.maxCallsPerTurn) {
    return finish(failResult(call, "LIMIT_REACHED", `Tool call limit reached for this turn (${EXECUTOR_LIMITS.maxCallsPerTurn})`, "Summarize progress and call finish"));
  }
  if (segmentCalls >= EXECUTOR_LIMITS.maxCallsPerSegment) {
    return finish(failResult(call, "LIMIT_REACHED", `Tool call limit reached for this conversation segment (${EXECUTOR_LIMITS.maxCallsPerSegment})`));
  }

  const tool = getTools({ browsing: ctx.browsing }).find((t) => t.name === call.name);
  if (!tool) {
    return finish(failResult(call, "UNKNOWN_TOOL", `No tool named "${call.name}"`, `Available: ${getTools({ browsing: ctx.browsing }).map((t) => t.name).join(", ")}`));
  }
  if (ctx.policy === "readonly" && !READ_ONLY_TOOLS.has(call.name)) {
    return finish(failResult(call, "READONLY", `The permission policy is read-only; "${call.name}" mutates the project`, "Ask the user to switch the policy to Auto or Ask first"));
  }

  // Strict zod validation with a repair pass (coerce types, trim strings,
  // normalize paths, strip unknown keys, fill defaults). Unrepairable args
  // come back as a model-readable BAD_ARGS error with a valid example.
  const manifest = manifestByName(call.name, ctx.browsing);
  const validation = validateArgs(manifest ?? fallbackManifest(call.name, tool), call.args);
  if (!validation.ok) {
    const bad = validation as Extract<typeof validation, { ok: false }>;
    return finish(
      failResult(
        call,
        bad.code,
        `${bad.message}: ${Object.entries(bad.fieldErrors).map(([f, m]) => `${f}: ${m}`).join("; ")}`,
        bad.example ? `Valid example: ${JSON.stringify(bad.example)}` : undefined,
      ),
    );
  }
  if (validation.repairs.length) {
    emit({ type: "tool_repaired", toolCallId: call.toolCallId, name: call.name, repairs: validation.repairs });
  }
  call = { ...call, args: validation.args };

  turnCalls++;
  segmentCalls++;
  emit({ type: "tool_start", toolCallId: call.toolCallId, name: call.name, args: call.args });

  // ask_user_questions: validate, enforce guardrails, pause for the human.
  if (call.name === "ask_user_questions") {
    if (turnAsks >= EXECUTOR_LIMITS.maxAskPerTurn) {
      return finish(failResult(call, "LIMIT_REACHED", "ask_user_questions may be called at most twice per turn", "Proceed with stated assumptions"));
    }
    const request = call.args as unknown as AskRequest;
    const ids = request.questions.map((q) => q.id);
    if (new Set(ids).size !== ids.length) {
      return finish(failResult(call, "DUPLICATE_IDS", "Question ids must be unique within one call"));
    }
    const already = request.questions.filter((q) => ctx.isAnswered?.(q.id));
    if (already.length > 0) {
      return finish(failResult(call, "ALREADY_ANSWERED", `These questions were already answered: ${already.map((q) => q.id).join(", ")}`, "Use the existing answers from the project layer"));
    }
    for (const q of request.questions) {
      if (q.options.some((o) => !o.label.trim())) {
        return finish(failResult(call, "INVALID_INPUT", `Question "${q.id}" has an empty option label`));
      }
      q.options = q.options.map((o) => ({ ...o, label: o.label.slice(0, 80) }));
    }
    turnAsks++;
    emit({ type: "awaiting_user", toolCallId: call.toolCallId, request });
    const answer = (await ctx.askUser?.(request, call.toolCallId)) ?? { status: "dismissed" as const };
    if (ctx.signal?.aborted) return failResult(call, "CANCELLED", "The turn was cancelled while waiting for answers");
    ctx.onAskAnswered?.(request, answer);
    return finish({ toolCallId: call.toolCallId, name: call.name, result: JSON.stringify(answer), ok: true });
  }

  // Destructive-action confirmation under the "ask" policy.
  if (needsConfirmation(call.name, call.args, ctx.policy)) {
    const target = typeof call.args.path === "string" ? call.args.path : call.name;
    const confirmed = (await ctx.confirm?.(`${call.name}: ${target}`)) ?? false;
    if (!confirmed) {
      return finish(failResult(call, "DECLINED", `The user declined "${call.name}" on ${target}`, "Continue without this change or propose an alternative"));
    }
  }

  try {
    const raw = await tool.invoke(call.args, { signal: ctx.signal } as never);
    const result = shapeResult(call.name, typeof raw === "string" ? raw : JSON.stringify(raw));
    if (call.name === "read_page" || call.name === "web_search") {
      // Page visits feed the Thinking tab's Pages view.
      try {
        const parsed = JSON.parse(result) as { url?: string; title?: string; text?: string };
        if (parsed.url) {
          emit({
            type: "page_visit",
            toolCallId: call.toolCallId,
            url: parsed.url,
            title: parsed.title,
            ok: true,
            status: 200,
            bytes: parsed.text?.length ?? 0,
          });
        }
      } catch {
        /* non-JSON result */
      }
    }
    return finish({ toolCallId: call.toolCallId, name: call.name, result, ok: !result.includes('"ok":false') });
  } catch (err) {
    return finish(failResult(call, "INTERNAL", err instanceof Error ? err.message : String(err)));
  }
}

/**
 * Runs one turn of tool calls: read-only calls may run in parallel, mutating
 * calls run sequentially in call order. Every call/result pair is appended to
 * the context engine atomically, and the whole turn is one undoable FS group.
 */
export async function executeTurn(calls: ToolCall[], ctx: ExecutorContext): Promise<ToolResult[]> {
  const fs = getFs() as MemoryFileSystem;
  fs.beginTurn?.("agent turn");
  beginTurn();
  const results: ToolResult[] = [];
  try {
    // The scheduler dedupes identical calls, runs read-only calls in
    // parallel (limit 4), sequences mutations, serves TTL cache hits and
    // enforces step/per-tool/token budgets and loop detection.
    const manifests = new Map([...buildManifests({ browsing: ctx.browsing }), ...getPluginManifests()].map((m) => [m.name, m]));
    const scheduler = new ToolScheduler(manifests, DEFAULT_BUDGETS, {
      onCacheHit: (c) => ctx.onEvent?.({ type: "cache_hit", toolCallId: c.toolCallId, name: c.name }),
    });
    const scheduled = await scheduler.run(
      calls.map((c): ScheduledCall => ({ toolCallId: c.toolCallId, name: c.name, args: c.args })),
      async (call) => {
        const r = await executeToolCall(call, ctx);
        return { ok: r.ok, result: r.result };
      },
    );
    for (const r of scheduled) {
      if (r.shortCircuited || r.cached) {
        // Cache/dedupe/budget/loop short-circuits never reached the tool —
        // emit start/result so the trace shows what happened.
        ctx.onEvent?.({ type: "tool_start", toolCallId: r.toolCallId, name: r.name, args: {} });
        if (r.ok) ctx.onEvent?.({ type: "tool_result", toolCallId: r.toolCallId, name: r.name, ok: true, result: r.result });
        else ctx.onEvent?.({ type: "tool_error", toolCallId: r.toolCallId, name: r.name, message: r.result });
      }
      const result: ToolResult = { toolCallId: r.toolCallId, name: r.name, result: r.result, ok: r.ok };
      results.push(result);
      contextEngine.addToolPair({
        toolCallId: result.toolCallId,
        name: result.name,
        args: calls.find((c) => c.toolCallId === r.toolCallId)?.args ?? {},
        result: result.result,
        ok: result.ok,
        at: Date.now(),
      });
      if (r.name === "finish") break;
    }
  } finally {
    fs.endTurn?.();
  }
  return results;
}
