import * as React from "react";
import { Plus, Mic, ArrowUp, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type PromptBoxSubmit = { message: string; image?: { name: string; url: string } };

export interface PromptBoxProps extends Omit<React.FormHTMLAttributes<HTMLFormElement>, "onSubmit"> {
  onSubmit?: (event: React.FormEvent<HTMLFormElement>, data: PromptBoxSubmit) => void;
  onMicClick?: () => void;
  placeholder?: string;
  disabled?: boolean;
  initialValue?: string;
}

/** Rounded chat composer: attach (+), auto-growing textarea, mic and send. */
export const PromptBox = React.forwardRef<HTMLTextAreaElement, PromptBoxProps>(
  ({ className, onSubmit, onMicClick, placeholder = "Message…", disabled, initialValue = "", ...props }, ref) => {
    const [value, setValue] = React.useState(initialValue);
    const [image, setImage] = React.useState<{ name: string; url: string } | null>(null);
    const innerRef = React.useRef<HTMLTextAreaElement>(null);
    const fileRef = React.useRef<HTMLInputElement>(null);
    React.useImperativeHandle(ref, () => innerRef.current!);

    React.useLayoutEffect(() => {
      const el = innerRef.current;
      if (!el) return;
      el.style.height = "auto";
      el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
    }, [value]);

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
        <textarea
          ref={innerRef}
          name="message"
          rows={1}
          value={value}
          disabled={disabled}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder={placeholder}
          className="min-h-11 w-full resize-none bg-transparent px-3 py-2.5 text-[15px] text-foreground outline-none placeholder:text-muted-foreground disabled:opacity-60"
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
            <button
              type="submit"
              aria-label="Send message"
              disabled={!canSend}
              className="flex size-9 items-center justify-center rounded-full bg-foreground text-background transition-all active:scale-[0.97] disabled:bg-muted-foreground/40"
            >
              <ArrowUp className="size-4" />
            </button>
          </div>
        </div>
      </form>
    );
  },
);
PromptBox.displayName = "PromptBox";
