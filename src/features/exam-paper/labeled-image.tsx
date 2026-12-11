import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer, NodeViewWrapper } from "@tiptap/react";
import { typedNodeView } from "./node-view-types";

interface Point {
  id: string;
  x: number;
  y: number;
  correctAnswers: string[];
  /** What the candidate must locate ("Visitor centre"). Optional for older
   * content, which printed a bare number with nothing to find. */
  label?: string;
}

interface LabeledImageAttrs {
  id: string | null;
  imageUrl: string;
  points: Point[];
  /** Question number of the first point (continuous numbering). */
  startNumber?: number;
  /** lettered features: badge text + percent box geometry on the image. */
  labels?: Array<{
    letter: string;
    text: string;
    x?: number;
    y?: number;
    w?: number;
    h?: number;
  }>;
}

/**
 * Map / plan / diagram labelling: the image, then one answer box per point.
 */
export const LabeledImage = Node.create({
  name: "labeledImage",
  group: "block",
  atom: true,

  addAttributes() {
    return {
      id: { default: null },
      imageUrl: { default: "" },
      points: { default: [] },
      // Lettered-figure data from the generator: badge text + percent box
      // geometry per feature, and the first question's number. TipTap drops
      // attributes missing from this whitelist on parse.
      labels: { default: [] },
      startNumber: { default: 1 },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="labeled-image"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ "data-type": "labeled-image" }, HTMLAttributes)];
  },

  addNodeView() {
    return ReactNodeViewRenderer(typedNodeView<LabeledImageAttrs>(LabeledImageView));
  },
});

function LabeledImageView({ node }: { node: { attrs: LabeledImageAttrs } }) {
  const attrs = node.attrs;
  return (
    <NodeViewWrapper className="my-4" contentEditable={false}>
      <div className="relative inline-block max-w-full">
        {attrs.imageUrl && (
          <img
            src={attrs.imageUrl}
            alt="Map or diagram to label."
            className="max-w-full rounded-xl border border-line"
          />
        )}
        {/* The image prints its own letter badges, so nothing is drawn over it. */}
      </div>
      {/* Candidate answer list: the official convention — the figure carries
          letter badges only (nothing to fill on the image), and the answers
          are written AFTER it as a numbered list, one letter each. */}
      {attrs.points.length > 0 && (
        <ol className="my-3 space-y-2" start={attrs.startNumber ?? 1}>
          {attrs.points.map((p, i) => (
            <li
              key={p.id}
              className="flex items-center gap-3"
              data-question-id={p.id}
            >
              <span className="w-6 text-right text-sm font-semibold tabular-nums">
                {(attrs.startNumber ?? 1) + i}.
              </span>
              {p.label ? (
                <span className="min-w-40 text-sm">{p.label}</span>
              ) : null}
              <input
                className="block w-24 rounded-md border-b-2 border-navy/40 bg-surface px-2 py-0.5 text-sm uppercase focus:border-navy focus:outline-none"
                placeholder="…"
                maxLength={2}
                aria-label={`Question ${(attrs.startNumber ?? 1) + i} answer`}
              />
            </li>
          ))}
        </ol>
      )}
    </NodeViewWrapper>
  );
}
