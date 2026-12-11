import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useCountdown, formatDuration } from "../model/use-countdown";

interface BreakInProgressCardProps {
  /** ISO timestamp at which the next stage unlocks. */
  unlockAt: string;
  /** The module the candidate just finished, e.g. "Listening". */
  completedModule: string;
  /** Context-aware destination when the candidate needs to leave delivery. */
  returnTo: string;
  returnLabel: string;
  /**
   * Fired once when the countdown reaches zero. The delivery page uses this
   * to invalidate the current-stage query so the next stage loads automatically.
   */
  onUnlock?: () => void;
  /**
   * Optional break (flow_config `optional: true`): the candidate may end the
   * break early. Clicking Continue fires `onContinue` immediately instead of
   * waiting for the countdown.
   */
  optional?: boolean;
  onContinue?: () => void;
}

/**
 * Full-bleed waiting screen shown between stages when the flow_config
 * defines a break (e.g. between Listening and Reading).
 *
 * Mandatory breaks centre the countdown — the next section starts on its own.
 * Optional breaks additionally offer a "Continue" button so the candidate can
 * skip the rest of the break.
 */
export function BreakInProgressCard({
  unlockAt,
  completedModule,
  returnTo,
  returnLabel,
  onUnlock,
  optional = false,
  onContinue,
}: BreakInProgressCardProps) {
  const secondsLeft = useCountdown(unlockAt);

  /**
   * The countdown truncates fractional seconds (`Math.floor`). The backend's
   * unlock check uses full millisecond precision, so our countdown can hit 0
   * ~999 ms before the server actually unlocks. Without a grace period, the
   * frontend refetches while the server still returns the break 403, and the
   * candidate is stuck on the card for an extra polling interval.
   *
   * Holding `finished` false for an extra 1.5 s after the countdown hits 0
   * absorbs the rounding mismatch cleanly. The "Ready" label still flips at
   * the visible countdown = 0 moment so the candidate sees the card release.
   */
  const GRACE_MS = 1500;
  const [graceExpired, setGraceExpired] = useState(false);
  useEffect(() => {
    if (secondsLeft !== 0) return;
    const id = setTimeout(() => setGraceExpired(true), GRACE_MS);
    return () => clearTimeout(id);
  }, [secondsLeft]);
  const finished = graceExpired;
  const readyToUnlock = secondsLeft === 0;

  // Fire `onUnlock` exactly once, gated on the grace period. The ref guard
  // is the React idiom for "fire once across renders" and survives parent
  // re-renders that pass a fresh `onUnlock` reference each time.
  const firedRef = useRef(false);
  useEffect(() => {
    if (finished && !firedRef.current) {
      firedRef.current = true;
      onUnlock?.();
    }
  }, [finished, onUnlock]);

  const unlockTime = new Date(unlockAt).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <main className="flex min-h-svh items-center justify-center bg-canvas p-4 sm:p-6">
      <section className="modal-panel w-full max-w-xl rounded-3xl border border-hairline bg-surface px-6 py-8 shadow-[0_24px_60px_-28px_rgba(11,22,48,0.28)] sm:px-10 sm:py-10">
        <p className="flex items-center gap-2 text-sm font-medium text-muted"><span aria-hidden className="size-1.5 rounded-full bg-brand" />{completedModule} submitted</p>
        <h1 className="mt-2 text-2xl font-semibold text-navy">{optional ? "Optional break" : "Break in progress"}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          {/* Say what the candidate can do and when, in that order. The old
              optional copy ("You may continue before 11:43. The next section
              still requires a short confirmation screen.") read as a deadline
              and left the timer question unanswered. */}
          {optional
            ? `Take a break if you need one, or continue whenever you are ready. The break ends at ${unlockTime}. The next section's timer starts only when you begin it.`
            : `The next section opens at ${unlockTime}. Its timer starts only when you begin it.`}
        </p>

        <div role="timer" aria-live="off" className="mt-7 rounded-2xl bg-canvas py-7 text-center">
          <p className="text-5xl font-semibold tabular-nums tracking-tight text-navy">
            {readyToUnlock ? "Ready" : formatDuration(secondsLeft ?? 0)}
          </p>
          <p className="mt-2 text-sm text-muted">
            {readyToUnlock ? "Opening the next section" : "Remaining break time"}
          </p>
        </div>

        {optional && !readyToUnlock && (
          <button
            type="button"
            onClick={onContinue}
            className="mt-6 min-h-12 w-full cursor-pointer rounded-xl bg-navy px-5 py-3 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(11,22,48,0.25)] hover:bg-navy-light active:scale-[0.99]"
          >
            Continue to the next section
          </button>
        )}

        {/* "Need assistance? Back to my exams" offered a list page as help.
            What the link really does is let the candidate step away. */}
        <p className="mt-6 text-sm text-muted">
          Your answers so far are saved. You can leave this page and come back
          —{" "}
          <Link to={returnTo} className="font-semibold text-navy underline underline-offset-2">
            {returnLabel.toLowerCase()}
          </Link>
          .
        </p>
      </section>
    </main>
  );
}
