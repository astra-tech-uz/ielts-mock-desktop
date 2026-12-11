import { Link } from "react-router";
import { useAuthStore } from "@/app/stores/auth.store";
import { QueryState } from "@/shared/ui";
import { useStaggerReveal } from "@/shared/model";
import { ROUTES } from "@/shared/config";
import { useMyRegistrations } from "@/features/exam-delivery/model/use-exam";
import {
  sittingKind,
  type ExamSession,
  type Registration,
} from "@/features/exam-delivery/model/types";
import { MockyCard, type MockyState } from "./mocky-card";
import { dayOf, formatDay, localToday } from "@/shared/lib/local-date";

function ActionRow({
  to,
  title,
  description,
}: {
  to: string;
  title: string;
  description: string;
}) {
  return (
    <Link
      to={to}
      className="group flex min-h-16 items-center justify-between gap-4 border-b border-hairline px-2 py-4 hover:bg-canvas/80"
    >
      <span>
        <span className="block text-sm font-semibold text-navy">{title}</span>
        <span className="mt-0.5 block text-sm text-muted">{description}</span>
      </span>
      <span
        aria-hidden
        className="text-lg text-muted transition-transform duration-200 group-hover:translate-x-1 group-hover:text-navy"
      >
        →
      </span>
    </Link>
  );
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-1 text-base font-semibold text-navy">{children}</h2>;
}

/**
 * The candidate's next (or in-progress) exam, as the one branded surface on
 * the home page: a navy card with the date set large and a single white call
 * to action. Everything else on the page stays quiet so this reads first.
 */
function NextExamCard({
  eyebrow,
  session,
  cta,
}: {
  eyebrow: string;
  session: ExamSession;
  cta: { to: string; label: string };
}) {
  return (
    <section className="on-dark relative overflow-hidden rounded-3xl bg-navy px-6 py-7 text-white shadow-[0_24px_48px_-28px_rgba(11,22,48,0.6)] sm:px-8 sm:py-8">
      {/* A single soft light in the corner gives the surface depth without a
          pattern or a gradient band. Decorative only. */}
      <span
        aria-hidden
        className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-white/[0.06] blur-2xl"
      />
      <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-medium text-white/70">
            <span aria-hidden className="size-1.5 rounded-full bg-brand" />
            {eyebrow}
          </p>
          {/* The sitting's name leads when it has one: several sittings can
              share a day, and a date alone did not say which to resume. */}
          {/* Names can be long; two calm lines at most, full name on hover. */}
          <p
            title={session.name ?? undefined}
            className="mt-3 line-clamp-2 text-xl font-semibold tracking-tight text-balance sm:text-2xl"
          >
            {session.name ?? formatDay(session.examDate, "full")}
          </p>
          {session.name && (
            <p className="mt-1 text-sm text-white/80">
              {formatDay(session.examDate, "full")}
            </p>
          )}
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm text-white/65">
            <span className="capitalize">
              {session.moduleType.replace("_", " ")}
            </span>
            {session.location && (
              <>
                <span aria-hidden className="text-white/30">
                  {"·"}
                </span>
                <span>{session.location}</span>
              </>
            )}
          </p>
        </div>
        <Link
          to={cta.to}
          className="group inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-navy shadow-[0_2px_8px_-2px_rgba(0,0,0,0.3)] hover:bg-white/90 active:scale-[0.98]"
        >
          {cta.label}
          <span
            aria-hidden
            className="transition-transform duration-200 group-hover:translate-x-0.5"
          >
            →
          </span>
        </Link>
      </div>
    </section>
  );
}

