import { Button } from "@/shared/ui";
import { CandidateRenderer } from "./candidate-renderer";
import { SettingsMenu } from "./practice-header";
import { WritingTaskTabs } from "./writing-task-tabs";
import { countWords, wordTargetFor } from "../model/writing-words";
import type { StagePart } from "../model/types";
import type { Contrast, TextSize } from "../model/display-preferences";

export type WritingSaveState = "idle" | "saving" | "saved" | "failed";

/**
 * Editor type at each text-size setting.
 *
 * The essay is the one surface a candidate spends real time on, and it is
 * graded — so the Display control has to reach it. Before this, `textSize`
 * only resized the task prompt, which is the one thing in this view nobody
 * types into. Padding grows with the type so the caret never crowds the edge.
 */
const ESSAY_SIZE_CLASSES: Record<TextSize, string> = {
  standard: "p-5 text-[0.975rem] leading-[1.75]",
  large: "p-6 text-base leading-[1.75]",
  xlarge: "p-7 text-lg leading-[1.8]",
};

/**
 * Card, editor and muted-text surfaces per contrast setting.
 *
 * The contrast switch only repainted the page root. Every card here is
 * `bg-surface`, so under "reverse" a card stayed white while the page behind
 * it went navy — and because Tailwind's preflight makes form controls inherit
 * `color`, the essay textarea rendered white text on a near-white field. The
 * control was reachable and did nothing useful.
 */
const CARD_CLASSES: Record<Contrast, string> = {
  standard: "bg-surface border-hairline shadow-[0_1px_2px_rgba(11,22,48,0.04)]",
  reverse: "bg-[#0b1630] border-white/20",
  khaki: "bg-[#2b2a24] border-[#f0e9d2]/25",
};

const FIELD_CLASSES: Record<Contrast, string> = {
  standard:
    "bg-transparent border-line text-ink placeholder:text-muted/70 focus:border-navy/50",
  reverse:
    "bg-black/40 border-white/20 text-white placeholder:text-white/45 focus:border-white/60",
  khaki:
    "bg-black/25 border-[#f0e9d2]/25 text-[#f0e9d2] placeholder:text-[#f0e9d2]/45 focus:border-[#f0e9d2]/50",
};

/** Headings, labels and status text, which must stay legible on the card. */
const INK_CLASSES: Record<Contrast, string> = {
  standard: "text-navy",
  reverse: "text-white",
  khaki: "text-[#f0e9d2]",
};

const MUTED_CLASSES: Record<Contrast, string> = {
  standard: "text-muted",
  reverse: "text-white/65",
  khaki: "text-[#f0e9d2]/70",
};

const HAIRLINE_CLASSES: Record<Contrast, string> = {
  standard: "border-hairline",
  reverse: "border-white/15",
  khaki: "border-[#f0e9d2]/15",
};

/** The page canvas behind the cards. */
const PAGE_CLASSES: Record<Contrast, string> = {
  standard: "bg-canvas",
  reverse: "bg-[#0b1630]",
  khaki: "bg-[#2b2a24]",
};

/**
 * The sticky header bar. It has to follow contrast too: a translucent white
 * bar pinned over a navy page leaves the title dark-on-light while everything
 * under it is light-on-dark, which is worse than not offering the setting.
 */
const BAR_CLASSES: Record<Contrast, string> = {
  standard: "border-hairline bg-white/90 supports-[backdrop-filter]:bg-white/75",
  reverse:
    "border-white/15 bg-[#0b1630]/95 supports-[backdrop-filter]:bg-[#0b1630]/80",
  khaki:
    "border-[#f0e9d2]/15 bg-[#2b2a24]/95 supports-[backdrop-filter]:bg-[#2b2a24]/80",
};

/** Unfilled portion of the word-count track. */
const TRACK_CLASSES: Record<Contrast, string> = {
  standard: "bg-navy/[0.08]",
  reverse: "bg-white/20",
  khaki: "bg-[#f0e9d2]/20",
};

