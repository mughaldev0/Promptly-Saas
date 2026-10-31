import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Cloud, PanelRightClose, PanelRightOpen, RotateCcw } from "lucide-react";
import { ChatPane, type ChatHandlers } from "@/components/studio/ChatPane";
import { DesignChip } from "@/components/studio/DesignChip";
import { sceneRegistry } from "@/lib/studio/import-ready";
import { setStudioEnabled } from "@/lib/studio/flags";
import { designApplyTool, designGetTreeTool } from "@/lib/studio/design-tools";
import { getCanvasHistory, subscribeCanvas } from "@/lib/studio/canvas-session";
import { useSyncExternalStore } from "react";
import { WorkspacePanel, type PanelHandlers } from "@/components/studio/WorkspacePanel";
import { initialState, isWorking, mkId, studioReducer, voiceDurationFor, type ThinkingSpec, type QueuedMessage } from "@/lib/studio-reducer";
import { addQAStep, generateChain, makeStricter, shorten, type ChainAnswers } from "@/lib/chain";
import { EASE_OUT } from "@/components/ui/blur-reveal";
import { useIsMobile } from "@/hooks/use-mobile";
import { useBrowsing } from "@/hooks/use-browsing";
import { runAgent } from "@/lib/agent/agent";
import { traceStore } from "@/lib/agent/trace";
import type { SearchResult } from "@/lib/agent/providers/types";

const domainOf = (url: string) => {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
};
const resultRows = (sources: SearchResult[]) =>
  sources.slice(0, 4).map((r) => ({ primary: r.title, secondary: domainOf(r.url), href: r.url }));

const FAKE_TRANSCRIPT = "A habit tracker for remote teams with weekly AI check-ins";

