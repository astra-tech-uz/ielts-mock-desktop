import { useCallback, useEffect, useRef } from "react";
import { CandidateRenderer } from "./candidate-renderer";
import { PassageAnnotations, PassageToolsHint } from "./passage-annotations";
import type { StagePart } from "../model/types";

export interface SplitPaperProps {
  part: StagePart;
  textSize: "standard" | "large" | "xlarge";
  answers: Record<string, Record<string, unknown>>;
  onAnswer: (
    nodeId: string,
    questionId: string,
    response: Record<string, unknown>,
  ) => void;
  disabled?: boolean;
  passage: Record<string, unknown>;
  passageTitle: string;
  tasks: Record<string, unknown>;
  /**
   * localStorage namespace. Practice and exam remember their split
   * independently, so widening the passage while practising does not
   * silently resize the hall interface.
   */
  storageKey: string;
  /**
   * Whose highlights and notes these are (the registration id). Without it
   * the passage tools are off.
   */
  annotationScope?: string;
}

const MIN_RATIO = 0.3;
const MAX_RATIO = 0.7;
// The passage is the harder read and the one a candidate spends minutes on;
// the task sheet is a form. It was 0.45, which split a straight column into
// 486px of prose and 674px of notes — the prose sat 310px short of its ~68ch
// comfort ceiling while the notes, which wrap far less, had room to spare.
// 0.5 puts the passage at the ceiling and still leaves the notes above the
// ~500px below which their completion lines start breaking mid-sentence.
// Already-saved ratios are left alone; this only moves the default.
const DEFAULT_RATIO = 0.5;

/**
 * Two-pane reading layout with a draggable divider, matching the CD-IELTS
 * reference: passage on the left, questions on the right, both scrollable
 * independently.
 *
 * Each pane scrolls on its own, which is what makes the layout work at all.
 * When both panes scrolled together — or when the whole thing stacked into one
 * column — reading question 14 meant losing sight of the paragraph it came
 * from, and that is the single thing this layout exists to prevent.
 *
 * The split is stored per `storageKey` + section id, so a candidate who
 * widens the passage while working on Section 1 finds the same view on
 * Section 2.
 *
 * The ratio is applied to the grid's `grid-template-columns` through a ref
 * rather than React state: a pointer drag fires continuously, and routing
 * each move through state would re-render both TipTap documents (up to 40
 * questions) dozens of times a second. Only the value committed on pointer
 * release is written to localStorage.
 */
export function SplitPaper({
  part,
  textSize,
  answers,
  onAnswer,
  disabled = false,
  passage,
  passageTitle,
  tasks,
  storageKey,
  annotationScope,
}: SplitPaperProps) {
  const gridRef = useRef<HTMLDivElement>(null);
  const passageRef = useRef<HTMLElement>(null);
  const ratioRef = useRef(readRatio(storageKey, part.sectionId));

  // Re-read the ratio when the section changes: each section remembers its own.
  useEffect(() => {
    ratioRef.current = readRatio(storageKey, part.sectionId);
    applyRatio(gridRef.current, ratioRef.current);
  }, [storageKey, part.sectionId]);

  const commit = useCallback(
    (ratio: number) => {
      const clamped = Math.min(MAX_RATIO, Math.max(MIN_RATIO, ratio));
      ratioRef.current = clamped;
      applyRatio(gridRef.current, clamped);
      writeRatio(storageKey, part.sectionId, clamped);
    },
    [storageKey, part.sectionId],
  );

  const startDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const grid = gridRef.current;
    if (!grid) return;

    const onMove = (moveEvent: PointerEvent) => {
      const rect = grid.getBoundingClientRect();
      /* The divider runs vertically, so the passage is sized by WIDTH. */
      const raw = (moveEvent.clientX - rect.left) / rect.width;
      const clamped = Math.min(MAX_RATIO, Math.max(MIN_RATIO, raw));
      ratioRef.current = clamped;
      applyRatio(grid, clamped);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      document.body.classList.remove("select-none");
      writeRatio(storageKey, part.sectionId, ratioRef.current);
    };

    document.body.classList.add("select-none");
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  return (
    <div
      ref={gridRef}
      /* Neither pane is a scroller. Both were `h-full min-h-0
         overflow-y-auto` inside a height-bounded grid, which produced two
         independent scrollbars — and two independent scroll positions, so the
         passage a question refers to was routinely somewhere the candidate
         could not see while answering it.

         `main` is the single scroller for the whole exam. The grid therefore
         sizes to its content: no `h-full`, no `min-h-0`, no `flex-1`, no
         `items-stretch`. The panes grow to the taller of the two, and `main`
         scrolls once, top to bottom, which is how a paper is actually read. */
      className="grid gap-6 lg:grid-cols-[var(--split-a)_0.5rem_var(--split-b)] lg:gap-4"
    >
      {/* `min-w-0` is the only layout class either pane needs now. It stops the
          grid track from being widened by unbreakable content, which is what
          would otherwise force a horizontal scrollbar on `main`.

          Neither pane is boxed: the resizable divider is what separates
          passage from questions. */}
      <section
        ref={passageRef}
        className="min-w-0 px-1 py-2 sm:px-2 lg:pr-6"
        aria-label="Reading passage"
      >
        {annotationScope ? (
          <>
            <PassageToolsHint />
            <PassageAnnotations
              key={part.sectionId}
              containerRef={passageRef}
              storageKey={`mockito-passage-notes:${annotationScope}:${part.sectionId}`}
            />
          </>
        ) : null}
        {/* Only draw a heading when the passage does not already open with
            one. The seed puts the title INSIDE the passage as its first bold
            paragraph — that is how a real paper is typeset — and the
            `passageTitle` from the `passage_block` label is the same string,
            so rendering both printed "The Future of Urban Transport" twice,
            once as a UI heading and again in caps as the passage's own title.

            Compare case-insensitively and ignore punctuation, because the two
            are not always letter-identical ("Local Notices" vs "LOCAL
            NOTICES"), and fall back to the heading when the passage opens
            with prose instead. */}
        {passageTitle && !opensWithTitle(passage, passageTitle) ? (
          <h2 className="mb-5 font-serif text-2xl font-semibold leading-snug tracking-tight">
            {passageTitle}
          </h2>
        ) : null}
        <fieldset disabled={disabled} className="min-w-0 disabled:opacity-70">
          <legend className="sr-only">Passage text</legend>
          <CandidateRenderer
            section={part}
            content={passage}
            variant="prose"
            textSize={textSize}
            answers={answers}
            onAnswer={onAnswer}
          />
        </fieldset>
      </section>

      {/* Decorative for pointer users, but a real keyboard control: arrow keys
          nudge the split so the layout is reachable without a mouse. The
          divider runs vertically between the two columns, which is what
          `aria-orientation="vertical"` promises, so left/right move it. */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize passage and questions"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") commit(ratioRef.current - 0.05);
          if (event.key === "ArrowRight") commit(ratioRef.current + 0.05);
        }}
        onPointerDown={startDrag}
        className="group hidden w-2 shrink-0 cursor-col-resize justify-self-center rounded-full transition-colors hover:bg-current/[0.06] focus-visible:bg-current/[0.06] lg:mx-1 lg:flex lg:justify-center"
      >
        {/* A hairline, not a bar: the divider should be found when wanted and
            otherwise disappear. The 8px hit area around it stays generous. */}
        <span
          aria-hidden
          className="h-full w-px bg-current/10 transition-colors group-hover:bg-current/30 group-focus-visible:bg-current/30"
        />
      </div>

      <section
        // No card: the divider already separates the columns, and a box
        // around the questions only added a second frame and lost width.
        className="min-w-0 px-1 py-2 sm:px-2 lg:pl-6"
        aria-label="Questions"
      >
        <fieldset disabled={disabled} className="min-w-0 disabled:opacity-70">
          <legend className="sr-only">Questions for this section</legend>
          <CandidateRenderer
            section={part}
            content={tasks}
            textSize={textSize}
            answers={answers}
            onAnswer={onAnswer}
          />
        </fieldset>
      </section>
    </div>
  );
}

