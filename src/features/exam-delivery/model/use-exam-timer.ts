import { useEffect, useMemo, useRef, useState } from "react";

export type Phase = "main" | "check" | "expired";

export interface PhaseInfo {
  phase: Phase;
  /** Seconds left in the CURRENT phase (main or check). */
  secondsLeft: number;
  /** True when the timer must flash red and cannot be hidden (10:00 / 05:00). */
  alert: boolean;
}

const CHECK_SECONDS = 120; // 2-minute transfer time (CD listening)

/**
 * CD-IELTS timer with a two-phase listening flow:
 *  - main: counts down the module duration from attempt.startedAt
 *  - check (listening only): a dedicated 120s transfer countdown that starts
 *    when the audio ends, or when main runs down to its last 02:00.
 * Reading/writing are single-phase: when it hits 0 the screen locks.
 *
 * `audioEndedAt` is the WALL CLOCK millisecond the audio finished, not a
 * boolean. The check phase needs an anchor of its own to count from, and
 * deriving one from the main phase is what froze the clock.
 *
 * Why it froze: the check phase used to compute its remaining time as
 * `Math.min(CHECK_SECONDS, mainLeft)` — a value read from the MAIN phase. A
 * listening recording is shorter than the module, so when the audio ended the
 * main phase still had ~25 minutes left and `Math.min(120, 1500)` returned a
 * constant 120. The clock read "Review 02:00" and stayed there indefinitely:
 * the transfer window never ran out, so the section was never auto-submitted,
 * and a candidate who finished the recording early was stranded on a screen
 * that claimed two minutes and offered none.
 *
 * A bare `audioEnded` boolean cannot fix this on its own — a boolean says
 * *that* the audio ended, not *when*, and the countdown needs the when.
 */
export function useExamTimer(opts: {
  startedAt: string | null;
  durationMin: number | null;
  module: string;
  audioEndedAt: number | null;
}): PhaseInfo {
  const { startedAt, durationMin, module, audioEndedAt } = opts;
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  return useMemo(() => {
    // No duration configured for this stage — nothing to show.
    if (!durationMin)
      return { phase: "main" as Phase, secondsLeft: 0, alert: false };
    const totalSec = durationMin * 60;
    // Until the candidate confirms start (startedAt = null) the timer shows
    // the full duration but does NOT tick down. The moment the confirm
    // endpoint lands, startedAt is populated and counting begins.
    if (!startedAt)
      return { phase: "main" as Phase, secondsLeft: totalSec, alert: false };
    const elapsed = Math.floor((now - new Date(startedAt).getTime()) / 1000);
    const mainLeft = Math.max(0, totalSec - elapsed);

    const isListening = module === "listening";

    if (isListening) {
      // Two independent anchors, and the earlier one wins.
      //
      //  - The audio ending opens the transfer window immediately. That is the
      //    CD rule: the two minutes are for copying answers down, and they
      //    start when the recording stops, not when the module time is up.
      //  - The end of the main phase is the fallback, so a candidate whose
      //    audio is still playing when the module expires still gets the
      //    window rather than an instant lock.
      const audioAnchor = audioEndedAt;
      const mainAnchor = startedAt
        ? new Date(startedAt).getTime() + totalSec * 1000 - CHECK_SECONDS * 1000
        : null;
      const anchor =
        audioAnchor !== null && mainAnchor !== null
          ? Math.min(audioAnchor, mainAnchor)
          : (audioAnchor ?? mainAnchor);

      if (anchor !== null && now >= anchor) {
        const checkLeft = Math.max(
          0,
          Math.ceil((anchor + CHECK_SECONDS * 1000 - now) / 1000),
        );
        return {
          phase: checkLeft <= 0 ? "expired" : "check",
          secondsLeft: checkLeft,
          alert: true,
        };
      }
    }

    if (mainLeft <= 0) return { phase: "expired", secondsLeft: 0, alert: true };
    const alert = mainLeft <= 600; // flash + lock visible at 10:00 and below
    return { phase: "main", secondsLeft: mainLeft, alert };
  }, [now, startedAt, durationMin, module, audioEndedAt]);
}

export function formatDuration(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** Persists per-question review flags and visited state across the stage. */
export function useQuestionMeta() {
  const [review, setReview] = useState<Set<number>>(new Set());
  const [visited, setVisited] = useState<Set<number>>(new Set());
  const reviewRef = useRef(review);
  reviewRef.current = review;

  const markVisited = (numbers: number[]) =>
    setVisited((prev) => {
      const next = new Set(prev);
      numbers.forEach((n) => next.add(n));
      return next;
    });

  const toggleReview = (n: number) =>
    setReview((prev) => {
      const next = new Set(prev);
      if (next.has(n)) next.delete(n);
      else next.add(n);
      return next;
    });

  return { review, visited, markVisited, toggleReview };
}
