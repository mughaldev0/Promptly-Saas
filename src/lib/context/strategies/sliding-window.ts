/** Sliding window: keep the newest units that fit; pinned units always survive. */

import type { TrimStrategy, TrimInput, TrimResult, HistoryUnit } from "./types";

export const slidingWindowStrategy: TrimStrategy = {
  name: "sliding-window",

  async trim(input: TrimInput): Promise<TrimResult> {
    const { units, budgetTokens } = input;
    const pinned = units.filter((u) => u.pinned);
    const unpinned = units.filter((u) => !u.pinned);

    // Pinned units are kept even if they alone exceed the budget (a warning is emitted).
    let used = pinned.reduce((s, u) => s + u.tokens, 0);
    const keptUnpinned: HistoryUnit[] = [];
    const dropped: TrimResult["dropped"] = [];

    // Newest first.
    for (let i = unpinned.length - 1; i >= 0; i--) {
      const unit = unpinned[i];
      if (used + unit.tokens <= budgetTokens) {
        keptUnpinned.unshift(unit);
        used += unit.tokens;
      } else {
        dropped.push(...unit.messages.map((m) => ({ id: m.id, reason: "budget" as const })));
      }
    }

    const kept = units.filter((u) => u.pinned || keptUnpinned.includes(u));
    const warnings: string[] = [];
    if (used > budgetTokens) {
      warnings.push(`Pinned messages alone (${used} tokens) exceed the history budget (${budgetTokens}).`);
    }
    return { kept, dropped, warnings };
  },
};
