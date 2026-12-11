import type { StagePart } from "./types";

/**
 * Word arithmetic for the writing stage.
 *
 * These live in the model layer, not next to the tab component, because the
 * word target is a rule about the exam rather than about how the switcher
 * looks: the submit-confirmation dialog needs it to warn about a short task,
 * and it has no business importing from `ui` to get a number.
 *
 * Both writing tasks are in one stage, so the target is per task and both are
 * reported to the candidate at once. Getting this wrong is silent — the server
 * grades whatever arrived — so the counting is deliberately the naive
 * whitespace split, matching what the candidate sees in the counter.
 */

/** Minimum words for a writing task. Task 2 is worth twice Task 1. */
export function wordTargetFor(part: StagePart): number {
  return part.partNumber === 2 ? 250 : 150;
}

/** Words currently written in a task, or 0 when blank or undefined. */
export function countWords(essay: string | undefined): number {
  const trimmed = essay?.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}
