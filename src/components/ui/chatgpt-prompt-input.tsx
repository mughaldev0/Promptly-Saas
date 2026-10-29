import * as React from "react";
import { Plus, Mic, ArrowUp, X, Square } from "lucide-react";
import { cn } from "@/lib/utils";
import { AnimatedCaretField } from "./animated-caret-field";
import { Button } from "./button";
import { motion, useReducedMotion } from "framer-motion";

export type PromptBoxSubmit = { message: string; image?: { name: string; url: string } };

export interface PromptBoxProps extends Omit<React.FormHTMLAttributes<HTMLFormElement>, "onSubmit"> {
  onSubmit?: (event: React.FormEvent<HTMLFormElement>, data: PromptBoxSubmit) => void;
  onMicClick?: () => void;
  placeholder?: string;
  disabled?: boolean;
  initialValue?: string;
  working?: boolean;
  onStop?: () => void;
}

/** Rounded chat composer: attach (+), auto-growing textarea, mic and send. */
export const PromptBox = React.forwardRef<HTMLTextAreaElement, PromptBoxProps>(
  ({ className, onSubmit, onMicClick, placeholder = "Message…", disabled, initialValue = "", working = false, onStop, ...props }, ref) => {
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
          <button
            type="button"
            aria-label="Attach image"
            onClick={() => fileRef.current?.click()}
            className="flex size-9 items-center justify-center rounded-full border border-border text-foreground transition-colors hover:bg-muted active:scale-[0.97]"
          >
            <Plus className="size-4" />
          </button>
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
