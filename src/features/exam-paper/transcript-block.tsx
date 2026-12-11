import { Node, mergeAttributes } from "@tiptap/core";
import {
  ReactNodeViewRenderer,
  NodeViewContent,
} from "@tiptap/react";
import { typedNodeView } from "./node-view-types";

interface TranscriptBlockAttrs {
  /** Heading for the transcript, e.g. "Part 1 transcript". */
  label: string;
}

/**
 * A listening transcript: speaker turns as bold name + text.
 *
 * Reaching a candidate at all is a redaction decision, not an authoring one.
 * `RedactionService.TRANSCRIPT_NODES` drops this node outright for exam
 * sittings and keeps it for practice sittings, so a real candidate can never
 * scroll to a transcript of the recording they are being tested on.
 *
 * Because the candidate renderer omits staff-only extensions, this node must
 * be present in `candidateExtensions` too — otherwise TipTap v3 throws on the
 * unknown node type and replaces the whole document with an empty one.
 */
export const TranscriptBlock = Node.create({
  name: "transcriptBlock",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return { label: { default: "" } };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="transcript-block"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({ "data-type": "transcript-block" }, HTMLAttributes),
      0,
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(
      typedNodeView<TranscriptBlockAttrs>(TranscriptBlockView),
    );
  },
});

function TranscriptBlockView({
  node,
}: {
  node: { attrs: TranscriptBlockAttrs };
}) {
  const { label } = node.attrs;

  return (
    <section
      className="my-4 rounded-xl border border-line-strong bg-surface px-5 py-4"
      aria-label={label || "Listening transcript"}
    >
      {label ? (
        <h3 className="mb-3 text-base font-bold leading-tight tracking-tight text-navy">
          {label}
        </h3>
      ) : null}
      {/* Single-spaced and short: a transcript is skimmed line by line
          against the audio, not read as continuous prose, so it opts out of
          the prose rhythm the passage pane uses. */}
      <NodeViewContent className="space-y-2 text-sm leading-relaxed [&_p]:my-0" />
    </section>
  );
}
