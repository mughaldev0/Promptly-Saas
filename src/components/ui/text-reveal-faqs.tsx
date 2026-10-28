import { useState } from "react";
import { Plus } from "lucide-react";
import { LetterReveal } from "./letter-reveal";

export interface FaqItem { q: string; a: string }

export function TextRevealFaqs({ items }: { items: FaqItem[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const [counts, setCounts] = useState<Record<number, number>>({});

  const toggle = (i: number) => {
    if (open === i) return setOpen(null);
    setCounts((c) => ({ ...c, [i]: (c[i] ?? 0) + 1 }));
    setOpen(i);
  };

  return (
    <div className="divide-y divide-border border-y border-border">
      {items.map((item, i) => {
        const isOpen = open === i;
        return (
          <div key={item.q}>
            <button
              type="button"
              onClick={() => toggle(i)}
              aria-expanded={isOpen}
              aria-controls={`faq-panel-${i}`}
              className="w-full flex items-center justify-between gap-4 py-5 text-left font-medium hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
            >
              <span>{item.q}</span>
              <Plus
                className="w-4 h-4 shrink-0 text-muted-foreground"
                style={{
                  transform: isOpen ? "rotate(45deg)" : "rotate(0deg)",
                  transition: "transform 400ms cubic-bezier(0.34, 1.56, 0.64, 1)",
                }}
              />
            </button>
            <div
              id={`faq-panel-${i}`}
              role="region"
              className="grid"
              style={{
                gridTemplateRows: isOpen ? "1fr" : "0fr",
                transition: "grid-template-rows 400ms cubic-bezier(0.23, 1, 0.32, 1)",
              }}
            >
              <div className="overflow-hidden">
                <p
                  className="pb-5 text-sm leading-[1.6] text-muted-foreground"
                  style={{ opacity: isOpen ? 1 : 0, transition: isOpen ? "none" : "opacity 140ms ease-out" }}
                >
                  <LetterReveal key={`${i}-${counts[i] ?? 0}-${isOpen}`} text={item.a} play={isOpen} />
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
