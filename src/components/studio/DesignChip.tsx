import { Frame, X } from "lucide-react";

/** Design reference chip shown above the composer when a canvas scene is attached. */
export function DesignChip({ sceneId, frames, onRemove }: { sceneId: string; frames: number; onRemove: () => void }) {
  return (
    <div className="mx-auto mb-2 flex w-fit items-center gap-2 rounded-chip bg-st-surface px-2 py-1 shadow-st-hairline" role="status">
      <Frame className="size-3.5 text-st-accent" aria-hidden />
      <span className="text-micro text-ink-2">
        Design attached · {frames} frame{frames === 1 ? "" : "s"} · the agent can read it with view_design
      </span>
      <button
        type="button"
        aria-label={`Remove design reference ${sceneId}`}
        onClick={onRemove}
        className="flex size-5 items-center justify-center rounded-chip text-ink-3 transition-colors duration-micro hover:bg-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring"
      >
        <X className="size-3" aria-hidden />
      </button>
    </div>
  );
}
