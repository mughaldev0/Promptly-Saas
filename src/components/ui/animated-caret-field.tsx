import { forwardRef, useCallback, useEffect, useLayoutEffect, useRef, useState, type TextareaHTMLAttributes } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

type Props = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange"> & { value: string; onValue: (value: string) => void; working?: boolean };
export const AnimatedCaretField = forwardRef<HTMLTextAreaElement, Props>(({ value, onValue, working, className, ...props }, ref) => {
  const field = useRef<HTMLTextAreaElement | null>(null);
  const mirror = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const idleTimer = useRef<number>();
  const [focused, setFocused] = useState(false);
  const [composing, setComposing] = useState(false);
  const [selected, setSelected] = useState(false);
  const [idle, setIdle] = useState(false);
  const [caret, setCaret] = useState({ x: 12, y: 10, height: 20 });
  const [insert, setInsert] = useState({ start: 0, end: 0, key: 0, paste: false });
  const reduce = useReducedMotion();
  const measure = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const el = field.current;
      const m = mirror.current;
      if (!el || !m) return;
      const style = getComputedStyle(el);
      m.style.width = `${el.clientWidth}px`;
      m.style.font = style.font;
      m.style.lineHeight = style.lineHeight;
      m.style.padding = style.padding;
      m.textContent = el.value.slice(0, el.selectionEnd);
      const marker = document.createElement("span");
      marker.textContent = "\u200b";
      m.append(marker);
      const r = marker.getBoundingClientRect();
      const parent = m.getBoundingClientRect();
      const height = parseFloat(style.lineHeight) || 22;
      setCaret({ x: r.left - parent.left - el.scrollLeft, y: r.top - parent.top - el.scrollTop + 2, height: height - 4 });
      setSelected(el.selectionStart !== el.selectionEnd);
      if (overlay.current) overlay.current.scrollTop = el.scrollTop;
    });
  }, []);
  const move = useCallback(() => {
    setIdle(false); clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(() => setIdle(true), 500);
    measure();
  }, [measure]);
  useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
    measure();
  }, [value, measure]);
  useEffect(() => {
    const el = field.current;
    if (!el) return;
    const select = () => { if (document.activeElement === el) move(); };
    document.addEventListener("selectionchange", select);
    const ro = new ResizeObserver(measure); ro.observe(el);
    return () => { ro.disconnect(); document.removeEventListener("selectionchange", select); cancelAnimationFrame(frame.current); clearTimeout(idleTimer.current); };
  }, [move, measure]);
  const mirrorText = !reduce && insert.end > insert.start && !composing ? <>{value.slice(0, insert.start)}<span key={insert.key} className={insert.paste ? "composer-paste" : undefined}>{insert.paste ? value.slice(insert.start, insert.end) : Array.from(value.slice(insert.start, insert.end)).map((c, i) => <span className="composer-letter" key={i}>{c}</span>)}</span>{value.slice(insert.end)}</> : value;
  return <div className={cn("animated-caret-field", composing && "is-composing", selected && "has-selection")}>
    <div ref={overlay} aria-hidden="true" className="composer-overlay px-3 py-2.5 text-[15px] text-foreground">{mirrorText}{value.endsWith("\n") ? "\u200b" : ""}</div>
    <div ref={mirror} aria-hidden="true" className="composer-mirror" />
    <textarea {...props} ref={(el) => { field.current = el; if (typeof ref === "function") ref(el); else if (ref) ref.current = el; }} rows={1} value={value}
      className={cn("composer-native min-h-11 w-full resize-none bg-transparent px-3 py-2.5 text-[15px] outline-none placeholder:text-muted-foreground disabled:opacity-60", className)}
      onChange={(e) => { const next = e.target.value; const added = next.length - value.length; const end = e.target.selectionEnd; setInsert({ start: added > 0 ? end - Math.min(added, added > 12 ? added : 3) : 0, end: added > 0 ? end : 0, key: Date.now(), paste: added > 12 }); onValue(next); move(); }}
      onFocus={(e) => { setFocused(true); move(); props.onFocus?.(e); }} onBlur={(e) => { setFocused(false); props.onBlur?.(e); }} onSelect={move} onScroll={move}
      onCompositionStart={() => setComposing(true)} onCompositionEnd={() => { setComposing(false); move(); }} />
    {focused && !selected && !composing && <motion.span aria-hidden="true" className={cn("composer-caret", idle && !reduce && "is-idle", working && "is-working")} initial={false} animate={{ x: caret.x, y: caret.y }} transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 42 }} style={{ height: caret.height }} />}
  </div>;
});
AnimatedCaretField.displayName = "AnimatedCaretField";