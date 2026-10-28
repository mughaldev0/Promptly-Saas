import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUp, Check, Lightbulb, Plus, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AnimatedSearch } from "@/components/ui/animated-search";
import { BlurReveal, BlurRevealText } from "@/components/ui/blur-reveal";
import ThinkingState from "@/components/ui/thinking";
import { recommend } from "@/lib/recommend";
import { FitRing, Logo } from "./ToolVisuals";
export function Recommender({
  add,
  ids,
}: {
  add: (ids: string[]) => void;
  ids: string[];
}) {
  const [goal, setGoal] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [angle, setAngle] = useState(0);
  const [phase, setPhase] = useState<"idle" | "thinking" | "done">("idle");
  const timer = useRef<ReturnType<typeof setInterval>>();
  const reduce = useReducedMotion();
  useEffect(() => () => clearInterval(timer.current), []);
  const submit = (text = goal) => {
    if (!text.trim()) return;
    clearInterval(timer.current);
    setSubmitted(text);
    setPhase("thinking");
    setAngle(0);
  };
  const pick = (text: string) => {
    clearInterval(timer.current);
    setPhase("idle");
    setGoal("");
    if (reduce) {
      setGoal(text);
      submit(text);
      return;
    }
    let i = 0;
    timer.current = setInterval(() => {
      i++;
      setGoal(text.slice(0, i));
      if (i >= text.length) {
        clearInterval(timer.current);
        submit(text);
      }
    }, 25);
  };
  const result = recommend(submitted, angle);
  return (
    <section className="advisor relative mb-10 overflow-hidden rounded-window border border-line bg-st-surface p-5 sm:p-7">
      <div className="relative z-10">
        <div className="mb-5 flex items-center gap-3">
          <span className="rounded-lg bg-inset p-2 text-accent-ink">
            <Lightbulb className="advisor-bulb size-5" />
          </span>
          <h2 className="font-semibold text-ink">Which AI should I use?</h2>
          <span className="ml-auto text-[10px] uppercase text-ink-3">
            Simulated advisor
          </span>
        </div>
        <div className="flex min-w-0 gap-2">
          <AnimatedSearch
            inputId="stack-goal"
            label="Describe your goal"
            value={goal}
            onChange={setGoal}
            shortcut={false}
            placeholders={[
              "e.g. I need voiceover for a podcast",
              "e.g. a poster with text",
              "e.g. summarize 200-page PDFs",
              "e.g. a landing page in one prompt",
            ]}
            onSubmit={() => submit()}
          />
          <Button
            size="icon"
            aria-label="Suggest stack"
            className="size-12 shrink-0 rounded-full bg-ink text-st-surface hover:bg-ink-2"
            disabled={!goal.trim() || phase === "thinking"}
            onClick={() => submit()}
          >
            <ArrowUp />
          </Button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {[
            "Podcast voiceover",
            "Poster with text",
            "Research a topic",
            "Build an app",
          ].map((text) => (
            <Button
              key={text}
              variant="ghost"
              className="min-h-10 rounded-full border border-line px-3 text-xs text-ink-2"
              onClick={() => pick(text)}
            >
              {text}
            </Button>
          ))}
        </div>
        <AnimatePresence mode="wait">
          {phase === "thinking" && (
            <motion.div
              key="thinking"
              className="mt-5"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <ThinkingState
                variant="Steps"
                speed={0.28}
                defaultExpanded
                override={{
                  active: "Matching your goal",
                  done: "Stack ready",
                  rows: [
                    { primary: "Understanding your goal" },
                    { primary: "Matching tools" },
                    { primary: "Ranking by fit" },
                  ],
                }}
                onComplete={() => setPhase("done")}
              />
            </motion.div>
          )}
        </AnimatePresence>
        <div className={`advisor-results ${phase === "done" ? "is-open" : ""}`}>
          <div className="overflow-hidden">
            {phase === "done" && (
              <div className="mt-6 border-t border-line pt-5">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-ink">
                    Suggested stack
                  </h3>
                  <Button
                    variant="link"
                    className="h-10 text-xs text-ink-3"
                    onClick={() => setPhase("idle")}
                  >
                    Clear
                  </Button>
                </div>
                <AnimatePresence mode="wait">
                  <motion.div
                    key={angle}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="recommend-flow space-y-3"
                  >
                    {result.steps.map((s, i) => (
                      <BlurReveal
                        key={s.tool.id}
                        delay={reduce ? 0 : i * 0.12}
                        className="relative flex flex-wrap items-center gap-3 rounded-card border border-line bg-inset p-4"
                      >
                        <Logo tool={s.tool} />
                        <div className="min-w-0 flex-1 basis-40">
                          <p className="text-sm font-semibold text-ink">
                            {i + 1}. {s.role}
                          </p>
                          <p className="mt-1 text-xs text-ink-2">
                            {s.tool.name} · {s.reason}
                          </p>
                        </div>
                        <FitRing value={s.fit} />
                        <Button
                          variant="outline"
                          size="sm"
                          className="min-h-10 text-xs"
                          onClick={() => add([s.tool.id])}
                        >
                          {ids.includes(s.tool.id) ? <Check /> : <Plus />}
                          {ids.includes(s.tool.id)
                            ? "Added"
                            : "Add to my stack"}
                        </Button>
                      </BlurReveal>
                    ))}
                  </motion.div>
                </AnimatePresence>
                <p className="mt-4 text-xs leading-relaxed text-ink-2">
                  <span className="font-medium text-ink">Why this stack: </span>
                  <BlurRevealText
                    key={angle}
                    text={result.why}
                    stagger={reduce ? 0 : 0.018}
                  />
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <Button
                    className="bg-ink text-st-surface hover:bg-ink-2"
                    onClick={() => add(result.steps.map((s) => s.tool.id))}
                  >
                    <Plus />
                    Add all to my stack
                  </Button>
                  <Button
                    variant="ghost"
                    className="text-ink-2"
                    onClick={() => setAngle((a) => a + 1)}
                  >
                    <RotateCcw />
                    Try another angle
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
