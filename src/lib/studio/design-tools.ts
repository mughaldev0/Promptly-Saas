/**
 * Real design-canvas agent tools. Both operate on the shared canvas session
 * (canvas-session.ts), so batches applied here render live in the builder
 * page. Registered only while the canvas flag is on (builder preview is
 * internal-only).
 */
import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { commitCanvas, exportCanvasScene, getCanvasHistory } from "./canvas-session";
import { summarizeScene, tokensUsed } from "./export-for-ai";
import type { Command } from "./canvas-doc";
import { fail, failFrom } from "@/lib/agent/tools/errors";

export const designGetTreeTool = tool(
  async () => {
    try {
      const scene = exportCanvasScene();
      const doc = getCanvasHistory().doc;
      return JSON.stringify({
        ok: true,
        sceneId: scene.id,
        name: doc.name,
        revision: doc.revision,
        frames: doc.frames.length,
        summary: summarizeScene(scene),
        tokensUsed: tokensUsed(scene),
      });
    } catch (err) {
      return failFrom(err);
    }
  },
  {
    name: "design_get_tree",
    description: "Read the live design canvas: name, revision, frame count, a text summary of every node and the tokens used. Call before design_apply and pass the returned revision as ifRevision. Returns { ok, sceneId, revision, summary, tokensUsed }.",
    schema: z.object({}),
  },
);

const opSchema = z
  .object({ op: z.enum(["create_tree", "update", "delete", "apply_preset", "tidy"]) })
  .passthrough();

export const designApplyTool = tool(
  async ({ label, ops, ifRevision }) => {
    try {
      const result = commitCanvas(`Agent: ${label}`, ops as Command[], ifRevision);
      if (!result.ok) {
        const e = result.error!;
        return fail(e.code, e.message, e.hint ?? "Call design_get_tree for the current state, then retry.");
      }
      return JSON.stringify({
        ok: true,
        revision: result.revision,
        touched: result.touched,
        idMap: result.idMap,
        snapped: result.snapped,
        warnings: result.warnings,
      });
    } catch (err) {
      return failFrom(err);
    }
  },
  {
    name: "design_apply",
    description: "Apply one atomic batch of canvas commands (create_tree, update, delete). Raw hex colors and pixel spacing snap to the nearest token; unknown tokens fail with TOKEN_UNKNOWN. Pass ifRevision from design_get_tree; a stale revision fails with CONFLICT and changes nothing. Returns { ok, revision, touched, idMap, snapped }.",
    schema: z.object({
      label: z.string().min(1).max(80).describe("Short human label for the batch, shown in the editor history."),
      ops: z.array(opSchema).min(1).max(40).describe("Commands, applied atomically in order."),
      ifRevision: z.number().int().nonnegative().optional().describe("Expected document revision from design_get_tree; omit only when starting from an empty canvas."),
    }),
  },
);

export const designCanvasTools = [designGetTreeTool, designApplyTool];
