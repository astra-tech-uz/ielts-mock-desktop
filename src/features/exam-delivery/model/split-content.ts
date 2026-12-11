/**
 * Splits a stage part's TipTap document into the reading prose, the listening
 * transcript, and the tasks.
 *
 * IELTS puts a passage and its questions side by side. Our content model
 * stores both as one flat document, so without this the two are interleaved
 * and the candidate is asked TRUE/FALSE questions about a passage they cannot
 * see. The `passage_block` node marks where the prose ends; everything outside
 * it is a task.
 *
 * `transcript_block` is split out for a different reason: a transcript is a
 * long document the candidate wants to read alongside the audio, not inline
 * with the questions. Keeping it in the task column would bury it under
 * forty questions.
 *
 * The split is deliberately forgiving: a document with neither block (all our
 * pre-existing seeded content, and every listening section in an exam, where
 * the backend strips the transcript) yields empty sides, and the caller
 * renders the document whole rather than showing empty panes.
 */

export interface ContentSplit {
  /** Prose nodes to render on the left, or `null` when the doc has no passage. */
  passage: Record<string, unknown>[] | null;
  /** Title from the passage block's `label` attribute, when present. */
  passageTitle: string;
  /** Transcript nodes, or `null` when the doc has none (always null in exams). */
  transcript: Record<string, unknown>[] | null;
  /** Everything else: instruction blocks, questions, tables. Always non-null. */
  tasks: Record<string, unknown>[];
}

const PASSAGE_TYPES = new Set(["passage_block", "passageBlock"]);
const TRANSCRIPT_TYPES = new Set(["transcript_block", "transcriptBlock"]);

/** Is this node (or a wrapper around it) a passage block? */
function isPassageNode(node: Record<string, unknown>): boolean {
  return typeof node.type === "string" && PASSAGE_TYPES.has(node.type);
}

/** Is this node (or a wrapper around it) a transcript block? */
function isTranscriptNode(node: Record<string, unknown>): boolean {
  return typeof node.type === "string" && TRANSCRIPT_TYPES.has(node.type);
}

/** Unwrap inline wrappers (e.g. blockquote, list items) to find a nested block. */
function contains(
  node: Record<string, unknown>,
  match: (n: Record<string, unknown>) => boolean,
): boolean {
  if (match(node)) return true;
  const content = node.content;
  return (
    Array.isArray(content) &&
    content.some((child) => contains(child as Record<string, unknown>, match))
  );
}

function readLabel(node: Record<string, unknown>): string {
  const attrs = node.attrs;
  if (attrs && typeof attrs === "object") {
    const label = (attrs as Record<string, unknown>).label;
    if (typeof label === "string") return label;
  }
  return "";
}

/**
 * Partition a part's `contentJson` into prose and tasks.
 *
 * `contentJson` is the raw stored tree (snake_case node names from the seed,
 * or camelCase from the content builder), so both spellings are accepted.
 */
export function splitContent(
  contentJson: Record<string, unknown>,
): ContentSplit {
  const content = Array.isArray(contentJson.content)
    ? (contentJson.content as Record<string, unknown>[])
    : [];

  // Fast path: neither block present means the document is all tasks.
  if (
    !content.some((node) => contains(node, isPassageNode)) &&
    !content.some((node) => contains(node, isTranscriptNode))
  ) {
    return {
      passage: null,
      passageTitle: "",
      transcript: null,
      tasks: content,
    };
  }

  const passage: Record<string, unknown>[] = [];
  const transcript: Record<string, unknown>[] = [];
  const tasks: Record<string, unknown>[] = [];
  let passageTitle = "";

  const walk = (node: Record<string, unknown>) => {
    if (isPassageNode(node)) {
      if (!passageTitle) passageTitle = readLabel(node);
      passage.push(...innerContent(node));
      return;
    }
    if (isTranscriptNode(node)) {
      transcript.push(...innerContent(node));
      return;
    }
    // A wrapper that CONTAINS one of these blocks (rather than being one)
    // still has to be opened up, otherwise the task side would swallow it.
    if (contains(node, isPassageNode) || contains(node, isTranscriptNode)) {
      innerContent(node).forEach(walk);
      return;
    }
    tasks.push(node);
  };

  content.forEach(walk);

  return {
    passage: passage.length ? passage : null,
    passageTitle,
    transcript: transcript.length ? transcript : null,
    tasks,
  };
}

function innerContent(
  node: Record<string, unknown>,
): Record<string, unknown>[] {
  return Array.isArray(node.content)
    ? (node.content as Record<string, unknown>[])
    : [];
}

/** Wrap a node list back into a TipTap doc so it can be rendered on its own. */
export function toDoc(
  nodes: Record<string, unknown>[],
): Record<string, unknown> {
  return { type: "doc", content: nodes };
}
