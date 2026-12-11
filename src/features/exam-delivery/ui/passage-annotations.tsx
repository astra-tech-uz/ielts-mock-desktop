import { useCallback, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { createPortal } from "react-dom";

/**
 * Highlight and note-taking on a reading passage, as in computer-delivered
 * IELTS: select text, then Highlight or Add note; click a highlight to edit
 * its note or remove it.
 *
 * Painted with the CSS Custom Highlight API, never with inserted `<mark>`
 * elements. The passage is a ProseMirror document, and ProseMirror owns its
 * DOM: a foreign element is removed on the next reconciliation (see the
 * question-marker note in candidate-renderer). A registered `Highlight` paints
 * ranges without touching the DOM at all, so there is nothing to fight over.
 *
 * Annotations are stored as character offsets into the passage text, per
 * sitting and section, so they survive a part switch and a reload. Browsers
 * without the API simply get no tools — the passage is unaffected.
 */

interface Annotation {
  id: string;
  start: number;
  end: number;
  note: string;
}

type Toolbar =
  | { kind: "selection"; x: number; y: number; start: number; end: number }
  | { kind: "annotation"; x: number; y: number; id: string; editing: boolean };

const HIGHLIGHT = "exam-highlight";
const NOTED = "exam-note";

const highlightsSupported =
  typeof CSS !== "undefined" &&
  "highlights" in CSS &&
  typeof (globalThis as { Highlight?: unknown }).Highlight === "function";

function read(key: string): Annotation[] {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as Annotation[]) : [];
  } catch {
    return [];
  }
}

function write(key: string, value: Annotation[]) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* not persisted — annotations still work for this page */
  }
}

/** Character offset of a DOM position within `root`'s text. */
function offsetOf(root: Node, node: Node, offset: number): number {
  const range = document.createRange();
  range.setStart(root, 0);
  range.setEnd(node, offset);
  return range.toString().length;
}

/** The DOM range covering character offsets [start, end) of `root`. */
function rangeAt(root: Node, start: number, end: number): Range | null {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let seen = 0;
  let startSet = false;
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const len = n.textContent?.length ?? 0;
    if (!startSet && start <= seen + len) {
      range.setStart(n, start - seen);
      startSet = true;
    }
    if (startSet && end <= seen + len) {
      range.setEnd(n, end - seen);
      return range;
    }
    seen += len;
  }
  return null;
}

