import { describe, it, expect } from "vitest";
import { ConversationHistory } from "@/lib/context";

describe("ConversationHistory branching", () => {
  it("edit-and-resubmit creates a sibling branch; getPath follows the active leaf", () => {
    const h = new ConversationHistory("c1");
    const u1 = h.append({ role: "user", content: "original question" });
    const a1 = h.append({ role: "assistant", content: "first answer" });
    const u2 = h.append({ role: "user", content: "follow up" });

    // Edit the first user message — creates a sibling branch.
    const edited = h.edit(u1.id, "edited question");
    expect(edited).not.toBeNull();
    expect(edited?.parentId).toBe(u1.parentId);
    expect(h.get(u1.id)?.content[0]).toEqual({ type: "text", text: "original question" }); // untouched

    // Active path now follows the edited branch (its natural leaf).
    const path = h.getPath();
    expect(path.some((m) => m.id === edited?.id)).toBe(true);
    expect(path.some((m) => m.id === u2.id)).toBe(false);

    // Switch back to the original branch.
    expect(h.switchBranch(u2.id)).toBe(true);
    const restored = h.getPath();
    expect(restored.map((m) => m.id)).toEqual([u1.id, a1.id, u2.id]);
  });

  it("rollback hides later messages without deleting them", () => {
    const h = new ConversationHistory("c2");
    const u1 = h.append({ role: "user", content: "one" });
    const a1 = h.append({ role: "assistant", content: "two" });
    const u2 = h.append({ role: "user", content: "three" });
    expect(h.rollback(a1.id)).toBe(true);
    expect(h.getPath().map((m) => m.id)).toEqual([u1.id, a1.id]);
    expect(h.get(u2.id)).not.toBeNull(); // still in the tree
  });

  it("pin/unpin toggles the flag immutably", () => {
    const h = new ConversationHistory("c3");
    const m = h.append({ role: "user", content: "pin me" });
    expect(h.pin(m.id)).toBe(true);
    expect(h.get(m.id)?.pinned).toBe(true);
    expect(h.unpin(m.id)).toBe(true);
    expect(h.get(m.id)?.pinned).toBe(false);
  });

  it("survives a store round-trip (toJSON/fromJSON)", () => {
    const h = new ConversationHistory("c4");
    const u1 = h.append({ role: "user", content: "hello" });
    h.append({ role: "assistant", content: "hi" });
    h.pin(u1.id);
    h.remember({ key: "idea", value: "test", source: "test", createdAt: Date.now() });
    const restored = ConversationHistory.fromJSON(JSON.parse(JSON.stringify(h.toJSON())));
    expect(restored.getPath().map((m) => m.id)).toEqual(h.getPath().map((m) => m.id));
    expect(restored.get(u1.id)?.pinned).toBe(true);
    expect(restored.allFacts()).toHaveLength(1);
    expect(restored.version).toBe(h.version);
  });

  it("bumps version on every mutation and notifies subscribers", () => {
    const h = new ConversationHistory("c5");
    let notifications = 0;
    const unsub = h.subscribe(() => notifications++);
    const v0 = h.version;
    h.append({ role: "user", content: "a" });
    h.append({ role: "assistant", content: "b" });
    expect(h.version).toBe(v0 + 2);
    expect(notifications).toBe(2);
    unsub();
    h.append({ role: "user", content: "c" });
    expect(notifications).toBe(2);
  });
});
