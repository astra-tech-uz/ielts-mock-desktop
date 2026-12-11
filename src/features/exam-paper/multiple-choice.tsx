import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer, NodeViewWrapper } from "@tiptap/react";
import { typedNodeView } from "./node-view-types";
import { STACKED_OPTION_HIT_PADDING } from "./question-labels";

interface Option {
  id: string;
  text: string;
}

interface McqAttrs {
  id: string | null;
  stem: string;
  options: Option[];
  correctOptionIds: string[];
  selectCount: number;
  questionNumber?: number | null;
}

/**
 * Candidate-facing option label: A, B, … Z (IELTS convention); falls back
 * to numbers for decks larger than 26 options.
 */
function optionLabel(index: number): string {
  return index < 26 ? String.fromCharCode(65 + index) : String(index + 1);
}

/**
 * Self-contained MCQ card: stem and options live in attrs (not nested
 * editable content) so grading never walks arbitrary rich text.
 */
export const MultipleChoice = Node.create({
  name: "multipleChoice",
  group: "block",
  atom: true,

  addAttributes() {
    return {
      id: { default: null },
      questionNumber: { default: null },
      stem: { default: "" },
      options: { default: [] },
      correctOptionIds: { default: [] },
      selectCount: { default: 1 },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="multiple-choice"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({ "data-type": "multiple-choice" }, HTMLAttributes),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(typedNodeView<McqAttrs>(MultipleChoiceView));
  },
});

function MultipleChoiceView({ node }: { node: { attrs: McqAttrs } }) {
  const attrs = node.attrs;
  const isMulti = attrs.selectCount > 1;

  // correctOptionIds has already been stripped server-side.
  return (
    <NodeViewWrapper
      // No card border: a real IELTS paper prints questions as plain
      // blocks inside the section — boxes read as chrome, not exam.
      className="my-4 space-y-2 p-0"
      data-question-id={attrs.id ?? ""}
    >
      <p className="text-sm leading-relaxed">
        <span className="font-semibold">
          {attrs.questionNumber ? `${attrs.questionNumber}. ` : ""}
        </span>
        {attrs.stem}
      </p>
      {attrs.options.map((o, i) => (
        <label
          key={o.id}
          className={`cursor-pointer items-center gap-2 rounded-lg text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-current/40 ${STACKED_OPTION_HIT_PADDING}`}
        >
          <input
            type={isMulti ? "checkbox" : "radio"}
            name={attrs.id ?? undefined}
            value={o.id}
            data-answer-type="multiple_choice"
            // The exam's own text colour, so the dot shows in every contrast.
            className="size-4 accent-current"
          />
          {/* IELTS convention: options carry A–F (numeric for large sets). */}
          <span className="font-semibold">{optionLabel(i)}.</span>
          {o.text}
        </label>
      ))}
    </NodeViewWrapper>
  );
}
