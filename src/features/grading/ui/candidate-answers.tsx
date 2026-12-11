import { useMemo, useState } from "react";
import { isApiError } from "@/shared/api";
import { Link, useSearchParams } from "react-router";
import { useCandidateResults } from "@/features/certificates";
import { ROUTES } from "@/shared/config";
import { ExamScoreChips, PracticeScoreGrid } from "@/widgets/result-scores";
import { Badge, Card, CardBody, CandidateAnswersSkeleton, SkeletonLines, StatusBadge, StatusScreen } from "@/shared/ui";
import { useAnswerSheet, useRegistrationSubmissions } from "../model/use-grading";
import type {
  AnswerSheetQuestion,
  AnswerSheetSection,
  WritingSubmission,
} from "../api/grading.api";
import { toScreenWording } from "@/features/exam-delivery/model/screen-wording";
import {
  GROUP_LABEL,
  buildSectionContext,
  formatCorrect,
  formatResponse,
  type SectionContext,
} from "../model/answer-format";

const MODULE_TITLE: Record<string, string> = {
  listening: "Listening",
  reading: "Reading",
  writing: "Writing",
  speaking: "Speaking",
};

const MODULE_LETTER: Record<string, string> = {
  listening: "L",
  reading: "R",
  writing: "W",
  speaking: "S",
};

const tabClass = (active: boolean) =>
  `-mb-px inline-flex cursor-pointer items-center gap-1.5 border-b-2 pb-2.5 text-sm font-semibold transition-colors ${
    active
      ? "border-navy text-navy"
      : "border-transparent text-muted hover:text-navy"
  }`;

const tabCount =
  "rounded-md bg-navy/10 px-1.5 py-px text-[11px] font-bold tabular-nums text-navy";

const emptyCard =
  "rounded-xl border border-line-strong bg-surface px-5 py-6 text-sm text-muted";

const bandChip =
  "inline-flex items-center gap-1 rounded-md border border-line px-1.5 py-0.5 text-xs";

/**
 * L/R/W/S + overall chips, mirroring the registration rows.
 *
 * A practice reports raw scores, not bands, so its `sectionScores` is empty by
 * design and every chip used to render as a bare "·". Five empty chips with no
 * legend read as a broken widget rather than as the rule — so the whole row is
 * suppressed when there is nothing to show, and an exam row says so explicitly
 * instead of displaying five dots.
 */