export interface PracticeWritingProps {
  /** Every writing task in this stage — Task 1 and Task 2. */
  parts: StagePart[];
  activePartIndex: number;
  onSelectPart: (index: number) => void;
  /** Essay text per task, so the switcher can show what is already written. */
  essays: Record<string, string | undefined>;
  part: StagePart;
  /** Task title for the header, e.g. the practice's name. */
  testTitle: string;
  essay: string | undefined;
  saveState: WritingSaveState;
  textSize: TextSize;
  onTextSize: (size: TextSize) => void;
  contrast: Contrast;
  onContrast: (contrast: Contrast) => void;
  chimeEnabled: boolean;
  onChime: (enabled: boolean) => void;
  onChange: (essay: string) => void;
  onFinish: () => void;
}

/**
 * The writing workspace.
 *
 * Stacked, full width:
 *
 *   ┌───────────────────────────────────────────────────────────┐
 *   │ header: title · word count · display · finish   (sticky)  │
 *   ├───────────────────────────────────────────────────────────┤
 *   │  task switcher — Task 1 / Task 2, either openable first   │
 *   ├───────────────────────────────────────────────────────────┤
 *   │  the task — read once, full width                          │
 *   ├───────────────────────────────────────────────────────────┤
 *   │  your answer — measure-capped, tall enough to work in      │
 *   └───────────────────────────────────────────────────────────┘
 *
 * There was a second column here, and a third before that. Both are gone.
 *
 *  - **The notes panel.** Removed: an untimed practice can be planned in the
 *    essay, and a third panel made both real surfaces narrower than the
 *    measure they need.
 *  - **The side-by-side split.** It gave the task 831px and the essay 614px,
 *    but the essay's own measure cap then trimmed it to ~549px — the
 *    comfortable measure already, so the second column bought nothing.
 *    Meanwhile Task 1 shows a five-column data table, the widest thing on the
 *    page, and reading it meant looking right while composing on the left.
 *
 * Both writing tasks are in ONE stage and either can be opened first, because
 * that is how the real exam works: a candidate reads one task, starts the
 * other, then comes back. The switcher carries a per-task word count, because
 * "which one did I write?" is a real question once there are two of them and a
 * blank editor is indistinguishable from an unwritten one.
 *
 * What is deliberate here:
 *
 *  - **The task gets the whole width.** Especially for graph/table tasks,
 *    where the data is half the question.
 *  - **The essay is measure-capped but height-generous.** The cap keeps the
 *    line readable; the height is tall enough that a finished essay does not
 *    scroll inside its own frame.
 *  - **The sticky header with Display.** Writing previously rendered without
 *    the workspace, so the text-size and contrast controls did not exist while
 *    a candidate was writing an essay. For a CD-1 candidate who needs Xlarge
 *    text, that is the whole task gone.
 */
