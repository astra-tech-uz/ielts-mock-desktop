import { useEffect } from "react";
import { Link } from "react-router";
import { formatEntryWindow, localToday } from "./entry-window";

interface EntryGateCardProps {
  /** Calendar day ("YYYY-MM-DD") entry opens on (null when only a close bound exists). */
  opensDay: string | null;
  /** Calendar day entry closes at the end of (null when only an open bound exists). */
  closesDay: string | null;
  /** Retries the delivery request so the page moves on once entry opens. */
  onOpen?: () => void;
  /** Context-aware destination when the candidate needs to leave delivery. */
  returnTo: string;
  returnLabel: string;
}

const RECHECK_MS = 30_000;

/**
 * Full-bleed screen shown when the sitting's entry window (opens day → closes
 * day) blocks the candidate. Entry is scheduled per calendar day with no
 * exact time range, so there is no meaningful countdown: the page quietly
 * rechecks every RECHECK_MS and offers a manual retry, and once the window
 * has closed it only explains the state. Candidates who already started a
 * section never see this — the backend exempts in-progress attempts.
 */
export function EntryGateCard({ opensDay, closesDay, onOpen, returnTo, returnLabel }: EntryGateCardProps) {
  const windowLabel = formatEntryWindow(opensDay, closesDay);

  useEffect(() => {
    if (!onOpen) return;
    const id = setInterval(onOpen, RECHECK_MS);
    return () => clearInterval(id);
  }, [onOpen]);

  const closed = !!closesDay && localToday() > closesDay;

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex min-h-svh items-center justify-center bg-canvas p-6 focus:outline-none"
    >
      <div className="modal-panel w-full max-w-xl rounded-3xl border border-hairline bg-surface p-8 text-center shadow-[0_24px_60px_-28px_rgba(11,22,48,0.28)] sm:p-10">
        <div className="mx-auto mb-6 flex justify-center text-navy">
          <svg viewBox="0 0 32 32" fill="none" className="size-10" aria-hidden>
            <circle cx="16" cy="19" r="9" stroke="currentColor" strokeWidth="3" />
            <path d="M16 15v4l3 2" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M10 5h12" stroke="#E8192C" strokeWidth="3" strokeLinecap="round" />
          </svg>
        </div>

        {closed ? (
          <>
            <h1 className="text-xl font-semibold text-navy">Entry has closed</h1>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">
              The entry window for this sitting{windowLabel ? ` (${windowLabel})` : ""} has closed. If you already
              started a section, contact your exam centre — staff can help you resume.
            </p>
          </>
        ) : (
          <>
            <h1 className="text-xl font-semibold text-navy">Entry is not open yet</h1>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">
              Your exam can be entered only on its scheduled entry days
              {windowLabel ? ` (${windowLabel})` : ""}. This page rechecks on
              its own — keep it open.
            </p>
            <button
              type="button"
              onClick={() => onOpen?.()}
              className="mx-auto mt-8 flex min-h-12 w-full max-w-xs cursor-pointer items-center justify-center rounded-xl bg-navy px-5 py-3 text-[14px] font-semibold text-white shadow-[0_1px_2px_rgba(11,22,48,0.25)] hover:bg-navy-light active:scale-[0.99]"
            >
              Try now
            </button>
          </>
        )}

        <div className="mt-8 text-xs text-muted">
          Need help?{" "}
          <Link to={returnTo} className="font-semibold text-navy underline-offset-2 hover:underline">
            {returnLabel}
          </Link>
        </div>
      </div>
    </main>
  );
}
