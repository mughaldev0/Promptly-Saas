import { describe, expect, it } from "vitest";
import { DEMO_NODES, INITIAL_DEMO, demoReducer } from "@/lib/demo-script";

describe("Studio preview", () => {
  it("shows the six requested specialists in the completed frame", () => {
    expect(DEMO_NODES.map(node => node.title)).toEqual(["Discovery Analyst", "UX Architect", "Design System Director", "Frontend Builder", "Motion Designer", "QA Reviewer"]);
    expect(demoReducer(INITIAL_DEMO, { type: "final" }).nodes).toBe(6);
  });
  it("resets the scene completely when replay starts", () => {
    const completed = demoReducer(INITIAL_DEMO, { type: "final" });
    expect(demoReducer({ ...completed, voice: true, recording: true, exiting: true, time: 23000 }, { type: "reset" })).toEqual(INITIAL_DEMO);
  });
});