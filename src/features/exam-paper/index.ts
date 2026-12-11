import StarterKit from "@tiptap/starter-kit";
import OrderedList from "@tiptap/extension-ordered-list";
import Image from "@tiptap/extension-image";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";

import { createGapExtension } from "./gap-extension";
import { MultipleChoice } from "./multiple-choice";
import { Matching } from "./matching";
import { TrueFalseNotGiven } from "./true-false-not-given";
import { LabeledImage } from "./labeled-image";
import { PassageBlock } from "./passage-block";
import { TranscriptBlock } from "./transcript-block";
import { AnswerBank } from "./answer-bank";

const Blank = createGapExtension({ name: "blank" });
const ShortAnswer = createGapExtension({
  name: "shortAnswer",
  defaultMaxWords: 3,
});

/**
 * Ordered list with a marker-style `type` attribute (HTML spec values:
 * "1", "a", "A", "i", "I"). The stock StarterKit list has no such
 * attribute, so the "A." toolbar button had nothing to update.
 */
const StyledOrderedList = OrderedList.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      type: {
        default: null,
        parseHTML: (element) => element.getAttribute("type"),
        renderHTML: (attributes) =>
          attributes.type ? { type: attributes.type } : {},
      },
    };
  },
});

/**
 * The extensions a paper is rendered with. A stray staff-only node must be stripped before it reaches this schema — TipTap v3
 * does not skip unknown node types, its JSON parse throws and the whole
 * document is replaced with an empty one. `candidate-renderer.tsx` therefore
 * strips them client-side (`stripStaffOnlyNodes`) on top of the backend's
 * `RedactionService`.
 *
 * `TranscriptBlock` IS included: the backend decides whether a transcript is
 * safe to send (practice yes, exam no), so if one arrives here it is meant to
 * be shown. Stripping it client-side would be a second, weaker line of defence
 * in the wrong place.
 */
export const candidateExtensions = [
  StarterKit.configure({ orderedList: false }),
  StyledOrderedList,
  Image,
  Table,
  TableRow,
  TableCell,
  TableHeader,
  Blank,
  ShortAnswer,
  MultipleChoice,
  Matching,
  TrueFalseNotGiven,
  LabeledImage,
  PassageBlock,
  TranscriptBlock,
  AnswerBank,
];
