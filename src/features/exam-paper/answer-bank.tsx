import { Node, mergeAttributes } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer } from "@tiptap/react";
import { typedNodeView } from "./node-view-types";

interface AnswerBankAttrs {
  items: string[];
}

/** Printed letter of the i-th option: A, B, C… */
export const bankLetter = (i: number) => String.fromCharCode(65 + (i % 26));

/**
 * The box of options under a task ("Complete the summary using the list of
 * words, A–I, below"), as candidates see it.
 *
 * Authors never insert this node: it is made from an Instruction block's
 * answer bank when the block is unwrapped for candidates (server redaction,
 * and `stripStaffOnlyNodes` for the staff preview). It only renders.
 */
export const AnswerBank = Node.create({
  name: "answerBank",
  group: "block",
  atom: true,
  selectable: false,

  addAttributes() {
    return { items: { default: [] } };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="answer-bank"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ "data-type": "answer-bank" }, HTMLAttributes)];
  },

  addNodeView() {
    return ReactNodeViewRenderer(typedNodeView<AnswerBankAttrs>(AnswerBankView));
  },
});

function AnswerBankView({ node }: { node: { attrs: AnswerBankAttrs } }) {
  const items = Array.isArray(node.attrs.items) ? node.attrs.items : [];
  return (
    <NodeViewWrapper
      contentEditable={false}
      className="my-3 inline-block min-w-[min(100%,18rem)] rounded-lg border border-current/25 px-4 py-3"
    >
      <ul aria-label="List of options" className="m-0 grid list-none gap-x-8 gap-y-1 p-0 text-sm sm:grid-cols-2">
        {items.map((text, i) => (
          <li key={i} className="flex gap-3">
            <span className="w-4 shrink-0 font-bold">{bankLetter(i)}</span>
            <span>{text}</span>
          </li>
        ))}
      </ul>
    </NodeViewWrapper>
  );
}