export function PassageAnnotations({
  containerRef,
  storageKey,
}: {
  containerRef: RefObject<HTMLElement | null>;
  storageKey: string;
}) {
  const [annotations, setAnnotations] = useState<Annotation[]>(() =>
    read(storageKey),
  );
  const [toolbar, setToolbar] = useState<Toolbar | null>(null);
  // The parent keys this component by storageKey, so a section switch
  // remounts it and the initial read above is always for the right key.
  const toolbarRef = useRef<HTMLDivElement>(null);

  const update = useCallback(
    (next: Annotation[]) => {
      setAnnotations(next);
      write(storageKey, next);
    },
    [storageKey],
  );

  /* Paint. Re-runs whenever the passage DOM changes, because TipTap mounts
     the document after this component and offsets need real text nodes. */
  useEffect(() => {
    const root = containerRef.current;
    if (!highlightsSupported || !root) return;
    const paint = () => {
      const plain = new Highlight();
      const noted = new Highlight();
      for (const a of annotations) {
        const range = rangeAt(root, a.start, a.end);
        if (range) (a.note.trim() ? noted : plain).add(range);
      }
      CSS.highlights.set(HIGHLIGHT, plain);
      CSS.highlights.set(NOTED, noted);
    };
    paint();
    let frame = 0;
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(paint);
    });
    observer.observe(root, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      CSS.highlights.delete(HIGHLIGHT);
      CSS.highlights.delete(NOTED);
    };
  }, [annotations, containerRef]);

  /* Open the toolbar after a selection, or on a click inside a highlight. */
  useEffect(() => {
    const root = containerRef.current;
    if (!highlightsSupported || !root) return;
    const onPointerUp = () => {
      // Let the browser settle the selection first.
      requestAnimationFrame(() => {
        const selection = window.getSelection();
        if (!selection || selection.rangeCount === 0) return;
        const range = selection.getRangeAt(0);
        if (!root.contains(range.commonAncestorContainer)) return;
        const rect = range.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top;
        if (!range.collapsed) {
          const start = offsetOf(root, range.startContainer, range.startOffset);
          const end = offsetOf(root, range.endContainer, range.endOffset);
          if (end > start) {
            setToolbar({ kind: "selection", x, y, start, end });
          }
          return;
        }
        const at = offsetOf(root, range.startContainer, range.startOffset);
        const hit = annotations.find((a) => at >= a.start && at <= a.end);
        setToolbar(
          hit
            ? { kind: "annotation", x, y, id: hit.id, editing: false }
            : null,
        );
      });
    };
    root.addEventListener("mouseup", onPointerUp);
    root.addEventListener("keyup", onPointerUp);
    return () => {
      root.removeEventListener("mouseup", onPointerUp);
      root.removeEventListener("keyup", onPointerUp);
    };
  }, [annotations, containerRef]);

  /* Close on scroll (the toolbar is fixed to where the text WAS), on Escape,
     and on a press outside both the toolbar and the passage. */
  useEffect(() => {
    if (!toolbar) return;
    const close = () => setToolbar(null);
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (toolbarRef.current?.contains(target)) return;
      if (containerRef.current?.contains(target)) return;
      close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("scroll", close, true);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [toolbar, containerRef]);

  if (!highlightsSupported || !toolbar) return null;

  /** Add [start, end), merging with any annotation it overlaps. */
  const addAnnotation = (start: number, end: number, note = "") => {
    const overlapping = annotations.filter(
      (a) => a.start < end && a.end > start,
    );
    const merged: Annotation = {
      id: crypto.randomUUID(),
      start: Math.min(start, ...overlapping.map((a) => a.start)),
      end: Math.max(end, ...overlapping.map((a) => a.end)),
      note: [...overlapping.map((a) => a.note), note]
        .filter((n) => n.trim())
        .join("\n"),
    };
    update([...annotations.filter((a) => !overlapping.includes(a)), merged]);
    window.getSelection()?.removeAllRanges();
    return merged;
  };

  const active =
    toolbar.kind === "annotation"
      ? annotations.find((a) => a.id === toolbar.id)
      : undefined;

  const button =
    "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white hover:bg-white/10";

  // Portalled to <body>: the passage sits inside an animated (transformed)
  // container, and a transformed ancestor turns `position: fixed` into
  // "fixed to that ancestor", which put the toolbar ~200px off the selection.
  return createPortal(
    <div
      ref={toolbarRef}
      role="toolbar"
      aria-label="Passage tools"
      style={{
        position: "fixed",
        left: Math.max(12, Math.min(toolbar.x, window.innerWidth - 12)),
        top: Math.max(12, toolbar.y - 10),
        transform: "translate(-50%, -100%)",
      }}
      className="modal-panel z-50 rounded-xl bg-navy p-1 text-white shadow-[0_12px_32px_-12px_rgba(11,22,48,0.6)]"
    >
      {toolbar.kind === "selection" ? (
        <div className="flex items-center">
          <button
            type="button"
            className={button}
            onClick={() => {
              addAnnotation(toolbar.start, toolbar.end);
              setToolbar(null);
            }}
          >
            <span
              aria-hidden
              className="size-2.5 rounded-sm bg-yellow-300"
            />
            Highlight
          </button>
          <button
            type="button"
            className={button}
            onClick={() => {
              const created = addAnnotation(toolbar.start, toolbar.end);
              setToolbar({
                kind: "annotation",
                x: toolbar.x,
                y: toolbar.y,
                id: created.id,
                editing: true,
              });
            }}
          >
            Add note
          </button>
        </div>
      ) : active ? (
        toolbar.editing ? (
          <NoteEditor
            initial={active.note}
            onSave={(note) => {
              update(
                annotations.map((a) => (a.id === active.id ? { ...a, note } : a)),
              );
              setToolbar(null);
            }}
            onCancel={() => setToolbar(null)}
          />
        ) : (
          <div className="max-w-72">
            {active.note.trim() ? (
              <p className="px-3 pt-2 pb-1 text-xs leading-relaxed whitespace-pre-wrap text-white/90">
                {active.note}
              </p>
            ) : null}
            <div className="flex items-center">
              <button
                type="button"
                className={button}
                onClick={() => setToolbar({ ...toolbar, editing: true })}
              >
                {active.note.trim() ? "Edit note" : "Add note"}
              </button>
              <button
                type="button"
                className={button}
                onClick={() => {
                  update(annotations.filter((a) => a.id !== active.id));
                  setToolbar(null);
                }}
              >
                Remove highlight
              </button>
            </div>
          </div>
        )
      ) : null}
    </div>,
    document.body,
  );
}

/** One quiet line telling the candidate the tools exist. */
export function PassageToolsHint() {
  if (!highlightsSupported) return null;
  return (
    <p className="mb-4 text-xs text-current/55">
      Select text to highlight it or add a note.
    </p>
  );
}

function NoteEditor({
  initial,
  onSave,
  onCancel,
}: {
  initial: string;
  onSave: (note: string) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <form
      className="w-72 space-y-2 p-2"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(value);
      }}
    >
      <label className="sr-only" htmlFor="passage-note">
        Note
      </label>
      <textarea
        id="passage-note"
        autoFocus
        rows={3}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            onSave(value);
          }
        }}
        placeholder="Write a note…"
        className="w-full resize-none rounded-lg bg-white px-2.5 py-2 text-sm text-navy placeholder:text-navy/40 focus:outline-none"
      />
      <div className="flex justify-end gap-1">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-8 cursor-pointer rounded-lg px-3 text-xs font-semibold text-white/80 hover:bg-white/10"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="min-h-8 cursor-pointer rounded-lg bg-white px-3 text-xs font-semibold text-navy hover:bg-white/90"
        >
          Save note
        </button>
      </div>
    </form>
  );
}
