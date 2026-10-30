import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { sceneRegistry } from "./import-ready";
import { exportForAI, sceneToHtmlSketch } from "./export-for-ai";
import { fail, failFrom } from "@/lib/agent/tools/errors";

/**
 * DISABLED until studioFlags.enabled: returns the summary, scene JSON and HTML
 * sketch of a canvas scene attached to the chat.
 */
export const viewDesignTool = tool(
  async ({ sceneId }) => {
    try {
      const scene = sceneRegistry.get(sceneId);
      if (!scene) return fail("NOT_FOUND", `No attached scene ${sceneId}`, "Ask the user to attach a design from the canvas.");
      const out = await exportForAI(scene);
      return JSON.stringify({ ok: true, summary: out.summary, tokensUsed: out.tokensUsed, sketch: sceneToHtmlSketch(scene), warnings: out.warnings });
    } catch (err) {
      return failFrom(err);
    }
  },
  {
    name: "view_design",
    description: "Read a design-canvas scene attached to the chat: summary, tokens used and an HTML sketch. Returns { ok, summary, tokensUsed, sketch }.",
    schema: z.object({ sceneId: z.string().describe("Scene id from the attachment.") }),
  },
);