export function PracticeWriting({
  parts,
  activePartIndex,
  onSelectPart,
  essays,
  part,
  testTitle,
  essay,
  saveState,
  textSize,
  onTextSize,
  contrast,
  onContrast,
  chimeEnabled,
  onChime,
  onChange,
  onFinish,
}: PracticeWritingProps) {
  const words = countWords(essay);
  const min = wordTargetFor(part);
  const shortBy = Math.max(0, min - words);
  const met = words >= min;

  const card = CARD_CLASSES[contrast];
  const field = FIELD_CLASSES[contrast];
  const ink = INK_CLASSES[contrast];
  const muted = MUTED_CLASSES[contrast];
  const hairline = HAIRLINE_CLASSES[contrast];

  return (
    <div className={`flex min-h-dvh flex-col ${PAGE_CLASSES[contrast]}`}>
      <div
        className={`sticky top-0 z-20 border-b backdrop-blur-md ${BAR_CLASSES[contrast]}`}
      >
        <div className="flex w-full flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 lg:px-6">
          <div className="min-w-0 flex-1">
            <h1
              className={`truncate text-sm font-semibold leading-tight tracking-tight ${INK_CLASSES[contrast]}`}
            >
              {testTitle}
            </h1>
            <p className={`truncate text-xs ${MUTED_CLASSES[contrast]}`}>
              {part.title ?? "Writing"} · untimed
            </p>
          </div>

          {/* A word-count bar, not just a number. The number alone was easy to
              miss on a long typing session; the bar fills as the candidate
              approaches the minimum and turns green on completion. */}
          <div className="flex min-w-40 flex-1 items-center gap-3">
            <div
              className={`h-1.5 flex-1 overflow-hidden rounded-full ${TRACK_CLASSES[contrast]}`}
              role="progressbar"
              aria-valuenow={Math.min(100, Math.round((words / min) * 100))}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progress to the minimum word count"
            >
              <div
                className={`h-full rounded-full transition-[width] duration-300 ${
                  met ? "bg-current opacity-80" : "bg-brand"
                }`}
                style={{ width: `${Math.min(100, (words / min) * 100)}%` }}
              />
            </div>
            <span
              className={`shrink-0 text-xs font-semibold tabular-nums ${
                met ? INK_CLASSES[contrast] : MUTED_CLASSES[contrast]
              }`}
            >
              {words} / {min}
              {shortBy > 0 ? (
                <span className="sr-only">
                  , {shortBy} words below the minimum
                </span>
              ) : null}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <SettingsMenu
              textSize={textSize}
              onTextSize={onTextSize}
              contrast={contrast}
              onContrast={onContrast}
              chimeEnabled={chimeEnabled}
              onChime={onChime}
            />
            <Button
              type="button"
              onClick={onFinish}
              disabled={saveState === "failed"}
            >
              Finish practice
            </Button>
          </div>
        </div>
      </div>

      {/* VERTICAL, and this time the CARD sizes itself to its content instead of
          the content being stretched to fill the card.

          Seven layouts across five rounds. The mistake in the last two was
          treating "dead space" as one number. It is two, and they trade:

            card 1120px -> table stretched to 1054px, 416px slack beside the
                           essay. The TABLE was the slack, not the essay.
            card 640px  -> no slack, but then the TABLE is squeezed to 638px
                           and the whole page shrank. That is the "so small
                           again" report: I fixed slack by shrinking, and
                           shrinking is not the fix.

          The fix is `w-fit` on the table, not a wider or narrower card. The
          5-column table needs 332px to hold `South Korea`; it does NOT need
          to be stretched to whatever the card happens to be. Let it sit at its
          content width, left-aligned, and the card can be as wide as the essay
          wants without either element being distorted.

          So: table `w-fit` (376px, its own content) + essay `w-full`, in a
          46rem column. No stretched cells, no long lines.

          And now that the table no longer stretches, the column can go wider
          without distorting it. 46rem was chosen while the table was `w-full`,
          when a wider card only bought slack. With `w-fit` the extra width costs
          nothing — but it all lands on the ESSAY, which is the one element with
          a measure to protect. Measured:

            46rem -> essay 638px,  81 characters, 52% margin
            50rem -> essay 702px,  89 characters, 47% margin
            56rem -> essay 798px, 103 characters, 42% margin  <- too long

          50rem is the ceiling. 89 characters is the outer edge of comfortable;
          56rem measured 103, which is the same over-long line the `ch` cap was
          there to prevent, arrived at by widening instead of by `ch`. The
          margin does not come back — it never could, because a readable line
          IS this narrow. What changed is that the table no longer lies about
          needing the space.

          The `h2` is gone. It said "The task" in 18px over a hairline rule,
          costing 73px, above a prompt that already begins "The table below
          shows…" — the reader knows what it is. That 73px was 73px less essay
          above the fold: 382px of the editor was below the fold before, which
          is the same complaint as the editor being too small, arriving by a
          different route. Vertical space is now spent on content.

          The 44rem ceiling is a measure decision, not a round number. At 50rem
          the textarea measured 98 characters per line (canvas `measureText` on
          a real sentence at the rendered font size), which is past the 65-90
          band that is comfortable to proofread; 44rem lands at ~86. `ch` is
          useless here — it is the width of "0", not of an average character. */}
      <div className="mx-auto grid w-full max-w-[min(44rem,100%)] flex-1 content-start gap-5 px-4 py-5 sm:gap-6 sm:py-6">
        <WritingTaskTabs
          tabs={parts.map((p) => ({
            part: p,
            words: countWords(essays[p.sectionId]),
          }))}
          activeIndex={activePartIndex}
          onSelect={onSelectPart}
        />
        <section
          id={`writing-panel-${part.partNumber}`}
          role="tabpanel"
          aria-labelledby={`writing-tab-${part.partNumber}`}
          className={`paper-serif content-swap min-w-0 rounded-2xl border p-6 sm:p-8 ${card}`}
        >
          {/* The prompt is continuous reading text, so it uses the `prose`
              variant for size and leading. The `sr-only` legend is the real
              label, so removing the visible heading cost no accessibility. */}
          <fieldset className="min-w-0">
            <legend className="sr-only">The task prompt</legend>
            <CandidateRenderer
              section={part}
              variant="prose"
              textSize={textSize}
              answers={{}}
              onAnswer={() => {
                /* writing has no gradable inline questions */
              }}
            />
          </fieldset>
        </section>

        {/* The answer card fills the space the task card leaves.
            The textarea is `flex-1`, so the writing surface takes whatever
            height is going instead of a fixed rem guess that is wrong on
            every display. The `lg:max-h` that used to sit here capped the card
            to one viewport, which left the essay at 352px — a third of the box
            the card had room for. It is gone: this card is the last of the
            stack, so stretching it costs nothing and scrolls normally.

            `min-h-0` is what lets the flex child actually give height back.
            `resize-y` still covers anyone who wants it shorter. */}
        <section
          className={`flex min-h-0 min-w-0 flex-col rounded-2xl border p-5 sm:p-6 ${card}`}
        >
          {/* The hairline lives here now rather than under a "The task" h2.
              The label row is the only seam in this card that needs one: it
              separates the save status from the editor below it, and keeps the
              status from reading as part of the textarea. */}
          <div
            className={`mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-3 ${hairline}`}
          >
            <h2 className={`text-sm font-semibold tracking-tight ${ink}`}>
              Your answer
            </h2>
            <span
              role="status"
              className={`text-xs font-semibold ${saveState === "failed" ? "text-brand-dark" : muted}`}
            >
              {saveState === "saving"
                ? "Saving…"
                : saveState === "saved"
                  ? "Saved"
                  : saveState === "failed"
                    ? "Not saved — reconnect and retry"
                    : "Saves as you type"}
            </span>
          </div>
          {/* A hint, not a field. It used to carry `border` + the field
              background, which drew a second empty input directly above the
              real one and made the card look like a broken form. */}
          {words === 0 ? (
            <p className={`mb-3 text-xs leading-relaxed ${muted}`}>
              Nothing written yet. The task is above — read it, then start here.
              The word count fills as you go.
            </p>
          ) : null}
          <textarea
            value={essay ?? ""}
            onChange={(event) => onChange(event.target.value)}
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="off"
            aria-label="Writing answer"
            /* Width is `w-full` with no `max-w`: the column is now sized to
               this measure, so a cap here could only fight its own container.
               40rem of column measures ~68-82 characters, checked with canvas
               `measureText` on a real sentence.

               Never express a measure in `ch`: that is the advance width of the
               "0" glyph (~0.55em) while real English prose averages ~0.47em per
               character, so `ch` overstates the fit — `68ch` resolved to 796px
               and held 105 characters. See the note in `candidate-renderer.tsx`.

               Height is `flex-1` inside a card that is free to grow, so the
               writing surface is as tall as the essay needs rather than a rem
               guess that is wrong on every display. The `min-h` is the floor
               for the first line of typing; `resize-y` covers anyone who wants
               it different. 64rem was tried and rejected: it filled a whole
               viewport with empty grey. */
            className={`min-h-[30rem] w-full flex-1 resize-y rounded-xl border focus:outline-none focus:ring-4 focus:ring-current/[0.06] focus-visible:outline-none ${ESSAY_SIZE_CLASSES[textSize]} ${field}`}
            placeholder="Type your answer here…"
          />
        </section>
      </div>
    </div>
  );
}

/**
 * Scratch notes for planning.
 *
 * REMOVED. This panel was a third column on a screen that already had the
 * task and the graded essay in it. Removing it is the only way the two
 * surfaces that remain get a usable measure, and it removes a control whose
 * entire content was "not graded, not sent to your teacher" — a promise that
 * costs a whole column of permanent screen space to make.
 */
