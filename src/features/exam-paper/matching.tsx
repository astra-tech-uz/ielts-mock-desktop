import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer, NodeViewWrapper } from "@tiptap/react";
import { ChoiceSelect } from "@/shared/ui";
import { typedNodeView } from "./node-view-types";
import { isHeadingsTask, romanNumeral } from "./matching-labels";

interface PoolItem {
  id: string;
  text: string;
}

interface MatchingAttrs {
  id: string | null;
  pool: PoolItem[];
  items: Array<PoolItem & { correctPoolId: string | null }>;
  /** Optional display offset for the first item (e.g. 14 → 14, 15, …).
   * Cosmetic only — extraction numbering remains automatic. */
  startNumber: number | null;
}

/**
 * Covers matching headings / features / information / sentence endings —
 * one mechanic: shared option pool on the left, items to match on the right.
 */
export const Matching = Node.create({
  name: "matching",
  group: "block",
  atom: true,

  addAttributes() {
    return {
      id: { default: null },
      pool: { default: [] },
      items: { default: [] },
      startNumber: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="matching"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({ "data-type": "matching" }, HTMLAttributes),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(typedNodeView<MatchingAttrs>(MatchingView));
  },
});

function MatchingView({ node }: { node: { attrs: MatchingAttrs } }) {
  const attrs = node.attrs;
  const firstNumber = Number(attrs.startNumber ?? 1);
  /** Exam letters go by position, never by pool id: ids may be stray text. */
  const letter = (i: number) => String.fromCharCode(65 + i);
  /** Candidate-facing label: roman numerals for a list of headings. */
  const headings = isHeadingsTask(attrs.items);
  const optionMark = (i: number) => (headings ? romanNumeral(i + 1) : letter(i));

  /**
   * The option bank, normalised to `{ id, text }[]`.
   *
   * Seed content stores `pool` as a bare STRING — the literal "A. … \n B. …"
   * text block that appeared above the items — because the content builder
   * writes the real array. The two dialects have never met, and the first
   * reading-section matching question rendered by a candidate crashed the
   * whole exam view with `attrs.pool.map is not a function`.
   *
   * Rather than force every stored paper to be rewritten, accept both: an
   * array is used as-is, and a string is parsed into `{id, text}` lines. The
   * builder's own output is unaffected, and old seed content stops being a
   * landmine.
   */
  const pool: Array<{ id: string; text: string }> = (() => {
    if (Array.isArray(attrs.pool)) return attrs.pool;
    let unlabelled = 0;
    return String(attrs.pool ?? "")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const m = /^([A-Z])[.)]\s*(.*)$/.exec(line);
        return m
          ? { id: m[1], text: m[2] }
          : { id: String.fromCharCode(65 + unlabelled++), text: line };
      });
  })();

  // correctPoolId has already been stripped server-side.
  // Pool ids ("pool-a") are internal keys — candidates see exam LETTERS,
  // derived by position exactly like the grading view letters them.
  return (
    <NodeViewWrapper
      className="my-4 space-y-3 p-0"
      data-question-id={attrs.id ?? ""}
    >
      <div className="grid grid-cols-2 gap-2">
        {pool.map((p, i) => (
          <div key={p.id} className="text-sm">
            <strong className="font-semibold">{optionMark(i)} —</strong>{" "}
            {p.text}
          </div>
        ))}
      </div>
      {attrs.items.map((it, i) => (
        <div key={it.id} className="flex items-center gap-2 text-sm">
          {/* Exam-style question number: bold navy, like the paper format. */}
          <span className="w-8 shrink-0 text-sm font-semibold">
            {firstNumber + i}.
          </span>
          <span className="flex-1">{it.text}</span>
          <ChoiceSelect
            questionId={it.id}
            ariaLabel={`Question ${firstNumber + i} answer`}
            placeholder={headings ? "Choose a heading" : "Choose an option"}
            options={pool.map((p, pi) => ({
              value: p.id,
              mark: optionMark(pi),
              text: p.text,
            }))}
          />
        </div>
      ))}
    </NodeViewWrapper>
  );
}
