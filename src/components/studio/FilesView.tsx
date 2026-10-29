import { motion as motionTokens } from "@/lib/design/tokens";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { ChevronRight, FileCode2, Folder, FolderOpen, Undo2, Redo2, Copy, Download, RotateCcw } from "lucide-react";
import { getFs } from "@/lib/agent/fs";
import type { MemoryFileSystem, TreeNode } from "@/lib/agent/fs/memory";
import { downloadProjectZip } from "@/lib/agent/zip";
import { uiBridge } from "@/lib/agent/ui-bridge";
import { EASE_OUT } from "@/components/ui/blur-reveal";
import { checkVirtualFiles } from "@/lib/agent/tools/design-tools";
import type { Violation } from "@/lib/design/check";

type Issues = Record<string, Violation[]>;

const fs = () => getFs() as MemoryFileSystem;

function TreeRow({
  node,
  depth,
  selected,
  onSelect,
  renames,
  updated,
  issues = {},
}: {
  issues?: Issues;
  node: TreeNode;
  depth: number;
  selected: string | null;
  onSelect: (path: string) => void;
  renames: Map<string, string>;
  updated: Set<string>;
}) {
  const [open, setOpen] = useState(depth < 2);
  const reduce = useReducedMotion();
  const isDir = node.kind === "directory";
  const oldName = renames.get(node.path);
  return (
    <div>
      <motion.button
        layout
        layoutId={`fs-row-${node.path}`}
        type="button"
        onClick={() => (isDir ? setOpen((o) => !o) : onSelect(node.path))}
        transition={{ type: "spring", stiffness: 420, damping: 38 }}
        className={`flex w-full items-center gap-1.5 rounded-chip py-1 pr-2 text-left transition-colors duration-100 hover:bg-hover ${selected === node.path ? "bg-inset" : ""}`}
        style={{ paddingLeft: 8 + depth * 14 }}
      >
        {isDir ? (
          <>
            <ChevronRight className="size-3 shrink-0 text-ink-3 transition-transform duration-200" style={{ transform: open ? "rotate(90deg)" : undefined }} />
            {open ? <FolderOpen className="size-3.5 shrink-0 text-ink-3" /> : <Folder className="size-3.5 shrink-0 text-ink-3" />}
          </>
        ) : (
          <FileCode2 className="ml-[18px] size-3.5 shrink-0 text-ink-3" />
        )}
        <span className="min-w-0 truncate text-ui-sm text-ink-2">
          {oldName ? (
            <>
              <motion.span
                className="line-through opacity-60"
                initial={reduce ? false : { opacity: 1, filter: "blur(0px)" }}
                animate={{ opacity: 0.5, filter: "blur(2px)" }}
                transition={{ duration: 0.4, ease: EASE_OUT }}
              >
                {oldName}
              </motion.span>{" "}
              <motion.span
                initial={reduce ? { opacity: 0 } : { opacity: 0, filter: "blur(4px)" }}
                animate={{ opacity: 1, filter: "blur(0px)" }}
                transition={{ duration: 0.4, ease: EASE_OUT }}
                className="text-ink"
              >
                {node.name}
              </motion.span>
            </>
          ) : (
            node.name
          )}
        </span>
        {!isDir && /\.(tsx|jsx|ts|css|html)$/.test(node.path) && (
          <motion.span
            key={(issues[node.path]?.length ?? 0) > 0 ? "bad" : "ok"}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 4, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={motionTokens.spring.snappy}
            className={`ml-auto shrink-0 rounded-chip bg-inset px-1 font-mono text-micro ${(issues[node.path]?.length ?? 0) > 0 ? "text-red" : "text-green"}`}
          >
            {(issues[node.path]?.length ?? 0) > 0 ? `${issues[node.path].length} issues` : "tokens ok"}
          </motion.span>
        )}
        {updated.has(node.path) && (
          <motion.span
            layout
            className="ml-auto size-1.5 shrink-0 rounded-full bg-st-accent"
            initial={{ scale: 0 }}
            animate={{ scale: [0, 1.4, 1] }}
            transition={{ duration: motionTokens.duration.panel, ease: EASE_OUT }}
            title="Imports updated"
          />
        )}
      </motion.button>
      {isDir && (
        <div
          className="grid transition-[grid-template-rows] duration-300"
          style={{ gridTemplateRows: open ? "1fr" : "0fr", transitionTimingFunction: "var(--st-ease-out-expo)" }}
        >
          <div className="overflow-hidden">
            {(node.children ?? []).map((child) => (
              <TreeRow key={child.path} node={child} depth={depth + 1} selected={selected} onSelect={onSelect} renames={renames} updated={updated} issues={issues} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Files segment of the Artifacts tab: tree left, read-only code right. */
export function FilesView({ selectedPath, onSelect }: { selectedPath: string | null; onSelect: (p: string | null) => void }) {
  const reduce = useReducedMotion();
  const [tree, setTree] = useState<TreeNode[]>([]);
  const [content, setContent] = useState<string>("");
  const [renames, setRenames] = useState<Map<string, string>>(new Map());
  const [updated, setUpdated] = useState<Set<string>>(new Set());
  const [addedPaths, setAddedPaths] = useState<Set<string>>(new Set());
  const [historyState, setHistoryState] = useState({ canUndo: false, canRedo: false });
  const [issues, setIssues] = useState<Issues>({});
  const selectedRef = useRef(selectedPath);
  selectedRef.current = selectedPath;

  const refresh = async () => {
    setTree(await fs().tree());
    const found: Issues = {};
    for (const v of await checkVirtualFiles()) if (v.severity === "error") (found[v.path] ??= []).push(v);
    setIssues(found);
    setHistoryState({ canUndo: fs().history.canUndo, canRedo: fs().history.canRedo });
    if (selectedRef.current) {
      try {
        setContent((await fs().read(selectedRef.current)).content);
      } catch {
        setContent("");
        onSelect(null);
      }
    }
  };

  useEffect(() => {
    void refresh();
    const unRec = uiBridge.subscribe(() => void refresh());
    const unFs = uiBridge.subscribeFs((change) => {
      void refresh();
      if (change.kind === "renamed" && change.to) {
        setRenames((m) => new Map(m).set(change.to!, change.path.split("/").pop()!));
        if (selectedRef.current === change.path) onSelect(change.to);
      }
      if (change.kind === "added") {
        setAddedPaths((s) => new Set(s).add(change.path));
        window.setTimeout(() => setAddedPaths((s) => { const n = new Set(s); n.delete(change.path); return n; }), 2500);
      }
      if (change.kind === "edited") setUpdated((s) => new Set(s).add(change.path));
    });
    return () => { unRec(); unFs(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedPath) { setContent(""); return; }
    fs().read(selectedPath).then((f) => setContent(f.content)).catch(() => setContent(""));
  }, [selectedPath]);

  const lines = useMemo(() => content.split("\n"), [content]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1 border-b border-line px-2 py-1.5">
        <button type="button" aria-label="Undo" disabled={!historyState.canUndo}
          onClick={async () => { await fs().undo(); uiBridge.notifyFs({ kind: "edited", path: "" }); }}
          className="flex size-7 items-center justify-center rounded-chip text-ink-3 transition-colors hover:bg-hover hover:text-ink disabled:opacity-35">
          <Undo2 className="size-3.5" />
        </button>
        <button type="button" aria-label="Redo" disabled={!historyState.canRedo}
          onClick={async () => { await fs().redo(); uiBridge.notifyFs({ kind: "edited", path: "" }); }}
          className="flex size-7 items-center justify-center rounded-chip text-ink-3 transition-colors hover:bg-hover hover:text-ink disabled:opacity-35">
          <Redo2 className="size-3.5" />
        </button>
        <span className="mx-1 h-4 w-px bg-line" />
        <button type="button" aria-label="Copy file" disabled={!selectedPath}
          onClick={() => void navigator.clipboard.writeText(content)}
          className="flex size-7 items-center justify-center rounded-chip text-ink-3 transition-colors hover:bg-hover hover:text-ink disabled:opacity-35">
          <Copy className="size-3.5" />
        </button>
        <button type="button" aria-label="Download .zip" onClick={() => void downloadProjectZip()}
          className="flex size-7 items-center justify-center rounded-chip text-ink-3 transition-colors hover:bg-hover hover:text-ink">
          <Download className="size-3.5" />
        </button>
        <button type="button" aria-label="Reset project"
          onClick={async () => {
            const fresh = new (fs().constructor as new () => MemoryFileSystem)();
            const snap = await fs().snapshot("before reset");
            void snap;
            for (const f of await fs().list()) await fs().delete(f.path);
            for (const f of await fresh.list()) await fs().write(f.path, f.content);
            fs().history.clear();
            uiBridge.notifyFs({ kind: "edited", path: "" });
          }}
          className="ml-auto flex size-7 items-center justify-center rounded-chip text-ink-3 transition-colors hover:bg-hover hover:text-red">
          <RotateCcw className="size-3.5" />
        </button>
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="w-[45%] shrink-0 overflow-y-auto border-r border-line p-1.5">
          <LayoutGroup>
            <AnimatePresence initial={false}>
              {tree.map((node) => (
                <motion.div
                  key={node.path}
                  layout
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6, filter: "blur(4px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, backgroundColor: "rgba(220,60,60,0.08)" }}
                  transition={{ duration: 0.3, ease: EASE_OUT }}
                >
                  <TreeRow node={node} depth={0} selected={selectedPath} onSelect={onSelect} renames={renames} updated={updated} issues={issues} />
                </motion.div>
              ))}
            </AnimatePresence>
          </LayoutGroup>
        </div>
        <div className="min-w-0 flex-1 overflow-auto">
          {selectedPath && addedPaths.has(selectedPath) && (
            <motion.span className="m-2 inline-block size-1.5 rounded-full bg-green" initial={{ scale: 0 }} animate={{ scale: 1 }} />
          )}
          <AnimatePresence initial={false}>
            {selectedPath && (issues[selectedPath]?.length ?? 0) > 0 && (
              <motion.ul
                key={selectedPath}
                aria-label="Design violations"
                className="m-2 flex flex-col gap-1 rounded-chip bg-inset p-2 shadow-st-hairline"
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8, filter: "blur(8px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, transition: { duration: motionTokens.duration.exit } }}
                transition={{ duration: motionTokens.duration.base, ease: motionTokens.ease.outExpo }}
              >
                {issues[selectedPath].map((v, i) => (
                  <li key={i} className="text-micro text-ink-2">
                    <span className="font-mono text-red">{v.rule}</span> line {v.line}: <span className="font-mono text-ink">{v.found}</span>
                    <span className="block text-ink-3">{v.suggestion}</span>
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
          {selectedPath ? (
            <pre className="p-2 font-mono text-micro leading-relaxed text-ink-2">
              {lines.map((line, i) => (
                <div key={i} className="flex">
                  <span className="w-8 shrink-0 select-none pr-2 text-right text-ink-3">{i + 1}</span>
                  <span className="whitespace-pre-wrap">{line || " "}</span>
                </div>
              ))}
            </pre>
          ) : (
            <p className="p-4 text-ui-sm text-ink-3">Select a file to view it.</p>
          )}
        </div>
      </div>
    </div>
  );
}
