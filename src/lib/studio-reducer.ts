import type { PromptNode, ChainAnswers } from "./chain";

export type Phase = "idle" | "thinking" | "asking" | "building" | "done" | "stopped";
export type QueuedMessage = { id: string; text: string; image?: { name: string; url: string }; action?: string };
export const isWorking = (phase: Phase) => phase === "thinking" || phase === "building";

export type ThinkingSpec = {
  variant: "Steps" | "Reasoning" | "Coding" | "Search";
  speed?: number;
  override?: { active?: string; done?: string; rows?: { primary: string; secondary?: string; mono?: boolean; href?: string }[]; query?: string; more?: number };
  next: "ask" | "write" | "mutate" | "finish-build" | "browse";
};

export type BrowsingResult = { query: string; sources: { title: string; url: string; snippet: string }[]; error?: string };

export type Message =
  | { id: string; kind: "user"; text: string }
  | { id: string; kind: "user-voice"; seed: number; duration: number }
  | { id: string; kind: "assistant"; text: string; voice?: { seed: number; duration: number }; actions?: boolean; browsing?: BrowsingResult }
  | { id: string; kind: "thinking"; spec: ThinkingSpec }
  | { id: string; kind: "approval" };

export type Activity = { id: string; label: string; detail?: string; status: "running" | "done"; at: number };
export type VoiceNote = { id: string; seed: number; duration: number; transcript?: string };
export type Upload = { id: string; name: string; url: string };

export type StudioState = {
  phase: Phase;
  idea: string;
  answers: ChainAnswers;
  nodes: PromptNode[];
  messages: Message[];
  activity: Activity[];
  voices: VoiceNote[];
  uploads: Upload[];
  startedAt: number | null;
  edited: { idea?: boolean; answers?: string[] };
  panelOpen: boolean;
  panelStarted: boolean;
  tab: "agent" | "artifacts" | "inputs";
  lastThinking: ThinkingSpec | null;
  queue: QueuedMessage[];
  stoppedFrom: Phase | null;
};

export const initialState: StudioState = {
  phase: "idle",
  idea: "",
  answers: {},
  nodes: [],
  messages: [],
  activity: [],
  voices: [],
  uploads: [],
  startedAt: null,
  edited: {},
  panelOpen: false,
  panelStarted: false,
  tab: "agent",
  lastThinking: null,
  queue: [],
  stoppedFrom: null,
};

let n = 0;
export const mkId = (p = "id") => `${p}_${Date.now().toString(36)}${(n++).toString(36)}`;

// Voice replies: assistants answer with text only by default. A voice bubble is
// attached only when the setting allows it (see shouldAttachVoice) or the user
// clicks "Read aloud". Never attach one unconditionally.
export type VoiceRepliesMode = "off" | "voice" | "always";
export const VOICE_REPLIES_KEY = "promptly:voice-replies";

export function getVoiceRepliesMode(): VoiceRepliesMode {
  try {
    const v = typeof localStorage !== "undefined" ? localStorage.getItem(VOICE_REPLIES_KEY) : null;
    return v === "off" || v === "always" ? v : "voice";
  } catch {
    return "voice";
  }
}

export function setVoiceRepliesMode(mode: VoiceRepliesMode) {
  try {
    localStorage.setItem(VOICE_REPLIES_KEY, mode);
  } catch {
    /* storage unavailable */
  }
}

/** Estimate spoken seconds from text length: ~14 chars/sec, clamped to 3–60s. */
export function voiceDurationFor(text: string): number {
  return Math.min(60, Math.max(3, Math.round(text.length / 14)));
}

/** An assistant reply gets a voice bubble only for voice users or in "always" mode. */
export function shouldAttachVoice(mode: VoiceRepliesMode, lastUserWasVoice: boolean): boolean {
  return mode === "always" || (mode === "voice" && lastUserWasVoice);
}

