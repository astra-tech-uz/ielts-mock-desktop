import { useEffect, useRef, useState } from "react";

/**
 * Announces exam time milestones to assistive technology.
 *
 * A per-second live region is actively harmful: a screen reader would either
 * interrupt constantly or be silenced by the user, and the candidate then
 * hears nothing at all when time actually matters. Only the transitions a
 * candidate can act on are announced — 10 minutes, 5 minutes, the review
 * phase, and expiry.
 */
export type TimerMilestone = "ten-minutes" | "five-minutes" | "review" | "time-ended";

const MESSAGES: Record<TimerMilestone, string> = {
  "ten-minutes": "10 minutes remaining in this section.",
  "five-minutes": "5 minutes remaining in this section.",
  review: "Review time has started. 2 minutes to check your answers.",
  "time-ended": "Time is up. Your answers have been submitted.",
};

export function useTimerAnnouncements(opts: {
  /** True when the stage is timed; untimed practice never announces. */
  timed: boolean;
  phase: "main" | "check" | "expired";
  secondsLeft: number;
}): string {
  const { timed, phase, secondsLeft } = opts;
  const [message, setMessage] = useState("");
  // Milestones are edge-triggered: only fire when a threshold is crossed, not
  // on every render while the clock sits below it.
  const firedRef = useRef<Set<TimerMilestone>>(new Set());

  // A new stage means a new countdown, so previously-fired milestones reset.
  useEffect(() => {
    firedRef.current = new Set();
  }, [timed]);

  useEffect(() => {
    if (!timed) return;

    const fire = (milestone: TimerMilestone) => {
      if (firedRef.current.has(milestone)) return;
      firedRef.current.add(milestone);
      // Re-announce even if the text is unchanged by clearing first.
      setMessage("");
      requestAnimationFrame(() => setMessage(MESSAGES[milestone]));
    };

    if (phase === "expired") {
      fire("time-ended");
      return;
    }
    if (phase === "check") {
      fire("review");
      return;
    }
    if (secondsLeft <= 600 && secondsLeft > 599) fire("ten-minutes");
    if (secondsLeft <= 300 && secondsLeft > 299) fire("five-minutes");
  }, [phase, secondsLeft, timed]);

  return message;
}
