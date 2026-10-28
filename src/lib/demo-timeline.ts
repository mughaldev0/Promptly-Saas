import { useEffect, useRef } from "react";

export type DemoStep = { at: number; run: () => void };
/** The clock advances only while active; restarting discards every pending event. */
export function useDemoTimeline(steps: DemoStep[], active: boolean, restart: number, duration = 24_000) {
  const clock = useRef(0);
  const next = useRef(0);
  const script = useRef(steps);
  script.current = steps;
  useEffect(() => { clock.current = 0; next.current = 0; }, [restart]);
  useEffect(() => {
    if (!active) return;
    let previous = performance.now();
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const now = performance.now();
      clock.current += now - previous;
      previous = now;
      if (clock.current >= duration) { clock.current %= duration; next.current = 0; }
      while (next.current < script.current.length) {
        const step = script.current[next.current];
        if (step.at > clock.current) break;
        next.current += 1;
        step.run();
      }
      timer = setTimeout(tick, 40);
    };
    tick();
    return () => clearTimeout(timer);
  }, [active, restart, duration]);
}