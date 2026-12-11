import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer, NodeViewWrapper } from "@tiptap/react";
import { typedNodeView } from "./node-view-types";
import { OPTION_HIT_PADDING } from "./question-labels";

const VARIANT_LABELS = {
  TFNG: ["TRUE", "FALSE", "NOT GIVEN"],
  YNNG: ["YES", "NO", "NOT GIVEN"],
} as const;

type Variant = keyof typeof VARIANT_LABELS;

interface TfngAttrs {
  id: string | null;
  statement: string;
  correctAnswer: string | null;
  variant: Variant;
  questionNumber?: number | null;
}

/** One node for both True/False/Not Given and Yes/No/Not Given. */
export const TrueFalseNotGiven = Node.create({
  name: "trueFalseNotGiven",
  group: "block",
  atom: true,

  addAttributes() {
    return {
      id: { default: null },
      statement: { default: "" },
      correctAnswer: { default: null },
      variant: { default: "TFNG" },
      questionNumber: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="tfng"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ "data-type": "tfng" }, HTMLAttributes)];
  },

  addNodeView() {
    return ReactNodeViewRenderer(typedNodeView<TfngAttrs>(TfngView));
  },
});

function TfngView({ node }: { node: { attrs: TfngAttrs } }) {
  const attrs = node.attrs;
  const labels = VARIANT_LABELS[attrs.variant];

  return (
    <NodeViewWrapper
      // No card border — real-paper convention: plain blocks in the section.
      className="my-4 space-y-2 p-0"
      data-question-id={attrs.id ?? ""}
      // Names the option group so a screen reader announces the statement
      // alongside each option, rather than a bare "TRUE" / "FALSE".
      role="group"
    >
      <p className="text-sm leading-relaxed">
        <span className="font-semibold">
          {attrs.questionNumber ? `${attrs.questionNumber}. ` : ""}
        </span>
        {attrs.statement}
      </p>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {labels.map((l) => (
          <label
            key={l}
            className={`cursor-pointer items-center gap-1.5 rounded-lg text-sm font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-current/40 ${OPTION_HIT_PADDING}`}
          >
            <input
              type="radio"
              name={attrs.id ?? undefined}
              value={l}
              data-answer-type="true_false_not_given"
              className="size-4 accent-current"
            />{" "}
            {l}
          </label>
        ))}
      </div>
    </NodeViewWrapper>
  );
}