function BandChips({
  results,
}: {
  results: ReturnType<typeof useCandidateResults>["data"];
}) {
  const scores = results?.sectionScores ?? [];
  const byModule = new Map(scores.map((s) => [s.module, s.band]));
  const hasAny = byModule.size > 0 || results?.overallBand != null;

  if (!hasAny) {
    return (
      <p className="text-xs text-muted">
        Band scores appear here once an exam is graded.
      </p>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {(["listening", "reading", "writing", "speaking"] as const).map((m) => (
        <span key={m} className={bandChip}>
          <span className="font-medium text-muted">{MODULE_LETTER[m]}</span>
          <span className="font-bold tabular-nums text-navy">
            {byModule.has(m) ? (
              byModule.get(m)!.toFixed(1)
            ) : (
              <span className="font-normal text-muted">pending</span>
            )}
          </span>
        </span>
      ))}
      <span
        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs ${
          results?.overallBand != null
            ? "border-navy/25 bg-navy/[0.04] font-bold text-navy"
            : "border-line bg-canvas text-muted"
        }`}
      >
        Overall {results?.overallBand?.toFixed(1) ?? "pending"}
      </span>
    </div>
  );
}

// ===== Answer sheet (Listening / Reading) =====

function AnswerSheetQuestionRow({
  q,
  ctx,
  showKey,
  sectionClosed,
}: {
  q: AnswerSheetQuestion;
  ctx: SectionContext;
  /** The section was submitted, so an empty answer is final, not pending. */
  sectionClosed: boolean;
  /** Candidate views of a real exam hide the key (the API omits it too). */
  showKey: boolean;
}) {
  // Multi-select MCQ slots carry composite nodeIds ("card#slot") — resolve
  // the prompt from the card.
  const prompt =
    ctx.prompts.get(q.nodeId) ?? ctx.prompts.get(q.nodeId.split("#")[0]) ?? "";
  const unanswered =
    sectionClosed && q.isCorrect === null && formatResponse(q, ctx) === "—";
  return (
    <tr className="align-top">
      <td className="px-4 py-2.5 font-bold tabular-nums text-navy">
        {q.number}
      </td>
      <td className="px-4 py-2.5 text-ink">
        {prompt || <span className="text-muted">—</span>}
      </td>
      <td className="px-4 py-2.5 font-medium text-navy">
        {unanswered ? (
          <span className="font-normal text-muted italic">No answer</span>
        ) : (
          formatResponse(q, ctx)
        )}
      </td>
      <td className="px-4 py-2.5">
        {unanswered ? (
          // Left blank in a submitted section: scores zero, like a wrong
          // answer. "Not graded yet" suggested a mark was still coming.
          <span className="font-bold text-red-600">
            <span aria-hidden>✗</span>
            <span className="sr-only">No answer</span>
          </span>
        ) : q.isCorrect === null ? (
          <span className="text-xs text-muted">
            <span aria-hidden>·</span>
            <span className="sr-only">Not graded yet</span>
          </span>
        ) : q.isCorrect ? (
          <span className="font-bold text-green-700">
            <span aria-hidden>✓</span>
            {/* The glyph alone is announced as "check mark" at best; the
                explicit word is what a grader actually needs to hear. */}
            <span className="sr-only">Correct</span>
          </span>
        ) : (
          <span className="font-bold text-red-600">
            <span aria-hidden>✗</span>
            <span className="sr-only">Incorrect</span>
          </span>
        )}
      </td>
      {showKey && (
        <td className="px-4 py-2.5 text-muted">
          {formatCorrect(q, ctx) === "—" ? (
            <span className="italic">No key set for this question</span>
          ) : (
            formatCorrect(q, ctx)
          )}
        </td>
      )}
    </tr>
  );
}

function AnswerSheetSectionCard({
  section,
  showKey = true,
}: {
  section: AnswerSheetSection;
  showKey?: boolean;
}) {
  const ctx = useMemo(
    () => buildSectionContext(section.contentJson),
    [section.contentJson],
  );
  const totalPoints = section.groups.reduce(
    (sum, g) => sum + g.questions.reduce((s, q) => s + q.points, 0),
    0,
  );

  return (
    <Card>
      <CardBody className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-navy">
              {MODULE_TITLE[section.module] ?? section.module}
              <span className="font-normal text-muted">
                · Part {section.partNumber}
              </span>
              {section.attempt && (
                <StatusBadge status={section.attempt.status} />
              )}
            </p>
            {section.title && (
              <p className="truncate text-xs text-muted">{section.title}</p>
            )}
          </div>
          <span className="text-xs tabular-nums text-muted">
            {section.attempt == null
              ? "Not submitted"
              : `Raw ${section.attempt.rawScore ?? "—"}/${totalPoints}`}
          </span>
        </div>

        {section.groups.map((g) => (
          <div
            key={g.id}
            className="overflow-hidden rounded-xl border border-line"
          >
            <div className="border-b border-line bg-canvas px-4 py-2.5">
              <p className="text-xs font-semibold text-navy">
                {GROUP_LABEL[g.type] ?? g.type}
              </p>
              {g.instructionsText && (
                <p className="mt-0.5 text-xs leading-snug text-muted">
                  {toScreenWording(g.instructionsText)}
                </p>
              )}
            </div>
            <div
              className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2"
              role="region"
              aria-label={`${GROUP_LABEL[g.type] ?? g.type} answer sheet, scrollable`}
              tabIndex={0}
            >
              <table className="w-full min-w-140 text-sm">
                <caption className="sr-only">
                  Candidate answers for this question group, with the result for
                  each question
                  {showKey ? " and the published answer key" : ""}.
                </caption>
                <thead>
                  <tr className="border-b border-line bg-surface text-left text-[11px] uppercase tracking-wide text-muted">
                    <th scope="col" className="w-10 px-4 py-2 font-semibold">
                      №
                    </th>
                    <th scope="col" className="px-4 py-2 font-semibold">
                      Prompt
                    </th>
                    <th scope="col" className="px-4 py-2 font-semibold">
                      Candidate answer
                    </th>
                    <th scope="col" className="w-14 px-4 py-2 font-semibold">
                      Result
                    </th>
                    {showKey && (
                      <th scope="col" className="px-4 py-2 font-semibold">
                        Correct answer
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {g.questions.map((q) => (
                    <AnswerSheetQuestionRow
                      key={q.id}
                      q={q}
                      ctx={ctx}
                      showKey={showKey}
                      sectionClosed={
                        section.attempt?.status === "submitted" ||
                        section.attempt?.status === "auto_submitted"
                      }
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </CardBody>
    </Card>
  );
}

/**
 * Candidate view of a submitted essay: the essay, and — once a teacher has
 * graded it — the band and the feedback. Grading itself stays on the staff
 * page, so this card has no rubric controls.
 */
function EssayReviewCard({ submission }: { submission: WritingSubmission }) {
  const score = submission.scores?.[0];
  return (
    <Card>
      <CardBody className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-navy">
            Writing Task {submission.section?.partNumber ?? ""}
          </p>
          {score ? (
            <Badge tone="green">
              Band {Number(score.bandScore).toFixed(1)}
            </Badge>
          ) : (
            <Badge tone="amber">Awaiting grading</Badge>
          )}
          <span className="text-xs tabular-nums text-muted">
            {submission.wordCount} words · submitted{" "}
            {new Date(submission.submittedAt).toLocaleDateString()}
          </span>
        </div>
        {score?.feedback && (
          <p className="rounded-lg border border-line bg-canvas px-3 py-2 text-xs italic text-ink">
            “{score.feedback}”
          </p>
        )}
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">
          {submission.essayText}
        </p>
      </CardBody>
    </Card>
  );
}
// ===== Page =====

type AnswersTab = "listening" | "reading" | "writing";

const TABS: AnswersTab[] = ["listening", "reading", "writing"];

/**
 * One sitting from the candidate's own side: read-only answer sheets and
 * essays, with the key only once the API sends it.
 */
export function CandidateAnswers({ registrationId }: { registrationId?: string }) {
  const sheet = useAnswerSheet(registrationId);
  const submissions = useRegistrationSubmissions(registrationId);
  const results = useCandidateResults(registrationId ?? "", Boolean(registrationId));
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const [tab, setTabState] = useState<AnswersTab | null>(
    requestedTab && (TABS as string[]).includes(requestedTab) ? (requestedTab as AnswersTab) : null,
  );
  const setTab = (next: AnswersTab) => {
    setTabState(next);
    setSearchParams(
      (current) => {
        const params = new URLSearchParams(current);
        params.set("tab", next);
        return params;
      },
      { replace: true },
    );
  };

  // Known before the sheet loads, so the error state can still offer a way back.
  const kind = sheet.data?.session.kind ?? "exam";
  const backTo =
    kind === "practice" ? ROUTES.candidate.participatedPractices : ROUTES.candidate.participatedExams;
  const backLabel = kind === "practice" ? "← Back to practices" : "← Back to exams";
  const back = (
    <Link
      to={backTo}
      className="-my-3.5 inline-flex items-center gap-1.5 py-3.5 text-xs font-semibold text-muted transition-colors hover:text-navy"
    >
      {backLabel}
    </Link>
  );

  if (sheet.isLoading) {
    return <CandidateAnswersSkeleton />;
  }
  if (isApiError(sheet.error) && sheet.error.httpStatus === 404) {
    return (
      <StatusScreen
        compact
        eyebrow="Not found"
        title="These answers are not available"
        description="The registration may have been removed, or the link you followed is out of date."
      />
    );
  }
  if (sheet.isError || !sheet.data || !registrationId) {
    return (
      <div className="space-y-4">
        {back}
        <p className="text-sm text-muted">
          Could not load this candidate's answers — the registration may have
          been removed.
        </p>
      </div>
    );
  }

  const { registration, sections } = sheet.data;
  const candidateName =
    results.data?.candidateName ?? registration.candidate?.email ?? "Candidate";
  const showKey = sheet.data.answerKeyAvailable === true;

  // The centre chose scores only for this sitting: no responses, no marking.
  if (sheet.data.answersHidden) {
    const bands = new Map((results.data?.sectionScores ?? []).map((s) => [s.module, s.band]));
    return (
      <div className="space-y-6">
        <header className="space-y-3">
          {back}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h1 className="text-2xl font-bold text-navy">{candidateName}</h1>
            <StatusBadge status={registration.status} />
            {kind === "practice" && (
              <Badge tone="navy">{sheet.data.session.moduleType.replace("_", " ")} practice</Badge>
            )}
          </div>
          <p className="text-sm text-muted">
            Your exam centre shares scores only for this {kind === "practice" ? "practice" : "sitting"}.
          </p>
        </header>
        <Card>
          <CardBody className="px-6 py-5 sm:px-7 sm:py-6">
            <h2 className="mb-4 text-sm font-semibold text-navy">Your score</h2>
            {results.isLoading ? (
              <SkeletonLines lines={2} label="Score" />
            ) : kind === "practice" ? (
              <PracticeScoreGrid modules={results.data?.modules ?? []} />
            ) : bands.size === 0 && results.data?.overallBand == null ? (
              <p className="text-sm text-muted">Your bands appear here once the exam is graded.</p>
            ) : (
              <ExamScoreChips bands={bands} overall={results.data?.overallBand ?? null} />
            )}
          </CardBody>
        </Card>
      </div>
    );
  }

  // Task 1 before Task 2.
  const essays = (submissions.data ?? [])
    .slice()
    .sort((a, b) => (a.section?.partNumber ?? 0) - (b.section?.partNumber ?? 0));
  const listeningSections = sections.filter((s) => s.module === "listening");
  const readingSections = sections.filter((s) => s.module === "reading");
  const active =
    tab ??
    (listeningSections.length
      ? "listening"
      : readingSections.length
        ? "reading"
        : essays.length
          ? "writing"
          : "listening");

  const answerPanel = (module: "listening" | "reading", list: AnswerSheetSection[]) => (
    <section
      role="tabpanel"
      id={`answers-panel-${module}`}
      aria-labelledby={`answers-tab-${module}`}
      className="space-y-4"
    >
      {list.length === 0 ? (
        <p className={emptyCard}>No {MODULE_TITLE[module]} sections in this sitting.</p>
      ) : (
        list.map((s) => <AnswerSheetSectionCard key={s.sectionId} section={s} showKey={showKey} />)
      )}
    </section>
  );

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        {back}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="text-2xl font-bold text-navy">{candidateName}</h1>
          <StatusBadge status={registration.status} />
          {kind === "practice" && (
            <Badge tone="navy">
              {sheet.data.session.moduleType.replace("_", " ")} practice
            </Badge>
          )}
          <BandChips results={results.data} />
        </div>
        <p className="text-sm text-muted">
          Your submitted answers for this{" "}
          {kind === "practice" ? "practice" : "sitting"}. Listening &amp;
          Reading are auto-graded; Writing and Speaking are graded by your
          exam team.
          {!showKey
            ? " Correct answers appear here once your exam centre closes the sitting."
            : null}
        </p>
      </header>

      <div
        className="flex gap-6 border-b border-line"
        role="tablist"
        aria-label="Answer modules"
        onKeyDown={(event) => {
          const index = TABS.indexOf(active);
          const next: Record<string, number> = {
            ArrowRight: (index + 1) % TABS.length,
            ArrowLeft: (index - 1 + TABS.length) % TABS.length,
            Home: 0,
            End: TABS.length - 1,
          };
          if (!(event.key in next)) return;
          event.preventDefault();
          setTab(TABS[next[event.key]]);
        }}
      >
        {TABS.map((mod) => (
          <button
            key={mod}
            type="button"
            role="tab"
            id={`answers-tab-${mod}`}
            aria-selected={active === mod}
            aria-controls={`answers-panel-${mod}`}
            tabIndex={active === mod ? 0 : -1}
            onClick={() => setTab(mod)}
            className={tabClass(active === mod)}
          >
            {MODULE_TITLE[mod]}
            {mod === "writing" && essays.length > 0 && (
              <span className={tabCount}>{essays.length}</span>
            )}
          </button>
        ))}
      </div>

      {active === "listening" && answerPanel("listening", listeningSections)}
      {active === "reading" && answerPanel("reading", readingSections)}
      {active === "writing" && (
        <section
          role="tabpanel"
          id="answers-panel-writing"
          aria-labelledby="answers-tab-writing"
          className="space-y-4"
        >
          {submissions.isLoading && (
            <SkeletonLines lines={4} label="Writing" className="py-4" />
          )}
          {submissions.isError && (
            <p role="alert" className="text-sm text-brand-dark">
              Writing responses could not be loaded. Try again later.
            </p>
          )}
          {!submissions.isLoading && !submissions.isError && essays.length === 0 && (
            <p className={emptyCard}>No essays submitted yet for this registration.</p>
          )}
          {essays.map((s) => (
            <EssayReviewCard key={s.id} submission={s} />
          ))}
        </section>
      )}
    </div>
  );
}
