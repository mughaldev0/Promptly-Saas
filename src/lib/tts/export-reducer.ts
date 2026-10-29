import type { ExportStep, ReplyAudio } from "./export";

export type ExportEntry =
  | { status: "idle" }
  | { status: "waiting" }
  | { status: "confirm"; length: number }
  | { status: "generating"; step: ExportStep; progress: number | null }
  | { status: "ready"; audio: ReplyAudio; url: string; open: boolean }
  | { status: "error"; reason: string; code: string };

export type ExportAction =
  | { type: "QUEUE"; id: string }
  | { type: "CONFIRM"; id: string; length: number }
  | { type: "START"; id: string }
  | { type: "PROGRESS"; id: string; step: ExportStep; progress: number | null }
  | { type: "READY"; id: string; audio: ReplyAudio; url: string }
  | { type: "ERROR"; id: string; reason: string; code: string }
  | { type: "CANCEL"; id: string }
  | { type: "OPEN"; id: string; open: boolean }
  | { type: "RESET" };

export type ExportState = Record<string, ExportEntry>;
export const IDLE: ExportEntry = { status: "idle" };

/** One state machine per message id: idle -> generating -> ready | error; cancel returns to idle. */
export function exportReducer(state: ExportState, a: ExportAction): ExportState {
  if (a.type === "RESET") return {};
  const cur = state[a.id] ?? IDLE;
  const set = (e: ExportEntry) => ({ ...state, [a.id]: e });
  switch (a.type) {
    case "QUEUE": return cur.status === "ready" ? state : set({ status: "waiting" });
    case "CONFIRM": return set({ status: "confirm", length: a.length });
    case "START": return set({ status: "generating", step: "preparing", progress: null });
    case "PROGRESS": return cur.status === "generating" ? set({ status: "generating", step: a.step, progress: a.progress }) : state;
    // Ready only with a real file that has a positive duration.
    case "READY": return a.audio.blob.size > 0 && a.audio.duration > 0 ? set({ status: "ready", audio: a.audio, url: a.url, open: true }) : set({ status: "error", reason: "The generated audio was empty.", code: "encode" });
    case "ERROR": return set({ status: "error", reason: a.reason, code: a.code });
    case "CANCEL": return cur.status === "ready" ? state : set(IDLE);
    case "OPEN": return cur.status === "ready" ? set({ ...cur, open: a.open }) : state;
  }
}
