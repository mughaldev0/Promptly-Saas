import { motion as motionTokens } from "@/lib/design/tokens";
import * as React from "react";
import { Plus, Mic, ArrowUp, X, Square, Globe, Paperclip, Image } from "lucide-react";
import { cn } from "@/lib/utils";
import { AnimatedCaretField } from "./animated-caret-field";
import { Button } from "./button";
import { motion, useReducedMotion } from "framer-motion";
import { BrowsingChip } from "./browsing-chip";
import type { BrowsingStatus } from "@/hooks/use-browsing";

export type PromptBoxSubmit = { message: string; image?: { name: string; url: string } };

export interface PromptBoxProps extends Omit<React.FormHTMLAttributes<HTMLFormElement>, "onSubmit"> {
  onSubmit?: (event: React.FormEvent<HTMLFormElement>, data: PromptBoxSubmit) => void;
  onMicClick?: () => void;
  placeholder?: string;
  disabled?: boolean;
  initialValue?: string;
  working?: boolean;
  onStop?: () => void;
  /** Browsing toggle state; when provided the "+" button opens a menu. */
  browsing?: { enabled: boolean; status: BrowsingStatus; toggle: () => void };
}

const MENU_EASE = [0.23, 1, 0.32, 1] as const;

/** Popover menu behind the "+" button: Browse the web / Upload file / Add image. */
function PlusMenu({ onBrowse, onPick, }: { onBrowse: () => void; onPick: () => void }) {
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const itemRefs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const reduce = useReducedMotion();

  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [open]);

  React.useEffect(() => {
    if (open) {
      setActive(0);
      requestAnimationFrame(() => itemRefs.current[0]?.focus());
    }
  }, [open]);

  const items = [
    { label: "Browse the web", icon: Globe, run: onBrowse },
    { label: "Upload file", icon: Paperclip, run: onPick },
    { label: "Add image", icon: Image, run: onPick },
  ];

  const choose = (i: number) => {
    setOpen(false);
    items[i].run();
  };

  return (
    <div
      ref={rootRef}
      className="relative"
      onKeyDown={(e) => {
        if (!open) return;
        if (e.key === "Escape") { e.preventDefault(); setOpen(false); }
        if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => { const n = (a + 1) % items.length; itemRefs.current[n]?.focus(); return n; }); }
        if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => { const n = (a - 1 + items.length) % items.length; itemRefs.current[n]?.focus(); return n; }); }
        if (e.key === "Enter") { e.preventDefault(); choose(active); }
      }}
    >
      <motion.div
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96, filter: "blur(6px)" }}
        animate={open ? (reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }) : (reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96, filter: "blur(6px)" })}
        transition={open ? { duration: reduce ? 0.15 : 0.22, ease: MENU_EASE } : { duration: motionTokens.duration.micro }}
        className="browsing-menu"
        role="menu"
        aria-label="Attach"
        style={{ pointerEvents: open ? "auto" : "none" }}
      >
        {items.map((item, i) => (
          <button
            key={item.label}
            ref={(el) => { itemRefs.current[i] = el; }}
            type="button"
            role="menuitem"
            tabIndex={open ? 0 : -1}
            data-active={active === i}
            className="browsing-menu-item"
            onClick={() => choose(i)}
          >
            <item.icon className="size-4" aria-hidden />
            {item.label}
          </button>
        ))}
      </motion.div>
      <button
        type="button"
        aria-label="Attach"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex size-9 items-center justify-center rounded-full border border-border text-foreground transition-colors hover:bg-muted active:scale-[0.97]"
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}

