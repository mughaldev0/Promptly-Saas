/**
 * Types the future canvas calls to hand a scene to the chat:
 * `studio.attachToChat(scene)`. Nothing implements this yet.
 */
import type { Scene } from "./scene";
import type { AIExport } from "./export-for-ai";

export interface AttachResult {
  ok: boolean;
  /** Id the agent passes to view_design. */
  sceneId: string;
  error?: string;
}

export interface StudioHandoff {
  /** Validates the scene, stores it in memory and attaches it to the next chat message. */
  attachToChat(scene: Scene): Promise<AttachResult>;
  /** Looks up an attached scene for the view_design tool. */
  getScene(sceneId: string): Scene | undefined;
  /** Builds the model-ready export for an attached scene. */
  exportScene(sceneId: string): Promise<AIExport | undefined>;
}

/** In-memory scene registry shared by the future canvas and the view_design tool. */
export const sceneRegistry = new Map<string, Scene>();
