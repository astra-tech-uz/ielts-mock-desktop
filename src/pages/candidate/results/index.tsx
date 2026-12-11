import { Link } from "react-router";
import { useMyRegistrations } from "@/features/exam-delivery/model/use-exam";
import {
  useCandidateResults,
  useCertificate,
  CertificateActions,
} from "@/features/certificates";
import {
  ExamScoreChips,
  PracticeScoreGrid,
  isFullyScored,
} from "@/widgets/result-scores";
import { ROUTES } from "@/shared/config";
import { getErrorMessage } from "@/shared/api";
import { Badge, CandidateEmpty, CardBody, PagePanel, QueryState, SkeletonLines } from "@/shared/ui";
import {
  byNewestSitting,
  sittingKind,
  type Registration,
} from "@/features/exam-delivery/model/types";

function ReviewAnswersLink({ registrationId }: { registrationId: string }) {
  return (
    <Link
      to={ROUTES.candidate.answers(registrationId)}
      className="inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold text-navy ring-1 ring-inset ring-line hover:bg-canvas hover:ring-line-strong/60 active:scale-[0.98]"
    >
      Review answers
    </Link>
  );
}

/**
 * A completed practice.
 *
 * Its own card rather than a variant of the exam one, because the two report
 * different things. An exam has a fixed four-skill breakdown and a mean of
 * them; a practice has whatever modules it happened to contain and no mean at
 * all. Forcing both into one card needs a mode flag on every element and
 * yields something that reads as neither.
 */
