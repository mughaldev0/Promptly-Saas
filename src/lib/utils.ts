import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";
import { tokenDoc } from "@/lib/design/tokens";

// Teach tailwind-merge that token sizes (text-ui, text-micro ...) are font sizes, not colors,
// so `cn("text-ui text-ink-2")` keeps both classes.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: Object.keys(tokenDoc.type.size) }],
      shadow: [{ shadow: Object.keys(tokenDoc.shadow).map((k) => `st-${k}`) }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
