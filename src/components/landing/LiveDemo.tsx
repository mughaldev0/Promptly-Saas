import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, useSpring } from "framer-motion";
import { RotateCcw, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DemoWindow } from "./DemoWindow";
import { DemoChat } from "./DemoChat";
import { DemoWorkspace } from "./DemoWorkspace";
import { DemoCursor } from "./DemoCursor";
import { DEMO_IDEA, INITIAL_DEMO, demoReducer, type DemoState } from "@/lib/demo-script";
import { useDemoTimeline, type DemoStep } from "@/lib/demo-timeline";
import { EASE_OUT } from "@/components/ui/blur-reveal";
import "./live-demo.css";

export function LiveDemo() {
  const root = useRef<HTMLDivElement>(null);
  const preferredReducedMotion = useReducedMotion();
  const [reduce, setReduce] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [state, dispatch] = useReducer(demoReducer, INITIAL_DEMO);
  const [restart, setRestart] = useState(0);
  const [inView, setInView] = useState(false);
  const [visible, setVisible] = useState(!document.hidden);
  const rx = useSpring(0, { stiffness: 200, damping: 30 }), ry = useSpring(0, { stiffness: 200, damping: 30 });
  const active = inView && visible && !reduce;
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduce(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [preferredReducedMotion]);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.intersectionRatio >= 0.4), { threshold: [0, 0.4, 1] });
    observer.observe(element);
    const update = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", update); };
  }, []);
  useEffect(() => { dispatch({ type: reduce ? "final" : "reset" }); }, [reduce, restart]);
  const steps = useMemo(() => {
    const events: DemoStep[] = [];
    const patch = (at: number, value: Partial<DemoState>) => events.push({ at, run: () => dispatch({ type: "patch", value }) });
    events.push({ at: 0, run: () => dispatch({ type: "reset" }) });
    for (let t = 0; t < 24000; t += 100) patch(t, { time: t });
    patch(1200, { target: "prompt-box" });
    let typingAt = 2000;
    for (let i = 0; i < DEMO_IDEA.length; i++) { patch(typingAt, { input: DEMO_IDEA.slice(0, i + 1) }); typingAt += 35 + (i * 13 % 15); }
    patch(4200, { target: "send-button" });
    patch(4400, { input: "", sent: true, click: 1 });
    patch(4600, { thinking: true, target: null });
    patch(6400, { panel: true });
    patch(7000, { question: 0, target: "option-0-1" });
    patch(7600, { selected: [1], click: 2 });
    patch(8000, { question: 1, selected: [], target: "option-1-0" });
    patch(8400, { selected: [0], click: 3 });
    patch(8600, { target: "option-1-1" });
    patch(9000, { selected: [0, 1], click: 4 });
    patch(9300, { question: 2, selected: [], target: "option-2-0" });
    patch(9700, { selected: [0], click: 5 });
    patch(10000, { target: "answers-send" });
    patch(10400, { answered: true, question: -1, click: 6 });
    patch(10700, { target: "tab-Artifacts" });
    patch(11000, { tab: "Artifacts", click: 7 });
    for (let i = 0; i < 6; i++) patch(11400 + i * 700, { nodes: i + 1 });
    patch(16000, { target: "node-4" });
    patch(16500, { expanded: true, click: 8 });
    patch(17200, { target: "copy-4" });
    patch(17600, { copied: true, click: 9 });
    patch(18500, { target: "mic-button" });
    patch(19000, { recording: true, click: 10 });
    patch(20400, { recording: false, voice: true, target: null });
    patch(21000, { reply: true });
    patch(22000, { target: "prompt-box" });
    patch(22500, { target: null });
    patch(23000, { exiting: true });
    return events.sort((a, b) => a.at - b.at);
  }, []);
  useDemoTimeline(steps, active, restart);
  const replay = () => setRestart(n => n + 1);
  return <div className="live-demo mx-auto w-full max-w-[1100px]">
    <motion.div ref={root} role="img" aria-label="Animated preview of Promptly turning an idea into a chain of prompts" data-demo-time={state.time} data-demo-active={active}
      className={`demo-window relative mx-auto flex w-full flex-col overflow-hidden rounded-window border border-line text-left ${!active ? "demo-paused" : ""}`}
      style={{ rotateX: rx, rotateY: ry }}
      onClick={replay} onMouseLeave={() => { rx.set(0); ry.set(0); }}
      onMouseMove={e => { if (reduce || !matchMedia("(hover: hover)").matches) return; const rect = e.currentTarget.getBoundingClientRect(); rx.set((0.5 - (e.clientY - rect.top) / rect.height) * 4); ry.set(((e.clientX - rect.left) / rect.width - 0.5) * 4); }}>
      <span className="sr-only">Promptly asks clarifying questions, builds six linked specialist prompts, and refines them with a simulated voice note.</span>
      <div className="relative flex h-10 shrink-0 items-center justify-center border-b border-line bg-inset px-3" aria-hidden="true"><div className="absolute left-3 flex gap-1.5"><span className="size-2 rounded-full bg-red" /><span className="size-2 rounded-full bg-orange" /><span className="size-2 rounded-full bg-green" /></div><div className="flex h-5 items-center gap-1.5 rounded-full border border-line bg-st-surface px-7 text-[9px] text-ink-3"><Lock className="size-2.5" />app.promptly.dev/studio</div><div className="absolute inset-x-0 bottom-0 h-px origin-left bg-ink opacity-25" style={{ transform: `scaleX(${state.time / 24000})` }} /></div>
      <Button aria-label="Replay preview" title="Replay preview" variant="ghost" size="icon" className="absolute right-2 top-1.5 z-10 size-7 text-ink-3" onClick={e => { e.stopPropagation(); replay(); }}><RotateCcw className="size-3" /></Button>
      <AnimatePresence mode="wait">
        {!state.exiting && <motion.div key={`scene-${restart}`} aria-hidden="true" className="flex min-h-0 flex-1" initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.97, filter: "blur(12px)" }} animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }} exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.99, filter: "blur(10px)" }} transition={{ duration: reduce ? 0.2 : 0.7, ease: EASE_OUT }}><DemoWindow nodes={state.nodes}><div className="demo-panes min-h-0 flex-1"><DemoChat state={state} /><DemoWorkspace state={state} /></div></DemoWindow></motion.div>}
      </AnimatePresence>
      {!reduce && <DemoCursor root={root} target={state.target} click={state.click} active={active} />}
    </motion.div>
  </div>;
}