function ratioKey(storageKey: string, sectionId: string): string {
  return `${storageKey}:${sectionId}`;
}

/** Reduce to letters and digits only, so case and punctuation cannot matter. */
function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * Does the passage open with its own title paragraph?
 *
 * A real IELTS passage leads with the title in caps as its first line, and the
 * seed reproduces that inside the `passage_block`. The `passageTitle` handed
 * down from the block's `label` is the same string, so drawing it as a heading
 * as well printed the title twice on the page. Checking is deliberately
 * content-based rather than a flag on the content model: staff-authored
 * passages come from the content builder, where the title may or may not be
 * the first paragraph, and the DOM is the only place that difference is
 * actually visible.
 *
 * Returns false when the passage starts with prose, so the heading still
 * appears for a passage that has no title of its own.
 */
function opensWithTitle(
  passage: Record<string, unknown>,
  title: string,
): boolean {
  const content = passage?.content;
  if (!Array.isArray(content)) return false;

  const target = normalize(title);
  if (!target) return false;

  // The opening block may be a bare paragraph or a wrapper (a table, a
  // callout) containing one, so descend until the first text is found.
  for (const node of content.slice(0, 3) as Record<string, unknown>[]) {
    const text = firstText(node);
    if (!text) continue;
    return normalize(text) === target;
  }
  return false;
}

/** Concatenated text of a node's first paragraph, or "" if it has none. */
function firstText(node: Record<string, unknown>): string {
  if (typeof node?.type !== "string") return "";
  const content = node.content;
  if (!Array.isArray(content)) return "";

  for (const child of content as Record<string, unknown>[]) {
    if (child?.type === "text" && typeof child.text === "string") {
      return child.text.trim();
    }
    if (child?.type === "paragraph") {
      const inner = firstText(child);
      if (inner) return inner;
    }
  }
  return "";
}

function readRatio(storageKey: string, sectionId: string): number {
  try {
    const raw = window.localStorage.getItem(ratioKey(storageKey, sectionId));
    if (raw === null) return DEFAULT_RATIO;
    const parsed = Number(raw);
    return Number.isFinite(parsed)
      ? Math.min(MAX_RATIO, Math.max(MIN_RATIO, parsed))
      : DEFAULT_RATIO;
  } catch {
    return DEFAULT_RATIO;
  }
}

function writeRatio(storageKey: string, sectionId: string, ratio: number) {
  try {
    window.localStorage.setItem(ratioKey(storageKey, sectionId), String(ratio));
  } catch {
    /* storage disabled — the split simply resets on reload */
  }
}

/** Write the two grid tracks as a fractional split. */
function applyRatio(grid: HTMLDivElement | null, ratio: number) {
  if (!grid) return;
  grid.style.setProperty("--split-a", `${ratio}fr`);
  grid.style.setProperty("--split-b", `${1 - ratio}fr`);
}
