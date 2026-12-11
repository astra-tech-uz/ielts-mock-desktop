import { useRef } from "react";
import type { KeyboardEvent } from "react";
import type { StagePart } from "../model/types";
import { wordTargetFor } from "../model/writing-words";

export interface WritingTaskTab {
  part: StagePart;
  /** Words written so far. */
  words: number;
}

/**
 * Task 1 / Task 2 switcher for the writing stage.
 *
 * Writing is one stage holding both tasks, and a candidate may open either
 * first and move between them freely — the real exam does not impose an order.
 * So this is a `tablist`: one visible surface, two tasks, and the task prompt
 * and editor swap underneath.
 *
 * Design decisions worth keeping:
 *
 *  - **Not the reading rail.** That is a vertical strip for navigating
 *    passages, where the position carries meaning. Writing tasks are two peer
 *    alternatives of equal standing, read left to right like a form, so a
 *    horizontal segmented control is the honest shape. It also keeps the
 *    switcher in the same optical position as the reading pills were.
 *
 *  - **Word count on every tab.** With two tasks, "which one did I write?" is
 *    a real question, and a blank editor is indistinguishable from an unwritten
 *    one until you switch. The badge answers it without opening anything. It
 *    is `aria-hidden` because the tab's accessible name already states it.
 *
 *  - **Completed is marked by colour AND a tick.** A candidate with reduced
 *    colour discrimination cannot rely on the green alone, and "done" is
 *    exactly the kind of state that must not be colour-only.
 *
 *  - **Roving tabindex WITH arrow keys — these are one mechanism.** A `tablist`
 *    puts only the selected tab in the tab order (`tabIndex` 0 vs -1) so Tab
 *    moves *past* the switcher to the essay, not between the two tasks. That is
 *    the correct pattern, but it is only half of it: the inactive tab is then
 *    reachable ONLY by the arrow keys, so without a keydown handler Task 2 was
 *    unreachable for a keyboard user — verified, the Tab order simply skipped
 *    it. Roving tabindex and arrow keys ship together or not at all.
 *
 *  - **Selection follows focus.** There is no separate "activate" step. WAI-ARIA
 *    allows automatic activation for tabs whose panels are cheap to show, which
 *    these are — and requiring Enter as well would mean arrow keys move focus
 *    without telling the candidate what they now have open.
 *
 *  - **Only the active panel is rendered.** Unlike a stock tabs example, the
 *    inactive panel is unmounted rather than hidden with `hidden`. That is
 *    safe *because* the essay lives in the shell's `answers` map, not in the
 *    DOM — unmounting cannot discard a draft. The alternative (rendering both)
 *    would mean two TipTap editors and two live word counts for no gain.
 */
export function WritingTaskTabs({
  tabs,
  activeIndex,
  onSelect,
}: {
  tabs: WritingTaskTab[];
  activeIndex: number;
  onSelect: (index: number) => void;
}) {
  // Declared before the `tabs.length < 2` early return: a conditional hook
  // would break the rules of hooks the moment a single-task version appeared.
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);

  if (tabs.length < 2) return null;

  /**
   * WAI-ARIA tabs keyboard support. Left/Up and Right/Down move and wrap,
   * Home/End jump to the ends. Focus follows selection, and the target is
   * focused imperatively because React will not move focus for us.
   */
  const onKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const last = tabs.length - 1;
    let next: number;
    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        next = index === last ? 0 : index + 1;
        break;
      case "ArrowLeft":
      case "ArrowUp":
        next = index === 0 ? last : index - 1;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = last;
        break;
      default:
        return;
    }
    event.preventDefault();
    onSelect(next);
    buttons.current[next]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label="Writing task"
      className="inline-flex max-w-full flex-wrap items-stretch gap-1 rounded-2xl bg-current/[0.04] p-1"
    >
      {tabs.map((tab, index) => {
        const target = wordTargetFor(tab.part);
        const done = tab.words >= target;
        const started = tab.words > 0;
        const active = index === activeIndex;
        // "Graph description" / "Opinion essay" — the type, not the title,
        // which already reads "Writing Task 1 — …".
        // A bare "Writing Task 1" title has no type at all, and printing it
        // next to "Task 1" read as "Task 1 Writing Task 1".
        const stripped = tab.part.title
          ?.replace(/^Writing\s+Task\s*\d+\s*(?:[—–:-]\s*)?/i, "")
          .trim();
        const kind = stripped ? stripped : null;
        return (
          <button
            key={tab.part.sectionId}
            ref={(el) => {
              buttons.current[index] = el;
            }}
            type="button"
            role="tab"
            id={`writing-tab-${tab.part.partNumber}`}
            aria-selected={active}
            aria-controls={`writing-panel-${tab.part.partNumber}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onSelect(index)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl px-4 py-2 text-left ${
              active
                ? "bg-surface text-navy shadow-[0_1px_3px_rgba(11,22,48,0.12)]"
                : "text-current/70 hover:bg-current/[0.05] hover:text-current"
            }`}
          >
            <span className="text-sm font-semibold">
              Task {tab.part.partNumber}
            </span>
            {kind ? (
              <span
                className={`hidden text-xs sm:inline ${
                  active ? "text-muted" : "text-current/60"
                }`}
              >
                {kind}
              </span>
            ) : null}
            {/*
              A started task must never be mistakable for an untouched one.
              `67/150` and `0/250` are different, but that difference is a number
              the candidate has to read and compare — and the number for a
              barely-started task (1/250) looks like the empty state at a
              glance. The dot settles it without adding a word.
            */}
            {started ? (
              <span
                aria-hidden
                className={`size-1.5 shrink-0 rounded-full ${
                  active ? "bg-navy/60" : "bg-current/40"
                }`}
              />
            ) : null}
            <span
              aria-hidden
              className={`ml-1 flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                done
                  ? active
                    ? "bg-navy/[0.07] text-navy"
                    : "bg-current/[0.07] text-current"
                  : active
                    ? "bg-canvas text-muted"
                    : "text-current/60"
              }`}
            >
              {done ? (
                <svg
                  viewBox="0 0 12 12"
                  aria-hidden
                  className="size-3 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M2 6.5 4.5 9 10 3" />
                </svg>
              ) : null}
              {tab.words}/{target}
            </span>
            <span className="sr-only">
              {done
                ? "meets the minimum length"
                : `${target - tab.words} words below the minimum`}
              {started ? "" : ", not started"}
            </span>
          </button>
        );
      })}
    </div>
  );
}
