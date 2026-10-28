import { useState } from "react";
import { ArrowUpRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BlurReveal, BlurRevealText } from "@/components/ui/blur-reveal";
import { AnimatedLetters } from "@/components/ui/animated-letters";
import { PageShell } from "@/components/layout/page-shell";
import { defaultToolFilters } from "@/lib/tools";
import { useToolFilters } from "@/hooks/use-tool-filters";
import { useStack } from "@/hooks/use-stack";
import { Recommender } from "@/components/stacks/Recommender";
import { ToolFilters } from "@/components/stacks/ToolFilters";
import { ToolGrid } from "@/components/stacks/ToolGrid";
import { StackTray } from "@/components/stacks/StackTray";
import { StackDrawer } from "@/components/stacks/StackDrawer";
import { CompareModal } from "@/components/stacks/CompareModal";
import { StarterStacks } from "@/components/stacks/StarterStacks";
import { SuggestToolModal } from "@/components/stacks/SuggestToolModal";
import { RollingNumber } from "@/components/stacks/ToolVisuals";
import "@/components/ideas/ideas.css";
import "@/components/stacks/stacks.css";
export default function Stacks() {
  const { filters, update, list, pending } = useToolFilters();
  const stack = useStack();
  const [drawer, setDrawer] = useState(false);
  const [compare, setCompare] = useState(false);
  const [suggest, setSuggest] = useState(false);
  const focusAdvisor = () => {
    document.getElementById("stack-goal")?.focus();
    document
      .getElementById("stack-goal")
      ?.scrollIntoView({
        block: "center",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  };
  return (
    <PageShell className="stacks-page">
      <header className="mb-8">
        <BlurReveal className="mb-3 text-xs font-semibold uppercase text-ink-3">
          AI TOOLS
        </BlurReveal>
        <div className="flex items-center justify-between gap-4">
          <AnimatedLetters text="AI stacks" />
          <span className="flex items-center gap-1.5 whitespace-nowrap text-sm text-ink-3">
            <RollingNumber value={list.length} /> tools
          </span>
        </div>
        <BlurRevealText
          as="p"
          text="Search the best AI tools, or describe what you need and get suggestions."
          className="mt-4 max-w-2xl text-lg leading-relaxed text-ink-2"
          delay={0.1}
          stagger={0.025}
        />
      </header>
      <Recommender add={stack.add} ids={stack.entries.map((e) => e.id)} />
      <ToolFilters
        filters={filters}
        update={update}
        pending={pending}
        count={list.length}
      />
      {list.length ? (
        <ToolGrid
          tools={list}
          query={filters.q}
          stack={stack}
          search={(q) => update({ q })}
        />
      ) : (
        <BlurReveal className="flex min-h-80 flex-col items-center justify-center gap-3 text-center">
          <div className="relative mb-3 rounded-card border border-line bg-st-surface p-5 shadow-card">
            <Search className="size-8 text-ink-3" />
          </div>
          <h2 className="text-xl font-semibold">No tools match that yet</h2>
          <p className="text-sm text-ink-2">
            Try a different keyword or ask the advisor above.
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            <Button
              variant="outline"
              onClick={() => update(defaultToolFilters)}
            >
              Clear filters
            </Button>
            <Button
              className="bg-ink text-st-surface hover:bg-ink-2"
              onClick={focusAdvisor}
            >
              Ask the advisor
              <ArrowUpRight />
            </Button>
          </div>
        </BlurReveal>
      )}
      <StarterStacks add={stack.add} />
      <BlurReveal className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-line py-8">
        <h2 className="text-xl font-semibold">Missing a tool?</h2>
        <Button
          className="bg-ink text-st-surface hover:bg-ink-2"
          onClick={() => setSuggest(true)}
        >
          Suggest a tool
          <ArrowUpRight />
        </Button>
      </BlurReveal>
      <p className="text-[11px] text-ink-3">
        Ratings, user counts, strengths and fit scores are illustrative demo
        data. Check each tool’s website for current details.
      </p>
      <StackTray
        stack={stack}
        view={() => setDrawer(true)}
        compare={() => setCompare(true)}
      />
      <StackDrawer open={drawer} onOpenChange={setDrawer} stack={stack} />
      <CompareModal
        ids={stack.compare}
        open={compare}
        onOpenChange={setCompare}
      />
      <SuggestToolModal open={suggest} onOpenChange={setSuggest} />
    </PageShell>
  );
}
