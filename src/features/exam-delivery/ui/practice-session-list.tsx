import { Link } from "react-router";
import { ROUTES } from "@/shared/config";
import { CandidateEmpty, StatusBadge } from "@/shared/ui";
import type { OpenSession } from "../model/types";
import {
  EntryWindowChip,
  entryWindowState,
  formatDay,
} from "./entry-window";

function moduleLabel(module: string): string {
  return module.charAt(0).toUpperCase() + module.slice(1);
}

/**
 * Candidate: practice sittings assigned by staff.
 *
 * Structurally identical to the exam list — same row, same entry-window chip,
 * same "cannot have started before the window opened" reasoning — because a
 * practice is now an ordinary scheduled sitting. The only differences are the
 * wording and the untimed marker, which is information the exam rows never
 * need.
 */
export function PracticeSessionList({ sessions }: { sessions: OpenSession[] }) {
  if (sessions.length === 0) {
    return (
      <CandidateEmpty
        scene="practice"
        title="No practice assigned yet"
        description="Practice papers from your exam centre land here. Take them at your own pace, as often as they allow."
      />
    );
  }

  return (
    <div className="divide-y divide-hairline">
      {sessions.map((s) => {
        const started = s.myRegistrationStatus === "in_progress";
        const finished = s.myRegistrationStatus === "completed";
        const window = entryWindowState(s.entryOpensDay, s.entryClosesDay);
        // Only "upcoming" is safe to block client-side: a candidate cannot have
        // started before the window opened, while "closed" keeps the link so a
        // started candidate can still resume (the server decides).
        //
        // A COMPLETED sitting is excluded for a different reason. It used to
        // fall through to the `started ? "Continue" : "Start"` branch and offer
        // "Start", which is a link into a finished registration: the server
        // answers `current-section` with 404 "All sections completed", so the
        // candidate was sent to a dead-end error page for work they had already
        // handed in. Completed sittings belong in "My practice", where the
        // result and the answer review are one click away.
        const blocked = window === "upcoming";
        return (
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
                {s.testVersion?.name ?? "Practice"}
                {" · "}
                {s.untimedDefault ? (
                  <span className="font-medium text-navy">Untimed</span>
                ) : (
                  s.flowConfig
                    .filter((flow) => flow.step !== "break")
                    .map(
                      (flow) =>
                        `${moduleLabel(flow.step)} ${flow.duration_min} min`,
                    )
                    .join(", ")
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 md:justify-end">
              <StatusBadge status={s.myRegistrationStatus} />
              <EntryWindowChip
                opens={s.entryOpensDay}
                closes={s.entryClosesDay}
              />
              {blocked ? (
                <button
                  disabled
                  title="Entry has not opened yet"
                  className="min-h-11 cursor-not-allowed rounded-xl bg-canvas px-4 py-2 text-xs font-semibold text-muted"
                >
                  Entry opens{" "}
                  {s.entryOpensDay ? formatDay(s.entryOpensDay) : ""}
                </button>
              ) : finished ? (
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
                  {started ? "Continue" : "Start"}
                </Link>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
