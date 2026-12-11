import { Link } from "react-router";

/**
 * Shown when every section of a sitting has been submitted.
 *
 * This used to be the generic error card, because the server answers the
 * stage request with 404 "All sections completed" — so the last thing a
 * candidate saw after two and a half hours was a grey error message and a
 * link. The end of an exam deserves a clear close: it is done, what happens
 * to the scripts next, and where results will appear.
 */
export function ExamComplete({
  isPractice,
  returnTo,
  returnLabel,
  answersHref,
  resultsHref,
}: {
  isPractice: boolean;
  returnTo: string;
  returnLabel: string;
  answersHref: string;
  resultsHref: string;
}) {
  return (
    <div className="flex min-h-svh items-center justify-center bg-canvas p-4">
      <div className="modal-panel w-full max-w-xl rounded-2xl border border-hairline bg-surface p-8 text-center shadow-[0_16px_40px_-16px_rgba(11,22,48,0.2)] sm:p-10">
        <div
          aria-hidden
          className="mx-auto grid size-14 place-items-center rounded-full bg-navy text-white"
        >
          <svg
            viewBox="0 0 24 24"
            className="size-7"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M5 12.5 10 17.5 19 7" />
          </svg>
        </div>

        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-navy">
          {isPractice ? "Practice complete" : "You have finished the exam"}
        </h1>
        <p className="mt-2 text-sm text-muted">
          All sections are submitted and your answers are saved. You can close
          this page.
        </p>

        <ul className="mt-6 space-y-2.5 rounded-xl bg-canvas px-5 py-4 text-left text-sm text-ink">
          <li className="flex gap-3">
            <span aria-hidden className="font-semibold text-navy">
              1
            </span>
            <span>
              <strong className="font-semibold">Listening and Reading</strong>{" "}
              are marked automatically.
            </span>
          </li>
          <li className="flex gap-3">
            <span aria-hidden className="font-semibold text-navy">
              2
            </span>
            <span>
              <strong className="font-semibold">Writing</strong> is marked by
              your {isPractice ? "teacher" : "exam team"}.
            </span>
          </li>
          <li className="flex gap-3">
            <span aria-hidden className="font-semibold text-navy">
              3
            </span>
            <span>
              Your overall band appears under{" "}
              <strong className="font-semibold">Results</strong> once every
              module is marked.
            </span>
          </li>
        </ul>

        <div className="mt-7 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link
            to={returnTo}
            className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-xl bg-navy px-5 text-sm font-semibold text-white hover:bg-navy/90"
          >
            {returnLabel}
          </Link>
          <Link
            to={answersHref}
            className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-xl border border-hairline px-5 text-sm font-semibold text-navy hover:bg-canvas"
          >
            Review my answers
          </Link>
          {isPractice ? null : (
            <Link
              to={resultsHref}
              className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-xl px-5 text-sm font-semibold text-navy hover:bg-canvas"
            >
              Results
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
