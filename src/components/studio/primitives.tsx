import { motion as motionTokens } from "@/lib/design/tokens";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Copy, Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** Copy button whose icon morphs to a check with a pop-in. No toast. */
export function CopyButton({ text, label, className }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(false), 1400);
    return () => clearTimeout(t);
  }, [done]);
  return (
    <button
      type="button"
      aria-label={label ?? "Copy"}
      onClick={async (e) => {
        e.stopPropagation();
        await navigator.clipboard.writeText(text);
        setDone(true);
      }}
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-chip px-1.5 text-micro font-medium text-ink-3 transition-colors duration-100 hover:bg-hover hover:text-ink active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--st-accent)]",
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={done ? "c" : "i"}
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.6, opacity: 0 }}
          transition={{ duration: motionTokens.duration.micro }}
          className="flex"
        >
          {done ? <Check className="size-3.5 text-green" /> : <Copy className="size-3.5" />}
        </motion.span>
      </AnimatePresence>
      {label && <span>{done ? "Copied" : label}</span>}
    </button>
  );
}

/** Click to edit, Enter to save, Escape to cancel. */
export function EditableText({
  value,
  onSave,
  multiline,
  className,
}: {
  value: string;
  onSave: (v: string) => void;
  multiline?: boolean;
  className?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const ref = useRef<HTMLTextAreaElement & HTMLInputElement>(null);
  useEffect(() => setDraft(value), [value]);
  useEffect(() => {
    if (editing) ref.current?.focus();
  }, [editing]);

  const commit = () => {
    setEditing(false);
    if (draft.trim() && draft !== value) onSave(draft.trim());
    else setDraft(value);
  };

  if (editing) {
    const common = {
      ref,
      value: draft,
      onChange: (e: React.ChangeEvent<HTMLTextAreaElement & HTMLInputElement>) => setDraft(e.target.value),
      onBlur: commit,
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          commit();
        }
        if (e.key === "Escape") {
          setDraft(value);
          setEditing(false);
        }
      },
      className: cn(
        "w-full resize-none rounded-chip bg-inset px-1.5 py-0.5 text-ink outline-none shadow-[inset_0_-1.5px_0_var(--st-accent)]",
        className,
      ),
    };
    return multiline ? <textarea rows={3} {...common} /> : <input {...common} />;
  }
  return (
    <span
      role="button"
      tabIndex={0}
      onClick={(e) => {
        e.stopPropagation();
        setEditing(true);
      }}
      onKeyDown={(e) => e.key === "Enter" && setEditing(true)}
      className={cn("animated-underline cursor-text rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--st-accent)]", className)}
    >
      {value}
    </span>
  );
}

/** Pill tabs / segmented control with sliding indicator. */
export function PillTabs<T extends string>({
  value,
  onChange,
  items,
  id,
  size = "md",
}: {
  value: T;
  onChange: (v: T) => void;
  items: { value: T; label: string }[];
  id: string;
  size?: "sm" | "md";
}) {
  return (
    <div className="flex gap-0.5 rounded-full bg-inset p-1 shadow-[inset_0_0_0_1px_var(--line)]">
      {items.map((it) => {
        const active = it.value === value;
        return (
          <button
            key={it.value}
            type="button"
            onClick={() => onChange(it.value)}
            className={cn(
              "relative rounded-full font-medium transition-colors duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--st-accent)]",
              size === "sm" ? "px-2.5 py-0.5 text-micro" : "px-3 py-1 text-ui-sm",
              active ? "text-ink" : "text-ink-2 hover:text-ink",
            )}
          >
            {active && (
              <motion.span
                layoutId={`pill-${id}`}
                className="absolute inset-0 rounded-full bg-st-surface shadow-st-btn"
                transition={motionTokens.spring.snappy}
              />
            )}
            <span className="relative">{it.label}</span>
          </button>
        );
      })}
    </div>
  );
}
