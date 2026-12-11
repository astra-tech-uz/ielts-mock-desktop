/**
 * Drop a paragraph that repeats the text of the paragraph right before it.
 *
 * Generated papers carry each task instruction twice: a bold paragraph
 * ("Questions 1-5: Complete the form below…") followed by an
 * `instruction_block` holding the same sentence. The backend redaction unwraps
 * that staff-only block into a plain paragraph, so the candidate read every
 * instruction twice in a row. The first copy (the bold one) is the one a real
 * paper prints, so the echo is the one removed.
 *
 * Display-only: question nodes are never touched, and only an immediately
 * adjacent paragraph with identical text (whitespace and case ignored) goes.
 */
export function dropEchoedParagraphs<T>(node: T): T {
  if (node === null || typeof node !== "object" || Array.isArray(node)) {
    return node;
  }
  const source = node as Record<string, unknown>;
  if (!Array.isArray(source.content)) return node;

  const kept: unknown[] = [];
  let previousText: string | null = null;
  for (const child of source.content) {
    const text = paragraphText(child);
    if (text !== null && text !== "" && text === previousText) continue;
    kept.push(dropEchoedParagraphs(child));
    previousText = text;
  }
  return { ...source, content: kept } as T;
}

function paragraphText(node: unknown): string | null {
  if (node === null || typeof node !== "object") return null;
  const n = node as { type?: unknown; content?: unknown };
  if (n.type !== "paragraph") return null;
  if (!Array.isArray(n.content)) return "";
  // A paragraph holding a question (a gap, a short answer) is never an echo.
  let text = "";
  for (const child of n.content as Array<{ type?: unknown; text?: unknown }>) {
    if (child?.type === "text" && typeof child.text === "string") {
      text += child.text;
    } else if (child?.type !== "hard_break" && child?.type !== "hardBreak") {
      return null;
    }
  }
  return text.replace(/\s+/g, " ").trim().toLowerCase();
}
