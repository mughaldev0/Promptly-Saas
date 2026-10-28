import { motion, useReducedMotion } from "framer-motion";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BlurRevealText } from "@/components/ui/blur-reveal";
import { starterStacks } from "@/lib/recommend";
import { toolById } from "@/lib/tools";
import { Logo } from "./ToolVisuals";
export function StarterStacks({ add }: { add: (ids: string[]) => void }) {
  const reduce = useReducedMotion();
  return (
    <section className="mt-16">
      <h2 className="mb-6 text-2xl font-semibold text-ink">
        <BlurRevealText text="Starter stacks" />
      </h2>
      <div className="starter-grid grid snap-x snap-mandatory auto-cols-[85%] grid-flow-col gap-4 overflow-x-auto pb-4 sm:grid-flow-row sm:grid-cols-2 lg:grid-cols-4">
        {starterStacks.map((s, i) => (
          <motion.div
            key={s.name}
            className="starter-card snap-start rounded-card border border-line bg-st-surface p-5"
            initial={{ opacity: 0, y: reduce ? 0 : 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: reduce ? 0 : i * 0.08 }}
          >
            <div className="mb-5 flex pl-1">
              {s.ids.map((id) => {
                const t = toolById(id);
                return t ? (
                  <span
                    key={id}
                    className="starter-logo -ml-1 rounded-lg border-2 border-st-surface"
                  >
                    <Logo tool={t} />
                  </span>
                ) : null;
              })}
            </div>
            <h3 className="font-semibold text-ink">{s.name}</h3>
            <p className="mb-5 mt-2 min-h-10 text-xs leading-5 text-ink-2">
              {s.description}
            </p>
            <Button
              variant="outline"
              className="w-full text-xs"
              onClick={() => add(s.ids)}
            >
              <Plus />
              Add this stack
            </Button>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