function PracticeResultRow({ registration }: { registration: Registration }) {
  const results = useCandidateResults(registration.id);
  const session = registration.examSession;
  const modules = results.data?.modules ?? [];

  return (
    <article className="rise-in overflow-hidden rounded-2xl border border-hairline bg-surface shadow-[0_1px_2px_rgba(11,22,48,0.04)]">
      <CardBody className="space-y-5 px-6 py-5 sm:px-7 sm:py-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="text-base font-semibold tracking-tight text-navy">
            {session
              ? new Date(session.examDate).toLocaleDateString(undefined, {
                  dateStyle: "long",
                })
              : "Practice"}
          </h2>
          {session?.moduleType && (
            <Badge tone="gray">{session.moduleType.replace("_", " ")}</Badge>
          )}
          <Badge tone="gray">Practice</Badge>
          {session?.location && (
            <span className="text-sm text-muted">{session.location}</span>
          )}
        </div>

        {/* Why a practice is scored differently, stated once, so the absent
            overall chip reads as the rule rather than as a missing value. */}
        <p className="text-xs text-muted">
          Scored on what you answered. Practices vary in length and content, so
          there is no overall band — compare the modules within this practice.
        </p>

        {results.isLoading ? (
          <SkeletonLines lines={3} label="Results" />
        ) : results.isError ? (
          <p role="status" className="text-sm text-brand-dark">
            Results could not be loaded. Try again later.
          </p>
        ) : (
          <PracticeScoreGrid modules={modules} />
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-5">
          {registration.examSession?.showAnswers !== false && (
            <ReviewAnswersLink registrationId={registration.id} />
          )}
          {/* Stated rather than omitted: a missing certificate button on a
              scored result reads as a bug, when it is the rule. */}
          <p className="text-xs text-muted">
            A practice result is not certified — only exam sittings produce a
            certificate.
          </p>
        </div>
      </CardBody>
    </article>
  );
}

/** A completed exam: the four IELTS bands, the overall, and certification. */
function ExamResultRow({ registration }: { registration: Registration }) {
  const results = useCandidateResults(registration.id);
  const session = registration.examSession;
  const scores = results.data?.sectionScores ?? [];
  const byModule = new Map(scores.map((s) => [s.module, s.band]));
  // Narrowed once, so the header badge, the chips row and the certificate
  // payload all read the same value and no assertion on an optional chain
  // is needed. The `overall ?? 0` below is unreachable — this guard is the
  // certificate's own precondition — but a fallback is used rather than an
  // assertion so the value cannot become `undefined` if the guard is loosened.
  const overall = results.data?.overallBand ?? null;
  const fullyScored =
    results.data?.certificateEligible === true &&
    isFullyScored(byModule, overall);
  // "Certified" and the PDF actions used to follow from the bands alone, so a
  // candidate saw them before (or without) any certificate being issued, and
  // Download then failed. They now follow the certificate itself.
  const certificate = useCertificate(registration.id, fullyScored);
  const readyForCertificate = fullyScored && Boolean(certificate.data);

  return (
    <article className="rise-in overflow-hidden rounded-2xl border border-hairline bg-surface shadow-[0_1px_2px_rgba(11,22,48,0.04)]">
      <CardBody className="space-y-5 px-6 py-5 sm:px-7 sm:py-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="text-base font-semibold tracking-tight text-navy">
            {session?.name ??
              (session
                ? new Date(session.examDate).toLocaleDateString(undefined, {
                    dateStyle: "long",
                  })
                : "Sitting")}
          </h2>
          {session?.name ? (
            <span className="text-sm text-muted">
              {new Date(session.examDate).toLocaleDateString(undefined, {
                dateStyle: "long",
              })}
            </span>
          ) : null}
          {session?.moduleType && (
            <Badge tone="gray">{session.moduleType.replace("_", " ")}</Badge>
          )}
          {session?.location && (
            <span className="text-sm text-muted">{session.location}</span>
          )}
          {/* No "Overall" badge here. The chips row immediately below already
              ends with an OVERALL chip in the same brand colour, so the header
              badge repeated the same number twice within 60px — and because it
              was pushed to the far edge with `ml-auto`, the eye read it as a
              separate fact about the card rather than the same one. The
              certificate-eligibility state, which is genuinely not shown by a
              chip, is what earns a badge here. */}
          {readyForCertificate && (
            <Badge tone="navy" className="ml-auto normal-case">
              Certified
            </Badge>
          )}
        </div>

        {results.isLoading ? (
          <SkeletonLines lines={3} label="Results" />
        ) : results.isError ? (
          <p role="status" className="text-sm text-brand-dark">
            Results could not be loaded. Try again later.
          </p>
        ) : scores.length === 0 ? (
          <p className="text-sm text-muted">
            Awaiting grading. Bands appear here as the exam team completes each
            component.
          </p>
        ) : (
          <ExamScoreChips bands={byModule} overall={overall} />
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-5">
          {registration.examSession?.showAnswers !== false && (
            <ReviewAnswersLink registrationId={registration.id} />
          )}
          {fullyScored && !certificate.isLoading && !certificate.data && (
            <p className="text-xs text-muted">
              Your certificate has not been issued yet.
            </p>
          )}
          {readyForCertificate && (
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
                overall: overall ?? 0,
              }}
            />
          )}
        </div>
      </CardBody>
    </article>
  );
}

export default function CandidateResultsPage() {
  const { data, isLoading, isError, error, refetch } = useMyRegistrations();
  // Practices are included: a practice result is a real result, and this is
  // where a candidate looks for it. They are scored differently and are never
  // certified, which each row states rather than leaving to be inferred from a
  // missing button.
  const registrations = (data ?? []).filter(
    (registration) => registration.status === "completed",
  );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-navy">Results</h1>
        <p className="text-sm text-muted">
          {`Exam sittings report band scores and can be certified. Practices report the score of each module you sat.`}
        </p>
      </header>

      {isLoading && (
        <QueryState label="Results" variant="cards" isLoading isError={false} />
      )}
      {isError && (
        <div
          role="alert"
          className="rounded-2xl border border-hairline border-l-4 border-l-brand bg-surface px-5 py-4"
        >
          <p className="text-sm font-semibold text-navy">
            Results could not be loaded
          </p>
          <p className="mt-1 text-sm text-muted">{getErrorMessage(error)}</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-3 min-h-11 rounded-xl px-4 text-sm font-semibold text-navy ring-1 ring-inset ring-line hover:bg-canvas"
          >
            Try again
          </button>
        </div>
      )}
      {!isLoading && !isError && registrations.length === 0 && (
        <PagePanel>
          <CandidateEmpty
            scene="results"
            title="Your results will show up here"
            description="Finish an exam or a practice and your scores arrive here, band by band, as soon as they are marked."
          />
        </PagePanel>
      )}
      {registrations
        .slice()
        // Newest first, so a freshly finished sitting is at the top — the
        // same order as My exams.
        .sort(byNewestSitting)
        .map((registration) =>
          sittingKind(registration) === "practice" ? (
            <PracticeResultRow
              key={registration.id}
              registration={registration}
            />
          ) : (
            <ExamResultRow key={registration.id} registration={registration} />
          ),
        )}
    </div>
  );
}