/** Rounded chat composer: attach (+), auto-growing textarea, mic and send. */
export const PromptBox = React.forwardRef<HTMLTextAreaElement, PromptBoxProps>(
  ({ className, onSubmit, onMicClick, placeholder = "Message…", disabled, initialValue = "", working = false, onStop, browsing, ...props }, ref) => {
    const [value, setValue] = React.useState(initialValue);
    const [image, setImage] = React.useState<{ name: string; url: string } | null>(null);
    const innerRef = React.useRef<HTMLTextAreaElement>(null);
    const fileRef = React.useRef<HTMLInputElement>(null);
    const reduce = useReducedMotion();
    const fieldRef = React.useCallback((el: HTMLTextAreaElement | null) => {
      innerRef.current = el;
      if (typeof ref === "function") ref(el);
      else if (ref) ref.current = el;
    }, [ref]);

    const canSend = (value.trim().length > 0 || !!image) && !disabled;

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (!canSend) return;
      onSubmit?.(e, { message: value.trim(), image: image ?? undefined });
      setValue("");
      setImage(null);
    };

    return (
      <form
        onSubmit={handleSubmit}
        className={cn(
          "flex flex-col rounded-[28px] border border-border bg-card p-2 shadow-sm transition-colors focus-within:border-foreground/20",
          className,
        )}
        {...props}
      >
        {image && (
          <div className="relative mb-1 ml-1 w-fit">
            <img src={image.url} alt={image.name} className="h-14 w-14 rounded-xl object-cover" />
            <button
              type="button"
              aria-label="Remove image"
              onClick={() => setImage(null)}
              className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-foreground text-background"
            >
              <X className="size-3" />
            </button>
          </div>
        )}
        <AnimatedCaretField
          ref={fieldRef}
          name="message"
          value={value}
          disabled={disabled}
          onValue={setValue}
          working={working}
          onKeyDown={(e) => {
            if (e.key === "Escape" && working) { e.preventDefault(); onStop?.(); }
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder={placeholder}
        />
        <div className="flex items-center justify-between gap-2 px-1 pb-0.5">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) setImage({ name: f.name, url: URL.createObjectURL(f) });
              e.target.value = "";
            }}
          />
          <div className="flex items-center gap-2">
            <PlusMenu
              onBrowse={() => browsing?.toggle()}
              onPick={() => fileRef.current?.click()}
            />
            {browsing && <BrowsingChip enabled={browsing.enabled} status={browsing.status} onToggle={browsing.toggle} />}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Record voice message"
              onClick={onMicClick}
              className="flex size-9 items-center justify-center rounded-full border border-border text-foreground transition-colors hover:bg-muted active:scale-[0.97]"
            >
              <Mic className="size-4" />
            </button>
            <Button
              type={working ? "button" : "submit"}
              variant="ghost"
              size="icon-sm"
              aria-label={working ? "Stop generating" : "Send message"}
              disabled={!working && !canSend}
              onClick={working ? onStop : undefined}
              className="relative flex size-9 items-center justify-center rounded-full bg-foreground text-background hover:bg-foreground hover:text-background active:scale-[0.97] disabled:bg-muted-foreground/40 disabled:opacity-100"
            >
              <motion.span className="absolute flex items-center justify-center" animate={{ opacity: working ? 0 : 1, rotate: working && !reduce ? 90 : 0, scale: working && !reduce ? .6 : 1, filter: working && !reduce ? "blur(4px)" : "blur(0px)" }} transition={{ duration: reduce ? 0 : .2 }}><ArrowUp className="size-4" /></motion.span>
              <motion.span className="absolute flex items-center justify-center" animate={{ opacity: working ? 1 : 0, rotate: working || reduce ? 0 : -90, scale: working || reduce ? 1 : .6, filter: !working && !reduce ? "blur(4px)" : "blur(0px)" }} transition={{ duration: reduce ? 0 : .2 }}><Square className="!size-3" fill="currentColor" /></motion.span>
              {working && <svg aria-hidden="true" className="composer-progress !size-11 absolute" viewBox="0 0 44 44"><circle cx="22" cy="22" r="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="34 92" className="text-ink-3" /></svg>}
            </Button>
          </div>
        </div>
      </form>
    );
  },
);
PromptBox.displayName = "PromptBox";
