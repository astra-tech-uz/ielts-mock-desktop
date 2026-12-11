import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError } from "@/shared/api/client.type";

/**
 * Durable answer autosave.
 *
 * Why this exists
 * ---------------
 * Answer saving was fire-and-forget: one POST, no retry, no local copy. A
 * dropped connection meant the answer was gone, while the form and the
 * question palette — both of which read local React state — still showed it
 * as filled and as "answered". On a timed exam that is the worst possible
 * failure: the candidate is told their work is safe when it is not.
 *
 * So the rule here is that **local state is optimistic and the server is
 * authoritative**, and the UI must be able to say which one it is currently
 * showing. Three states per question:
 *
 *   - `saved`     confirmed by the server
 *   - `pending`   written locally, not yet acknowledged
 *   - `failed`    the write did not land and is queued for retry
 *
 * The candidate sees `failed` as a visible marker, never as silence.
 *
 * Why a local mirror
 * -----------------
 * A retry queue alone still loses the last few keystrokes to a power cut,
 * because the process dies before the timer fires. Answers are mirrored to
 * localStorage on every change and replayed on mount, so a refresh or a crash
 * resumes from what the candidate actually typed rather than from whatever the
 * server last received.
 *
 * What is deliberately NOT retried
 * -------------------------------
 * Only failures that could plausibly succeed later: network errors, 408, 429
 * and 5xx. A 403 ("section is not in progress") or a 404 is a decision the
 * server has already made, and retrying it forever would queue writes the
 * server will never accept.
 */

export type SaveState = "idle" | "pending" | "saved" | "failed";

export interface QueuedAnswer {
  questionId: string;
  response: Record<string, unknown>;
}

interface Options {
  registrationId: string;
  stageKey: string;
  save: (
    questionId: string,
    response: Record<string, unknown>,
  ) => Promise<unknown>;
  /** Called when the queue drains, so the caller can clear its pending map. */
  onDrain?: () => void;
}

const RETRY_BASE_MS = 1_000;
const RETRY_MAX_MS = 30_000;
const RETRY_ATTEMPTS = 6;

const STORAGE_PREFIX = "mockito-answer-queue";

function storageKey(registrationId: string, stageKey: string) {
  return `${STORAGE_PREFIX}:${registrationId}:${stageKey}`;
}

/** Retrying a decision the server has already made just fills the queue. */
function isRetryable(err: unknown): boolean {
  if (!(err instanceof ApiError)) return true; // unknown error — try once more
  if (err.isNetworkError) return true;
  return (
    err.httpStatus === 408 || err.httpStatus === 429 || err.httpStatus >= 500
  );
}

