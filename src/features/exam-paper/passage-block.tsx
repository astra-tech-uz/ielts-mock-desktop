import { Node, mergeAttributes } from "@tiptap/core";
import {
  ReactNodeViewRenderer,
  NodeViewContent,
} from "@tiptap/react";
import { typedNodeView } from "./node-view-types";

interface PassageBlockAttrs {
  /** Short heading shown above the prose, e.g. "Passage 1". */
  label: string;
  /** One-line note about what the passage is, e.g. "Read the passage below." */
  hint: string;
}

/**
 * A titled block of reading prose.
 *
 * IELTS reading sections put the passage and the questions side by side, but
 * our content model stores a section as one flat document. Without a
 * delimiter there is no way to tell "the text you read" from "the boxes you
 * fill in" — which is why note-completion sections work (the notes *are* the
 * passage) while TFNG/heading-matching sections have nothing to refer to.
 *
 * Wrapping the prose in one node makes the split explicit, so the practice
 * workspace can render passage on the left and tasks on the right. It is a
 * plain container otherwise: no `data-question-id`, so the extraction service
 * walks straight past it and it never becomes a gradable question.
 */
export const PassageBlock = Node.create({
  name: "passageBlock",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return {
      label: { default: "" },
      hint: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="passage-block"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({ "data-type": "passage-block" }, HTMLAttributes),
      0,
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(
      typedNodeView<PassageBlockAttrs>(PassageBlockView),
    );
  },
});

function PassageBlockView({
  node,
}: {
  node: { attrs: PassageBlockAttrs };
}) {
  const { label, hint } = node.attrs;

  return (
    <section
      className="my-4 rounded-xl border border-line-strong bg-surface px-5 py-4"
      aria-label={label || "Reading passage"}
    >
      {label ? (
        <h3 className="mb-1 text-base font-bold leading-tight tracking-tight text-navy">
          {label}
        </h3>
      ) : null}
      {hint ? <p className="mb-3 text-xs text-muted">{hint}</p> : null}
      <NodeViewContent className="passage-prose" />
    </section>
  );
}
