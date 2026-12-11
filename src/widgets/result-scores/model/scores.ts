import type { PracticeModuleResult } from "@/entities/certificate";

/** Display names for the delivery modules, in exam order. */
export const MODULE_LABEL: Record<string, string> = {
  listening: "Listening",
  reading: "Reading",
  writing: "Writing",
  speaking: "Speaking",
};

/** Canonical order. Practices omit modules they do not contain. */
const MODULE_ORDER = ["listening", "reading", "writing", "speaking"] as const;

/** Sorts a practice breakdown into exam order so a card reads consistently. */
export function sortModules(modules: PracticeModuleResult[]): PracticeModuleResult[] {
  return [...modules].sort(
    (a, b) =>
      MODULE_ORDER.indexOf(a.module as (typeof MODULE_ORDER)[number]) -
      MODULE_ORDER.indexOf(b.module as (typeof MODULE_ORDER)[number]),
  );
}

/**
 * `38/40` when the module is countable.
 *
 * A teacher-graded module (Writing) has no question total, so it reports the
 * band alone. `0/0` would be worse than useless — it reads as "you answered
 * nothing" for work that was graded on essay quality.
 */
export function formatRawScore(module: PracticeModuleResult): string | null {
  if (module.total == null) return null;
  return `${module.rawScore ?? 0}/${module.total}`;
}

/**
 * The line a module tile shows under its name.
 *
 * The band is preferred, because a teacher-graded module has no raw score and
 * the band is the only figure it has. A countable module falls back to the
 * raw score so an unconverted one still reports something. Returns `null` only
 * when the module has neither — a module that has been attempted but not yet
 * graded — and the caller renders that as a pending state.
 *
 * Kept as one function because the choice is not obvious from the call site:
 * showing "Awaiting grading" next to an existing band is a self-contradiction,
 * which is exactly the bug this replaced.
 */
export function formatModuleValue(module: PracticeModuleResult): {
  value: string;
  /** True when there is genuinely no figure yet, rather than a fallback. */
  pending: boolean;
} {
  if (module.band != null) return { value: `Band ${module.band.toFixed(1)}`, pending: false };
  const raw = formatRawScore(module);
  if (raw != null) return { value: raw, pending: false };
  return { value: "Awaiting grading", pending: true };
}

/** Percentage of available points, for the progress meter. */
export function rawScorePercent(module: PracticeModuleResult): number | null {
  if (module.total == null || module.total <= 0) return null;
  return Math.min(100, Math.round(((module.rawScore ?? 0) / module.total) * 100));
}

/** `allScored` for an exam: every one of the four bands present. */
export function isFullyScored(bands: Map<string, number>, overall: number | null): boolean {
  return (
    overall != null && (["listening", "reading", "writing", "speaking"] as const).every((module) => bands.has(module))
  );
}
