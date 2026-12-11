import { Link } from "react-router";
import { ROUTES } from "@/shared/config";
import { CandidateEmpty } from "@/shared/ui";
import type { OpenSession } from "../model/types";
import {
  EntryWindowChip,
  entryWindowState,
  formatDay,
} from "./entry-window";

function moduleLabel(module: string): string {
  return module.charAt(0).toUpperCase() + module.slice(1);
}

/** Candidate-facing list of exam sessions assigned by staff. */
export function SessionList({ sessions }: { sessions: OpenSession[] }) {
  if (sessions.length === 0) {
    return (
      <CandidateEmpty
        scene="calendar"
        title="No exams booked yet"
        description="When your exam centre books you a sitting, it appears here with its date and a button to start."
      />
    );
  }

  return (
    <div className="divide-y divide-hairline">
      {sessions.map((s) => (
        <div
          key={s.id}
          className="rise-in grid gap-4 px-5 py-5 transition-colors hover:bg-canvas/50 md:grid-cols-[minmax(0,1fr)_auto] md:items-center sm:px-6"
        >
          <div className="min-w-0">
            <p className="text-sm font-semibold text-navy">
              {s.name ?? (
                <span className="capitalize">
                  {s.moduleType.replace("_", " ")}
                </span>
              )}
              <span className="mx-1.5 font-normal text-muted/50">
                {"\u00b7"}
              </span>
              <span className="font-normal text-muted">{formatDay(s.examDate)}</span>
            </p>
            {s.location && <p className="text-xs text-muted">{s.location}</p>}
            <p className="mt-1 text-xs text-muted">
              {s.flowConfig
                .filter((flow) => flow.step !== "break")
                .map(
                  (flow) =>
                    `${moduleLabel(flow.step)} ${flow.duration_min} min`,
                )
                .join(", ")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 md:justify-end">
            <EntryWindowChip opens={s.entryOpensDay} closes={s.entryClosesDay} />
            {/* Only "upcoming" is safe to block client-side: a candidate cannot
              have started before the window opened, while "closed" keeps the
              link so started candidates can resume (the server decides). */}
            {s.myRegistrationId &&
            entryWindowState(s.entryOpensDay, s.entryClosesDay) === "upcoming" ? (
              <button
                disabled
                title="Entry has not opened yet"
                className="min-h-11 cursor-not-allowed rounded-xl bg-canvas px-4 py-2 text-xs font-semibold text-muted"
              >
                Entry opens{" "}
                {s.entryOpensDay ? formatDay(s.entryOpensDay) : ""}
              </button>
            ) : s.myRegistrationStatus === "completed" ? (
              /* A finished sitting must not link into delivery: the server
                 answers `current-section` with 404 "All sections completed", so
                 "Go to exam" was a route to a dead-end error. The answer review
                 is where a candidate who has already sat actually wants to go. */
              <Link
                to={ROUTES.candidate.answers(s.myRegistrationId)}
                className="inline-flex min-h-11 cursor-pointer items-center rounded-xl px-4 text-sm font-semibold text-navy ring-1 ring-inset ring-line hover:bg-canvas hover:ring-line-strong/60 active:scale-[0.98]"
              >
                Review answers
              </Link>
            ) : (
              <Link
                to={`/exams/${s.myRegistrationId}`}
                className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-navy px-4 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(11,22,48,0.2)] hover:bg-navy-light active:scale-[0.98]"
              >
                Go to exam
              </Link>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