export type Action =
  | { type: "START"; idea: string }
  | { type: "QUEUE_ADD"; message: QueuedMessage }
  | { type: "QUEUE_REMOVE"; id: string }
  | { type: "QUEUE_FLUSH" }
  | { type: "STOP"; total: number }
  | { type: "CONTINUE" }
  | { type: "DISCARD" }
  | { type: "PHASE"; phase: Phase }
  | { type: "ADD_MESSAGE"; message: Message }
  | { type: "REMOVE_MESSAGE"; id: string }
  | { type: "SET_ANSWERS"; answers: ChainAnswers }
  | { type: "SET_NODES"; nodes: PromptNode[] }
  | { type: "PUSH_NODE"; node: PromptNode }
  | { type: "UPDATE_NODE"; id: string; patch: Partial<PromptNode> }
  | { type: "LOG"; activity: Activity }
  | { type: "LOG_DONE"; id: string }
  | { type: "ADD_VOICE"; voice: VoiceNote }
  | { type: "ADD_UPLOAD"; upload: Upload }
  | { type: "EDIT_IDEA"; idea: string }
  | { type: "EDIT_ANSWER"; q: string; answers: string[] }
  | { type: "CLEAR_EDITED" }
  | { type: "PANEL"; open: boolean }
  | { type: "TAB"; tab: StudioState["tab"] }
  | { type: "THINKING"; spec: ThinkingSpec }
  | { type: "UPDATE_THINKING_ROWS"; rows: NonNullable<NonNullable<ThinkingSpec["override"]>["rows"]> }
  | { type: "RESET" };

export function studioReducer(s: StudioState, a: Action): StudioState {
  switch (a.type) {
    case "START":
      return {
        ...s,
        idea: a.idea,
        phase: "thinking",
        panelOpen: true,
        panelStarted: true,
        startedAt: s.startedAt ?? Date.now(),
        tab: "agent",
        stoppedFrom: null,
        nodes: [],
        messages: s.messages.filter((m) => m.kind !== "thinking" && m.kind !== "approval"),
      };
    case "QUEUE_ADD":
      return { ...s, queue: [...s.queue, a.message] };
    case "QUEUE_REMOVE":
      return { ...s, queue: s.queue.filter((m) => m.id !== a.id) };
    case "QUEUE_FLUSH":
      return { ...s, queue: [] };
    case "STOP":
      if (!isWorking(s.phase)) return s;
      return { ...s, phase: "stopped", stoppedFrom: s.phase,
        messages: [...s.messages.filter((m) => m.kind !== "thinking" && m.kind !== "approval"), { id: mkId("stop"), kind: "assistant", text: `Stopped. Kept ${s.nodes.length} of ${a.total} prompts.` }],
        lastThinking: null,
        activity: s.activity.map((x) => ({ ...x, status: "done" })) };
    case "CONTINUE":
      return s.phase === "stopped" ? { ...s, phase: s.stoppedFrom === "thinking" ? "thinking" : "building" } : s;
    case "DISCARD":
      return { ...s, phase: "done", nodes: [], stoppedFrom: null };
    case "PHASE":
      return { ...s, phase: a.phase };
    case "ADD_MESSAGE":
      return { ...s, messages: [...s.messages, a.message] };
    case "REMOVE_MESSAGE":
      return { ...s, messages: s.messages.filter((m) => m.id !== a.id) };
    case "SET_ANSWERS":
      return { ...s, answers: a.answers };
    case "SET_NODES":
      return { ...s, nodes: a.nodes };
    case "PUSH_NODE":
      return { ...s, nodes: [...s.nodes, a.node] };
    case "UPDATE_NODE":
      return { ...s, nodes: s.nodes.map((x) => (x.id === a.id ? { ...x, ...a.patch } : x)) };
    case "LOG":
      return { ...s, activity: [...s.activity.map((x) => ({ ...x, status: "done" as const })), a.activity] };
    case "LOG_DONE":
      return { ...s, activity: s.activity.map((x) => (x.id === a.id ? { ...x, status: "done" } : x)) };
    case "ADD_VOICE":
      return { ...s, voices: [...s.voices, a.voice] };
    case "ADD_UPLOAD":
      return { ...s, uploads: [...s.uploads, a.upload] };
    case "EDIT_IDEA":
      return { ...s, idea: a.idea, edited: { ...s.edited, idea: true } };
    case "EDIT_ANSWER":
      return {
        ...s,
        answers: { ...s.answers, [a.q]: a.answers },
        edited: { ...s.edited, answers: Array.from(new Set([...(s.edited.answers ?? []), a.q])) },
      };
    case "CLEAR_EDITED":
      return { ...s, edited: {} };
    case "PANEL":
      return { ...s, panelOpen: a.open };
    case "TAB":
      return { ...s, tab: a.tab };
    case "THINKING":
      return { ...s, lastThinking: a.spec };
    case "UPDATE_THINKING_ROWS": {
      const t = [...s.messages].reverse().find((m) => m.kind === "thinking");
      if (!t || t.kind !== "thinking") return s;
      const spec = { ...t.spec, override: { ...t.spec.override, rows: a.rows } };
      return { ...s, messages: s.messages.map((m) => (m.id === t.id ? { ...m, spec } : m)) };
    }
    case "RESET":
      return initialState;
  }
}
