import { useState } from "react";
import { canSeeBuilder } from "@/lib/studio/builder-access";
import { CanvasPreview } from "@/components/tokens/CanvasPreview";

/**
 * Full-page Token Studio builder, opened in a new tab from the Tokens page
 * like /studio. Internal only: the same canSeeBuilder gate as the
 * "Builder preview" button applies.
 */
export default function BuilderPreview() {
  const [allowed] = useState(() => canSeeBuilder());
  if (!allowed) {
    return (
      <main className="flex h-dvh flex-col items-center justify-center gap-2 bg-canvas p-6 text-center">
        <h1 className="text-h3 font-semibold text-ink">Builder preview is internal</h1>
        <p className="max-w-prose text-ui text-ink-2">
          The design canvas is still being built and is not public. Open it from the
          Tokens page in the editor preview, or set promptly:builder-preview to 1 in
          this browser's local storage.
        </p>
      </main>
    );
  }
  return (
    <main className="flex h-dvh flex-col overflow-hidden bg-canvas p-2">
      <CanvasPreview />
    </main>
  );
}
