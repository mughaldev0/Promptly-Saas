import { forwardRef, useEffect, useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Bookmark,
  Check,
  ExternalLink,
  Plus,
  Star,
  Users,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { Tool } from "@/lib/tools";
import type { StackState } from "@/hooks/use-stack";
import { Logo, Strengths } from "./ToolVisuals";
function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  const pos = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  return pos < 0 ? (
    <>{text}</>
  ) : (
    <>
      {text.slice(0, pos)}
      <mark className="rounded bg-hover-2 text-ink">
        {text.slice(pos, pos + q.length)}
      </mark>
      {text.slice(pos + q.length)}
    </>
  );
}
export const ToolCard = forwardRef<
  HTMLDivElement,
  {
    tool: Tool;
    index: number;
    query: string;
    stack: StackState;
    search: (q: string) => void;
  }
>(function ToolCard({ tool, index, query, stack, search }, ref) {
  const reduce = useReducedMotion();
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const added = stack.entries.some((e) => e.id === tool.id);
  const selected = stack.compare.includes(tool.id);
  return (
    <motion.div
      ref={ref}
      layout
      transition={{
        layout: { type: "spring", stiffness: 420, damping: 38 },
        duration: reduce ? 0.2 : 0.4,
        delay: reduce ? 0 : Math.min(index, 12) * 0.035,
      }}
      initial={
        reduce ? { opacity: 0 } : { opacity: 0, y: 12, filter: "blur(10px)" }
      }
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true }}
      exit={
        reduce
          ? { opacity: 0 }
          : { opacity: 0, filter: "blur(6px)", scale: 0.96 }
      }
      className="tool-card group relative flex min-w-0 flex-col rounded-card border border-line bg-st-surface p-5"
      onPointerMove={(e) => {
        if (reduce || e.pointerType !== "mouse") return;
        const element = e.currentTarget;
        const r = element.getBoundingClientRect();
        const x = e.clientX - r.left,
          y = e.clientY - r.top;
        cancelAnimationFrame(frame.current);
        frame.current = requestAnimationFrame(() => {
          element.style.setProperty("--mx", `${x}px`);
          element.style.setProperty("--my", `${y}px`);
          element.style.setProperty("--rx", `${(y / r.height - 0.5) * -4}deg`);
          element.style.setProperty("--ry", `${(x / r.width - 0.5) * 4}deg`);
        });
      }}
      onPointerLeave={(e) => {
        cancelAnimationFrame(frame.current);
        e.currentTarget.style.setProperty("--rx", "0deg");
        e.currentTarget.style.setProperty("--ry", "0deg");
      }}
    >
      <div className="relative z-10 flex flex-1 flex-col">
        <div className="mb-4 flex items-start gap-3">
          <Logo tool={tool} />
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-ink">
              <Highlight text={tool.name} query={query} />
            </h3>
            <p className="mt-1 text-[11px] text-ink-3">{tool.category}</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="-mr-2 -mt-2 shrink-0 text-ink-3"
            aria-label={`${stack.saved.includes(tool.id) ? "Unsave" : "Save"} ${tool.name}`}
            aria-pressed={stack.saved.includes(tool.id)}
            onClick={() => stack.toggleSaved(tool.id)}
          >
            <Bookmark
              className={
                stack.saved.includes(tool.id) ? "fill-ink text-ink" : ""
              }
            />
          </Button>
        </div>
        <div className="mb-3 flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2 py-1 text-[10px] text-ink-2">
            <span
              className={`size-1 rounded-full ${tool.pricing === "Paid" ? "bg-orange" : tool.pricing === "Free" ? "bg-green" : "bg-accent-ink"}`}
            />
            {tool.pricing}
          </span>
          {tool.badge && (
            <span className="tool-badge rounded-full bg-hover px-2 py-1 text-[10px] text-ink-2">
              {tool.badge}
            </span>
          )}
          <label className="ml-auto flex cursor-pointer items-center gap-1.5 text-[10px] text-ink-3">
            <Checkbox
              aria-label={`Compare ${tool.name}`}
              checked={selected}
              disabled={!selected && stack.compare.length >= 3}
              onCheckedChange={() => stack.toggleCompare(tool.id)}
            />
            Compare
          </label>
        </div>
        <p className="mb-4 line-clamp-2 min-h-10 text-[13px] leading-5 text-ink-2">
          <Highlight text={tool.description} query={query} />
        </p>
        <div className="mb-4 flex flex-wrap gap-3 text-[11px] text-ink-2">
          <span className="flex items-center gap-1">
            <Star className="size-3 text-orange" />
            {tool.rating.toFixed(1)}
          </span>
          <span className="flex items-center gap-1">
            <Users className="size-3" />
            {tool.users} users
          </span>
          <span className="flex items-center gap-1">
            <Zap className="size-3" />
            {tool.traits}
          </span>
        </div>
        <div className="mb-5 flex flex-wrap gap-1">
          {tool.tags.map((tag, i) => (
            <Button
              key={tag}
              variant="ghost"
              className={`h-7 min-h-7 rounded-full bg-inset px-2 text-[10px] text-ink-2 ${i >= 3 ? "tool-hidden-tag" : ""}`}
              onClick={() => search(tag)}
            >
              {tag}
            </Button>
          ))}
          {tool.tags.length > 3 && (
            <span className="text-xs text-ink-3">+{tool.tags.length - 3}</span>
          )}
        </div>
        <div className="mt-auto">
          <Strengths tool={tool} />
        </div>
        <div className="mt-5 flex items-center justify-between border-t border-line pt-3">
          <Button
            variant="link"
            asChild
            className="tool-visit px-0 text-xs text-ink"
          >
            <a href={tool.url} target="_blank" rel="noreferrer">
              Visit
              <ExternalLink />
            </a>
          </Button>
          <Button
            variant={added ? "default" : "outline"}
            className={`min-h-10 text-xs ${added ? "bg-ink text-st-surface hover:bg-ink-2" : "text-ink"}`}
            aria-pressed={added}
            onClick={() => stack.toggle(tool.id)}
          >
            <motion.span
              key={String(added)}
              initial={{ scale: reduce ? 1 : 0.5 }}
              animate={{ scale: 1 }}
            >
              {added ? (
                <Check className="size-3" />
              ) : (
                <Plus className="size-3" />
              )}
            </motion.span>
            {added ? "Added" : "Add to stack"}
          </Button>
        </div>
      </div>
    </motion.div>
  );
});
