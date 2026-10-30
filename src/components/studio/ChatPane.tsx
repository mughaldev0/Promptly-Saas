import { motion as motionTokens } from "@/lib/design/tokens";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUp, X } from "lucide-react";
import type { Message, StudioState, ThinkingSpec } from "@/lib/studio-reducer";
import { QUESTIONS } from "@/lib/chain";
import ThinkingState from "@/components/ui/thinking";
import ApprovalCard, { type ApprovalAnswers } from "@/components/ui/approval-card";
import { PromptBox, type PromptBoxSubmit } from "@/components/ui/chatgpt-prompt-input";
import { VoiceBubble } from "@/components/ui/voice-bubble";
import { BlurReveal, BlurRevealText, EASE_OUT } from "@/components/ui/blur-reveal";
import { isWorking } from "@/lib/studio-reducer";
import { useMessageAudio, type MessageAudioController } from "@/hooks/use-message-audio";
import { ReplyExportBubble } from "./ReplyExportBubble";
import { exportVisible } from "@/hooks/use-reply-export";
import { useSpeech, speechSentences, type SpeechController } from "@/hooks/use-speech";
import { MessageActions } from "./MessageActions";
import { QueuePills } from "./QueuePills";
import { TurnSummaryLine } from "./TurnSummaryLine";
import { useTrace } from "@/hooks/use-trace";
import { Button } from "@/components/ui/button";
import type { Browsing } from "@/hooks/use-browsing";
import "./chat-enhancements.css";

const domainOf = (url: string) => {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
};
// Stable per-message seed so an on-demand voice bubble renders a consistent waveform.

const EXAMPLES = [
  "A habit tracker for remote teams with weekly check-ins",
  "An AI recipe planner that builds a weekly grocery list",
  "A client portal for freelance designers to share invoices",
];
const ACTIONS = ["Make it stricter", "Add a QA step", "Shorten", "Regenerate"];

export type ChatHandlers = {
  onSubmit: (data: PromptBoxSubmit) => void;
  onVoice: (duration: number) => void;
  onApproval: (answers: ApprovalAnswers) => void;
  onApprovalDismiss: (id: string) => void;
  onThinkingDone: (spec: ThinkingSpec) => void;
  onAction: (action: string) => void;
  onOpenChain: () => void;
  onStop: () => void;
  onContinue: () => void;
  onDiscard: () => void;
  onQueueRemove: (id: string) => void;
  onSendQueued: () => void;
  onRetryBrowse?: () => void;
  onOpenThinking?: (turnId: string) => void;
};

