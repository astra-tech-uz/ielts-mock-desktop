/**
 * Adapt paper-test instruction wording to the computer test.
 *
 * Generated instructions copy the paper exam: "Write the correct number, i-ix,
 * in boxes 14-19 on your answer sheet." There is no answer sheet on screen —
 * the candidate types or picks straight into the question — so the box
 * reference is dropped, the way computer-delivered IELTS words it.
 */
export function toScreenWording(text: string): string {
  return (
    text
      // "In boxes 1-5 on your answer sheet, write TRUE if…" → "Write TRUE if…"
      .replace(
        /\bIn boxes \d+\s*[-–]\s*\d+ on your answer sheet,?\s*(\w)/gi,
        (_, first: string) => first.toUpperCase(),
      )
      // "…, i-ix, in boxes 14-19 on your answer sheet." → "…, i-ix."
      .replace(/,?\s*in boxes \d+\s*[-–]\s*\d+ on your answer sheet/gi, "")
      .replace(/,?\s*in box \d+ on your answer sheet/gi, "")
      .replace(/,?\s*on your answer sheet/gi, "")
      // "…, i-ix." can be left as "…, i-ix" + "." — tidy a dangling comma.
      .replace(/,\s*\./g, ".")
  );
}

/** Apply `toScreenWording` to every text node of a TipTap JSON tree. */
export function adaptScreenWording<T>(node: T): T {
  if (Array.isArray(node)) {
    return node.map((n) => adaptScreenWording(n)) as unknown as T;
  }
  if (node === null || typeof node !== "object") return node;
  const source = node as Record<string, unknown>;
  const out: Record<string, unknown> = { ...source };
  if (source.type === "text" && typeof source.text === "string") {
    out.text = toScreenWording(source.text);
  }
  if (Array.isArray(source.content)) {
    out.content = adaptScreenWording(source.content);
  }
  return out as T;
}
