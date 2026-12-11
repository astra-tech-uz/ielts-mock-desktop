import { Link } from "react-router";
import {
  CertificateActions,
  useCandidateResults,
} from "@/features/certificates";
import { MODULE_LABEL, formatModuleValue } from "@/widgets/result-scores";
import { ROUTES } from "@/shared/config";
import { getErrorMessage } from "@/shared/api";
import { CandidateEmpty, QueryState, SkeletonLines, StatusBadge } from "@/shared/ui";
import { useMyRegistrations } from "../model/use-exam";
import {
  byNewestSitting,
  sittingKind,
  type Registration,
} from "../model/types";

const MODULE_LETTER: Record<string, string> = {
  listening: "L",
  reading: "R",
  writing: "W",
  speaking: "S",
};

const chip =
  "inline-flex items-center gap-1 rounded-lg bg-canvas px-2 py-0.5 text-xs";

/**
 * Score chips for one completed registration.
 *
 * An exam shows the four fixed bands plus an overall. A practice shows only
 * the modules it actually contained, as `earned/available`, and no overall —
 * a practice is an arbitrary subset of skills, so a fixed four-chip row would
 * show three empty slots and a permanently dead OA.
 */
function BandChips({
  registrationId,
  enabled,
  isPractice,
}: {
  registrationId: string;
  enabled: boolean;
  isPractice: boolean;
}) {
  const results = useCandidateResults(registrationId, enabled);
  if (!enabled) {
    return (
      <p className="text-xs text-muted">
        Scores appear after grading is complete.
      </p>
    );
  }
  if (results.isLoading)
    return <SkeletonLines lines={1} label="Scores" />;
  if (results.isError) {
    return (
      <p role="status" className="text-xs text-brand-dark">
        Scores could not be loaded. Try again later.
      </p>
    );
  }

  if (isPractice) {
    const modules = results.data?.modules ?? [];
    if (modules.length === 0) {
      return <p className="text-xs text-muted">Awaiting grading.</p>;
    }
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {modules.map((module) => {
          // Same single-figure rule as the result card: a band, else the raw
          // score, else "pending". Showing "Band 6.5" and "pending" in the
          // same chip would be a contradiction — a module cannot be graded and
          // ungraded at once.
          const { value, pending } = formatModuleValue(module);
          return (
            <span
              key={module.module}
              className={chip}
              title={MODULE_LABEL[module.module] ?? module.module}
            >
              <span className="font-medium text-muted">
                {MODULE_LETTER[module.module] ??
                  module.module.slice(0, 1).toUpperCase()}
              </span>
              <span className="font-semibold tabular-nums text-navy">
                {pending ? <span className="font-normal text-muted">pending</span> : value}
              </span>
            </span>
          );
        })}
      </div>
    );
  }

  const scores = results.data?.sectionScores ?? [];
  const byModule = new Map(scores.map((s) => [s.module, s.band]));

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {(["listening", "reading", "writing", "speaking"] as const).map((m) => (
        <span key={m} className={chip}>
          <span className="font-medium text-muted">{MODULE_LETTER[m]}</span>
          <span className="font-semibold tabular-nums text-navy">
            {byModule.has(m) ? (
              byModule.get(m)!.toFixed(1)
            ) : (
              <span className="font-normal text-muted">pending</span>
            )}
          </span>
        </span>
      ))}
      <span
        className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs ${
          results.data?.overallBand != null
            ? "bg-navy font-semibold text-white"
            : "bg-canvas text-muted"
        }`}
      >
        Overall{" "}
        {results.data?.overallBand?.toFixed(1) ?? "pending"}
      </span>
    </div>
  );
}

/**
 * Candidate: one row per sitting the candidate has taken (or is taking).
 * Exams show their date/location and link on to results; practices show their
 * title. Both offer the submitted-answers view, which is where a practice's
 * answer key can be reviewed.
 */
export function ParticipatedList({
  kind,
  emptyMessage,
}: {
  kind: "exam" | "practice";
  emptyMessage?: string;
}) {
  const { data, isLoading, isError, error, refetch } = useMyRegistrations();
  const mine = (data ?? []).filter(
    (registration) =>
      sittingKind(registration) === kind &&
      registration.status !== "registered" &&
      registration.status !== "cancelled",
  );

  if (isLoading) {
    return <QueryState label="Your assessments" variant="table" isLoading isError={false} />;
  }

  if (isError) {
    return (
      <div role="alert" className="px-5 py-8 text-center">
        <p className="text-sm font-semibold text-navy">
          Your assessments could not be loaded
        </p>
        <p className="mt-1 text-sm text-muted">{getErrorMessage(error)}</p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-4 min-h-11 rounded-xl px-4 text-sm font-semibold text-navy ring-1 ring-inset ring-line hover:bg-canvas"
        >
          Try again
        </button>
      </div>
    );
  }

  if (mine.length === 0) {
    return (
      <CandidateEmpty
        scene="history"
        title={emptyMessage ?? (kind === "exam" ? "No exams taken yet" : "No practice taken yet")}
        description={
          kind === "exam"
            ? "Once you start an exam it stays here, so you can resume it and later review your answers."
            : "Every practice you start is kept here, with your answers to look back on."
        }
        action={
          <Link to={kind === "exam" ? ROUTES.candidate.exams : ROUTES.candidate.practices} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy px-5 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(11,22,48,0.2)] transition-[transform,background-color] hover:bg-navy-light active:scale-[0.98]">
            {kind === "exam" ? "See assigned exams" : "See assigned practice"}
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="size-4">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </Link>
        }
      />
    );
  }

  // Newest first: practices are dated by when they were started.
  const sorted = mine
    .slice()
    .sort(byNewestSitting);

  return (
    <div className="divide-y divide-hairline">
      {sorted.map((r) => (
        <ParticipatedRow key={r.id} registration={r} kind={kind} />
      ))}
    </div>
  );
}

function ParticipatedRow({
  registration,
  kind,
}: {
  registration: Registration;
  kind: "exam" | "practice";
}) {
  const session = registration.examSession;
  const inProgress =
    registration.status === "registered" ||
    registration.status === "in_progress";
  const results = useCandidateResults(
    registration.id,
    registration.status === "completed",
  );
  const scores = results.data?.sectionScores ?? [];
  const byModule = new Map(scores.map((score) => [score.module, score.band]));
  // Only an exam can be certified, so the practice rows must not offer a
  // certificate action the server would refuse.
  const fullyScored =
    kind === "exam" &&
    results.data?.certificateEligible === true &&
    results.data?.overallBand != null &&
    (["listening", "reading", "writing", "speaking"] as const).every((module) =>
      byModule.has(module),
    );

  return (
    <div className="rise-in flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-5 transition-colors hover:bg-canvas/50 sm:px-6">
      <div className="min-w-56 flex-1">
        <p className="text-sm font-semibold text-navy">
          {kind === "practice"
            ? (session?.testVersion?.name ?? "Practice")
            : session
              ? // The sitting's name when it has one: two sittings on the
                // same day were otherwise indistinguishable.
                (session.name ??
                new Date(session.examDate).toLocaleDateString(undefined, {
                  dateStyle: "medium",
                }))
              : "Exam session"}
          {/* The location gets its own line rather than a `ml-2` span beside
              the date. Tailwind's margin is a *layout* gap: it has no width of
              its own when the text before it wraps, so the date ran straight
              into the venue and read "Oct 4, 2026Greenfield — Hall A". The
              separator is real text rather than `aria-hidden` so it survives
              into the accessible name — hiding it produced "Oct 4, 2026Greenfield". */}
          {kind === "exam" && session?.location && (
            <>
              <span className="mx-1.5 font-normal text-muted/50">
                {"\u00b7"}
              </span>
              <span className="font-normal text-muted">{session.location}</span>
            </>
          )}
        </p>
        <p className="text-xs capitalize text-muted">
          {kind === "practice"
            ? "Practice"
            : (session?.moduleType.replace("_", " ") ?? "Exam")}
          {/* A named sitting shows its name as the title, so the date moves
              here rather than disappearing. */}
          {kind === "exam" && session?.name
            ? ` · ${new Date(session.examDate).toLocaleDateString(undefined, { dateStyle: "medium" })}`
            : ""}
          {" · "}
          {registration.status === "completed"
            ? "Completed"
            : `Started ${new Date(registration.createdAt).toLocaleDateString()}`}
        </p>
        <div className="mt-2">
          <BandChips
            registrationId={registration.id}
            enabled={registration.status === "completed"}
            isPractice={kind === "practice"}
          />
        </div>
      </div>

      {/* Only when the line above does not already say it. For a completed
          sitting that line reads "Completed", so the badge repeated the same
          word in uppercase directly beneath it — two renderings of one fact.
          For an in-progress sitting the line reads "Started <date>", which
          does NOT tell the candidate the current state, so the badge is the
          only thing saying it and stays. */}
      {registration.status !== "completed" && (
        <StatusBadge status={registration.status} />
      )}

      {inProgress && (
        <Link
          to={ROUTES.candidate.exam(registration.id)}
          className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-navy px-4 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(11,22,48,0.2)] hover:bg-navy-light active:scale-[0.98]"
        >
          {registration.status === "in_progress" ? "Resume" : "Start"}
        </Link>
      )}
      {registration.status === "completed" && (
        <Link
          to={ROUTES.candidate.answers(registration.id)}
          className="inline-flex min-h-11 cursor-pointer items-center rounded-xl px-4 text-sm font-semibold text-navy ring-1 ring-inset ring-line hover:bg-canvas hover:ring-line-strong/60 active:scale-[0.98]"
        >
          {registration.examSession?.showAnswers === false ? "View score" : "Review answers"}
        </Link>
      )}
      {/* Results for a practice live on the same page, reached the same way —
          a practice result is a real result, it is simply scored differently. */}
      {registration.status === "completed" && (
        <Link
          to={ROUTES.candidate.results}
          className="inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold text-muted hover:bg-canvas hover:text-navy"
        >
          Results
        </Link>
      )}
      {fullyScored && (
        <CertificateActions
          registrationId={registration.id}
          candidateName={results.data?.candidateName}
          candidateNumber={results.data?.candidateNumber}
          passportNumber={results.data?.passportNumber}
          moduleType={results.data?.moduleType}
          examDate={results.data?.examDate}
          scores={{
            listening: byModule.get("listening"),
            reading: byModule.get("reading"),
            writing: byModule.get("writing"),
            speaking: byModule.get("speaking"),
            overall: results.data?.overallBand ?? 0,
          }}
        />
      )}
    </div>
  );
}