function CandidateOverview() {
  const registrations = useMyRegistrations();
  if (registrations.isLoading || registrations.isError) {
    return (
      <QueryState
        label="Assessments"
        isLoading={registrations.isLoading}
        isError={registrations.isError}
        error={registrations.error}
        onRetry={() => void registrations.refetch()}
      />
    );
  }

  const examRegistrations = (registrations.data ?? []).filter(
    (registration) =>
      sittingKind(registration) === "exam" &&
      registration.status !== "cancelled",
  );
  const practiceRegistrations = (registrations.data ?? []).filter(
    (registration) =>
      sittingKind(registration) === "practice" &&
      registration.status !== "cancelled",
  );
  const activeExam = examRegistrations.find(
    (registration) => registration.status === "in_progress",
  );

  const today = localToday();
  // Still enterable: the exam day has not passed, or its entry window is
  // open later than the exam day itself.
  const stillOpen = (registration: Registration) => {
    const session = registration.examSession;
    if (!session) return false;
    const lastDay = session.entryClosesDay ?? session.examDate;
    return dayOf(session.examDate) >= today || dayOf(lastDay) >= today;
  };
  const nextAssignedExam = examRegistrations
    .filter(
      (registration) =>
        registration.status === "registered" && stillOpen(registration),
    )
    .sort((a, b) =>
      (a.examSession?.examDate ?? "").localeCompare(
        b.examSession?.examDate ?? "",
      ),
    )[0];

  const completedExams = examRegistrations.filter(
    (registration) => registration.status === "completed",
  ).length;
  const missedExams = examRegistrations.filter(
    (registration) =>
      registration.status === "registered" && !stillOpen(registration),
  ).length;
  // The side counts match what the Assigned pages list: sittings still
  // waiting to be started, not every registration ever made (which read as
  // "7 assigned" next to a list of one). Started exams live under My exams.
  const waitingExams = examRegistrations.filter(
    (registration) =>
      registration.status === "registered" &&
      registration.examSession?.status === "scheduled" &&
      stillOpen(registration),
  ).length;
  const waitingPractices = practiceRegistrations.filter(
    (registration) =>
      (registration.status === "in_progress" ||
        registration.status === "registered") &&
      (registration.examSession?.status === "scheduled" ||
        registration.examSession?.status === "in_progress"),
  ).length;

  const next = activeExam?.examSession
    ? { reg: activeExam, session: activeExam.examSession }
    : nextAssignedExam?.examSession
      ? { reg: nextAssignedExam, session: nextAssignedExam.examSession }
      : undefined;

  const mocky: MockyState = activeExam
    ? "in_progress"
    : next && dayOf(next.session.examDate) === today
      ? "today"
      : next
        ? "upcoming"
        : waitingPractices > 0
          ? "practice"
          : completedExams > 0
            ? "done"
            : "idle";

  return (
    <div data-reveal className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="space-y-8">
        {next ? (
          <NextExamCard
            eyebrow={
              next.reg.status === "in_progress"
                ? "Exam in progress"
                : "Your next exam"
            }
            session={next.session}
            cta={{
              to:
                next.reg.status === "in_progress"
                  ? ROUTES.candidate.exam(next.reg.id)
                  : ROUTES.candidate.exams,
              label:
                next.reg.status === "in_progress"
                  ? "Resume exam"
                  : "View assignment",
            }}
          />
        ) : (
          <div className="rounded-3xl border border-hairline bg-surface px-6 py-6 sm:px-8">
            {/*
              The old copy was a single unconditional "No upcoming exam is
              assigned / Your exam center will add you when a sitting is
              ready." Shown next to an "Assigned exams 2" total it read as a
              contradiction — the candidate genuinely HAS two assigned exams,
              they have simply been sat, and the tell-tale "we will add you
              later" sends them somewhere that will never help. The two states
              are now distinguished: nothing assigned at all vs. assigned but
              already completed, and the second one points at the page that
              actually holds the answers.
            */}
            {/* Counted by status, not by "has any registration": a sitting
                whose day passed unsat is not a completed exam. */}
            {completedExams > 0 ? (
              <>
                <p className="text-sm font-semibold text-navy">
                  {missedExams > 0
                    ? "No exam is waiting for you"
                    : "You have sat every assigned exam"}
                </p>
                <p className="mt-1 text-sm text-muted">
                  {completedExams === 1
                    ? "You have completed 1 exam."
                    : `You have completed ${completedExams} exams.`}
                  {missedExams > 0
                    ? ` ${missedExams === 1 ? "1 assigned exam was" : `${missedExams} assigned exams were`} not taken before entry closed.`
                    : ""}{" "}
                  Open one to review your answers and results.
                </p>
                <Link
                  to={ROUTES.candidate.participatedExams}
                  className="group mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-navy px-4 text-sm font-semibold text-white hover:bg-navy-light active:scale-[0.98]"
                >
                  Review completed exams
                  <span aria-hidden>→</span>
                </Link>
              </>
            ) : missedExams > 0 ? (
              <>
                <p className="text-sm font-semibold text-navy">
                  No exam is waiting for you
                </p>
                <p className="mt-1 text-sm text-muted">
                  {missedExams === 1
                    ? "Your assigned exam was not taken before entry closed."
                    : `Your ${missedExams} assigned exams were not taken before entry closed.`}{" "}
                  Contact your exam center to book another sitting.
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-navy">
                  No exam is assigned yet
                </p>
                <p className="mt-1 text-sm text-muted">
                  Your exam center will add you when a sitting is ready.
                </p>
              </>
            )}
          </div>
        )}

        <section>
          <SectionHeading>Your workspace</SectionHeading>
          <div className="mt-3 overflow-hidden rounded-2xl border border-hairline bg-surface px-4 [&>a:last-child]:border-b-0">
            <ActionRow
              to={ROUTES.candidate.exams}
              title="Assigned exams"
              description="Review the sittings your exam center has assigned."
            />
            <ActionRow
              to={ROUTES.candidate.participatedExams}
              title="My exams"
              description="Resume an exam or open submitted answers."
            />
            <ActionRow
              to={ROUTES.candidate.practices}
              title="Assigned practices"
              description="Open a practice sitting your exam center has assigned."
            />
            <ActionRow
              to={ROUTES.candidate.participatedPractices}
              title="My practice"
              description="Continue or review a practice you started."
            />
            <ActionRow
              to={ROUTES.candidate.results}
              title="Results"
              description="View published results and download certificates."
            />
          </div>
        </section>
      </div>
      <div className="h-fit space-y-4">
        <aside className="rounded-2xl border border-hairline bg-surface px-6 py-5">
          <p className="text-sm font-medium text-muted">Assigned exams</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums tracking-tight text-navy">
            {waitingExams}
          </p>
          <p className="mt-1 text-sm text-muted">Waiting to be started.</p>
          <p className="mt-5 border-t border-hairline pt-5 text-sm font-medium text-muted">
            Assigned practices
          </p>
          <p className="mt-1 text-3xl font-semibold tabular-nums tracking-tight text-navy">
            {waitingPractices}
          </p>
          <p className="mt-1 text-sm text-muted">Ready to start or continue.</p>
        </aside>
        <MockyCard state={mocky} />
      </div>
    </div>
  );
}

export function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const revealRef = useStaggerReveal<HTMLDivElement>([Boolean(user)]);
  if (!user) return null;

  return (
    <div ref={revealRef} className="space-y-8">
      <header className="max-w-2xl" data-reveal>
        <h1 className="text-3xl font-semibold tracking-tight text-navy">
          Your assessments
        </h1>
        <p className="mt-2 text-base leading-relaxed text-muted">
          See assigned exams, continue practice, and review results.
        </p>
      </header>

      <CandidateOverview />
    </div>
  );
}
