/**
 * Normalises stored content_json so it always matches the TipTap schema
 * names used by the candidate renderer.
 *
 * Content can arrive in two shapes:
 *  - backend/API convention (snake_case node types: `multiple_choice`,
 *    `true_false_not_given`, `short_answer`, …) — used by the seed data and
 *    the REST contract;
 *  - TipTap convention (camelCase: `multipleChoice`, `trueFalseNotGiven`,
 *    `shortAnswer`, …) — produced by the teacher content builder.
 *
 * ProseMirror cannot render unknown node types (they are dropped with a
 * console warning), so every node type and attribute key is converted to the
 * camelCase TipTap name before the JSON is handed to `setContent`.
 */

const NODE_TYPE_MAP: Record<string, string> = {
  instruction_block: "instructionBlock",
  multiple_choice: "multipleChoice",
  true_false_not_given: "trueFalseNotGiven",
  short_answer: "shortAnswer",
  labeled_image: "labeledImage",
  teacher_note: "teacherNote",
  passage_block: "passageBlock",
  transcript_block: "transcriptBlock",
  bullet_list: "bulletList",
  ordered_list: "orderedList",
  hard_break: "hardBreak",
  horizontal_rule: "horizontalRule",
};

/** snake_case -> camelCase (only for keys that contain an underscore). */
function toCamel(key: string): string {
  return key.includes("_")
    ? key.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase())
    : key;
}

/** Node types that exist only for staff authoring (see backend RedactionService). */
const STAFF_ONLY_NODE_TYPES = new Set([
  "teacher_note",
  "teacherNote",
  "instruction_block",
  "instructionBlock",
]);

/**
 * A text node with no text. ProseMirror refuses the whole document over one
 * ("Empty text nodes are not allowed") and TipTap then shows an empty page,
 * so they are dropped; nothing is lost. Older generated papers have them.
 */
function isEmptyText(node: unknown): boolean {
  if (typeof node !== "object" || node === null) return false;
  const { type, text } = node as { type?: unknown; text?: unknown };
  return type === "text" && (typeof text !== "string" || text === "");
}

export function normalizeContentTypes<T>(node: T): T {
  if (Array.isArray(node)) {
    return node.filter((n) => !isEmptyText(n)).map((n) => normalizeContentTypes(n)) as unknown as T;
  }
  if (node === null || typeof node !== "object") {
    return node;
  }

  const source = node as Record<string, unknown>;
  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(source)) {
    if (key === "type" && typeof value === "string") {
      result.type = NODE_TYPE_MAP[value] ?? value;
      continue;
    }
    if (key === "marks" && Array.isArray(value)) {
      result.marks = value.map((m) =>
        typeof m === "object" &&
        m !== null &&
        typeof (m as any).type === "string"
          ? {
              ...(m as Record<string, unknown>),
              type: toCamel((m as any).type),
            }
          : m,
      );
      continue;
    }
    if (key === "attrs" && value !== null && typeof value === "object") {
      const attrs: Record<string, unknown> = {};
      for (const [attrKey, attrValue] of Object.entries(
        value as Record<string, unknown>,
      )) {
        attrs[toCamel(attrKey)] = normalizeContentTypes(attrValue);
      }
      result.attrs = attrs;
      continue;
    }
    result[toCamel(key)] = normalizeContentTypes(value);
  }

  return result as T;
}

/** Inline node types that can sit directly inside an instruction block. */
const INLINE_TYPES = new Set(["text", "hardBreak", "hard_break", "blank", "shortAnswer", "short_answer"]);

/** Consecutive inline nodes go back into one paragraph; blocks pass through. */
function wrapInlineRuns(nodes: unknown[]): unknown[] {
  const out: unknown[] = [];
  let run: unknown[] = [];
  const flush = () => {
    if (run.length) out.push({ type: "paragraph", content: run });
    run = [];
  };
  for (const node of nodes) {
    const type = (node as { type?: unknown } | null)?.type;
    if (typeof type === "string" && INLINE_TYPES.has(type)) run.push(node);
    else {
      flush();
      out.push(node);
    }
  }
  flush();
  return out;
}

function plainText(node: unknown): string {
  if (Array.isArray(node)) return node.map(plainText).join(" ");
  if (node === null || typeof node !== "object") return "";
  const n = node as { text?: unknown; content?: unknown };
  return `${typeof n.text === "string" ? n.text : ""} ${plainText(n.content)}`;
}

const squash = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

/** An instruction block's list of options as a candidate node; see the server's `visibleAnswerBank`. */
function visibleAnswerBank(block: Record<string, unknown>): Record<string, unknown> | null {
  if (block.type !== "instructionBlock" && block.type !== "instruction_block") return null;
  const attrs = (block.attrs ?? {}) as Record<string, unknown>;
  const raw = attrs.answerBank ?? attrs.answer_bank;
  if (!Array.isArray(raw)) return null;
  const items = raw
    .map((item) => (typeof (item as { text?: unknown })?.text === "string" ? (item as { text: string }).text.trim() : ""))
    .filter(Boolean);
  if (!items.length) return null;
  const printed = squash(plainText(block.content));
  if (items.every((text) => printed.includes(squash(text)))) return null;
  return { type: "answerBank", attrs: { items } };
}

/**
 * Client-side mirror of the backend `RedactionService`: unwraps staff-only
 * scaffolding (instruction blocks, teacher notes), keeping what candidates
 * see and adding an instruction block's list of options.
 *
 * Needed on top of the server's redaction because the staff preview renders
 * unredacted JSON, and TipTap v3 does NOT skip unknown node types: the parse
 * throws on the first one and the whole document becomes empty. Unwrapping
 * (not dropping) matters: dropping removed every task's instructions from
 * the preview, so it no longer showed what candidates see.
 */
export function stripStaffOnlyNodes<T>(node: T): T {
  if (Array.isArray(node)) {
    const out: unknown[] = [];
    for (const child of node) {
      const result = stripStaffOnlyNodes(child);
      if (result === null) continue;
      if (Array.isArray(result) && isStaffOnly(child)) out.push(...result);
      else out.push(result);
    }
    return out as T;
  }
  if (node === null || typeof node !== "object") {
    return node;
  }
  const source = node as Record<string, unknown>;
  if (isStaffOnly(source)) {
    const inner = Array.isArray(source.content) ? (stripStaffOnlyNodes(source.content) as unknown[]) : [];
    const out = wrapInlineRuns(inner);
    const bank = visibleAnswerBank(source);
    if (bank) out.push(bank);
    return (out.length ? out : null) as T;
  }
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(source)) {
    result[key] = stripStaffOnlyNodes(value);
  }
  return result as T;
}

function isStaffOnly(node: unknown): boolean {
  const type = (node as { type?: unknown } | null)?.type;
  return typeof type === "string" && STAFF_ONLY_NODE_TYPES.has(type);
}
