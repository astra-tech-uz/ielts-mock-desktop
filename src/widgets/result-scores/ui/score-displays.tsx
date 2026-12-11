import type { PracticeModuleResult } from "@/entities/certificate";
import { MODULE_LABEL, formatModuleValue, rawScorePercent, sortModules } from "../model/scores";

/**
 * A practice result's headline: raw score out of the total actually
 * available, per module the candidate attempted.
 *
 * Why not an overall band: a practice is an arbitrary subset of modules, so
 * averaging two or three hand-picked skills is not an IELTS score and would
 * invite a comparison it cannot support. `38/40` stays meaningful whatever the
 * practice contains — a 12-question drill and a full 40-question paper are
 * both legible.
 *
 * The band, where one exists, is deliberately secondary: it is the exam's
 * currency, offered here as a reference point, not as the headline.
 */
export function PracticeScoreGrid({ modules }: { modules: PracticeModuleResult[] }) {
  const ordered = sortModules(modules);
  if (ordered.length === 0) {
    return (
      <p className="text-sm text-muted">
        No scored sections yet — results appear once each part is submitted and graded.
      </p>
    );
  }

  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {ordered.map((module) => {
        const percent = rawScorePercent(module);
        // One figure per tile. Showing the band in the header *and* a pending
        // placeholder below it read as a contradiction — a module cannot be
        // graded and awaiting grading at once.
        const { value, pending } = formatModuleValue(module);
        return (
          <li key={module.module} className="rounded-xl bg-canvas px-4 py-3.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-semibold text-navy">{MODULE_LABEL[module.module] ?? module.module}</span>
              {/* Only a countable module gets a meter: a teacher-graded one has
                  no denominator, so any bar would be invented. */}
              {percent == null && !pending && <span className="text-xs text-muted">Teacher-graded</span>}
            </div>

            <p
              className={
                pending ? "mt-1 text-base font-medium text-muted" : "mt-1 text-2xl font-semibold tabular-nums tracking-tight text-navy"
              }
            >
              {value}
            </p>

            {/* The meter is the one place a proportion is shown: it makes a
                weak section obvious at a glance, which is the whole point of
                drilling one skill. Hidden when there is nothing to measure. */}
            {percent != null && (
              <div
                className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-navy/[0.08]"
                role="img"
                aria-label={`${percent}% correct`}
              >
                <div className="h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * An exam result's headline: the four IELTS bands plus the overall.
 *
 * Kept deliberately separate from `PracticeScoreGrid` rather than sharing a
 * component. The two are not variants of one thing — an exam always has four
 * fixed skills and a mean of them, a practice has whatever it contains and no
 * mean — so merging them would need a mode flag on every element and produce
 * a component that reads as neither.
 */
export function ExamScoreChips({ bands, overall }: { bands: Map<string, number>; overall: number | null }) {
  const chip = "flex min-w-16 flex-col items-center rounded-xl bg-canvas px-3 py-2";

  return (
    <div className="flex flex-wrap items-center gap-2">
      {(["listening", "reading", "writing", "speaking"] as const).map((module) => (
        <div key={module} className={chip}>
          <span className="text-[11px] font-medium text-muted">{MODULE_LABEL[module]}</span>
          <span className="text-lg font-semibold tabular-nums text-navy">
            {bands.has(module) ? (
              bands.get(module)!.toFixed(1)
            ) : (
              // "·" read as a missing value or a glitch; say what it is.
              <span className="text-xs font-medium text-muted">Pending</span>
            )}
          </span>
        </div>
      ))}
      {/* The overall earns the filled navy chip only once it exists; a
          pending overall in the loudest chip on the card shouted "nothing
          yet" louder than the scores that are in. */}
      {overall != null ? (
        <div className="flex min-w-16 flex-col items-center rounded-xl bg-navy px-3 py-2 text-white">
          <span className="text-[11px] font-medium text-white/70">Overall</span>
          <span className="text-lg font-semibold tabular-nums text-white">{overall.toFixed(1)}</span>
        </div>
      ) : (
        <div className="flex min-w-16 flex-col items-center rounded-xl border border-dashed border-line-strong px-3 py-2">
          <span className="text-[11px] font-medium text-muted">Overall</span>
          <span className="text-lg font-semibold">
            <span className="text-xs font-medium text-muted">Pending</span>
          </span>
        </div>
      )}
    </div>
  );
}
