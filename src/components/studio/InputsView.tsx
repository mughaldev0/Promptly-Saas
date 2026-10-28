import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { RefreshCw, X, Plus } from "lucide-react";
import type { StudioState } from "@/lib/studio-reducer";
import { QUESTIONS } from "@/lib/chain";
import { VoiceBubble } from "@/components/ui/voice-bubble";
import { BlurReveal } from "@/components/ui/blur-reveal";

const EditedDot = ({ show }: { show?: boolean }) => (
  <AnimatePresence>
    {show && (
      <motion.span
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        exit={{ scale: 0 }}
        className="ml-1.5 inline-block size-1.5 rounded-full bg-[var(--st-accent)]"
        title="Edited"
      />
    )}
  </AnimatePresence>
);

export function InputsView({
  state,
  onIdea,
  onAnswer,
  onRegenerate,
}: {
  state: StudioState;
  onIdea: (v: string) => void;
  onAnswer: (q: string, answers: string[]) => void;
  onRegenerate: () => void;
}) {
  const busy = state.phase === "thinking" || state.phase === "building";
  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
        <BlurReveal>
          <Label edited={state.edited.idea}>Idea</Label>
          <textarea
            value={state.idea}
            onChange={(e) => onIdea(e.target.value)}
            rows={3}
            className="w-full resize-none rounded-control bg-field px-2.5 py-2 text-[13px] text-ink outline-none transition-shadow focus:shadow-[0_0_0_2px_var(--st-accent)]"
          />
        </BlurReveal>

        {QUESTIONS.map((q, i) => (
          <BlurReveal key={q.q} delay={0.05 * (i + 1)}>
            <Label edited={state.edited.answers?.includes(q.q)}>{q.q}</Label>
            <AnswerChips
              values={state.answers[q.q] ?? []}
              options={q.options}
              multi={q.type === "check"}
              onChange={(v) => onAnswer(q.q, v)}
            />
          </BlurReveal>
        ))}

        {state.voices.length > 0 && (
          <BlurReveal>
            <Label>Voice messages</Label>
            <div className="flex flex-col gap-2">
              {state.voices.map((v) => (
                <div key={v.id}>
                  <VoiceBubble seed={v.seed} duration={v.duration} variant="dark" />
                  {v.transcript && <p className="mt-1 text-[12px] italic text-ink-3">“{v.transcript}”</p>}
                </div>
              ))}
            </div>
          </BlurReveal>
        )}

        {state.uploads.length > 0 && (
          <BlurReveal>
            <Label>Uploads</Label>
            <div className="flex flex-wrap gap-2">
              {state.uploads.map((u) => (
                <img key={u.id} src={u.url} alt={u.name} className="size-16 rounded-control object-cover shadow-st-card" />
              ))}
            </div>
          </BlurReveal>
        )}
      </div>
      <div className="border-t border-line p-3">
        <button
          type="button"
          disabled={busy || !state.idea.trim()}
          onClick={onRegenerate}
          className="flex h-9 w-full items-center justify-center gap-2 rounded-control bg-ink text-[13px] font-medium text-canvas transition-all duration-150 hover:opacity-90 active:scale-[0.97] disabled:opacity-40"
        >
          <RefreshCw className="size-3.5" /> Regenerate chain
        </button>
      </div>
    </div>
  );
}

function Label({ children, edited }: { children: React.ReactNode; edited?: boolean }) {
  return (
    <p className="mb-1.5 flex items-center text-[11px] font-medium uppercase tracking-wide text-ink-3">
      {children}
      <EditedDot show={edited} />
    </p>
  );
}

function AnswerChips({
  values,
  options,
  multi,
  onChange,
}: {
  values: string[];
  options: string[];
  multi: boolean;
  onChange: (v: string[]) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const available = options.filter((o) => !values.includes(o));
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <AnimatePresence initial={false}>
        {values.map((v) => (
          <motion.span
            key={v}
            layout
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="inline-flex h-7 items-center gap-1 rounded-full bg-st-surface pl-2.5 pr-1 text-[12.5px] text-ink shadow-st-btn"
          >
            {v}
            <button
              type="button"
              aria-label={`Remove ${v}`}
              onClick={() => onChange(values.filter((x) => x !== v))}
              className="flex size-5 items-center justify-center rounded-full text-ink-3 hover:bg-hover hover:text-ink"
            >
              <X className="size-3" />
            </button>
          </motion.span>
        ))}
      </AnimatePresence>
      {available.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(multi ? [...values, o] : [o])}
          className="h-7 rounded-full px-2.5 text-[12.5px] text-ink-3 shadow-[inset_0_0_0_1px_var(--line-strong)] transition-colors duration-100 hover:bg-hover hover:text-ink active:scale-[0.97]"
        >
          {o}
        </button>
      ))}
      {adding ? (
        <input
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => setAdding(false)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && draft.trim()) {
              onChange(multi ? [...values, draft.trim()] : [draft.trim()]);
              setDraft("");
              setAdding(false);
            }
          }}
          placeholder="Type something…"
          className="h-7 w-32 rounded-full bg-field px-2.5 text-[12.5px] text-ink outline-none placeholder:text-ink-3"
        />
      ) : (
        <button
          type="button"
          aria-label="Add custom answer"
          onClick={() => setAdding(true)}
          className="flex size-7 items-center justify-center rounded-full text-ink-3 hover:bg-hover hover:text-ink"
        >
          <Plus className="size-3.5" />
        </button>
      )}
    </div>
  );
}