export function ChatPane({ state, h, initialIdea = "", browsing }: { state: StudioState; h: ChatHandlers; initialIdea?: string; browsing?: Browsing }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const [recording, setRecording] = useState(false);
  const busy = isWorking(state.phase);
  const userKey = state.messages.filter((m) => m.kind === "user" || m.kind === "user-voice").at(-1)?.id ?? "";
  const speech = useSpeech(userKey);
  const latest = state.messages.filter((m) => m.kind === "assistant").at(-1)?.id;
  const reduce = useReducedMotion();
  // On-demand reply audio (Listen / Download audio). Reset when a new chat starts.
  const audio = useMessageAudio(state.messages.length === 0 ? state.startedAt ?? 0 : "chat");
  useEffect(() => { if (state.phase === "stopped" || state.phase === "idle") speech.stop(); }, [state.phase, speech.stop]);

  // Auto-scroll while the user is near the bottom; don't fight manual scrolling.
  useEffect(() => {
    const el = scrollRef.current;
    const inner = innerRef.current;
    if (!el || !inner) return;
    const onScroll = () => {
      stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    };
    el.addEventListener("scroll", onScroll);
    const ro = new ResizeObserver(() => {
      if (stick.current) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    });
    ro.observe(inner);
    return () => {
      el.removeEventListener("scroll", onScroll);
      ro.disconnect();
    };
  }, []);

  const empty = state.messages.length === 0;

  return (
    <div className="relative flex h-full min-w-0 flex-col">
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
        <div ref={innerRef} className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pb-48 pt-8">
          {empty ? (
            <div className="flex min-h-[55vh] flex-col items-center justify-center gap-6 text-center">
              <BlurRevealText as="h1" text="What are we building?" className="text-3xl font-semibold tracking-tight text-foreground md:text-4xl" />
              <BlurReveal delay={0.25} className="max-w-md text-body text-muted-foreground">
                Describe a product idea. The agent asks a few questions, then writes a full chain of build-ready prompts.
              </BlurReveal>
              <div className="flex flex-wrap justify-center gap-2">
                {EXAMPLES.map((ex, i) => (
                  <BlurReveal key={ex} delay={0.35 + i * 0.06}>
                    <button
                      type="button"
                      onClick={() => h.onSubmit({ message: ex })}
                      className="rounded-full border border-border bg-card px-3.5 py-1.5 text-ui text-foreground transition-colors duration-150 hover:bg-muted active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {ex}
                    </button>
                  </BlurReveal>
                ))}
              </div>
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {state.messages.map((m) => (
                <motion.div
                  key={m.id}
                  layout="position"
                  layoutId={m.kind === "user" && !reduce ? m.id : undefined}
                  exit={{ opacity: 0, height: 0, filter: "blur(6px)", transition: { duration: 0.3, ease: EASE_OUT } }}
                  className="overflow-visible"
                >
                  <MessageView m={m} h={h} state={state} speech={speech} latest={m.id === latest} audio={audio} />
                </motion.div>
              ))}
            </AnimatePresence>
          )}
        </div>
      </div>

      {/* composer */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0">
        <div className="h-16 bg-gradient-to-t from-background to-transparent" />
        <div className="pointer-events-auto bg-background px-4 pb-4">
          <div className="mx-auto w-full max-w-2xl">
            <QueuePills queue={state.queue} onRemove={h.onQueueRemove} />
            {state.phase === "stopped" && <div className="mb-2 flex flex-wrap gap-1.5">
              <Button variant="ghost" size="sm" className="h-8 rounded-full text-xs text-ink-2" onClick={h.onContinue}>Continue</Button>
              <Button variant="ghost" size="sm" className="h-8 rounded-full text-xs text-ink-2" onClick={h.onDiscard}>Discard</Button>
              {state.queue.length > 0 && <Button variant="ghost" size="sm" className="h-8 rounded-full text-xs text-ink-2" onClick={h.onSendQueued}>Send queued</Button>}
              <Button variant="ghost" size="icon-sm" className="size-8 text-ink-3" aria-label="Stop generating" onClick={h.onStop}><X className="size-3" /></Button>
            </div>}
            <AnimatePresence mode="wait" initial={false}>
              {recording ? (
                <Recorder
                  key="rec"
                  onCancel={() => setRecording(false)}
                  onSend={(d) => {
                    setRecording(false);
                    h.onVoice(d);
                  }}
                />
              ) : (
                <motion.div key="box" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} transition={{ duration: 0.18 }}>
                  <PromptBox
                    initialValue={empty ? initialIdea : ""}
                    placeholder={busy ? "Add a message to the queue…" : empty ? "Describe your product idea…" : "Ask for a change or a new idea…"}
                    working={busy}
                    onStop={() => { speech.stop(); h.onStop(); }}
                    onSubmit={(_e, data) => h.onSubmit(data)}
                    onMicClick={() => setRecording(true)}
                    browsing={browsing ? { enabled: browsing.enabled, status: browsing.status, toggle: browsing.toggle } : undefined}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}

const bubbleMotion = (reduce: boolean | null) => ({
  initial: reduce ? { opacity: 0 } : { opacity: 0, y: 6, filter: "blur(8px)" },
  animate: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: motionTokens.duration.base, ease: EASE_OUT } },
  exit: reduce ? { opacity: 0, transition: { duration: motionTokens.duration.micro } } : { opacity: 0, filter: "blur(6px)", transition: { duration: motionTokens.duration.exit } },
});

function MessageView({ m, h, state, speech, latest, audio }: { m: Message; h: ChatHandlers; state: StudioState; speech: SpeechController; latest: boolean; audio: MessageAudioController }) {
  const reduce = useReducedMotion();
  // The finished turn collapses to one compact line; details live in the Thinking tab.
  const trace = useTrace();
  const lastTurn = trace.turns.at(-1);
  const showTrace = latest && m.kind === "assistant" && !isWorking(state.phase) && !!lastTurn?.endedAt && lastTurn.steps.length > 0;
  switch (m.kind) {
    case "user":
      return (
        <BlurReveal className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-body text-primary-foreground">
          {m.text}
        </BlurReveal>
      );
    case "user-voice":
      return (
        <div className="flex justify-end">
          <VoiceBubble seed={m.seed} duration={m.duration} variant="dark" />
        </div>
      );
    case "thinking":
      return (
        <BlurReveal>
          <ThinkingState variant={m.spec.variant} override={m.spec.override} speed={m.spec.speed} onComplete={() => h.onThinkingDone(m.spec)} />
        </BlurReveal>
      );
    case "approval":
      return (
        <BlurReveal>
          <ApprovalCard questions={QUESTIONS} onSubmit={h.onApproval} onDismiss={() => h.onApprovalDismiss(m.id)} />
        </BlurReveal>
      );
    case "assistant":
      return (
        <div className="assistant-message flex flex-col gap-3">
          {m.browsing?.error && (
            <BlurReveal className="flex w-fit items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-ui text-muted-foreground">
              Browsing is unavailable right now
              <button
                type="button"
                onClick={() => h.onRetryBrowse?.()}
                className="font-medium text-foreground underline-offset-2 transition-colors hover:underline"
              >
                Retry
              </button>
            </BlurReveal>
          )}
          {m.text && <div><BlurReveal className="max-w-[90%] text-body leading-relaxed text-foreground"><SpokenText text={m.text} id={m.id} speech={speech} /></BlurReveal>
          <MessageActions text={m.text} latest={latest} listening={!!audio.audio[m.id]?.listen} exporting={audio.exp.entry(m.id).status !== "idle"} onListen={() => audio.toggleListen(m.id, m.text)} onDownload={() => audio.exp.click(m.id, m.text)} busy={isWorking(state.phase)} onRegenerate={() => h.onAction("Regenerate")} />
          {showTrace && lastTurn && h.onOpenThinking && <div className="mt-2"><TurnSummaryLine turn={lastTurn} onOpen={h.onOpenThinking} /></div>}</div>}
          {m.browsing && !m.browsing.error && (
            <ThinkingState
              variant="Search"
              speed={0.01}
              defaultExpanded={false}
              override={{
                done: `Browsed the web · ${m.browsing.sources.length} source${m.browsing.sources.length === 1 ? "" : "s"}`,
                query: m.browsing.query,
                rows: m.browsing.sources.slice(0, 4).map((s) => ({ primary: s.title, secondary: domainOf(s.url), href: s.url })),
                more: Math.max(0, m.browsing.sources.length - 4),
              }}
            />
          )}
          <AnimatePresence initial={false}>
            {m.text && exportVisible(audio.exp.entry(m.id)) && (
              <motion.div key="export" {...bubbleMotion(reduce)}>
                <ReplyExportBubble
                  id={m.id}
                  entry={audio.exp.entry(m.id)}
                  onCancel={() => audio.exp.cancel(m.id)}
                  onRetry={() => audio.exp.retry(m.id)}
                  onDismiss={() => audio.exp.dismiss(m.id)}
                  onClose={() => audio.exp.close(m.id)}
                  onConfirm={() => audio.exp.confirmTruncate(m.id)}
                />
              </motion.div>
            )}
          </AnimatePresence>
          {/* Quick actions: only under the latest assistant reply, once it is done. */}
          <AnimatePresence initial={false}>
            {m.actions && latest && state.phase === "done" && (
              <motion.div
                key="chips"
                className="flex flex-wrap gap-2"
                exit={reduce ? { opacity: 0, transition: { duration: motionTokens.duration.micro } } : { opacity: 0, filter: "blur(6px)", transition: { duration: motionTokens.duration.micro } }}
              >
                <BlurReveal delay={0}>
                  <button
                    type="button"
                    onClick={h.onOpenChain}
                    className="rounded-full bg-primary px-3.5 py-1.5 text-ui font-medium text-primary-foreground transition-transform duration-150 hover:opacity-90 active:scale-[0.97]"
                  >
                    Open chain
                  </button>
                </BlurReveal>
                {ACTIONS.map((a, i) => (
                  <BlurReveal key={a} delay={0.04 * (i + 1)}>
                    <button
                      type="button"
                      onClick={() => h.onAction(a)}
                      className="rounded-full border border-border bg-card px-3.5 py-1.5 text-ui text-foreground transition-colors duration-150 hover:bg-muted active:scale-[0.97] disabled:opacity-40"
                    >
                      {a}
                    </button>
                  </BlurReveal>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      );
  }
}

function SpokenText({ text, id, speech }: { text: string; id: string; speech: SpeechController }) {
  const active = speech.id === id ? speech.sentence : -1;
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current?.querySelector(`[data-sentence="${active}"]`);
    if (!el || active < 0) return;
    const rect = el.getBoundingClientRect();
    const scroll = el.closest(".overflow-y-auto");
    const bounds = scroll?.getBoundingClientRect();
    if (bounds && (rect.top < bounds.top || rect.bottom > bounds.bottom)) el.scrollIntoView({ block: "center", behavior: reduce ? "instant" : "smooth" });
  }, [active, reduce]);
  return <span ref={ref}>{speechSentences(text).map((sentence, i) => <span key={i} data-sentence={i} className="speech-sentence">{active === i && <motion.span layoutId={reduce ? undefined : `speech-highlight-${id}`} className="speech-highlight" transition={{ duration: reduce ? 0 : .18 }} />}{sentence}</span>)}</span>;
}

function Recorder({ onCancel, onSend }: { onCancel: () => void; onSend: (seconds: number) => void }) {
  const [secs, setSecs] = useState(0);
  const [bars, setBars] = useState<number[]>(() => Array(32).fill(0.2));
  useEffect(() => {
    const start = Date.now();
    const t = setInterval(() => {
      setSecs((Date.now() - start) / 1000);
      setBars((b) => [...b.slice(1), 0.15 + Math.random() * 0.85]);
    }, 90);
    return () => clearInterval(t);
  }, []);
  return (
    <motion.div
      initial={{ opacity: 0, y: 6, filter: "blur(6px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      exit={{ opacity: 0, y: 6 }}
      transition={{ duration: 0.22, ease: EASE_OUT }}
      className="flex h-[60px] items-center gap-3 rounded-[28px] border border-border bg-card px-3"
    >
      <button
        type="button"
        aria-label="Cancel recording"
        onClick={onCancel}
        className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border text-foreground hover:bg-muted active:scale-[0.97]"
      >
        <X className="size-4" />
      </button>
      <span className="size-2.5 shrink-0 rounded-full bg-red" style={{ animation: "rec-pulse 1.1s ease-in-out infinite" }} />
      <div className="flex h-8 flex-1 items-center gap-[3px] overflow-hidden">
        {bars.map((b, i) => (
          <span key={i} className="w-[3px] flex-1 rounded-full bg-foreground transition-[height] duration-100" style={{ height: `${b * 100}%` }} />
        ))}
      </div>
      <span className="w-10 shrink-0 text-right font-mono text-[12px] tabular-nums text-muted-foreground">
        {Math.floor(secs / 60)}:{String(Math.floor(secs % 60)).padStart(2, "0")}
      </span>
      <button
        type="button"
        aria-label="Send voice message"
        onClick={() => onSend(Math.max(3, Math.round(secs)))}
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-foreground text-background active:scale-[0.97]"
      >
        <ArrowUp className="size-4" />
      </button>
    </motion.div>
  );
}
