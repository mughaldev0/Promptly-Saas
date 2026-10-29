/** Hybrid strategy: rolling summary of old turns + recent verbatim window + pinned messages. */

import { summarizeAndWindow } from "./summarize";
import type { TrimStrategy } from "./types";

export const hybridStrategy: TrimStrategy = {
  name: "hybrid",
  trim(input) {
    // Reserve 15% of the history budget for the summary text.
    return summarizeAndWindow(input, input.summaryReserveRatio ?? 0.15);
  },
};
