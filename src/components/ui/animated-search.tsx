import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
export function AnimatedSearch({
  value,
  onChange,
  pending = false,
  label = "Search ideas",
  placeholders = [
    "Search ideas…",
    "Try 'launch emails'",
    "Try 'React performance'",
  ],
  shortcut = true,
  onSubmit,
  inputId,
}: {
  value: string;
  onChange: (value: string) => void;
  pending?: boolean;
  label?: string;
  placeholders?: string[];
  shortcut?: boolean;
  onSubmit?: () => void;
  inputId?: string;
}) {
  const input = useRef<HTMLInputElement>(null),
    mirror = useRef<HTMLSpanElement>(null);
  const [focused, setFocused] = useState(false),
    [placeholder, setPlaceholder] = useState(0),
    [caret, setCaret] = useState(0),
    [position, setPosition] = useState(0),
    [composing, setComposing] = useState(false);
  const reduce = useReducedMotion();
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        shortcut &&
        e.key === "/" &&
        !(e.target as HTMLElement).closest(
          "input,textarea,[contenteditable=true]",
        )
      ) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [shortcut]);
  useEffect(() => {
    if (value || focused || reduce) return;
    const t = setInterval(
      () => setPlaceholder((i) => (i + 1) % placeholders.length),
      3000,
    );
    return () => clearInterval(t);
  }, [value, focused, reduce, placeholders.length]);
  useEffect(() => {
    setCaret(mirror.current?.getBoundingClientRect().width ?? 0);
  }, [value, position]);
  const measure = () =>
    setPosition(input.current?.selectionStart ?? value.length);
  return (
    <div
      className={`idea-search relative h-12 min-w-0 flex-1 overflow-hidden rounded-full border bg-st-surface ${focused ? "idea-search-focused border-ink" : "border-line"}`}
    >
      <Search className="pointer-events-none absolute left-4 top-4 size-4 text-ink-3" />
      <span
        ref={mirror}
        aria-hidden
        className="invisible absolute whitespace-pre text-sm"
      >
        {value.slice(0, position)}
      </span>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-11 right-14 flex items-center overflow-hidden whitespace-pre text-sm text-ink"
      >
        <AnimatePresence initial={false}>
          {value ? (
            [...value].map((char, i) => (
              <motion.span
                key={`${i}-${char}`}
                initial={
                  reduce
                    ? { opacity: 0 }
                    : { opacity: 0, filter: "blur(6px)", y: 3 }
                }
                animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduce ? 0.2 : 0.14 }}
              >
                {char}
              </motion.span>
            ))
          ) : (
            <motion.span
              key={placeholder}
              initial={{
                opacity: 0,
                filter: reduce ? "blur(0px)" : "blur(4px)",
              }}
              animate={{ opacity: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0 }}
              className="text-ink-3"
            >
              {placeholders[placeholder]}
            </motion.span>
          )}
        </AnimatePresence>
        {focused && !composing && (
          <motion.span
            className="idea-caret absolute top-3.5 h-5 w-0.5 bg-ink"
            animate={{ x: caret }}
            transition={
              reduce
                ? { duration: 0 }
                : { type: "spring", stiffness: 500, damping: 40 }
            }
          />
        )}
      </div>
      <input
        ref={input}
        id={inputId}
        aria-label={label}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setPosition(e.target.selectionStart ?? e.target.value.length);
        }}
        onFocus={() => {
          setFocused(true);
          measure();
        }}
        onBlur={() => setFocused(false)}
        onSelect={measure}
        onKeyDown={(e) => {
          if (e.key === "Enter") onSubmit?.();
          if (e.key === "Escape") {
            onChange("");
            input.current?.blur();
          }
        }}
        onCompositionStart={() => setComposing(true)}
        onCompositionEnd={() => setComposing(false)}
        className={`absolute inset-0 z-10 w-full rounded-full bg-transparent pl-11 pr-14 text-sm outline-none ${composing ? "text-ink" : "idea-native-input"}`}
      />
      <AnimatePresence>
        {value ? (
          <motion.div
            className="absolute right-2 top-1 z-20"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
          >
            <Button
              variant="ghost"
              size="icon"
              aria-label="Clear search"
              className="size-10 text-ink-3"
              onClick={() => {
                onChange("");
                input.current?.focus();
              }}
            >
              <X className="size-4" />
            </Button>
          </motion.div>
        ) : (
          shortcut && (
            <kbd className="absolute right-5 top-4 text-xs text-ink-3">/</kbd>
          )
        )}
      </AnimatePresence>
      {pending && (
        <motion.div
          className="absolute inset-x-4 bottom-0 h-px bg-accent-ink"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
        />
      )}
    </div>
  );
}
