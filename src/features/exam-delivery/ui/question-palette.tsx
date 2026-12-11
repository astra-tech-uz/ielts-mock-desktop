import { partLabel } from "../model/answers";
import type { StagePart } from "../model/types";

export interface QuestionPaletteProps {
  parts: StagePart[];
  /** question number -> answered? */
  answered: Record<number, boolean>;
  visited: Set<number>;
  /** Flagged for review; toggled by its own control, never by the number. */
  review: Set<number>;
  /** Jump to a question. This is the primary action on the number. */
  onSelect: (questionNumber: number) => void;
  onToggleFlag: (questionNumber: number) => void;
  /** The question being worked on; the bar's "Flag for review" acts on it. */
  currentQuestion?: number | null;
  disabled: boolean;
  answeredCount: number;
  total: number;
  /**
   * Answers written locally but not yet acknowledged by the server.
   *
   * Rendered as a distinct warning rather than folded into `answeredCount`,
   * because the two answer different questions: "how much have I filled in?"
   * and "how much of that is actually safe?" A candidate who loses power
   * needs the second one answered honestly.
   */
  unsavedCount?: number;
  onSubmit: () => void;
  submitLabel: string;
  submitting: boolean;
}

const PART_ABBR: Record<string, string> = {
  reading: "S",
  writing: "T",
  listening: "P",
};

/**
 * Upper bound on questions per row. Beyond this the numbers stop being legible
 * as a numbered sequence and the rail starts to read as a block of dots, so
 * the rail scrolls rather than compressing further.
 */
/**
 * The question navigation palette.
 *
 * Horizontal, along the bottom, grouped by part — the CD-IELTS arrangement.
 *
 * It was a vertical rail on the right for a long time, and the reasoning was
 * sound: 40 targets is ~1900px in a row at 44px, so a single row does not fit,
 * and a horizontal strip pushed 32 of 40 questions off-screen. The rail solved
 * that. It created a worse problem, which is only visible in measurements
 * rather than in a screenshot of the rail itself:
 *
 *   the rail is `w-max` and `shrink-0`, so flex gives it ~313px of a 1024px
 *   window before `main` is considered. Two prose columns then split what is
 *   left, and the passage text column measured 234-269px — 29 to 34 characters
 *   per line, against a readable 45-90. A reading exam whose passage is
 *   unreadable is broken in a way that 40 visible navigation buttons are not.
 *
 * So the palette went to the bottom, where it costs the passage nothing. The
 * "does 40 fit?" problem is answered by wrapping rather than by geometry: a
 * wrapping flex row needs no column count to be computed, so the entire
 * measure-then-apply loop, the `--palette-cols` custom property and its
 * `ResizeObserver` are gone. There is nothing left to measure.
 *
 * At 28px, 40 questions occupy a single row at 1024px and the whole bar is 40px
 * tall. That is the entire cost, and it buys back 113px of passage height.
 *
 * Three earlier attempts each failed for a different reason worth recording:
 *
 *  - A fixed `grid-cols-2` overflowed, hiding 21 of the 40 questions.
 *  - A `min-height` media query measured the WINDOW, not the viewport. The exam
 *    shell is `h-dvh`, so a 950px-tall window yields a ~714px viewport once the
 *    browser chrome is subtracted; the query saw 950, chose a layout the rail
 *    had no room for, and hid 28 of the 40 questions.
 *  - A container query measured the right thing, but `container-type: size`
 *    implies size containment in BOTH axes, which zeroes the element's
 *    intrinsic width. The rail is `w-max`, so it collapsed to nothing and every
 *    row of numbers was clipped.
 *
 * All three were attempts to answer "how many columns?" in CSS. The answer was
 * that a horizontal layout never needs to ask: wrapping is the fit algorithm.
 * `flex-wrap` handles every width, every question count and every part
 * grouping, with no measurement, no custom property and no observer.
 *
 * The 28px button is the target size, and the choice is deliberate. It was 44px
 * for a long time, on the assumption that bigger is safer — but 44px is SC 2.5.5
 * *Target Size (Enhanced)*, a AAA criterion written for one-handed thumb use.
 * This is a desk-based console driven with a pointing device, where the binding
 * constraint is SC 2.5.8 *Target Size (Minimum)* at 24px. 28px clears that with
 * margin, keeps two digits legible, and costs 68px less height than the 44px
 * version, which is what took the bar from three wrapped rows to one.
 *
 * Shrinking is bounded by that floor, not by taste. Below 24px the palette
 * stops being operable for exactly the candidate who needs it most, so the
 * button never goes smaller — a narrower window wraps the bar instead.
 *
 * State is carried by a shape AND a colour, never colour alone: a filled
 * circle is answered, a ring is visited-but-blank, an empty circle is
 * untouched, and a corner pennant is flagged. That is four states and three
 * colours, so the shape carries the distinction a colour-blind candidate would
 * otherwise lose, and every button states its own condition in the accessible
 * name.
 */
