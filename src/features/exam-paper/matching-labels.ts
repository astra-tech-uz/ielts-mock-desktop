/**
 * A "list of headings" task: every item names a paragraph or section
 * ("Paragraph B"). IELTS numbers those headings i, ii, iii… and the
 * instruction says so ("Write the correct number, i-ix"), so lettering them
 * A, B, C — the same letters as the paragraphs — contradicted it. The stored
 * answer is still the pool id, so grading is unaffected.
 */
export function isHeadingsTask(items: Array<{ text?: string }>): boolean {
  return (
    items.length > 0 &&
    items.every((it) =>
      /^(paragraph|section)\s+[A-Z]\b/i.test((it.text ?? "").trim()),
    )
  );
}

export function romanNumeral(n: number): string {
  const table: Array<[number, string]> = [
    [10, "x"],
    [9, "ix"],
    [5, "v"],
    [4, "iv"],
    [1, "i"],
  ];
  let out = "";
  let rest = n;
  for (const [value, glyph] of table) {
    while (rest >= value) {
      out += glyph;
      rest -= value;
    }
  }
  return out;
}
