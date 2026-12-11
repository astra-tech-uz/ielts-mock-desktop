import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer, NodeViewWrapper } from "@tiptap/react";
import { typedNodeView } from "./node-view-types";

interface GapAttrs {
  id: string | null;
  correctAnswers: string[];
  caseSensitive: boolean;
  points: number;
  maxWords: number | null;
}

/**
 * Shared factory for "gap" style inline nodes: Blank (cloze completion,
 * word limit inherited from the nearest InstructionBlock) and ShortAnswer
 * (free-standing, carries its own word limit).
 */
export function createGapExtension({
  name,
  defaultMaxWords = null,
}: {
  name: string;
  defaultMaxWords?: number | null;
}) {
  return Node.create({
    name,
    group: "inline",
    inline: true,
    atom: true,
    selectable: true,

    addAttributes() {
      return {
        id: { default: null },
        correctAnswers: { default: [] },
        caseSensitive: { default: false },
        points: { default: 1 },
        maxWords: { default: defaultMaxWords },
      };
    },

    parseHTML() {
      return [{ tag: `span[data-type="${name}"]` }];
    },

    renderHTML({ HTMLAttributes }) {
      return ["span", mergeAttributes({ "data-type": name }, HTMLAttributes)];
    },

    addNodeView() {
      return ReactNodeViewRenderer(typedNodeView<GapAttrs>(GapNodeView));
    },
  });
}

function GapNodeView({ node }: { node: { attrs: GapAttrs } }) {
  // No aria-label on purpose: the exam page names every answer control with
  // its question number.
  return (
    /* `inline` rather than `inline-block`, and the number is a `::before` on
       this wrapper (see the rule in index.css).

       Together those two decide where a long label wraps. With an
       `inline-block` wrapper, "(9) [field]" is one unbreakable unit, so a
       label like "Volunteer gardeners needed at the" pushes the number AND
       the field to the next line together, leaving an orphaned field under
       a short label. As a plain inline box, the `::before` cannot break away
       from the text before it but the input still can, so the number stays
       glued to the end of the label and only the field wraps. */
    <NodeViewWrapper as="span" className="inline" data-gap-wrap="">
      <input
        type="text"
        className="mx-1 w-32 rounded-t-md rounded-b-none border-0 border-b-2 border-current/25 bg-current/[0.04] px-2 py-0.5 text-sm placeholder:text-current/30 focus:border-current/75 focus:bg-current/[0.07] focus:outline-none focus-visible:outline-none"
        data-question-id={node.attrs.id ?? ""}
        placeholder="..."
      />
    </NodeViewWrapper>
  );
}
