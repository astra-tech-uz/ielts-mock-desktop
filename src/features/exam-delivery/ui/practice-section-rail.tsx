import type { StagePart } from "../model/types";
import { partLabel } from "../model/answers";

export interface PracticeSectionRailProps {
  parts: StagePart[];
  activeIndex: number;
  /** questions answered per part index. */
  answeredByPart: Map<number, { answered: number; total: number }>;
  onSelect: (index: number) => void;
}

/**
 * Section switcher for a stage.
 *
 * This has been a left rail of cards, then a one-line-per-part list, then a
 * row of horizontal pills, and is now a narrow vertical column of small
 * numbered buttons. Each step removed space that was never doing work: a
 * two-line title (already on screen in the paper), a separate progress-bar
 * row, a whole left column, and finally the width the pill row needed to sit
 * on one line — three pills across are 340px, which was wider than the number
 * map that came before them.
 *
 * A vertical rail is the right shape for this: a stage has few parts, so
 * stacking them costs 32px of width and 96px of height, and the height is
 * free because the column sits beside a passage that is taller than the
 * viewport anyway. The number is the only thing shown — the title is in the
 * paper — and it moves to the accessible name along with the count.
 *
 * HORIZONTAL below `lg`. The rail is `flex-col` unconditionally, which is
 * correct in the two-column layout and wrong in the one-column layout the same
 * component also renders into: below `lg` the grid drops to a single column,
 * so the `aside` becomes a full-width row UNDER the passage and `flex-col`
 * stacked four 44px targets down a 906px column. A 194px-tall ribbon of
 * buttons, horizontally centred in the middle of nowhere, below content the
 * candidate had already scrolled past.
 *
 * So below `lg` it is `flex-row` with `justify-center` — a short centred strip
 * that reads as a stepper. `flex-wrap` keeps a stage with many parts from
 * overflowing, and it is the same argument as the exam palette: wrapping IS
 * the fit algorithm, so no measurement pass is needed.
 *
 * `self-start` on the `aside` means the strip sits directly under the paper
 * instead of being stretched, which is what left it floating mid-column.
 *
 * The button is 44px and the VISIBLE chip inside it is 32px. A 32px target is
 * below the 44px touch guideline and painful on a phone, but widening the chip
 * would undo the compaction this rail exists for. So the button is the hit
 * area and carries no chrome, and the inner span draws the border, the fill
 * and the number. The two are concentric, so nothing shifts visually — the
 * extra 6px per side is transparent and only clickable.
 */
export function PracticeSectionRail({
  parts,
  activeIndex,
  answeredByPart,
  onSelect,
}: PracticeSectionRailProps) {
  return (
    <nav
      aria-label="Sections"
      className="flex flex-row flex-wrap items-center justify-center gap-1.5 lg:flex-col lg:justify-start"
    >
      {parts.map((part, index) => {
        const { answered, total } = answeredByPart.get(index) ?? {
          answered: 0,
          total: 0,
        };
        const done = total > 0 && answered === total;
        const pct = total > 0 ? Math.round((answered / total) * 100) : 0;
        const active = index === activeIndex;
        const label = partLabel(part);
        // Titles arrive in two shapes and BOTH already contain the label, so
        // the prefix has to be stripped or the accessible name reads
        // "Section 1, Section 1 — Notices and advertisements". The single
        // expression covers the module form ("Reading Passage 1 — …"), the
        // listening/writing form ("Part 1 — …") and the plain section form
        // ("Section 1 — …"), which the previous two patterns both missed —
        // the rail is used by reading practice, where every button was
        // announced with its number doubled.
        const detail = part.title
          ? part.title
              .replace(
                /^(Reading|Listening|Writing)\s*(Passage|Section|Task)?\s*\d*\s*[—–-]\s*/i,
                "",
              )
              .replace(/^(Part|Section|Task)\s*\d+\s*[—–-]\s*/i, "")
              .trim()
          : "";

        // The button shows the number only, so the name has to spell out what
        // the number means. `partLabel` is "Section 1" / "Part 1" / "Task 1";
        // its own trailing number is dropped so the name is not "1, Section 1".
        const bare = label.replace(/^(Section|Part|Task)\s*/i, "");
        const spoken = detail
          ? `${label}, ${detail}, ${answered} of ${total} answered`
          : `${label}, ${answered} of ${total} answered`;

        return (
          <button
            key={part.sectionId}
            type="button"
            onClick={() => onSelect(index)}
            aria-current={active ? "true" : undefined}
            aria-label={spoken}
            title={detail || label}
            className="group flex size-11 cursor-pointer items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
          >
            {/* The visible chip. `isolate` + `overflow-hidden` keep the
                progress fill clipped to the rounded corners, which is why the
                fill cannot simply be moved onto the button itself. */}
            <span
              className={`relative isolate flex size-8 items-center justify-center overflow-hidden rounded-xl text-xs font-semibold tabular-nums ${
                active
                  ? "bg-navy text-white shadow-[0_2px_6px_-2px_rgba(11,22,48,0.4)]"
                  : "bg-surface text-navy ring-1 ring-inset ring-line group-hover:ring-navy/40"
              }`}
            >
              {bare}
              {/* The fill IS the progress bar, behind the number. It costs no
                  extra height and makes a part's progress readable without
                  opening it. Brand red at completion so "done" is a colour AND a
                  fill, never colour alone. */}
              <span
                aria-hidden
                className={`absolute inset-x-0 bottom-0 -z-10 transition-[height] duration-300 ease-out ${
                  done ? "bg-brand/30" : "bg-navy/10"
                }`}
                style={{ height: `${pct}%` }}
              />
            </span>
          </button>
        );
      })}
    </nav>
  );
}
