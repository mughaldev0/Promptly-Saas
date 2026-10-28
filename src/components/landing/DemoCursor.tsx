import { useEffect } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring } from "framer-motion";
import type { RefObject } from "react";

export function DemoCursor({ root, target, click, active }: { root: RefObject<HTMLDivElement>; target: string | null; click: number; active: boolean }) {
  const x = useMotionValue(0), y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 140, damping: 20, mass: 0.8 });
  const sy = useSpring(y, { stiffness: 140, damping: 20, mass: 0.8 });
  useEffect(() => {
    const frame = root.current;
    if (!frame || !target || !active) return;
    let midpoint: ReturnType<typeof setTimeout>;
    let idle: ReturnType<typeof setInterval>;
    const move = () => {
      const element = frame.querySelector<HTMLElement>(`[data-demo-target="${target}"]`);
      if (!element) return;
      const box = frame.getBoundingClientRect(), rect = element.getBoundingClientRect();
      const tx = (rect.left + rect.width / 2 - box.left) * frame.offsetWidth / box.width;
      const ty = (rect.top + rect.height / 2 - box.top) * frame.offsetHeight / box.height;
      if (x.get() === 0 && y.get() === 0) { x.set(frame.offsetWidth - 20); y.set(frame.offsetHeight - 20); }
      const dx = tx - x.get(), dy = ty - y.get(), length = Math.hypot(dx, dy) || 1;
      x.set(x.get() + dx / 2 - dy / length * 12);
      y.set(y.get() + dy / 2 + dx / length * 12);
      clearTimeout(midpoint);
      midpoint = setTimeout(() => { x.set(tx); y.set(ty); element.classList.add("data-hover"); }, 170);
      clearInterval(idle);
      idle = setInterval(() => { x.set(tx + Math.sin(performance.now() / 800)); y.set(ty + Math.cos(performance.now() / 900)); }, 300);
    };
    move();
    const observer = new ResizeObserver(move); observer.observe(frame);
    return () => { observer.disconnect(); clearTimeout(midpoint); clearInterval(idle); frame.querySelectorAll(".data-hover").forEach(el => el.classList.remove("data-hover")); };
  }, [target, active, root, x, y]);
  useEffect(() => {
    if (!click || !target || !active) return;
    const el = root.current?.querySelector(`[data-demo-target="${target}"]`);
    el?.classList.add("demo-pressed");
    const timer = setTimeout(() => el?.classList.remove("demo-pressed"), 100);
    return () => { clearTimeout(timer); el?.classList.remove("demo-pressed"); };
  }, [click, target, active, root]);
  return <motion.div className="demo-cursor pointer-events-none absolute left-0 top-0 z-50" style={{ x: sx, y: sy }} animate={{ opacity: target ? 1 : 0 }}>
    <motion.svg key={click} width="24" height="30" viewBox="0 0 24 30" initial={{ scale: click ? 0.88 : 1 }} animate={{ scale: 1 }} transition={{ duration: 0.09 }}><path d="M3 2v22l6-6 5 10 4-2-5-10h8L3 2z" className="demo-cursor-shape" strokeWidth="1.5" strokeLinejoin="round" /></motion.svg>
    <AnimatePresence>{click > 0 && <motion.span key={click} className="demo-click-ring absolute -left-3 -top-3 h-7 w-7 rounded-full border" initial={{ opacity: 0.35, scale: 0.4 }} animate={{ opacity: 0, scale: 1.6 }} exit={{ opacity: 0 }} transition={{ duration: 0.45 }} />}</AnimatePresence>
  </motion.div>;
}