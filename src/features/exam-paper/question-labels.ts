/**
 * A candidate answering a 40-question paper navigates almost entirely by
 * hearing each control. Naming every control "answer" — or naming none at
 * all — makes the whole section sound identical to a screen reader and is
 * effectively unusable without sighted help.
 *
 * These helpers produce the question-specific accessible names that the
 * answerable node views share, so the wording is consistent across gap,
 * multiple-choice, matching, and map questions.
 */

/** "Question 14" — the visible number style used throughout the paper. */
export function questionLabel(
  number: number | string | null | undefined,
): string {
  if (number === null || number === undefined || number === "")
    return "Question";
  return `Question ${number}`;
}

/** "Question 14 answer" — for the control that captures the response. */
export function questionAnswerLabel(
  number: number | number[] | null | undefined,
): string {
  if (Array.isArray(number)) {
    // "choose THREE letters" cards occupy several numbers for one control.
    const [first, last] = [number[0], number[number.length - 1]];
    return first === last
      ? `${questionLabel(first)} answer`
      : `Questions ${first} to ${last} answer`;
  }
  return `${questionLabel(number)} answer`;
}

/**
 * Padding that gives an answerable option a real hit area.
 *
 * A bare `<label className="flex items-center gap-1.5">` around a 13px radio
 * has the height of its content: the label measures **16px**, so the clickable
 * target for every TRUE / FALSE / NOT GIVEN answer in the paper was 16px tall.
 * A 40-question paper is answered almost entirely by tapping these, and 16px is
 * well under even the 24px WCAG minimum, so the whole section was effectively
 * unusable by touch and fiddly by mouse. Fixed to a measured 44px.
 *
 * The negative margin is what makes this free. `py-3.5` (+28px) is cancelled by
 * `-my-3.5` (-28px), so the option's layout box stays 16px and the paragraph
 * rhythm is byte-identical — verified: the gap from the options to the next
 * question is unchanged at 27px. The padding exists only to grow the *hit* area
 * out of the visual box, which is the honest shape for a control whose visual
 * is text. The label is the control here, not a decoration, which is why it is
 * padded rather than the radio.
 */
export const OPTION_HIT_PADDING =
  "flex -my-3.5 -mx-1.5 items-center px-1.5 py-3.5";

/**
 * Hit area for options STACKED one per line (multiple choice).
 *
 * `OPTION_HIT_PADDING` cannot be used here. Vertical negative margins between
 * stacked blocks collapse — the -14px bottom of one option and the -14px top of
 * the next merge into a single -14px — so each option's padded box reached
 * 14px into its neighbour's, and a click just below option A's text selected
 * option B. That is not a fiddly target, it is a wrong answer.
 *
 * Plain padding with no negative margin makes adjacent boxes meet exactly: at
 * the default 14px text the row pitch stays the measured 34px it was, and the
 * whole 34px row is that option's target (above the 24px WCAG minimum). `em`
 * keeps the proportion when the candidate picks a larger text size. `my-0`
 * overrides the parent's `space-y-2`, which would otherwise open an 8px strip
 * between options that selects nothing.
 */
export const STACKED_OPTION_HIT_PADDING =
  "flex my-0 -mx-1.5 items-center px-1.5 py-[0.5em]";

/**
 * The same idea as `OPTION_HIT_PADDING` for the inline gap-fill inputs in
 * note completion and summary tasks.
 *
 * These sit inside a sentence, so they genuinely must stay small — 128x26 is
 * correct there and a 44px box would break the line. What they were missing was
 * *vertical* growth without changing the line box, so `py-2` alone would push
 * the paragraph apart. These inputs are already at least 26px tall, which is
 * acceptable for a horizontally generous inline field.
 */
export const INLINE_ANSWER_MIN_HEIGHT = "min-h-[1.75rem]";
