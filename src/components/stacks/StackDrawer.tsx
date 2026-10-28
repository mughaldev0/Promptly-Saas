import { useState } from "react";
import { Link } from "react-router-dom";
import { Reorder, useDragControls, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  GripVertical,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  stackMarkdown,
  stackStudioUrl,
  toolById,
  type StackEntry,
} from "@/lib/tools";
import type { StackState } from "@/hooks/use-stack";
import { Logo } from "./ToolVisuals";
import { toast } from "sonner";
function StackRow({ entry, stack }: { entry: StackEntry; stack: StackState }) {
  const controls = useDragControls();
  const tool = toolById(entry.id);
  if (!tool) return null;
  return (
    <Reorder.Item
      value={entry}
      dragListener={false}
      dragControls={controls}
      className="flex items-center gap-2 rounded-card border border-line bg-inset p-3"
    >
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Drag ${tool.name}`}
        className="size-8 shrink-0 touch-none text-ink-3"
        onPointerDown={(e) => controls.start(e)}
      >
        <GripVertical />
      </Button>
      <Logo tool={tool} small />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink">{tool.name}</p>
        <Input
          aria-label={`Role for ${tool.name}`}
          value={entry.role}
          onChange={(e) =>
            stack.setEntries((rows) =>
              rows.map((row) =>
                row.id === entry.id ? { ...row, role: e.target.value } : row,
              ),
            )
          }
          className="mt-1 h-8 border-0 bg-transparent px-0 text-xs text-ink-2"
        />
      </div>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Remove ${tool.name}`}
        className="shrink-0 text-ink-3"
        onClick={() => stack.toggle(entry.id)}
      >
        <X />
      </Button>
    </Reorder.Item>
  );
}
export function StackDrawer({
  open,
  onOpenChange,
  stack,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  stack: StackState;
}) {
  const mobile = useIsMobile();
  const reduce = useReducedMotion();
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(stackMarkdown(stack.entries));
      setCopied(true);
    } catch {
      toast.error("Could not copy. Try downloading instead.");
    }
  };
  const download = () => {
    const url = URL.createObjectURL(
      new Blob([stackMarkdown(stack.entries)], { type: "text/markdown" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "my-ai-stack.md";
    a.click();
    URL.revokeObjectURL(url);
    setDownloaded(true);
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={mobile ? "bottom" : "right"}
        className="stack-drawer flex max-h-[88dvh] flex-col overflow-y-auto border-line bg-st-surface text-ink sm:h-full sm:max-h-none sm:w-[420px] sm:max-w-[420px]"
      >
        <SheetTitle className="text-ink">My stack</SheetTitle>
        <SheetDescription>
          {stack.entries.length} tools · your workflow
        </SheetDescription>
        <Reorder.Group
          axis="y"
          values={stack.entries}
          onReorder={stack.setEntries}
          className="my-5 space-y-3"
          layoutScroll
        >
          {stack.entries.map((entry) => (
            <StackRow key={entry.id} entry={entry} stack={stack} />
          ))}
        </Reorder.Group>
        {!stack.entries.length && (
          <p className="py-6 text-sm text-ink-2">Your stack is empty.</p>
        )}
        <div className="mt-auto flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={!stack.entries.length}
            onClick={copy}
          >
            {copied ? <Check /> : <Copy />}Copy as list
          </Button>
          <Button
            variant="outline"
            disabled={!stack.entries.length}
            onClick={download}
          >
            {downloaded ? <Check /> : <Download />}Download .md
          </Button>
          <Button
            asChild
            className="w-full bg-ink text-st-surface hover:bg-ink-2"
          >
            <Link to={stackStudioUrl(stack.entries)}>
              Send to Studio
              <ArrowUpRight />
            </Link>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
