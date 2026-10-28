import { AnimatePresence, LayoutGroup } from "framer-motion";
import { ToolCard } from "./ToolCard";
import type { Tool } from "@/lib/tools";
import type { StackState } from "@/hooks/use-stack";
export function ToolGrid({
  tools,
  query,
  stack,
  search,
}: {
  tools: Tool[];
  query: string;
  stack: StackState;
  search: (q: string) => void;
}) {
  return (
    <LayoutGroup>
      <div className="grid min-h-80 grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {tools.map((tool, i) => (
            <ToolCard
              key={tool.id}
              tool={tool}
              index={i}
              query={query}
              stack={stack}
              search={search}
            />
          ))}
        </AnimatePresence>
      </div>
    </LayoutGroup>
  );
}