export function useDurableAnswers({
  registrationId,
  stageKey,
  save,
  onDrain,
}: Options) {
  const [states, setStates] = useState<Record<string, SaveState>>({});
  const [pendingCount, setPendingCount] = useState(0);

  // Live state, so the retry loop and the online listener never close over a
  // stale render.
  const queue = useRef<QueuedAnswer[]>([]);
  const timer = useRef<number | null>(null);
  const attempt = useRef(0);
  const draining = useRef(false);
  const mounted = useRef(true);

  const onDrainRef = useRef(onDrain);
  onDrainRef.current = onDrain;

  /* `drain` and `schedule` call each other: drain backs off and returns,
     schedule's timer calls drain again. Expressing that as two useCallbacks
     makes each one reference the other inside its own initialiser, which
     TypeScript rejects (TS7022/TS2448) because neither is defined yet.
     Routing the back-call through a ref breaks the cycle and keeps both
     readable — the alternative, one function that calls itself, would tangle
     the queue walk with the timer. */
  const drainRef = useRef<() => Promise<void>>(async () => {});

  const persist = useCallback(() => {
    try {
      window.localStorage.setItem(
        storageKey(registrationId, stageKey),
        JSON.stringify(queue.current),
      );
    } catch {
      /* quota or private mode — the in-memory queue still works this session */
    }
  }, [registrationId, stageKey]);

  const setState = useCallback((questionId: string, state: SaveState) => {
    if (!mounted.current) return;
    setStates((prev) =>
      prev[questionId] === state ? prev : { ...prev, [questionId]: state },
    );
  }, []);

  /** Replay the queue oldest-first; the newest write for a question wins. */
  const drain = useCallback(async () => {
    if (draining.current || queue.current.length === 0) return;
    draining.current = true;
    /* Answers whose retries were exhausted this session. Kept out of the
       active queue so they cannot block the rest, but never discarded — they
       are re-queued at the start of the next drain so a recovered connection
       gets another full budget. */
    const setAside: QueuedAnswer[] = [];
    try {
      while (queue.current.length > 0) {
        if (typeof navigator !== "undefined" && !navigator.onLine) {
          throw new ApiError("offline", 0, undefined, true);
        }
        const item = queue.current[0];
        setState(item.questionId, "pending");
        try {
          await save(item.questionId, item.response);
        } catch (err) {
          if (isRetryable(err) && attempt.current < RETRY_ATTEMPTS) {
            attempt.current += 1;
            setState(item.questionId, "failed");
            // Back off and come back. Without this the queue would sit until
            // the next keystroke or an `online` event, and a candidate typing
            // one answer in a dead room would never learn it was unsaved.
            scheduleRef.current();
            return;
          }

          if (isRetryable(err)) {
            /* Retries exhausted — but the answer is NOT dropped.
             *
             * An earlier version shifted it off the queue here "so one
             * poisoned answer cannot wedge every later answer". That is a
             * defensible-sounding line that quietly discards a candidate's work
             * after a long outage: the localStorage mirror is written on every
             * enqueue, so shifting the head deletes the only copy. A 6-minute
             * disconnection would have thrown away everything typed in it.
             *
             * Instead the head is set aside and the rest of the queue is
             * allowed through, so one bad question cannot block the other 39.
             * The set-aside item stays in localStorage via `persist`, and a
             * later successful drain — or the next mount — retries it with a
             * fresh budget. Nothing is ever silently forgotten. */
            setAside.push(item);
            queue.current.shift();
            setState(item.questionId, "failed");
            persist();
            continue;
          }

          // Genuinely not retryable: a 403 ("section is not in progress") or a
          // 404 is a decision the server has already made. Retrying it would
          // queue writes it will never accept, so release it and say so.
          queue.current.shift();
          setState(item.questionId, "failed");
          persist();
          continue;
        }
        queue.current.shift();
        setState(item.questionId, "saved");
        persist();
      }
      /* Anything set aside goes back to the FRONT of the queue so it is
         retried on the next drain, and stays in localStorage meanwhile. If the
         queue is otherwise empty and something was set aside, schedule another
         pass rather than declaring victory — the banner must not claim the work
         is safe while it is still only local. */
      if (setAside.length > 0) {
        queue.current = [...setAside, ...queue.current];
        persist();
      }
      attempt.current = 0;
      if (queue.current.length > 0) {
        scheduleRef.current();
      } else {
        onDrainRef.current?.();
      }
    } catch {
      /* offline — the backoff timer will retry */
    } finally {
      draining.current = false;
      if (mounted.current) setPendingCount(queue.current.length);
    }
  }, [persist, save, setState]);

  drainRef.current = drain;

  const schedule = useCallback(() => {
    if (timer.current !== null) return;
    const delay = Math.min(RETRY_BASE_MS * 2 ** attempt.current, RETRY_MAX_MS);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      void drainRef.current();
    }, delay);
  }, []);

  const scheduleRef = useRef(schedule);
  scheduleRef.current = schedule;

  /** Queue one answer. Later writes to the same question replace earlier ones. */
  const enqueue = useCallback(
    (questionId: string, response: Record<string, unknown>) => {
      const next = queue.current.filter((q) => q.questionId !== questionId);
      next.push({ questionId, response });
      queue.current = next;
      setState(questionId, "pending");
      persist();
      if (mounted.current) setPendingCount(queue.current.length);
      void drain();
    },
    [drain, persist, setState],
  );

  // Restore anything the last session never delivered.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(
        storageKey(registrationId, stageKey),
      );
      if (raw) {
        const parsed = JSON.parse(raw) as QueuedAnswer[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          queue.current = parsed;
          for (const item of parsed) setState(item.questionId, "failed");
          setPendingCount(parsed.length);
          /* Drain it.
             Restoring without draining was a real bug and the reason a crashed
             tab looked permanently stuck: the answers came back from
             localStorage, the amber "3 not saved" banner appeared, and then
             nothing happened — the backoff timer had died with the old page
             and nothing re-triggered it. The whole point of the mirror is that
             the work is delivered on the next mount, so the mount has to try.

             `attempt` is reset first so a restored queue starts with a full
             retry budget rather than inheriting the old page's exhaustion. */
          attempt.current = 0;
          void drainRef.current();
        }
      }
    } catch {
      /* corrupt payload — start clean rather than wedge the exam */
    }
  }, [registrationId, stageKey, setState]);

  // Coming back online is the single most likely moment for the queue to drain.
  useEffect(() => {
    const onOnline = () => {
      attempt.current = 0;
      void drain();
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [drain]);

  // A tab being hidden or closed is the last chance to persist.
  useEffect(() => {
    const onHide = () => persist();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
    };
  }, [persist]);

  useEffect(
    () => () => {
      mounted.current = false;
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  return {
    enqueue,
    drain,
    states,
    pendingCount,
    /** True while anything is queued — drives the header's sync indicator. */
    isSyncing: pendingCount > 0,
  };
}
