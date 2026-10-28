import { motion, useReducedMotion } from "framer-motion";
import { ExternalLink } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toolById, type Tool } from "@/lib/tools";
import { Logo, Strengths } from "./ToolVisuals";
export function CompareModal({
  ids,
  open,
  onOpenChange,
}: {
  ids: string[];
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const list = ids.flatMap((id) => toolById(id) ?? []);
  const reduce = useReducedMotion();
  const bestRating = Math.max(...list.map((t) => t.rating));
  const rows: { label: string; render: (t: Tool) => React.ReactNode }[] = [
    { label: "Pricing", render: (t) => t.pricing },
    {
      label: "Rating",
      render: (t) => (
        <span
          className={
            t.rating === bestRating
              ? "rounded bg-hover-2 px-2 py-1 font-semibold"
              : ""
          }
        >
          {t.rating.toFixed(1)}
          {t.rating === bestRating ? " ★" : ""}
        </span>
      ),
    },
    { label: "Best for", render: (t) => t.bestFor.join(", ") },
    { label: "Strengths", render: (t) => <Strengths tool={t} /> },
    { label: "Tags", render: (t) => t.tags.join(" · ") },
    {
      label: "Website",
      render: (t) => (
        <Button asChild variant="link" className="px-0 text-xs">
          <a href={t.url} target="_blank" rel="noreferrer">
            Visit
            <ExternalLink />
          </a>
        </Button>
      ),
    },
  ];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-4xl overflow-y-auto border-line bg-st-surface text-ink">
        <DialogTitle>Compare tools</DialogTitle>
        <DialogDescription>
          Side by side · illustrative ratings and strengths
        </DialogDescription>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left text-xs">
            <thead>
              <tr>
                <th className="w-24 py-5" />
                {list.map((t, i) => (
                  <th key={t.id} className="px-3 py-5">
                    <motion.div
                      initial={{ opacity: 0, y: reduce ? 0 : 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: reduce ? 0 : i * 0.07 }}
                      className="flex items-center gap-2"
                    >
                      <Logo tool={t} small />
                      {t.name}
                    </motion.div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label} className="border-t border-line">
                  <th className="py-5 align-top font-medium text-ink-3">
                    {row.label}
                  </th>
                  {list.map((t) => (
                    <td
                      key={t.id}
                      className="min-w-40 px-3 py-5 align-top leading-relaxed text-ink-2"
                    >
                      {row.render(t)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
}