export default function Studio() {
  const [initialIdea] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return [params.get("role") ? `Role: ${params.get("role")}` : "", params.get("context") ? `Context: ${params.get("context")}` : "", params.get("task") ? `Task: ${params.get("task")}` : ""].filter(Boolean).join("\n\n");
  });
  /* Design-canvas handoff: ?design=<sceneId> attaches a canvas scene to the chat. */
  const [designRef, setDesignRef] = useState<string | null>(() => {
    const id = new URLSearchParams(window.location.search).get("design");
    if (id && sceneRegistry.has(id)) { setStudioEnabled(true); return id; }
    return null;
  });
  /* Live frame count for the design chip, straight from the shared canvas session. */
  const canvasFrames = useSyncExternalStore(subscribeCanvas, () => getCanvasHistory().doc.frames.length);
  const [state, dispatch] = useReducer(studioReducer, initialState);
  const stateRef = useRef(state);
  stateRef.current = state;
  const timers = useRef<number[]>([]);
  const pendingMutation = useRef<string | null>(null);
  const targetChain = useRef<ReturnType<typeof generateChain>>([]);
  const lastStop = useRef(0);
  const isMobile = useIsMobile();
  const reduce = useReducedMotion();
  const browsing = useBrowsing();
  const browsingRef = useRef(browsing);
  browsingRef.current = browsing;
  const browseAbort = useRef<AbortController | null>(null);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const log = (label: string, detail?: string) => {
    const activity = { id: mkId("a"), label, detail, status: "running" as const, at: Date.now() };
    traceStore.handleActivity(activity);
    dispatch({ type: "LOG", activity });
  };

  // Turns open on send and close when the agent goes idle; traces persist per conversation.
  useEffect(() => {
    if (state.phase === "done" || state.phase === "stopped" || state.phase === "idle") traceStore.endTurn();
  }, [state.phase]);

  const think = (spec: ThinkingSpec) => {
    dispatch({ type: "THINKING", spec });
    dispatch({ type: "ADD_MESSAGE", message: { id: mkId("t"), kind: "thinking", spec } });
  };

  const startIdea = useCallback((idea: string) => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    targetChain.current = [];
    pendingMutation.current = null;
    dispatch({ type: "START", idea });
    // On phones the workspace is a bottom sheet; keep the chat visible until the user opens it.
    if (window.matchMedia("(max-width: 767px)").matches) dispatch({ type: "PANEL", open: false });
    log("Reading idea", `${idea.length} chars`);
    think({
      variant: "Steps",
      next: "ask",
      override: {
        done: "Thought for 6 seconds",
        rows: [
          { primary: "Reading idea" },
          { primary: "Scanning similar products", secondary: "12 found" },
          { primary: "Defining audience" },
          { primary: "Drafting chain" },
        ],
      },
    });
  }, []);

  const build = () => {
    const s = stateRef.current;
    dispatch({ type: "PHASE", phase: "building" });
    dispatch({ type: "SET_NODES", nodes: [] });
    targetChain.current = [];
    if (!window.matchMedia("(max-width: 767px)").matches) dispatch({ type: "PANEL", open: true });
    log("Planning chain structure");
    think({
      variant: "Reasoning",
      next: "write",
      override: {
        rows: [
          { primary: `"${s.idea.slice(0, 60)}${s.idea.length > 60 ? "…" : ""}" needs a discovery step before any UI decisions.` },
          { primary: "Each agent should hand off named variables so the chain can run unattended." },
        ],
      },
    });
  };

  const writeNodes = (resume = false) => {
    const s = stateRef.current;
    const chain = resume && targetChain.current.length ? targetChain.current : generateChain(s.idea, s.answers);
    targetChain.current = chain;
    const offset = resume ? s.nodes.length : 0;
    dispatch({ type: "PHASE", phase: "building" });
    dispatch({ type: "TAB", tab: "artifacts" });
    think({
      variant: "Coding",
      next: "finish-build",
      override: {
        active: "Writing prompts",
        done: `Wrote ${chain.length} prompts`,
        rows: chain.slice(0, 3).map((n) => ({ primary: "Write", secondary: `${n.title.toLowerCase().replace(/[^a-z]+/g, "-")}.md`, mono: true })),
      },
    });
    chain.slice(offset).forEach((node, i) => {
      later(() => {
        if (!isWorking(stateRef.current.phase)) return;
        dispatch({ type: "PUSH_NODE", node });
        log(`Writing node ${offset + i + 1}`, node.title);
      }, 900 * (i + 1));
    });
    later(() => finish(chain.length), 900 * (chain.length - offset + 1));
  };

  const finish = (count: number) => {
    const s = stateRef.current;
    dispatch({ type: "PHASE", phase: "done" });
    s.messages.filter((m) => m.kind === "thinking").forEach((m) => dispatch({ type: "REMOVE_MESSAGE", id: m.id }));
    log("Chain ready", `${count} prompts`);
    later(() => dispatch({ type: "LOG_DONE", id: stateRef.current.activity.at(-1)?.id ?? "" }), 400);
    const text = `Your ${count}-step chain is ready. Each prompt is a standalone agent spec with its own role, context, rules, boundaries and negative prompt, and hands named variables to the next step. Built for ${s.answers["Which AI builder will run these prompts?"]?.[0] ?? "Lovable"}.`;
    dispatch({
      type: "ADD_MESSAGE",
      message: { id: mkId("m"), kind: "assistant", text, actions: true },
    });
  };

  const onThinkingDone = (spec: ThinkingSpec) => {
    if (spec.next === "browse") return; // browsing runs on agent events, not the thinking clock
    if (!isWorking(stateRef.current.phase)) return;
    stateRef.current.messages.filter((m) => m.kind === "thinking" && m.spec === spec).forEach((m) => dispatch({ type: "REMOVE_MESSAGE", id: m.id }));
    if (spec.next === "ask") {
      dispatch({ type: "PHASE", phase: "asking" });
      log("Asking clarifying questions", "4 questions");
      dispatch({ type: "ADD_MESSAGE", message: { id: mkId("q"), kind: "approval" } });
    } else if (spec.next === "write") {
      writeNodes();
    } else if (spec.next === "mutate") {
      const action = pendingMutation.current;
      pendingMutation.current = null;
      const s = stateRef.current;
      const nodes = action === "Make it stricter" ? makeStricter(s.nodes) : action === "Add a QA step" ? addQAStep(s.nodes, s.idea) : shorten(s.nodes);
      dispatch({ type: "SET_NODES", nodes });
      dispatch({ type: "TAB", tab: "artifacts" });
      log(`Applied: ${action}`, `${nodes.length} prompts`);
      dispatch({ type: "PHASE", phase: "done" });
      const text =
        action === "Make it stricter"
          ? "Tightened every prompt: lower temperature, an explicit scope rule and a no-skipping rule in each negative prompt."
          : action === "Add a QA step"
            ? "Added a Regression QA Gate at the end that blocks release unless every success criterion passes."
            : "Trimmed each prompt to its 3 most important instructions, boundaries and negatives.";
      dispatch({
        type: "ADD_MESSAGE",
        message: { id: mkId("m"), kind: "assistant", text, actions: true },
      });
    }
  };

  const stop = () => {
    const now = Date.now();
    if (now - lastStop.current < 600) dispatch({ type: "QUEUE_FLUSH" });
    lastStop.current = now;
    if (!isWorking(stateRef.current.phase)) return;
    browseAbort.current?.abort();
    timers.current.forEach(clearTimeout);
    timers.current = [];
    dispatch({ type: "STOP", total: targetChain.current.length || generateChain(stateRef.current.idea, stateRef.current.answers).length });
  };
  const runBrowsing = (m: QueuedMessage) => {
    dispatch({ type: "ADD_MESSAGE", message: { id: m.id, kind: "user", text: m.text } });
    think({
      variant: "Search",
      next: "browse",
      override: { active: "Searching the web", done: "Browsed the web", query: m.text, rows: [], more: 0 },
    });
    log("Browsing the web", m.text.slice(0, 60));
    browseAbort.current?.abort();
    const ctrl = new AbortController();
    browseAbort.current = ctrl;
    const endBrowsing = () => {
      stateRef.current.messages.filter((x) => x.kind === "thinking").forEach((x) => dispatch({ type: "REMOVE_MESSAGE", id: x.id }));
      dispatch({ type: "PHASE", phase: "done" });
      later(() => dispatch({ type: "LOG_DONE", id: stateRef.current.activity.at(-1)?.id ?? "" }), 400);
    };
    runAgent({
      messages: [{ role: "user", content: m.text }],
      browsing: true,
      signal: ctrl.signal,
      onEvent: (ev) => {
        browsingRef.current.handleEvent(ev);
        traceStore.handleAgentEvent(ev);
        if (ev.type === "tool_result" && ev.tool === "web_search" && ev.results) {
          dispatch({ type: "UPDATE_THINKING_ROWS", rows: resultRows(ev.results) });
          log("Reading sources", `${ev.results.length} found`);
        }
        if (ev.type === "final") {
          endBrowsing();
          dispatch({
            type: "ADD_MESSAGE",
            message: {
              id: mkId("m"),
              kind: "assistant",
              text: ev.answer,
              browsing: { query: m.text, sources: ev.sources },
            },
          });
        }
        if (ev.type === "tool_error") {
          endBrowsing();
          log("Browsing failed", ev.message);
          dispatch({
            type: "ADD_MESSAGE",
            message: {
              id: mkId("m"),
              kind: "assistant",
              text: "",
              browsing: { query: m.text, sources: [], error: ev.message },
            },
          });
        }
      },
    });
  };
  const send = (m: QueuedMessage) => {
    traceStore.beginTurn(m.text);
    if (browsingRef.current.enabled) runBrowsing(m);
    else if (designRef) runDesignEdit(m);
    else runMessage(m);
  };

  /* Design attached: the mock agent reads the live canvas and applies one
     scripted batch through the real design tools, so the edits render on the
     open builder and every step lands in the Thinking trace. */
  const runDesignEdit = async (m: QueuedMessage) => {
    dispatch({ type: "ADD_MESSAGE", message: { id: m.id, kind: "user", text: m.text } });
    dispatch({ type: "PHASE", phase: "thinking" });
    think({
      variant: "Steps",
      next: "mutate",
      override: { done: "Edited the design", rows: [{ primary: "Reading canvas" }, { primary: "Planning edit" }, { primary: "Applying batch" }] },
    });
    log("Reading canvas", "design_get_tree");
    const tree = JSON.parse(String(await designGetTreeTool.invoke({}))) as { ok: boolean; revision?: number; frames?: number };
    if (!tree.ok) { dispatch({ type: "PHASE", phase: "done" }); return; }
    log("Applying batch", "design_apply");
    const title = m.text.trim().slice(0, 40) || "Note";
    const res = JSON.parse(String(await designApplyTool.invoke({
      label: `Chat: ${title}`,
      ifRevision: tree.revision,
      ops: [{ op: "create_tree", node: {
        type: "frame", name: `Chat / ${title}`, w: 320, fill: "surface", stroke: "line", radius: "card", gap: "2", padding: "4",
        children: [{ type: "text", name: "Chat / Text", fill: "ink", text: { value: m.text.trim().slice(0, 120) || title, fontToken: { token: "type.family.sans" }, sizeToken: { token: "type.size.ui" } } }],
      } }],
    }))) as { ok: boolean; revision?: number; code?: string; message?: string; snapped?: string[] };
    if (res.ok) {
      if (res.snapped?.length) log("Snapped to tokens", `${res.snapped.length} value(s)`);
      dispatch({
        type: "ADD_MESSAGE",
        message: { id: mkId("m"), kind: "assistant", text: `Done — I added a “${title}” frame to the canvas (revision ${res.revision}). Open the builder to see it, or keep describing changes here.` },
      });
    } else {
      log("Design edit failed", res.code);
      dispatch({
        type: "ADD_MESSAGE",
        message: { id: mkId("m"), kind: "assistant", text: `I couldn't apply that edit (${res.code ?? "error"}): ${res.message ?? "unknown error"}` },
      });
    }
    dispatch({ type: "PHASE", phase: "done" });
  };
  const runMessage = (m: QueuedMessage) => {
    if (m.action) { chat.onAction(m.action); return; }
    if (m.image) dispatch({ type: "ADD_UPLOAD", upload: { id: mkId("u"), ...m.image } });
    dispatch({ type: "ADD_MESSAGE", message: { id: m.id, kind: "user", text: m.text } });
    dispatch({ type: "SET_ANSWERS", answers: {} });
    startIdea(m.text);
  };

  useEffect(() => {
    if (state.phase !== "done" || !state.queue.length) return;
    const timer = window.setTimeout(() => {
      const m = stateRef.current.queue[0];
      if (!m || stateRef.current.phase !== "done") return;
      dispatch({ type: "QUEUE_REMOVE", id: m.id });
      send(m);
    }, 600);
    return () => clearTimeout(timer);
  }, [state.phase, state.queue]);

  const chat: ChatHandlers = {
    onSubmit: ({ message, image }) => {
      if (!message && !image) return;
      const m = { id: mkId("m"), text: message || `Attached ${image?.name}`, image };
      if (isWorking(stateRef.current.phase)) dispatch({ type: "QUEUE_ADD", message: m });
      else send(m);
    },
    onVoice: (duration) => {
      if (isWorking(stateRef.current.phase)) { dispatch({ type: "QUEUE_ADD", message: { id: mkId("m"), text: FAKE_TRANSCRIPT } }); return; }
      const seed = Math.floor(Math.random() * 9999) + 1;
      dispatch({ type: "ADD_VOICE", voice: { id: mkId("v"), seed, duration, transcript: FAKE_TRANSCRIPT } });
      dispatch({ type: "ADD_MESSAGE", message: { id: mkId("m"), kind: "user-voice", seed, duration } });
      dispatch({ type: "PHASE", phase: "thinking" });
      later(() => {
        dispatch({ type: "ADD_MESSAGE", message: { id: mkId("m"), kind: "assistant", text: `Transcribed: “${FAKE_TRANSCRIPT}”` } });
        startIdea(FAKE_TRANSCRIPT);
      }, 1100);
    },
    onApproval: (result) => {
      const answers: ChainAnswers = {};
      result.forEach((r) => (answers[r.q] = r.answers));
      dispatch({ type: "SET_ANSWERS", answers });
      log("Answers received", `${result.filter((r) => r.answers.length).length}/4`);
      dispatch({ type: "PHASE", phase: "building" });
      later(() => {
        const approval = stateRef.current.messages.find((m) => m.kind === "approval");
        if (approval) dispatch({ type: "REMOVE_MESSAGE", id: approval.id });
        build();
      }, 1000);
    },
    onApprovalDismiss: (id) => {
      dispatch({ type: "REMOVE_MESSAGE", id });
      log("Questions skipped", "defaults");
      build();
    },
    onThinkingDone,
    onAction: (action) => {
      if (isWorking(stateRef.current.phase)) { dispatch({ type: "QUEUE_ADD", message: { id: mkId("m"), text: action, action } }); return; }
      dispatch({ type: "ADD_MESSAGE", message: { id: mkId("m"), kind: "user", text: action } });
      if (action === "Regenerate") {
        build();
        return;
      }
      pendingMutation.current = action;
      dispatch({ type: "PHASE", phase: "building" });
      log(action);
      think({ variant: "Steps", next: "mutate", speed: 0.35, override: { done: "Updated the chain", rows: [{ primary: `Applying “${action}”` }, { primary: "Re-checking handoffs" }] } });
    },
    onOpenChain: () => {
      dispatch({ type: "PANEL", open: true });
      dispatch({ type: "TAB", tab: "artifacts" });
    },
    onStop: stop,
    onContinue: () => {
      const s = stateRef.current;
      dispatch({ type: "CONTINUE" });
      if (pendingMutation.current) {
        think({ variant: "Steps", next: "mutate", speed: .35, override: { rows: [{ primary: `Applying “${pendingMutation.current}”` }] } });
      } else if (s.stoppedFrom === "thinking") {
        think({ variant: "Steps", next: "ask", override: { rows: [{ primary: "Resuming idea review" }] } });
      } else if (targetChain.current.length) writeNodes(true);
      else build();
    },
    onDiscard: () => { targetChain.current = []; pendingMutation.current = null; dispatch({ type: "DISCARD" }); },
    onQueueRemove: (id) => dispatch({ type: "QUEUE_REMOVE", id }),
    onSendQueued: () => { dispatch({ type: "PHASE", phase: "done" }); },
    onRetryBrowse: () => {
      const lastUser = [...stateRef.current.messages].reverse().find((m) => m.kind === "user");
      if (!lastUser || lastUser.kind !== "user" || isWorking(stateRef.current.phase)) return;
      stateRef.current.messages.filter((m) => m.kind === "assistant" && m.browsing?.error).forEach((m) => dispatch({ type: "REMOVE_MESSAGE", id: m.id }));
      traceStore.beginTurn(lastUser.text);
      runBrowsing({ id: mkId("m"), text: lastUser.text });
    },
    onOpenThinking: (turnId) => {
      traceStore.setFocusTurn(turnId);
      dispatch({ type: "PANEL", open: true });
      dispatch({ type: "TAB", tab: "thinking" });
    },
  };

  const panel: PanelHandlers = {
    onTab: (tab) => dispatch({ type: "TAB", tab }),
    onNodes: (nodes) => dispatch({ type: "SET_NODES", nodes }),
    onPatch: (id, patch) => dispatch({ type: "UPDATE_NODE", id, patch }),
    onIdea: (idea) => dispatch({ type: "EDIT_IDEA", idea }),
    onAnswer: (q, a) => dispatch({ type: "EDIT_ANSWER", q, answers: a }),
    onRegenerate: () => {
      if (isWorking(stateRef.current.phase)) { dispatch({ type: "QUEUE_ADD", message: { id: mkId("m"), text: "Regenerate", action: "Regenerate" } }); return; }
      dispatch({ type: "CLEAR_EDITED" });
      dispatch({ type: "ADD_MESSAGE", message: { id: mkId("m"), kind: "user", text: "Regenerate the chain with my edited inputs" } });
      build();
    },
  };

  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-background">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
        <Link to="/" className="flex items-center gap-2">
          <Cloud className="h-6 w-6 text-foreground" />
          <span className="text-base font-semibold text-foreground">Promptly</span>
          <span className="ml-1 hidden rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground sm:inline">Studio</span>
        </Link>
        <div className="flex items-center gap-1">
          {state.messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (!confirmReset) {
                  setConfirmReset(true);
                  later(() => setConfirmReset(false), 2500);
                  return;
                }
                timers.current.forEach(clearTimeout);
                timers.current = [];
                targetChain.current = [];
                pendingMutation.current = null;
                setConfirmReset(false);
                void traceStore.clear();
                dispatch({ type: "RESET" });
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-ui text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:scale-[0.97]"
            >
              <RotateCcw className="size-3.5" /> {confirmReset ? "Click again to clear" : "New chat"}
            </button>
          )}
          {state.panelStarted && (
            <button
              type="button"
              aria-label={state.panelOpen ? "Collapse workspace" : "Expand workspace"}
              onClick={() => dispatch({ type: "PANEL", open: !state.panelOpen })}
              className="flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:scale-[0.97]"
            >
              {state.panelOpen ? <PanelRightClose className="size-4" /> : <PanelRightOpen className="size-4" />}
            </button>
          )}
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <motion.div layout transition={{ type: "spring", stiffness: 420, damping: 38 }} className="flex min-w-0 flex-1 flex-col">
          <div className="min-h-0 flex-1">
            <ChatPane state={state} h={chat} initialIdea={initialIdea} browsing={browsing} />
          </div>
          {designRef && (
            <DesignChip
              sceneId={designRef}
              frames={canvasFrames}
              onRemove={() => setDesignRef(null)}
            />
          )}
        </motion.div>

        {/* Desktop workspace */}
        {!isMobile && (
          <AnimatePresence initial={false}>
            {state.panelStarted && state.panelOpen && (
              <motion.aside
                key="panel"
                initial={reduce ? { opacity: 0, width: 0 } : { opacity: 0, x: 40, filter: "blur(8px)", width: 0 }}
                animate={{ opacity: 1, x: 0, filter: "blur(0px)", width: 496 }}
                exit={reduce ? { opacity: 0, width: 0 } : { opacity: 0, x: 40, filter: "blur(8px)", width: 0 }}
                transition={{ type: "spring", stiffness: 380, damping: 40, opacity: { duration: 0.3, ease: EASE_OUT } }}
                className="shrink-0 overflow-hidden bg-canvas"
              >
                <div className="h-full w-[496px] p-2">
                  <WorkspacePanel state={state} h={panel} />
                </div>
              </motion.aside>
            )}
          </AnimatePresence>
        )}
      </div>

      {/* Mobile bottom sheet */}
      {isMobile && (
        <AnimatePresence>
          {state.panelStarted && state.panelOpen && (
            <>
              <motion.div
                key="scrim"
                className="fixed inset-0 z-40 bg-foreground/20"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => dispatch({ type: "PANEL", open: false })}
              />
              <motion.div
                key="sheet"
                className="fixed inset-x-0 bottom-0 z-50 h-[82dvh] rounded-t-[18px] bg-canvas p-2 pt-0"
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ type: "spring", stiffness: 420, damping: 40 }}
                drag="y"
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0, bottom: 0.6 }}
                onDragEnd={(_, info) => {
                  if (info.offset.y > 120 || info.velocity.y > 600) dispatch({ type: "PANEL", open: false });
                }}
              >
                <div className="flex justify-center py-2">
                  <span className="h-1 w-10 rounded-full bg-line-strong" />
                </div>
                <div className="h-[calc(100%-20px)]" onPointerDownCapture={(e) => e.stopPropagation()}>
                  <WorkspacePanel state={state} h={panel} />
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}
