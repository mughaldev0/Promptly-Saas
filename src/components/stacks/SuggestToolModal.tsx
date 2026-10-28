import { useState } from "react";
import { Check, ArrowUpRight } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
export function SuggestToolModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [done, setDone] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) setDone(false);
      }}
    >
      <DialogContent className="border-line bg-st-surface text-ink">
        <DialogTitle>
          {done ? "Suggestion noted" : "Suggest a tool"}
        </DialogTitle>
        <DialogDescription>
          {done
            ? "Saved for this visit only. Nothing was sent."
            : "Which tool belongs in the library?"}
        </DialogDescription>
        {done ? (
          <div className="flex items-center gap-3 py-5">
            <span className="rounded-full bg-inset p-3 text-green">
              <Check />
            </span>
            <p className="text-sm">{name}</p>
          </div>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              try {
                const parsed = new URL(url);
                if (!["https:", "http:"].includes(parsed.protocol)) return;
              } catch {
                return;
              }
              setDone(true);
            }}
          >
            <label className="block space-y-2 text-sm">
              Tool name
              <Input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Tool name"
              />
            </label>
            <label className="block space-y-2 text-sm">
              Website URL
              <Input
                required
                type="url"
                pattern="https?://.*"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://"
              />
            </label>
            <Button
              className="w-full bg-ink text-st-surface hover:bg-ink-2"
              disabled={!name.trim() || !url.trim()}
            >
              Save suggestion
              <ArrowUpRight />
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