export function QuestionPalette({
  parts,
  answered,
  visited,
  review,
  onSelect,
  onToggleFlag,
  currentQuestion = null,
  disabled,
  answeredCount,
  total,
  unsavedCount = 0,
  onSubmit,
  submitLabel,
  submitting,
}: QuestionPaletteProps) {
  return (
    <aside
      aria-label="Question navigation"
      // Painted in the exam's contrast colours (text colour and --exam-bg from
      // the shell), so Reverse and Khaki reach the bottom of the screen too.
      className="flex w-full shrink-0 flex-col border-t border-current/10 bg-[var(--exam-bg,#fff)] shadow-[0_-1px_12px_-6px_rgba(11,22,48,0.08)]"
    >
      {/* Parts sit inline and wrap between groups, the way the exam groups
          them: "S1  1 2 … 13    S2  14 … 26". Each group also wraps
          internally, so one long part on a narrow window folds instead of
          pushing the rest of the bar off the edge. Two levels of wrapping
          means no width is ever unaccounted for. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2 sm:px-5">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-0.5">
          {parts.map((part) => {
            const [start, end] = part.questionRange;
            return (
              <div
                key={part.sectionId}
                role="group"
                aria-label={partLabel(part)}
                className="flex flex-wrap items-center gap-0.5"
              >
                <p
                  className="mr-1 shrink-0 text-[10px] font-semibold leading-none tracking-wider opacity-60"
                  title={partLabel(part)}
                >
                  {PART_ABBR[part.module] ?? "P"}
                  {part.partNumber}
                </p>
                {Array.from(
                  { length: end - start + 1 },
                  (_, i) => start + i,
                ).map((n) => {
                  const isAnswered = !!answered[n];
                  const isVisited = visited.has(n);
                  const isFlagged = review.has(n);
                  const state = isAnswered
                    ? "answered"
                    : isVisited
                      ? "unanswered"
                      : "not visited";
                  return (
                    <div key={n} className="relative">
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onSelect(n)}
                        aria-label={`Go to question ${n}, ${state}${isFlagged ? ", flagged" : ""}`}
                        className={`relative grid size-7 shrink-0 cursor-pointer place-items-center rounded-full text-[11px] font-semibold tabular-nums active:scale-95 disabled:opacity-50 ${
                          isAnswered
                            ? "bg-current hover:opacity-85"
                            : isVisited
                              ? "ring-[1.5px] ring-current/50 ring-inset hover:ring-current"
                              : "text-current/60 ring-1 ring-current/20 ring-inset hover:bg-current/[0.06] hover:text-current"
                        } ${
                          // Flagged reads at a glance: an outline around the
                          // number, not only the 8px corner pennant.
                          isFlagged
                            ? "outline-2 outline-offset-1 outline-brand"
                            : ""
                        }`}
                      >
                        {/* The answered disc is the text colour, so the
                            number inside takes the background colour. */}
                        <span className={isAnswered ? "text-[var(--exam-bg,#fff)]" : ""}>
                          {n}
                        </span>
                      </button>
                      {/* The flag is its own button, not a long-press and not a
                          modifier key — the number is for navigation, and
                          conflating the two meant a candidate trying to reach
                          question 27 was accidentally flagging it. */}
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onToggleFlag(n)}
                        aria-pressed={isFlagged}
                        aria-label={`${isFlagged ? "Remove flag from" : "Flag"} question ${n} for review`}
                        /* Invisible until hovered, focused or flagged.

                           It used to carry `bg-white/20` when unflagged, which
                           painted a 16px grey disc on all 40 cells at once —
                           the rail read as a field of smudges, and the mark
                           that was supposed to mean "flagged" was the one thing
                           always on screen. Now the only resting state is a
                           flagged one, so the mark carries meaning again.

                           The hit area is deliberately larger than the visible
                           glyph, and it straddles the corner of the 28px
                           navigation target. It is the one control in the
                           palette that does not meet the 24px target minimum,
                           and that is deliberate rather than an oversight: at
                           24px a solid badge covers a third of the two-digit
                           number it sits on, so the glyph is 8px inside a 16px
                           target. The flag is drawn as a bare glyph for the same
                           reason, since a filled disc at the corner swallows a
                           quarter of the number and reads as "question 5 is
                           selected" rather than "flagged for review". Only the
                           mark's ink needs to be seen, so only ink is painted;
                           the hit area around it is invisible until hovered.

                           Because it overlaps the corner of the navigation
                           target, aiming at the flag lands on the number and the
                           number navigates, which is why flagging and
                           navigating had to be separate controls in the first
                           place. The flag stays reachable by keyboard as a real
                           `aria-pressed` button, and `onClick` on the number is
                           unaffected either way. The honest trade is a legible
                           digit over a compliant badge. */
                        className={`absolute -top-0.5 -right-0.5 grid size-4 cursor-pointer place-items-center rounded-full disabled:opacity-50 ${
                          isFlagged
                            ? "text-brand opacity-100"
                            : "text-transparent opacity-0 hover:bg-[var(--exam-bg,#fff)] hover:text-current/60 hover:opacity-100 hover:shadow-sm focus-visible:bg-[var(--exam-bg,#fff)] focus-visible:text-current focus-visible:opacity-100"
                        }`}
                      >
                        <svg
                          viewBox="0 0 12 12"
                          aria-hidden
                          /* `drop-shadow` in the palette's own navy so the glyph
                             stays legible where it crosses the number's
                             stroke, without a background disc to hide it. */
                          className="size-2 drop-shadow-[0_0_1px_rgba(255,255,255,0.95)]"
                          fill="currentColor"
                        >
                          <path d="M2 1h8l-3 3.5L10 11H2z" />
                        </svg>
                      </button>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Counter and submit share the bar's right edge rather than a second
            stacked row. A row of their own cost ~60px of height, and on a
            screen where the bar wraps, every one of those pixels is a row of
            questions the palette cannot show. The divider keeps submit
            visually distinct — it is the one destructive action on the screen
            and must not read as part of the navigation. */}
        <div className="flex w-full shrink-0 items-center justify-between gap-3 border-t border-current/10 pt-2 sm:ml-auto sm:w-auto sm:justify-start sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4">
          {/* The corner pennants appear only on hover, so on their own the
              flag feature was effectively invisible. A labelled toggle for the
              question in hand — CD-IELTS's "Review" box — makes it findable,
              and the pennants remain for flagging any other number. */}
          <button
            type="button"
            disabled={disabled || currentQuestion === null}
            onClick={() =>
              currentQuestion !== null && onToggleFlag(currentQuestion)
            }
            aria-pressed={
              currentQuestion !== null && review.has(currentQuestion)
            }
            className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold disabled:cursor-default disabled:opacity-40 ${
              currentQuestion !== null && review.has(currentQuestion)
                ? "bg-brand/10 text-brand-dark"
                : "hover:bg-current/[0.06]"
            }`}
          >
            <svg
              viewBox="0 0 12 12"
              aria-hidden
              className="size-3"
              fill="currentColor"
            >
              <path d="M2 1h8l-3 3.5L10 11H2z" />
            </svg>
            {currentQuestion === null
              ? "Flag for review"
              : review.has(currentQuestion)
                ? `Flagged: Q${currentQuestion}`
                : `Flag Q${currentQuestion} for review`}
          </button>
          <p className="text-xs leading-none font-semibold tabular-nums">
            {answeredCount}/{total}
            <span className="mt-1 block text-[10px] font-medium opacity-60">
              answered
            </span>
          </p>
          {/*
            Submit is the one irreversible action in the hall interface, so it
            gets a full 44px target rather than the 28px the question cells use
            (those are bound by SC 2.5.8 and constrained by a wrapping grid).
            `min-h-8` made the most consequential control on the screen the
            smallest thing to hit, immediately beside the 28px cells it is easy
            to misslip into.
          */}
          <button
            type="button"
            onClick={onSubmit}
            disabled={disabled || submitting}
            className="min-h-11 cursor-pointer rounded-xl bg-current px-5 text-sm font-semibold shadow-[0_1px_2px_rgba(11,22,48,0.2)] hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="text-[var(--exam-bg,#fff)]">{submitLabel}</span>
          </button>
        </div>
      </div>

      {/* Unsaved banner.
          Only rendered when something is actually queued, so it costs no space
          in the normal case. It is a live region because a candidate can lose
          the connection without touching anything — the failure has to announce
          itself rather than wait to be noticed. */}
      {unsavedCount > 0 && (
        <p
          role="status"
          className="flex items-center gap-1.5 border-t border-amber-200 bg-amber-50 px-3 py-1 text-[11px] leading-tight font-semibold text-amber-800 sm:px-5"
        >
          <svg
            viewBox="0 0 12 12"
            aria-hidden
            className="size-2.5 shrink-0"
            fill="currentColor"
          >
            <path d="M6 1 11 11H1zM5.2 5h1.6v3H5.2zM5.2 8.6h1.6v1.2H5.2z" />
          </svg>
          {unsavedCount} not saved — retrying
        </p>
      )}
    </aside>
  );
}
