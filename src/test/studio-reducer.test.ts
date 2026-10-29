import { describe, expect, it } from "vitest";
import { initialState, isWorking, studioReducer } from "@/lib/studio-reducer";
import { generateChain } from "@/lib/chain";

describe("Studio stop and queue rules", () => {
  it("keeps exactly three finished prompts from a six-prompt run", () => {
    const nodes = generateChain("Team planner").slice(0, 3);
    const stopped = studioReducer({ ...initialState, phase: "building", nodes }, { type: "STOP", total: 6 });
    expect(stopped.phase).toBe("stopped");
    expect(stopped.nodes).toEqual(nodes);
    expect(stopped.stoppedFrom).toBe("building");
    const resumed = studioReducer(stopped, { type: "CONTINUE" });
    expect(resumed.phase).toBe("building");
    expect(resumed.nodes).toEqual(nodes);
  });
  it("preserves queued messages when stopping only the current run", () => {
    const queue = [{ id: "first", text: "First" }, { id: "second", text: "Second" }];
    const stopped = studioReducer({ ...initialState, phase: "thinking", queue }, { type: "STOP", total: 6 });
    expect(stopped.queue).toEqual(queue);
    expect(studioReducer(stopped, { type: "CONTINUE" }).phase).toBe("thinking");
  });
  it("queues in submission order and can remove any queued item", () => {
    let s = initialState;
    for (const id of ["a", "b", "c", "d"]) s = studioReducer(s, { type: "QUEUE_ADD", message: { id, text: id } });
    expect(s.queue.map((m) => m.id)).toEqual(["a", "b", "c", "d"]);
    s = studioReducer(s, { type: "QUEUE_REMOVE", id: "b" });
    expect(s.queue.map((m) => m.id)).toEqual(["a", "c", "d"]);
  });
  it("flushes the queue without removing completed nodes", () => {
    const nodes = generateChain("Team planner").slice(0, 3);
    const s = studioReducer({ ...initialState, nodes, queue: [{ id: "a", text: "A" }] }, { type: "QUEUE_FLUSH" });
    expect(s.queue).toEqual([]);
    expect(s.nodes).toEqual(nodes);
  });
  it("treats waiting for answers as idle input, not working", () => {
    expect(isWorking("asking")).toBe(false);
    expect(isWorking("thinking")).toBe(true);
    expect(isWorking("building")).toBe(true);
    expect(isWorking("stopped")).toBe(false);
  });
  it("discard removes partial prompts but preserves the memory-only queue", () => {
    const queue = [{ id: "a", text: "A" }];
    const s = studioReducer({ ...initialState, phase: "stopped", nodes: generateChain("Team planner"), queue }, { type: "DISCARD" });
    expect(s.nodes).toEqual([]);
    expect(s.queue).toEqual(queue);
    expect(s.phase).toBe("done");
  });
});