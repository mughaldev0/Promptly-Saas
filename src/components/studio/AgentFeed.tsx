import { motion as motionTokens } from "@/lib/design/tokens";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import type { Activity, ThinkingSpec } from "@/lib/studio-reducer";
import ThinkingState from "@/components/ui/thinking";
import { BlurReveal, EASE_OUT } from "@/components/ui/blur-reveal";

function useElapsed(start: number | null, running: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [running]);
  if (!start) return "0.0s";
  return `${((now - start) / 1000).toFixed(1)}s`;
}

export function AgentFeed({
  activity,
  startedAt,
  working,
  waiting,
  lastThinking,
}: {
  waiting?: boolean;
  activity: Activity[];
  startedAt: number | null;
  working: boolean;
  lastThinking: ThinkingSpec | null;
}) {
  const elapsed = useElapsed(startedAt, working);

  if (!activity.length) {
    return (
      <BlurReveal className="flex h-full flex-col items-center justify-center gap-1 px-6 text-center">
        <p className="text-ui font-medium text-ink">Agent is idle</p>
        <p className="text-ui-sm text-ink-3">Each step the agent takes will be logged here.</p>
      </BlurReveal>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-4">
      <div className="mb-3 flex items-center justify-between">
        {working ? (
          <span
            className="bg-clip-text text-ui font-medium text-transparent"
            style={{
              backgroundImage: "linear-gradient(90deg, var(--ink-3) 35%, var(--ink) 50%, var(--ink-3) 65%)",
              backgroundSize: "200% 100%",
              animation: "shimmer-text 1.4s linear infinite",
            }}
          >
            Working
          </span>
        ) : (
          <span className="text-ui font-medium text-ink-2">{waiting ? "Waiting for your answers" : "Finished"}</span>
        )}
        <span className="font-mono text-micro tabular-nums text-ink-3">{elapsed}</span>
      </div>
      <ol className="relative flex flex-col gap-0.5 pl-1">
        {activity.map((a, i) => (
          <motion.li
            key={a.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: motionTokens.duration.base, ease: EASE_OUT, delay: Math.min(i, 4) * 0.06 }}
            className="flex min-h-7 items-center gap-2 rounded-chip px-1.5 py-0.5 transition-colors duration-100 hover:bg-hover"
          >
            {a.status === "running" ? (
              <span
                className="size-3 shrink-0 rounded-full border-[1.5px] border-line-strong border-t-ink-2"
                style={{ animation: "spin 700ms linear infinite" }}
              />
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--ink-3)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                <path d="M20 6L9 17l-5-5" />
              </svg>
            )}
            <span className="min-w-0 flex-1 truncate text-ui-sm font-medium text-ink">{a.label}</span>
            {a.detail && <span className="shrink-0 font-mono text-[11px] text-ink-3">{a.detail}</span>}
            <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-ink-3">
              {startedAt ? `${((a.at - startedAt) / 1000).toFixed(1)}s` : ""}
            </span>
          </motion.li>
        ))}
      </ol>
      {lastThinking && (
        <div className="mt-5 border-t border-line pt-4">
          <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-ink-3">Current stage</p>
          <ThinkingState
            key={JSON.stringify(lastThinking.override?.active) + lastThinking.variant}
            variant={lastThinking.variant}
            override={lastThinking.override}
            speed={lastThinking.speed}
            autoStart={working}
            defaultExpanded={false}
          />
        </div>
      )}
    </div>
  );
}
