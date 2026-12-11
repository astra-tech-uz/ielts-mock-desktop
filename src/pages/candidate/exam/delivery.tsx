import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ROUTES } from "@/shared/config";
import { Button, ExamSkeleton, MockitoMark, Modal } from "@/shared/ui";
import { openAdminMenu, useProtection } from "@/features/center";
import { useExamLock } from "@/shared/desktop";
import { useBlockNavigation, playChime } from "@/shared/model";
import { useAuthStore } from "@/app/stores/auth.store";
import {
  useCurrentStage,
  useMyRegistrations,
  useSaveAnswer,
  useSaveWritingDraft,
  useSubmitStage,
  useSubmitWriting,
  useConfirmListening,
  useStartSection,
} from "@/features/exam-delivery/model/use-exam";
import {
  useExamTimer,
  formatDuration,
} from "@/features/exam-delivery/model/use-exam-timer";
import { useTimerAnnouncements } from "@/features/exam-delivery/model/use-timer-announcements";
import { useDurableAnswers } from "@/features/exam-delivery/model/use-durable-answers";
import { useDurableDrafts } from "@/features/exam-delivery/model/use-durable-drafts";
import { examApi } from "@/features/exam-delivery/api/exam.api";
import { isAnswered, partLabel } from "@/features/exam-delivery/model/answers";
import { CandidateRenderer } from "@/features/exam-delivery/ui/candidate-renderer";
import { ExamAudioPlayer } from "@/features/exam-delivery/ui/exam-audio-player";
import { QuestionPalette } from "@/features/exam-delivery/ui/question-palette";
import { SplitPaper } from "@/features/exam-delivery/ui/split-paper";
import {
  splitContent,
  toDoc,
} from "@/features/exam-delivery/model/split-content";
import { WritingTaskTabs } from "@/features/exam-delivery/ui/writing-task-tabs";
import {
  countWords,
  wordTargetFor,
} from "@/features/exam-delivery/model/writing-words";
import { BreakInProgressCard } from "@/features/exam-delivery/ui/break-in-progress";
import { EntryGateCard } from "@/features/exam-delivery/ui/entry-gate";
import { StageIntro } from "@/features/exam-delivery/ui/stage-intro";
import { SoundCheck } from "@/features/exam-delivery/ui/sound-check";
import { ExamComplete } from "@/features/exam-delivery/ui/exam-complete";
import { isApiError } from "@/shared/api";
import type { StagePart } from "@/features/exam-delivery/model/types";

type TextSize = "standard" | "large" | "xlarge";
type Contrast = "standard" | "reverse" | "khaki";

const TEXT_SIZES: Record<TextSize, string> = {
  standard: "text-sm",
  large: "text-base",
  xlarge: "text-lg",
};
const CONTRASTS: Record<Contrast, string> = {
  // `--exam-bg` lets sticky bars (the writing task tabs) paint the theme's
  // own background instead of guessing white.
  standard: "bg-white text-[#0b1630] [--exam-bg:#ffffff]",
  reverse: "bg-[#0b1630] text-white [--exam-bg:#0b1630]",
  khaki: "bg-[#2b2a24] text-[#f0e9d2] [--exam-bg:#2b2a24]",
};

/** "reading" -> "Reading" */
const minutes = (n: number) => `${n} ${n === 1 ? "minute" : "minutes"}`;

function moduleLabel(module: string): string {
  return module.charAt(0).toUpperCase() + module.slice(1);
}

const CHIME_STORAGE_KEY = "mockito-exam-chime-enabled";
const LISTEN_AUDIO_STORAGE_KEY = "mockito-listening-audio";
/**
 * When the listening recording finished, per stage.
 *
 * sessionStorage, not localStorage: the transfer window is 2 minutes, so a
 * stale entry is worthless within the hour, while a refresh inside those 2
 * minutes is exactly the case that must not hand back a fresh countdown.
 */
const LISTEN_AUDIO_ENDED_KEY = "mockito-listening-audio-ended";
const TEXT_SIZE_STORAGE_KEY = "mockito-exam-text-size";
const CONTRAST_STORAGE_KEY = "mockito-exam-contrast";

function isTextSize(value: string | null): value is TextSize {
  return value === "standard" || value === "large" || value === "xlarge";
}
function isContrast(value: string | null): value is Contrast {
  return value === "standard" || value === "reverse" || value === "khaki";
}
function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function storeValue(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage unavailable */
  }
}
function readTextSize(): TextSize {
  const value = readStored(TEXT_SIZE_STORAGE_KEY);
  return isTextSize(value) ? value : "standard";
}
function readContrast(): Contrast {
  const value = readStored(CONTRAST_STORAGE_KEY);
  return isContrast(value) ? value : "standard";
}

function readChimePref(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(CHIME_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Computer-Delivered IELTS exam shell. Replicates the official CD UI:
 *  - top bar: candidate identity, central hideable timer (auto-reappears and
 *    flashes red at 10:00), accessibility widget (text size, contrast)
 *  - listening: all parts, one continuous recording, and the final two
 *    minutes as a review period
 *  - reading: one stage containing every passage, strict timer
 *  - writing: plain textarea, no spellcheck, live word count
 *  - bottom palette: explicit question state, reviewed questions, autosave
 */
export function ExamDeliveryPage({
  registrationId,
}: {
  registrationId: string;
}) {
  const {
    data: stage,
    isLoading,
    error,
    refetch,
  } = useCurrentStage(registrationId);
  const registrations = useMyRegistrations();
  const registration = registrations.data?.find(
    (item) => item.id === registrationId,
  );
  const isPractice =
    registration?.examSession?.kind === "practice" ||
    registration?.examSession?.testVersion?.kind === "practice";
  const returnTo = isPractice
    ? ROUTES.candidate.participatedPractices
    : ROUTES.candidate.participatedExams;
  const returnLabel = isPractice ? "Back to my practice" : "Back to my exams";
  const saveAnswer = useSaveAnswer(registrationId);
  const submitStage = useSubmitStage(registrationId);
  const confirmListening = useConfirmListening(registrationId);
  const startSection = useStartSection(registrationId);
  const saveWritingDraft = useSaveWritingDraft(registrationId);
  const submitWriting = useSubmitWriting(registrationId);
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();

  const [activePartIdx, setActivePartIdx] = useState(0);
  const [answers, setAnswers] = useState<
    Record<string, Record<string, unknown>>
  >({});
  const [review, setReview] = useState<Set<number>>(new Set());
  const [visited, setVisited] = useState<Set<number>>(new Set());
  /** The question the candidate is working on: the last one focused. */
  const [currentQuestion, setCurrentQuestion] = useState<number | null>(null);
  const [timerHidden, setTimerHidden] = useState(false);
  // WHEN the recording finished, in wall-clock ms — not a boolean.
  //
  // The timer needs an anchor to run the 2-minute transfer countdown FROM.
  // A boolean says that the audio ended but not when, and deriving the anchor
  // from the main phase froze the clock at a constant 02:00 (see
  // use-exam-timer). Persisted to sessionStorage as well so a mid-transfer
  // refresh does not hand the candidate a fresh 2 minutes they never had.
  const [audioEndedAt, setAudioEndedAt] = useState<number | null>(null);
  const [audioConfirmed, setAudioConfirmed] = useState(false);
  /**
   * The one recording URL that has already had its automatic start, or null.
   *
   * Ref rather than state on purpose: it is read during render by the
   * transport's `autoPlay` prop and written in the same event that mounts it,
   * and a state update would land a render too late to be seen.
   *
   * Starts null, which is what makes a REFRESH safe. A candidate who reloads
   * mid-listening gets their URL back from localStorage, `autoPlay` stays
   * false, and the recording stays silent and paused — because on a single-play
   * exam, silently resuming or restarting is exactly the failure this whole
   * component exists to prevent.
   */
  // State, not a ref: the render reads it to decide `autoPlay`, and a ref
  // read during render is exactly what React's refs rule forbids. Same
  // semantics — the URL is recorded when the candidate commits, and equality
  // with the live URL is what turns autoPlay on.
  const [autoStartedUrl, setAutoStartedUrl] = useState<string | null>(null);
  // One-time signed audio URL issued by listening-confirm. The stage payload
  // never carries the URL, so the recording cannot be fetched pre-start.
  const [listenAudio, setListenAudio] = useState<{
    sectionId: string;
    url: string;
    /** Epoch ms the recording was at 0:00, when it began on another computer. */
    anchor: number | null;
  } | null>(null);
  const [textSize, setTextSize] = useState<TextSize>(readTextSize);
  const [contrast, setContrast] = useState<Contrast>(readContrast);
  const [showA11y, setShowA11y] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  // "closed": the server refused the final submit because the window has
  // passed; it submits the saved work itself, and the page waits for that.
  const [submissionState, setSubmissionState] = useState<
    "idle" | "submitting" | "failed" | "closed"
  >("idle");
  const [readingConfirmed, setReadingConfirmed] = useState(false);
  const [writingConfirmed, setWritingConfirmed] = useState(false);
  const [chimeEnabled, setChimeEnabled] = useState<boolean>(readChimePref);
  // Optional-break overlay dismissal, keyed by the break window's unlockAt so
  // a NEW break window (e.g. L→R then R→W) shows again after a previous one
  // was dismissed.
  const [dismissedBreakAt, setDismissedBreakAt] = useState<string | null>(null);
  const autoSubmitted = useRef<string | null>(null);
  /** The exam column itself, used as the scroll container for palette jumps. */
  const shellRef = useRef<HTMLDivElement>(null);

  // Navigation blocking is derived from the authoritative server attempt,
  // not local confirmation flags. This also protects a refreshed/resumed page.
  //
  // `!error` matters after the final submit: the refetch answers 404 "All
  // sections completed", but TanStack Query keeps the last successful `stage`
  // (an in-progress writing attempt). Without it the blocker stayed armed on
  // the finish screen, which renders no confirm dialog, so "Back to my exams"
  // was silently swallowed.
  const inProgress =
    !error && !!stage && stage.attempt.status === "in_progress";
  const blocker = useBlockNavigation(inProgress);
  // On a protected computer only an administrator may leave the exam.
  const mayLeave = useProtection((state) => !state.locked || state.leaving);
  const stay = () => {
    useProtection.setState({ leaving: false });
    blocker?.reset?.();
  };
  useEffect(() => () => useProtection.setState({ leaving: false }), []);
  // Not while waiting: a candidate may leave during a break or before starting.
  useExamLock(inProgress && Boolean(stage?.attempt.startedAt) && !isPractice);

  const part =
    stage?.parts[Math.min(activePartIdx, (stage?.parts.length ?? 1) - 1)];
  const stageKey = stage
    ? `${stage.registrationId}:${stage.stageIndex}:${stage.attempt.id}`
    : "unavailable";

  /* Answer durability.
   *
   * Declared here, above every early return, because it is a hook — and it
   * needs `stageKey` so a retry queue cannot bleed from one stage into the
   * next. `mutateAsync` is referentially stable in TanStack Query v5, so
   * passing it straight through does not re-create the queue on each render.
   *
   * The queue holds the answers the server has not yet acknowledged. It
   * retries with exponential backoff, restores across a reload, and re-drains
   * when the connection returns. */
  const durable = useDurableAnswers({
    registrationId,
    stageKey,
    save: (questionId, response) =>
      saveAnswer.mutateAsync({ questionId, response }),
  });

  const drafts = useDurableDrafts({
    registrationId,
    save: (sectionId, essayText, revision) =>
      saveWritingDraft.mutateAsync({ sectionId, essayText, revision }),
  });

  const reportListeningPlaying = useCallback(
    (positionSec: number) =>
      listenAudio
        ? examApi.listeningPlaying(
            registrationId,
            listenAudio.sectionId,
            positionSec,
          )
        : Promise.resolve(),
    [registrationId, listenAudio],
  );

  const flowStep = useMemo(() => {
    if (!stage) return null;
    return stage.flow.find((f) => f.step === stage.stageModule) ?? null;
  }, [stage]);

  // A stage with no duration (duration_min = 0) is untimed. That is how
  // practices are delivered: the backend never expires them either.
  const timed = Boolean(flowStep?.duration_min);
  const readingDurationMin = flowStep?.duration_min ?? 60;

  const timer = useExamTimer({
    startedAt: stage?.attempt.startedAt ?? null,
    durationMin: flowStep?.duration_min ?? null,
    module: stage?.stageModule ?? "",
    audioEndedAt,
  });

  // Only meaningful time milestones are announced; the per-second clock is
  // deliberately silent (see useTimerAnnouncements).
  const timerAnnouncement = useTimerAnnouncements({
    timed,
    phase: timer.phase,
    secondsLeft: timer.secondsLeft,
  });

  // Submit the active stage. Writing stages must POST the essay text first
  // (essays live in writing_submissions for teacher grading — writing has no
  // per-question answers to autosave), then mark the section submitted.
  // Listening/reading stages submit their sections directly.
  const submitCurrentStage = async (): Promise<boolean> => {
    if (!stage) return false;
    setSubmissionState("submitting");
    try {
      // Drain the durable queue rather than the old per-question promise map.
      // This is the last gate before submit, so it must not resolve while
      // anything is still queued — submitting with unsaved answers would
      // silently discard them.
      await durable.drain();
      if (stage.stageModule === "writing") {
        // EVERY task in the stage. Submitting only `parts[0]` would mark the
        // stage complete and silently discard the other task's essay.
        const taskParts = stage.parts;
        if (!taskParts.length) return false;
        await Promise.all(
          taskParts.map((taskPart) =>
            drafts.submitTask(
              taskPart.sectionId,
              (answers[taskPart.sectionId]?.essay as string | undefined) ?? "",
              (essayText, revision) =>
                submitWriting.mutateAsync({
                  sectionId: taskPart.sectionId,
                  essayText,
                  revision,
                }),
            ),
          ),
        );
        toast.success("Writing submitted");
        setSubmissionState("idle");
        return true;
      }

      await submitStage.mutateAsync(stage.parts.map((part) => part.sectionId));
      toast.success("Section submitted");
      setSubmissionState("idle");
      return true;
    } catch (err) {
      if (
        isApiError(err) &&
        err.httpStatus === 403 &&
        err.body?.message === "Time limit exceeded"
      ) {
        // The sitting's time window has passed — reconnecting cannot help,
        // and "failed" would keep a retry loop hammering a closed door. The
        // server submits what it has saved on its own; "closed" makes the
        // page poll until that happens and then move on, instead of leaving
        // the candidate on a locked section with no way forward.
        setSubmissionState("closed");
        return false;
      }
      setSubmissionState("failed");
      toast.error(
        "Your answers are not fully saved. Reconnect and submit again.",
      );
      return false;
    }
  };

  // After a refused late submit, keep asking the server for the current
  // stage until its own auto-submit has closed this one.
  useEffect(() => {
    if (submissionState !== "closed") return;
    const id = window.setInterval(() => {
      void queryClient.invalidateQueries({
        queryKey: ["current-stage", registrationId],
      });
    }, 5000);
    return () => window.clearInterval(id);
  }, [submissionState, queryClient, registrationId]);

  // Refs and confirmation flags are local to one stage. Without this reset,
  // a submitted Listening stage blocks automatic submission of Reading, and
  // the first Writing task can suppress the Task 2 start confirmation.
  useEffect(() => {
    autoSubmitted.current = null;
    setActivePartIdx(0);
    const essays = stage
      ? drafts.hydrate(
          stage.stageModule === "writing"
            ? stage.parts.map((p) => p.sectionId)
            : [],
          stage.writingDrafts ?? {},
        )
      : {};
    setAnswers(
      stage
        ? {
            ...stage.answers,
            // Every task in the stage, not just the active one: otherwise
            // switching tasks after a refresh shows a blank textarea over
            // stored text.
            ...Object.fromEntries(
              Object.entries(essays).map(([sectionId, essay]) => [
                sectionId,
                { essay },
              ]),
            ),
          }
        : {},
    );
    setReview(new Set());
    setVisited(new Set());
    setAudioEndedAt(null);
    let restoredEndedAt: number | null = null;
    try {
      const raw = window.sessionStorage.getItem(
        `${LISTEN_AUDIO_ENDED_KEY}:${stageKey}`,
      );
      const parsed = raw ? Number.parseInt(raw, 10) : Number.NaN;
      // Only honour a stamp from the last 2 minutes. Anything older belongs to
      // a transfer window that has already closed, and reviving it would put
      // the candidate into a phase they already passed.
      if (Number.isFinite(parsed) && Date.now() - parsed < 130_000) {
        restoredEndedAt = parsed;
      } else if (Number.isFinite(parsed)) {
        window.sessionStorage.removeItem(
          `${LISTEN_AUDIO_ENDED_KEY}:${stageKey}`,
        );
      }
    } catch {
      /* sessionStorage unavailable — fall through to a live-only anchor */
    }
    setAudioEndedAt(restoredEndedAt);
    setAudioConfirmed(
      Boolean(
        stage?.stageModule === "listening" &&
        readStored(`${LISTEN_AUDIO_STORAGE_KEY}:${stageKey}`),
      ),
    );
    const storedAudio = readStored(`${LISTEN_AUDIO_STORAGE_KEY}:${stageKey}`);
    setListenAudio(
      storedAudio && stage?.stageModule === "listening"
        ? {
            sectionId: stage.attempt.sectionId,
            url: storedAudio,
            anchor: null,
          }
        : null,
    );
    // A section the server has already started is resumed, not re-introduced:
    // showing "Begin writing" again after a reload read as "the clock has not
    // started" while it was in fact running.
    const alreadyStarted = Boolean(stage?.attempt.startedAt);
    setReadingConfirmed(alreadyStarted && stage?.stageModule === "reading");
    setWritingConfirmed(alreadyStarted && stage?.stageModule === "writing");
    setDismissedBreakAt(null);
    setSubmissionState("idle");
  }, [stageKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Hydrate persisted answers whenever the authoritative server stage changes.
  // Do not overwrite newer local values that may already be queued for save.
  useEffect(() => {
    if (!stage) return;
    setAnswers((current) => ({ ...stage.answers, ...current }));
  }, [stage?.registrationId, stage?.attempt.startedAt, stage?.parts]);

  /**
   * Pin the document and pin it to the exam column.
   *
   * The shell is `h-dvh overflow-hidden` and `main` is the only thing meant to
   * scroll, so the document has no business being scrollable. It was, though:
   * after a palette jump, `documentElement.scrollTop` sat at 301 in a 760px
   * window, which dragged the fixed header and the whole question palette above
   * the viewport. On a timed exam that hides the clock and the navigation the
   * candidate just used.
   *
   * Two things correct it. `overflow: hidden` on the root removes the phantom
   * scroller so a stray `scrollIntoView` has nowhere to go, and the scroll
   * reset is belt-and-braces for a restoration the browser performs on its
   * own — a back/forward navigation restoring `scrollTop` is the usual
   * culprit. Neither fires during normal use, so this is a guard, not a
   * behaviour the candidate can observe.
   */
  useEffect(() => {
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = "hidden";
    root.scrollTop = 0;

    const pin = () => {
      if (window.scrollY !== 0) window.scrollTo(0, 0);
    };
    window.addEventListener("scroll", pin, { passive: true });
    return () => {
      window.removeEventListener("scroll", pin);
      root.style.overflow = previousOverflow;
    };
  }, []);

  // Mark all questions of the active part as visited.
  useEffect(() => {
    if (!part) return;
    setVisited((prev) => {
      const next = new Set(prev);
      Object.values(part.questions).forEach((q) => next.add(q.number));
      return next;
    });
  }, [part?.sectionId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-submit the stage when the phase expires.
  useEffect(() => {
    if (
      timer.phase !== "expired" ||
      autoSubmitted.current === stageKey ||
      !stage
    )
      return;
    autoSubmitted.current = stageKey;
    void submitCurrentStage();
  }, [timer.phase, stageKey]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Per-part scroll memory.
   *
   * Switching from Part 2 back to Part 1 used to land the candidate at
   * whatever offset Part 2 had been scrolled to (or clamped to the bottom),
   * which reads as the page jumping. `main` records its offset per part as it
   * scrolls, and a part switch restores that part's own offset before paint,
   * so going back is exactly where they left it. A palette jump still wins: it
   * scrolls two frames later, after this has run. */
  const mainRef = useRef<HTMLElement>(null);
  const partScroll = useRef<Record<number, number>>({});
  /** Target offset while a restore is settling; null when idle. */
  const restoringScroll = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const target = partScroll.current[activePartIdx] ?? 0;
    el.scrollTop = target;
    if (target === 0) return;
    // The part's editors render their node views a frame or two after this
    // commit, so the document may not be tall enough yet and the browser
    // clamps the offset. Re-apply for a few frames until it holds. Offsets
    // recorded meanwhile are ignored, and a palette jump cancels the restore.
    restoringScroll.current = target;
    let frames = 0;
    let raf = 0;
    const settle = () => {
      if (restoringScroll.current === null) return;
      if (Math.abs(el.scrollTop - target) > 1) el.scrollTop = target;
      if (Math.abs(el.scrollTop - target) <= 1 || ++frames > 30) {
        restoringScroll.current = null;
        return;
      }
      raf = requestAnimationFrame(settle);
    };
    raf = requestAnimationFrame(settle);
    return () => {
      cancelAnimationFrame(raf);
      restoringScroll.current = null;
    };
  }, [activePartIdx]);
  useEffect(() => {
    partScroll.current = {};
  }, [stageKey]);

  /* The display-settings popover closes on Escape (returning focus to its
   * trigger) and on a pointer press anywhere outside it, like every other
   * popover a candidate has used. */
  const settingsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!showA11y) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setShowA11y(false);
      settingsRef.current
        ?.querySelector<HTMLButtonElement>("button[aria-controls]")
        ?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      if (!settingsRef.current?.contains(event.target as Node)) {
        setShowA11y(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [showA11y]);

  if (isLoading) return <ExamSkeleton />;
  // Break-in-progress is a 403 with `{ message: "Break in progress", unlockAt }`
  // in the backend's structured body. Surface it with a dedicated screen
  // (countdown ring + reassuring copy) instead of the generic error card.
  // When the countdown hits zero we invalidate the query so the next stage
  // (Reading / Writing) loads automatically - no manual refresh needed.
  if (isApiError(error) && error.httpStatus === 403) {
    const body = error.body as
      | {
          message?: string;
          unlockAt?: string;
          completedModule?: string;
          entryOpensDay?: string;
          entryClosesDay?: string;
        }
      | undefined;
    // Entry days: the sitting only lets candidates in on its scheduled days.
    // Dedicated screen; the query rechecks itself once the entry day arrives.
    if (body?.entryOpensDay || body?.entryClosesDay) {
      return (
        <EntryGateCard
          opensDay={body.entryOpensDay ?? null}
          closesDay={body.entryClosesDay ?? null}
          returnTo={returnTo}
          returnLabel={returnLabel}
          onOpen={() => {
            playChime(chimeEnabled);
            void queryClient.invalidateQueries({
              queryKey: ["current-stage", registrationId],
            });
            void refetch();
          }}
        />
      );
    }
    if (body?.unlockAt && body.message?.toLowerCase().includes("break")) {
      return (
        <BreakInProgressCard
          unlockAt={body.unlockAt}
          completedModule={
            body.completedModule
              ? moduleLabel(body.completedModule)
              : "the previous section"
          }
          returnTo={returnTo}
          returnLabel={returnLabel}
          onUnlock={() => {
            playChime(chimeEnabled);
            void queryClient.invalidateQueries({
              queryKey: ["current-stage", registrationId],
            });
            void refetch();
          }}
        />
      );
    }
  }
  // Every section submitted: the stage endpoint answers 404 "All sections
  // completed". That is the happy ending, not an error.
  if (
    isApiError(error) &&
    error.httpStatus === 404 &&
    /all sections completed/i.test(error.message)
  ) {
    return (
      <ExamComplete
        isPractice={isPractice}
        returnTo={returnTo}
        returnLabel={returnLabel}
        answersHref={ROUTES.candidate.answers(registrationId)}
        resultsHref={ROUTES.candidate.results}
      />
    );
  }
  if (error) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-canvas p-4">
        <div className="modal-panel max-w-md rounded-2xl border border-hairline bg-surface p-8 text-center shadow-[0_16px_40px_-16px_rgba(11,22,48,0.2)]">
          <p className="text-sm text-muted">{(error as Error).message}</p>
          <Link
            to={returnTo}
            className="mt-3 inline-block text-sm font-semibold text-brand-dark"
          >
            {returnLabel}
          </Link>
        </div>
      </div>
    );
  }
  // Optional breaks never block server-side — the next stage loads with a
  // `pendingBreak` marker while the break window is open. Show the break
  // screen until the candidate clicks Continue or the countdown expires.
  // Either way the actual section timer only starts on the intro screen, so
  // resting here never eats into the next section's time.
  if (stage?.pendingBreak && dismissedBreakAt !== stage.pendingBreak.unlockAt) {
    const pending = stage.pendingBreak;
    return (
      <BreakInProgressCard
        optional
        unlockAt={pending.unlockAt}
        completedModule={moduleLabel(pending.completedModule)}
        returnTo={returnTo}
        returnLabel={returnLabel}
        onContinue={() => {
          playChime(chimeEnabled);
          setDismissedBreakAt(pending.unlockAt);
        }}
        onUnlock={() => {
          playChime(chimeEnabled);
          setDismissedBreakAt(pending.unlockAt);
        }}
      />
    );
  }
  if (!stage || !part) return null;

  const isListening = stage.stageModule === "listening";
  const isReading = stage.stageModule === "reading";
  const isWriting = stage.stageModule === "writing";

  const save = (questionId: string, response: Record<string, unknown>) => {
    setAnswers((a) => ({ ...a, [questionId]: response }));
    // Durable, not fire-and-forget. The optimistic local write above is what
    // the form and the palette render; `enqueue` is what makes it true on the
    // server, and it survives a dropped connection or a power cut.
    durable.enqueue(questionId, response);
  };

  // Total/answered across ALL parts of the stage (CD-IELTS is one section,
  // not one part - the palette is the stage's combined question pool).
  const total = stage.parts.reduce(
    (sum, p) => sum + Object.keys(p.questions).length,
    0,
  );
  const answeredCount = stage.parts.reduce(
    (sum, p) =>
      sum +
      Object.values(p.questions).filter((q) => isAnswered(answers[q.id]))
        .length,
    0,
  );
  /**
   * The same information keyed by PRINTED question number, because that is
   * what the palette addresses. `p.questions` is keyed by node id and carries
   * the number on each ref, so this is a lookup rather than a recount — and
   * keeping it derived means the palette and the counter can never disagree.
   *
   * Plain derivation, NOT `useMemo`, and that is deliberate: the three early
   * returns above (error, break card, missing stage) all sit before this
   * point, so a hook here would blow up with "rendered more hooks than during
   * the previous render" the moment a candidate hit a break screen after
   * answering questions. 40 iterations is not worth a hook.
   */
  const answeredByNumber: Record<number, boolean> = {};
  for (const p of stage.parts) {
    for (const q of Object.values(p.questions)) {
      answeredByNumber[q.number] = isAnswered(answers[q.id]);
    }
  }

  /**
   * Reading is the only module that splits into prose and tasks, so this is
   * the only place the two-pane layout can apply. Computed per render rather
   * than memoised for the same reason as `answeredByNumber` — a hook below an
   * early return is a crash, and this walks one small tree.
   */
  const readingSplit = isReading ? splitContent(part.contentJson) : null;
  /**
   * True while the stage intro is still up — the exam has not begun.
   *
   * Submit is locked in this state as well as when the timer expires. It used
   * to be gated only on expiry, so on the listening intro screen the palette
   * showed an enabled, red Submit button: a candidate who had not yet pressed
   * "Start the audio" could submit a blank 40-question paper, which the server
   * accepts (it grades whatever is stored, which is nothing). Answering is
   * already disabled by the intro overlay; the one irreversible control in the
   * hall must not be the one thing left live.
   */
  const stageNotStarted =
    (isListening && !audioConfirmed) ||
    (isReading && !readingConfirmed) ||
    (isWriting && !writingConfirmed);
  const submissionLocked =
    stageNotStarted ||
    timer.phase === "expired" ||
    submissionState === "submitting";

  /* ===== Pre-exam takeover =====
   *
   * The stage intro used to render INSIDE the exam shell — navy header,
   * running clock, instruction banner and all. That is a contradiction: a
   * candidate who has not started has no business seeing a ticking timer, a
   * running clock, or navigation to questions that cannot be answered yet. It
   * also read as "the exam has already begun and I have missed something",
   * which is exactly the wrong first impression before a one-shot listening
   * recording.
   *
   * So the intro is now a full-page takeover: a clean white page with the
   * instruction card centred on it, and no exam chrome at all until the
   * candidate commits. This mirrors what the practice shell already does, and
   * it matches how a real paper is handed out — cover sheet first, paper after.
   *
   * `key` forces a fresh mount per stage so scrolling back to the top is the
   * default when a new section opens rather than inheriting the last one's
   * scroll position. */
  if (stageNotStarted) {
    return (
      <div className={`min-h-svh ${CONTRASTS[contrast]}`}>
        <main
          id="main-content"
          tabIndex={-1}
          className="flex min-h-svh items-center justify-center bg-canvas p-4 focus:outline-none sm:p-6"
        >
          <div className="w-full" key={stageKey}>
            {isListening ? (
              <StageIntro
                module="listening"
                title="Listening test"
                subtitle={`${stage.parts.length} parts · one continuous recording`}
                description={
                  timed
                    ? "One continuous recording covering all parts. Type your answers as you listen. The final two minutes are reserved for checking your spelling and reviewing unanswered questions."
                    : "One continuous recording covering all parts. This practice is untimed, so you can review and revise your answers before submitting."
                }
                stats={[
                  {
                    value: timed ? `${flowStep?.duration_min ?? 30}` : "No",
                    label: timed ? "Minutes" : "Time limit",
                  },
                  { value: `${total}`, label: "Questions" },
                  { value: "1×", label: "Playback" },
                ]}
                warning={
                  timed
                    ? "The audio plays only once. Check your speakers or headphones before you start."
                    : "The audio plays only once. You can review your answers before submitting."
                }
                extra={<SoundCheck />}
                ctaLabel={
                  stage.attempt.startedAt
                    ? "Continue listening"
                    : "Start the audio"
                }
                loading={confirmListening.isPending}
                onCta={() =>
                  confirmListening.mutate(stage.attempt.sectionId, {
                    onSuccess: (res) => {
                      if (res.audioUrl) {
                        setListenAudio({
                          sectionId: stage.attempt.sectionId,
                          url: res.audioUrl,
                          anchor:
                            typeof res.audioPositionSec === "number"
                              ? Date.now() - res.audioPositionSec * 1000
                              : null,
                        });
                        setAutoStartedUrl(res.audioUrl);
                        storeValue(
                          `${LISTEN_AUDIO_STORAGE_KEY}:${stageKey}`,
                          res.audioUrl,
                        );
                      }
                      setAudioConfirmed(true);
                    },
                    onError: () => {
                      toast.error(
                        "The listening attempt did not start. Please retry.",
                      );
                    },
                  })
                }
              />
            ) : isReading ? (
              <StageIntro
                module="reading"
                title="Reading test"
                subtitle={
                  timed
                    ? `${stage.parts.length} passages · ${total} questions · ${minutes(readingDurationMin)}`
                    : `${stage.parts.length} passages · ${total} questions · untimed`
                }
                description={
                  timed
                    ? `Read ${stage.parts.length} passages and answer ${total} questions in ${minutes(readingDurationMin)}. There is no transfer time: the timer starts the moment you click below. Navigate freely between passages using the palette.`
                    : `Read ${stage.parts.length} passages and answer ${total} questions at your own pace. Navigate freely between passages using the palette.`
                }
                stats={[
                  {
                    value: timed ? `${readingDurationMin}` : "No",
                    label: timed ? "Minutes" : "Time limit",
                  },
                  { value: `${total}`, label: "Questions" },
                  { value: `${stage.parts.length}`, label: "Passages" },
                ]}
                warning={
                  timed
                    ? "The screen locks and your answers are submitted automatically when time runs out."
                    : "There is no countdown. You can move between passages and return before submitting."
                }
                ctaLabel="Begin reading"
                loading={startSection.isPending}
                onCta={() =>
                  startSection.mutate(stage.attempt.sectionId, {
                    onSuccess: () => setReadingConfirmed(true),
                    onError: () => {
                      toast.error(
                        "The reading attempt did not start. Please retry.",
                      );
                    },
                  })
                }
              />
            ) : (
              <StageIntro
                module="writing"
                title="Writing test"
                subtitle={`${stage.parts.length} tasks · ${minutes(flowStep?.duration_min ?? 60)}`}
                description={
                  timed
                    ? "This section has two tasks. Work through both — the word count for each is shown on its tab, and the timer keeps running while you write."
                    : "This section has two tasks and is untimed. Work through both, and review your answers before submitting."
                }
                stats={[
                  {
                    value: `${flowStep?.duration_min ?? 60}`,
                    label: "Minutes",
                  },
                  { value: `${stage.parts.length}`, label: "Tasks" },
                  { value: "150+250", label: "Min words" },
                ]}
                warning={
                  timed
                    ? "Your final submitted text is graded. The timer continues while you edit."
                    : "Your final submitted text is graded. This practice is untimed."
                }
                ctaLabel="Begin writing"
                loading={startSection.isPending}
                onCta={() =>
                  startSection.mutate(stage.attempt.sectionId, {
                    onSuccess: () => setWritingConfirmed(true),
                    onError: () => {
                      toast.error(
                        "The writing attempt did not start. Please retry.",
                      );
                    },
                  })
                }
              />
            )}
          </div>
        </main>
      </div>
    );
  }

  return (
    /* `h-dvh`, not `min-h-svh`. A 40-question palette needs real estate, and
       with only a MINIMUM height the flex column grew past the viewport, the
       document gained a scrollbar, the header scrolled away, and the submit
       control ended up below the fold — on a timed exam, with no way to
       submit. Pinning the column to exactly one viewport and letting `main`
       scroll (it is already `flex-1 overflow-auto`) makes header, palette and
       submit genuinely fixed. `dvh` rather than `vh` so a mobile browser URL
       bar collapsing cannot crop them.

       The palette sits along the BOTTOM, which is the CD-IELTS shape and gives
       the reading passage the full window width. It was a vertical column on
       the right, for a good reason and with a bad result.

       The reason: 40 unshrinkable 44px targets is ~1900px in a row, so one row
       cannot fit, and a single-row strip put 32 of 40 questions off-screen.

       The result: that column was `w-max shrink-0`, so flex gave it ~313px of
       a 1024px window before `main` was considered. The passage then split what
       was left with the questions pane and measured 234-269px of text — 29 to
       34 characters per line against a readable 45-90. The rail was correct
       in isolation and wrong in the shell, which is the harder kind of bug to
       see, because a screenshot of the rail looks perfect.

       The fix is not a narrower rail. A wrapping row along the bottom has no
       fit problem to solve: `flex-wrap` answers it at every width. */
    <div
      ref={shellRef}
      className={`flex h-dvh flex-col overflow-hidden ${CONTRASTS[contrast]}`}
    >
      {/* Time milestones only — never the per-second clock. */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {timerAnnouncement}
      </div>
      {/* ===== Top bar =====
          The one navy surface in the exam room: it carries the brand, the
          section and the clock, and nothing else. Three equal-flex columns
          keep the timer optically centred whatever the side text measures. */}
      <header className="on-dark relative flex min-h-14 shrink-0 items-center gap-3 bg-navy px-3 text-white sm:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <MockitoMark className="size-6 shrink-0 text-white" />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-semibold">
              {moduleLabel(stage.stageModule)}
              {isListening || isReading ? (
                <span className="hidden font-normal text-white/60 sm:inline">
                  {" "}
                  · {partLabel(part)}
                </span>
              ) : null}
            </p>
            <p className="hidden truncate text-xs text-white/55 sm:block">
              {user?.email}
            </p>
          </div>
        </div>
        {timed ? (
          <button
            type="button"
            aria-pressed={!timerHidden}
            onClick={() => !timer.alert && setTimerHidden((v) => !v)}
            className={`inline-flex min-h-10 min-w-[7.5rem] items-center justify-center rounded-full px-4 ${
              timer.phase === "check" || timer.alert
                ? "bg-brand text-white shadow-[0_0_0_4px_rgba(230,57,70,0.18)]"
                : "bg-white/10 text-white hover:bg-white/15"
            } ${timerHidden && !timer.alert ? "text-white/60" : ""}`}
          >
            {/* The ticking value lives in its own aria-live="off" timer so a
                screen reader does not announce every second, and the button
                keeps a stable name describing the action rather than a value
                that changes under the user's focus. */}
            <span
              role="timer"
              aria-live="off"
              aria-label={`${timer.phase === "check" ? "Review time remaining" : "Time remaining"}: ${formatDuration(timer.secondsLeft)}`}
              className={`tabular-nums tracking-tight ${
                timerHidden && !timer.alert
                  ? "text-sm font-medium"
                  : "text-base font-semibold"
              }`}
            >
              {timerHidden && !timer.alert
                ? "Show timer"
                : timer.phase === "check"
                  ? `Review ${formatDuration(timer.secondsLeft)}`
                  : formatDuration(timer.secondsLeft)}
            </span>
          </button>
        ) : (
          <span className="rounded-full bg-white/10 px-4 py-1.5 text-sm font-medium text-white/80">
            Untimed practice
          </span>
        )}
        <div ref={settingsRef} className="relative flex justify-end sm:flex-1">
          <button
            type="button"
            aria-expanded={showA11y}
            aria-controls="exam-settings"
            onClick={() => setShowA11y((v) => !v)}
            className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-medium ${
              showA11y ? "bg-white/20" : "bg-white/10 hover:bg-white/15"
            }`}
          >
            <svg
              viewBox="0 0 16 16"
              aria-hidden
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            >
              <path d="M2 4.5h6M11.5 4.5H14M2 11.5h2.5M8 11.5h6" />
              <circle cx="9.75" cy="4.5" r="1.75" />
              <circle cx="6.25" cy="11.5" r="1.75" />
            </svg>
            <span className="hidden sm:inline">Settings</span>
            <span className="sr-only sm:hidden">Display settings</span>
          </button>
          {showA11y && (
            <div
              id="exam-settings"
              className="modal-panel absolute right-0 top-full z-30 mt-2 w-72 space-y-4 rounded-2xl border border-hairline bg-surface p-4 text-navy shadow-[0_16px_40px_-12px_rgba(11,22,48,0.28)]"
            >
              <div>
                <p className="mb-1.5 text-xs font-semibold text-muted">
                  Text size
                </p>
                <div className="flex gap-1 rounded-xl bg-canvas p-1">
                  {(Object.keys(TEXT_SIZES) as TextSize[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={textSize === t}
                      onClick={() => {
                        setTextSize(t);
                        storeValue(TEXT_SIZE_STORAGE_KEY, t);
                      }}
                      className={`min-h-10 flex-1 cursor-pointer rounded-lg px-1 py-1 text-xs font-medium capitalize ${
                        textSize === t
                          ? "bg-surface text-navy shadow-[0_1px_3px_rgba(11,22,48,0.12)]"
                          : "text-muted hover:text-navy"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-xs font-semibold text-muted">Contrast</p>
                <div className="flex gap-1 rounded-xl bg-canvas p-1">
                  {(Object.keys(CONTRASTS) as Contrast[]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={contrast === c}
                      onClick={() => {
                        setContrast(c);
                        storeValue(CONTRAST_STORAGE_KEY, c);
                      }}
                      className={`min-h-10 flex-1 cursor-pointer rounded-lg px-1 py-1 text-xs font-medium capitalize ${
                        contrast === c
                          ? "bg-surface text-navy shadow-[0_1px_3px_rgba(11,22,48,0.12)]"
                          : "text-muted hover:text-navy"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-xs font-semibold text-muted">Stage unlock sound</p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-label="Stage unlock sound"
                    aria-checked={chimeEnabled}
                    onClick={() => {
                      const next = !chimeEnabled;
                      setChimeEnabled(next);
                      try {
                        window.localStorage.setItem(
                          CHIME_STORAGE_KEY,
                          next ? "1" : "0",
                        );
                      } catch {
                        /* ignore */
                      }
                      // Play a preview immediately on enable so the user
                      // knows what they're agreeing to (browser audio policy
                      // requires a click in the same gesture).
                      if (next) playChime(true);
                    }}
                    className={`relative h-6 w-11 rounded-full ${
                      chimeEnabled ? "bg-navy" : "bg-line-strong/50"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                        chimeEnabled ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                  <span className="text-xs text-muted">
                    {chimeEnabled ? "On" : "Off"}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* ===== Progress line =====
          The brand red, used the way the brand defines it: progress. A 2px
          line under the header fills as questions are answered — enough to
          feel momentum, too thin to compete with the paper. Decorative; the
          palette carries the same count as text. */}
      {total > 0 && (
        <div aria-hidden className="h-0.5 shrink-0 bg-navy">
          <div
            className="progress-line h-full w-full bg-brand"
            style={{ transform: `scaleX(${answeredCount / total})` }}
          />
        </div>
      )}

      {/* ===== Instruction line =====
          One quiet sentence, not a second navy banner. Only the listening
          check phase earns colour, because it is time-critical. */}
      {(isListening || isReading) && (
        <div
          className={`shrink-0 px-4 py-2 text-center text-xs ${
            isListening && timer.phase === "check"
              ? "bg-brand font-semibold text-white"
              : "border-b border-current/[0.07] font-medium opacity-70"
          }`}
        >
          {isListening
            ? timer.phase === "check"
              ? "Review your answers. The section will be submitted automatically."
              : "Listen and type your answers. The audio plays once."
            : timed
              ? "Read the passages and answer the questions. The screen locks automatically when time runs out."
              : "Read the passages and answer the questions at your own pace. This practice is untimed."}
        </div>
      )}

      {/* ===== Body + navigation palette =====
       * One COLUMN, two fixed-height children: `main` scrolls, the palette never
       * does. It was a row, with the palette as a vertical column on the right.
       * That was tried to keep all 40 questions on screen at 44px, and it did —
       * at the cost of ~313px of a 1024px window, which squeezed the reading
       * passage to 29-34 characters per line. Two unreadable columns of prose
       * is a worse failure than a palette that wraps onto a second row, so the
       * palette went back to the bottom, where wrapping is the fit algorithm
       * and the passage gets the full width. */}
      <div className="flex min-h-0 flex-1 flex-col">
        {/* No intro branch here any more: `stageNotStarted` returns a
            full-page takeover above, so by the time the shell renders the
            stage is always started. */}
        <main
          ref={mainRef}
          onFocus={(event) => {
            // React's onFocus bubbles (focusin): any control inside a
            // question makes that question the current one, which is what the
            // palette's "Flag for review" toggle acts on.
            const host = (event.target as HTMLElement).closest<HTMLElement>(
              "[data-question-number]",
            );
            const n = Number(host?.dataset.questionNumber);
            if (Number.isFinite(n) && n > 0) setCurrentQuestion(n);
          }}
          onScroll={(event) => {
            if (restoringScroll.current !== null) return;
            partScroll.current[activePartIdx] = event.currentTarget.scrollTop;
          }}
          className={`min-w-0 flex-1 overflow-auto px-4 py-5 sm:px-6 lg:px-8 lg:py-8 ${TEXT_SIZES[textSize]}`}
        >
          {isWriting ? (
            <WritingTask
              parts={stage.parts}
              activePartIndex={activePartIdx}
              onSelectPart={setActivePartIdx}
              essays={Object.fromEntries(
                stage.parts.map((p) => [
                  p.sectionId,
                  answers[p.sectionId]?.essay as string | undefined,
                ]),
              )}
              part={part}
              essay={answers[part.sectionId]?.essay as string | undefined}
              saveState={drafts.state}
              onChange={(essay) => {
                setAnswers((a) => ({ ...a, [part.sectionId]: { essay } }));
                drafts.change(part.sectionId, essay);
              }}
              onSubmit={() => setShowSubmitConfirm(true)}
              submitting={submissionState === "submitting"}
              locked={timer.phase === "expired"}
            />
          ) : (
            <div className="w-full">
              {/* Part navigation: tabs for listening only; reading/writing are single-stage */}
              {/* Part tabs, for the two multi-part modules.
                  `partLabel` returns just "Part 1", which is the right label
                  for a switcher — the full "Part 1 — A conversation about…"
                  belongs to the section body below, and repeating it here is
                  what produced the doubled heading. */}
              {(isListening || isReading) && stage.parts.length > 1 && (
                <div
                  role="group"
                  aria-label={
                    isListening ? "Listening part" : "Reading passage"
                  }
                  className={`mb-6 flex w-fit max-w-full shrink-0 flex-wrap gap-1 rounded-2xl bg-current/[0.04] p-1 ${
                    isListening ? "mx-auto" : ""
                  }`}
                >
                  {stage.parts.map((p, i) => (
                    <button
                      key={p.sectionId}
                      type="button"
                      onClick={() => setActivePartIdx(i)}
                      disabled={submissionLocked}
                      aria-pressed={i === activePartIdx}
                      className={`min-h-10 cursor-pointer rounded-xl px-4 py-1.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${
                        i === activePartIdx
                          ? "bg-surface text-navy shadow-[0_1px_3px_rgba(11,22,48,0.12)]"
                          : "text-current/65 hover:bg-current/[0.05] hover:text-current"
                      }`}
                    >
                      {partLabel(p)}
                    </button>
                  ))}
                </div>
              )}
              {readingSplit?.passage ? (
                /* Reading is side by side, matching the CD-IELTS reference:
                   passage on the left, questions on the right, both scrolling
                   independently on one screen.

                   This was stacked for a while, on the argument that a
                   40-question palette made it unnecessary for both panes to
                   be visible at the same moment. That was a wrong reading of
                   the reference — a CD-IELTS screenshot shows passage and
                   questions side by side, not one after the other — and it also
                   broke the thing the palette was meant to help with. Stacking
                   put the whole paper in a single 3652px column, so answering
                   question 14 meant scrolling 1954px past the passage it
                   refers to, and the Section 1/2/3 switcher scrolled out of
                   view.

                   The palette is an addition to this layout, not a replacement
                   for it: it is how you get to question 27 quickly, and the
                   split is how you read once you are there. It is also, now,
                   what makes the split affordable — as a bottom bar it takes
                   only height, so each pane is ~610px of text rather than the
                   ~240px a side column left behind.

                   The `SplitPaper` renders the passage title itself, so the
                   section heading is not repeated above it. */
                <div key={part.sectionId} className="content-swap">
                <SplitPaper
                  part={part}
                  textSize={textSize}
                  answers={answers}
                  onAnswer={(nodeId, questionId, response) =>
                    save(questionId || nodeId, response)
                  }
                  disabled={submissionLocked}
                  passage={toDoc(readingSplit.passage)}
                  passageTitle={readingSplit.passageTitle}
                  tasks={toDoc(readingSplit.tasks)}
                  storageKey="mockito-exam-split"
                  annotationScope={registrationId}
                />
                </div>
              ) : (
                <div className="w-full">
                  {/* The recording is a small navy "device" that stays pinned
                      to the top of the paper while the candidate scrolls the
                      questions, so progress through a one-shot recording is
                      always in view. It sits OUTSIDE the keyed part fade below:
                      the audio element must survive part switches untouched. */}
                  {isListening && listenAudio && (
                    <div
                      role="region"
                      aria-label="Listening recording"
                      className="sticky -top-5 z-10 mb-6 rounded-2xl border border-current/10 bg-[color-mix(in_srgb,var(--exam-bg)_92%,transparent)] px-3 py-2.5 shadow-[0_12px_32px_-20px_rgba(11,22,48,0.45)] backdrop-blur-md sm:px-4 lg:-top-8"
                    >
                      <ExamAudioPlayer
                        audioUrl={listenAudio.url}
                        progressScope={registrationId}
                        serverAnchor={listenAudio.anchor}
                        onPlaying={reportListeningPlaying}
                        started={audioConfirmed}
                        ended={audioEndedAt !== null}
                        /* Auto-start, but only the FIRST time this URL appears.
                         *
                         * The gate's "Start the audio" is the candidate's one
                         * commit to a single-play recording, so it should begin
                         * the recording — instead it only fetched the URL and
                         * left a second press required, with nothing on screen
                         * saying so. Now the press starts it.
                         *
                         * Gated on the URL rather than on `audioConfirmed`,
                         * because a part switch or a refresh re-confirms the
                         * attempt: the audio element survives part switches, so
                         * without this guard a candidate who switched parts
                         * would silently restart a recording they had already
                         * begun, and the forward-only clamp would reset with it. */
                        autoPlay={autoStartedUrl === listenAudio.url}
                        onEnded={() => {
                          // Stamp the wall clock, not a flag. The 2-minute
                          // transfer countdown runs from this instant.
                          const at = Date.now();
                          setAudioEndedAt(at);
                          try {
                            window.sessionStorage.setItem(
                              `${LISTEN_AUDIO_ENDED_KEY}:${stageKey}`,
                              String(at),
                            );
                          } catch {
                            /* sessionStorage unavailable — timer still works */
                          }
                        }}
                      />
                    </div>
                  )}
                  <div key={part.sectionId} className="content-swap">
                  {/* `partLabel` returns just "Part 1"; the section's own
                      title already reads "Part 1 — A conversation about…".
                      Rendering both produced
                      "Part 1 - Part 1 — A conversation about…", so the title
                      is used alone. */}
                  <h2 className="mb-5 text-lg font-semibold tracking-tight">
                    {part.title ?? partLabel(part)}
                  </h2>
                  <fieldset
                    disabled={submissionLocked}
                    className="min-w-0 disabled:opacity-70"
                  >
                    <CandidateRenderer
                      section={part}
                      textSize={textSize}
                      answers={answers}
                      onAnswer={(
                        nodeId: string,
                        questionId: string,
                        response: Record<string, unknown>,
                      ) => save(questionId || nodeId, response)}
                    />
                  </fieldset>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>

        {/* The palette is hidden only when the stage has no gradable questions
          — writing Task 1 and Task 2 have none, and a row of empty circles
          would be worse than no row. */}
        {total > 0 && (
          <QuestionPalette
            parts={stage.parts}
            answered={answeredByNumber}
            visited={visited}
            review={review}
            onSelect={(n) => {
              // Clicking a number in CD-IELTS takes you to that question; a
              // separate control toggles the flag. Toggling the flag on every
              // click made the palette useless for navigation, which is the one
              // thing a candidate reaches for mid-exam.
              //
              // Switch the part if the question lives in another one, then
              // scroll the question itself into view. The scroll used to be
              // omitted on the grounds that questions live inside a TipTap
              // document and have no stable anchor — but the renderer writes
              // `data-question-number` onto every answerable container for
              // exactly this purpose.
              // Without the scroll, "go to question 11" moved the part and
              // left the candidate 4500px away from question 11, which is not
              // navigation.
              const idx = stage.parts.findIndex((p) => {
                const [start, end] = p.questionRange;
                return n >= start && n <= end;
              });
              const partChanged = idx >= 0 && idx !== activePartIdx;
              if (partChanged) setActivePartIdx(idx);

              /* Wait for the part switch to render before looking for the
                 anchor: the target belongs to the newly-mounted document,
                 whose node views mount over several frames after the commit.

                 A fixed two frames was not enough. Either the question did not
                 exist yet (the jump silently did nothing), or it existed while
                 the rest of the part was still growing, and a scroll issued
                 then is clamped to the short page and lands near the top. So
                 look again each frame (up to ~1.2s) until the question exists
                 AND the scroll height has held still for three frames. */
              const jumpStartedAt = performance.now();
              let lastHeight = -1;
              let stableFrames = 0;
              const jump = () => {
                  // A deliberate jump outranks restoring the part's old offset.
                  restoringScroll.current = null;
                  const target = document.querySelector<HTMLElement>(
                    `[data-question-number="${n}"]`,
                  );
                  const height = mainRef.current?.scrollHeight ?? 0;
                  if (height === lastHeight) stableFrames += 1;
                  else {
                    lastHeight = height;
                    stableFrames = 0;
                  }
                  const settled = !partChanged || stableFrames >= 3;
                  if (!target || !settled) {
                    if (performance.now() - jumpStartedAt < 1200) {
                      requestAnimationFrame(jump);
                      return;
                    }
                    if (!target) return;
                  }

                  /* Scroll the NEAREST scrollable ancestor, not `main`.

                     `main` is the right answer in a single-column module, but
                     reading is split: each pane scrolls independently and
                     `main` itself has nothing to scroll. Hard-coding `main`
                     made "go to question 13" silently do nothing — the target
                     was found, focus moved correctly, and the candidate stayed
                     exactly where they were, looking at question 1. That is the
                     worst possible failure for a navigation control: it looks
                     like it worked.

                     `scrollIntoView` is the obvious fix and is wrong here. It
                     walks EVERY scrollable ancestor, which in this shell
                     includes a phantom scroller on `<html>` — the exam column
                     is `h-dvh overflow-hidden` and the body is exactly one
                     viewport tall, so nothing should be able to scroll the
                     document. It did anyway: after a jump, `documentElement
                     .scrollTop` was 301 while the body was still 760px in a
                     760px window, which silently shoved the fixed header and
                     the whole question palette off the top of the screen. On a
                     timed exam that hides the clock and the navigation the
                     candidate just used to get here.

                     So: walk up by hand and stop at the first ancestor that
                     can actually scroll. That is the pane in split mode, `main`
                     everywhere else, and never the document. */
                  let scroller: HTMLElement | null = null;
                  for (
                    let el = target.parentElement;
                    el && el !== document.body;
                    el = el.parentElement
                  ) {
                    /* Overflow alone is not enough: an option label's
                       enlarged hit area (OPTION_HIT_PADDING) spills a few
                       pixels past its question wrapper, which made that
                       wrapper look "scrollable" and swallowed the jump. Only
                       an element that can actually scroll qualifies. */
                    const { overflowY } = getComputedStyle(el);
                    if (
                      (overflowY === "auto" || overflowY === "scroll") &&
                      el.scrollHeight > el.clientHeight + 1
                    ) {
                      scroller = el;
                      break;
                    }
                  }
                  if (scroller) {
                    const targetTop =
                      target.getBoundingClientRect().top -
                      scroller.getBoundingClientRect().top +
                      scroller.scrollTop;
                    const centered =
                      targetTop -
                      (scroller.clientHeight - target.offsetHeight) / 2;
                    scroller.scrollTo({
                      top: Math.max(0, centered),
                      // A new part is already fading in, so land instantly there;
                      // within the same part, glide.
                      behavior: partChanged ? "auto" : "smooth",
                    });
                  } else {
                    target.scrollIntoView({ block: "center" });
                  }
                  // Move focus as well as the viewport, so a keyboard or screen
                  // reader user lands in the control rather than at the top of
                  // the document still waiting to be oriented.
                  const control = target?.matches("input, select, textarea")
                    ? target
                    : target?.querySelector<HTMLElement>(
                        "input, select, textarea",
                      );
                  control?.focus({ preventScroll: true });
              };
              requestAnimationFrame(() => requestAnimationFrame(jump));
            }}
            onToggleFlag={(n) =>
              setReview((current) => {
                const next = new Set(current);
                if (next.has(n)) next.delete(n);
                else next.add(n);
                return next;
              })
            }
            currentQuestion={currentQuestion}
            disabled={submissionLocked}
            answeredCount={answeredCount}
            total={total}
            /* The palette counts ANSWERED questions, which is a local notion.
               These are the answers the server has not acknowledged, so the two
               numbers can disagree — and when they do, the candidate is looking
               at work that exists only in this tab. Surfacing the difference in
               the palette, next to the count it contradicts, is the honest place
               for it. */
            unsavedCount={durable.pendingCount}
            onSubmit={() => setShowSubmitConfirm(true)}
            submitLabel="Submit"
            submitting={submissionState === "submitting"}
          />
        )}
      </div>

      {/* ===== Submit confirmation ===== */}
      <Modal
        open={showSubmitConfirm}
        onClose={() => setShowSubmitConfirm(false)}
        title={isWriting ? "Submit your writing?" : "Submit this section?"}
        size="md"
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowSubmitConfirm(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                setShowSubmitConfirm(false);
                void submitCurrentStage();
              }}
              disabled={submissionLocked}
              loading={submissionState === "submitting"}
            >
              {isWriting ? "Submit writing" : "Submit section"}
            </Button>
          </>
        }
      >
        <p className="mb-3">
          Once you submit, you <strong>cannot reopen this section</strong>.
          {isWriting
            ? " This is the last section, so submitting finishes your exam."
            : " You move straight on to the next section."}
        </p>
        {/* The recording keeps going after an early submit only in the
            candidate's head: submitting stops it, and every answer still to
            come in the audio is lost. Said plainly, before the click. */}
        {isListening && audioConfirmed && audioEndedAt === null ? (
          <p
            role="alert"
            className="mb-3 rounded-xl border-l-4 border-brand bg-brand/[0.06] px-3 py-2 text-sm font-medium text-navy"
          >
            The recording has not finished yet. Submitting now stops it, and
            you will not hear the rest.
          </p>
        ) : null}
        {/* Writing has no questions, so the question tally below would read
            "Total questions: 0 / Answered: 0" — technically true and completely
            useless at the exact moment the candidate wants to know whether they
            are about to hand in two blank pages. For writing the dialog reports
            what actually matters: the word count of each task against its
            minimum. */}
        {isWriting ? (
          <ul className="space-y-1 text-xs text-muted">
            {stage.parts.map((p, i) => {
              const w = countWords(
                answers[p.sectionId]?.essay as string | undefined,
              );
              const target = wordTargetFor(p);
              const short = w < target;
              return (
                <li key={p.sectionId}>
                  {(() => {
                    // A bare "Writing Task 1" title carries no type; printing
                    // it read as "Task 1 — Writing Task 1".
                    const kind = (p.title ?? partLabel(p))
                      .replace(/^writing task\s*\d+\s*(?:[—–:-]\s*)?/i, "")
                      .trim();
                    return `Task ${i + 1}${kind ? ` — ${kind}` : ""}: `;
                  })()}
                  <span
                    className={`font-semibold ${short ? "text-brand-dark" : "text-navy"}`}
                  >
                    {w} / {target} words
                  </span>
                  {short && <span> (below the minimum)</span>}
                </li>
              );
            })}
          </ul>
        ) : (
          <ul className="space-y-1 text-xs text-muted">
            <li>
              Total questions:{" "}
              <span className="font-semibold text-navy">{total}</span>
            </li>
            <li>
              Answered:{" "}
              <span className="font-semibold text-navy">{answeredCount}</span>
            </li>
            <li>
              Unanswered:{" "}
              <span
                className={
                  total - answeredCount > 0
                    ? "font-semibold text-brand-dark"
                    : "font-semibold text-navy"
                }
              >
                {total - answeredCount}
              </span>
            </li>
            <li>
              Flagged for review:{" "}
              <span className="font-semibold text-navy">
                {review.size === 0
                  ? 0
                  : `${review.size} (question${review.size === 1 ? "" : "s"} ${[
                      ...review,
                    ]
                      .sort((a, b) => a - b)
                      .join(", ")})`}
              </span>
            </li>
          </ul>
        )}
      </Modal>

      {submissionState === "failed" && (
        <div
          role="alert"
          className="modal-panel fixed inset-x-4 bottom-24 z-40 mx-auto max-w-xl rounded-2xl border border-hairline border-l-4 border-l-brand bg-surface px-5 py-4 shadow-[0_16px_40px_-12px_rgba(11,22,48,0.3)]"
        >
          <p className="text-sm font-semibold text-navy">
            The section could not be submitted
          </p>
          <p className="mt-1 text-sm text-muted">
            Your answers remain on this page. Reconnect and retry.
          </p>
          <Button
            type="button"
            className="mt-3"
            onClick={() => void submitCurrentStage()}
          >
            Retry submission
          </Button>
        </div>
      )}

      {timer.phase === "expired" && submissionState !== "failed" && (
        <div
          role="status"
          className="modal-backdrop fixed inset-0 z-40 flex items-center justify-center bg-navy/40 p-4 backdrop-blur-[2px]"
        >
          <div className="modal-panel w-full max-w-md overflow-hidden rounded-2xl border-t-4 border-brand bg-surface p-7 text-center shadow-xl">
            <h2 className="text-xl font-semibold text-navy">
              {submissionState === "submitting"
                ? "Submitting your section"
                : "Time has ended"}
            </h2>
            <p className="mt-2 text-sm text-muted">
              {submissionState === "closed"
                ? "Your saved answers are being submitted for you. The next part opens here automatically."
                : "Answer controls are locked. Keep this page open while your answers are submitted."}
            </p>
          </div>
        </div>
      )}

      {/* ===== Navigation block ===== */}
      <Modal
        open={blocker?.state === "blocked"}
        onClose={stay}
        title="Leave the exam?"
        size="md"
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              onClick={stay}
            >
              Stay
            </Button>
            {mayLeave ? (
              <Button type="button" onClick={() => blocker?.proceed?.()}>
                Leave anyway
              </Button>
            ) : (
              <Button
                type="button"
                onClick={() => {
                  stay();
                  openAdminMenu();
                }}
              >
                Enter PIN
              </Button>
            )}
          </>
        }
      >
        <p>
          You're in the middle of the <strong>{stage.stageModule}</strong>{" "}
          stage. If you leave now you'll lose any unsaved answers and the timer
          will keep running on the server.
        </p>
      </Modal>
    </div>
  );
}

/** Height kept free under the writing box for the submit row and padding. */
const SUBMIT_ROW_PX = 104;

function WritingTask({
  parts,
  activePartIndex,
  onSelectPart,
  essays,
  part,
  essay,
  saveState,
  onChange,
  onSubmit,
  submitting,
  locked,
}: {
  parts: StagePart[];
  activePartIndex: number;
  onSelectPart: (index: number) => void;
  essays: Record<string, string | undefined>;
  part: StagePart;
  essay: string | undefined;
  saveState: "idle" | "saving" | "saved" | "failed";
  onChange: (essay: string) => void;
  onSubmit: () => void;
  submitting: boolean;
  /** Time is up: the text stays visible but can no longer change. */
  locked: boolean;
}) {
  const words = countWords(essay);
  const min = wordTargetFor(part);
  /* How many of the stage's tasks are still under their word target.

     Counted across every part, not just the one on screen — a candidate who
     wrote a full Task 1 but has not opened Task 2 yet should still be told that
     something is outstanding, otherwise the reassurance reads as "both are
     fine" when one has not been started. Warned, never blocked: IELTS scores
     Task Response / Achieves Task independently of fluency, so a short answer
     genuinely scores down but is not invalid. */
  const shortTasks = parts.filter(
    (p) => countWords(essays[p.sectionId]) < wordTargetFor(p),
  ).length;

  /* The answer box grows with the essay until it reaches the bottom of the
     screen (leaving room for the submit row), then scrolls inside. A fixed
     height left empty screen below a box the candidate was already
     scrolling. Measured against the scrolling `main`, so scrolling the page
     does not make the box jump. */
  const answerRef = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = answerRef.current;
    if (!el) return;
    const fit = () => {
      const scroller = el.closest("main") ?? document.documentElement;
      const box = scroller.getBoundingClientRect();
      const topInScroller =
        el.getBoundingClientRect().top - box.top + scroller.scrollTop;
      const room = scroller.clientHeight - topInScroller - SUBMIT_ROW_PX;
      const floor = Math.min(352, Math.max(240, room));
      // Measuring collapses the box for a moment; keep both scroll
      // positions so the caret and the page do not jump while typing.
      const innerTop = el.scrollTop;
      const outerTop = scroller.scrollTop;
      el.style.height = "auto";
      const need = el.scrollHeight + 2;
      el.style.height = `${Math.max(floor, Math.min(need, Math.max(floor, room)))}px`;
      el.scrollTop = innerTop;
      scroller.scrollTop = outerTop;
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [essay, activePartIndex]);

  return (
    <div className="w-full space-y-6">
      {/* Sticky, so switching task never means scrolling back to the top.
          The negative top margin pulls the bar flush with the scroller's edge
          over `main`'s own top padding. */}
      <div className="sticky -top-5 z-10 -mt-5 bg-[var(--exam-bg)] pt-5 pb-1 lg:-top-8 lg:-mt-8 lg:pt-8">
        <WritingTaskTabs
          tabs={parts.map((p) => ({
            part: p,
            words: countWords(essays[p.sectionId]),
          }))}
          activeIndex={activePartIndex}
          onSelect={onSelectPart}
        />
      </div>

      {/* Stacked below 1280px, side by side from `xl`.

          Stacked was the only layout for a while, on the argument that a
          half-width answer column is too narrow. On a laptop it failed the
          other way: the Task 1 chart is ~500px tall, so the brief scrolled out
          of view the moment the candidate started typing, and describing a
          chart you cannot see means scrolling up and down for every sentence.
          CD-IELTS puts the task on the left and the response on the right for
          exactly this reason. From `xl` each column is ~45rem, a comfortable
          measure for an essay, and the textarea is sized to the viewport so the
          page itself does not need to scroll while writing. Narrower screens
          keep the stacked layout, where a half column really would be cramped.

          A brief that is genuinely taller than the viewport is still handled
          by the PAGE scrolling, not by a nested scroller inside the card. */}
      <div
        key={part.sectionId}
        className="content-swap flex flex-col gap-5 xl:grid xl:grid-cols-2 xl:items-start xl:gap-8"
      >
        <section
          aria-label="Task prompt"
          className="paper-serif min-w-0 rounded-2xl border border-current/[0.08] p-6 sm:p-8"
        >
          {/* Prompt rendered from the section's contentJson (redacted). The
              renderer is in non-editable mode so the candidate can read the
              brief but cannot interact with it (the textarea is the only
              writable surface in writing).

              NO `max-h` and NO `overflow-y-auto` here, deliberately. This used
              to cap the brief at 30vh and scroll it internally, for a good
              reason that has since stopped being true: it was added so a long
              Task 1 brief could not push the textarea below the fold.

              It is the wrong tool now, for three reasons:

              1. **Two scrollbars for one document.** `main` already scrolls.
                 A second scroller inside it means the candidate scrolls the
                 page to reach the answer, scrolls the brief to re-read a
                 table, and has to guess which surface has more left. Nested
                 scrollers are disorienting in a way a single one never is.
              2. **The brief is cut mid-row with no affordance.** Task 1 is a
                 five-row table; at 30vh the third row was sliced through the
                 middle of the digits, and because the app hides scrollbars
                 globally there was nothing to signal there was more.
              3. **It fights the page.** The prompt pane is `position: static`
                 inside a scrolling `main`, so it does not travel with the
                 scroll — but it also cannot grow, because the cap forbids it.

              The answer card below is already `flex-1` with `min-h`, so
              letting the brief be its natural height costs nothing: the
              textarea still starts inside the viewport for a typical Task 1,
              and where it does not, the page scrolls — which is the correct,
              expected behaviour on a document.

              This is the same conclusion the practice shell reached when it
              dropped its own `lg:max-h` for the same reason. */}
          <div>
            <CandidateRenderer
              section={part}
              textSize="large"
              onAnswer={() => {
                // Writing has no answerable nodes - prompt is read-only here.
              }}
            />
          </div>
        </section>

        <section
          aria-label="Your answer"
          className="flex min-w-0 flex-col"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold tracking-tight">
              Your answer
            </h3>
            <div className="flex items-center gap-3">
              <span
                role="status"
                className={`text-xs font-semibold ${saveState === "failed" ? "text-brand-dark" : "opacity-70"}`}
              >
                {saveState === "saving"
                  ? "Saving…"
                  : saveState === "saved"
                    ? "Saved"
                    : saveState === "failed"
                      ? "Not saved — retrying"
                      : ""}
              </span>
              <span
                className={`text-xs font-semibold tabular-nums ${words < min ? "text-brand-dark" : "opacity-70"}`}
              >
                {words} / {min} words
                {/* Red alone tells a colour-blind candidate nothing about what
                    is wrong; the shortfall is stated in words for everyone. */}
                {words < min && (
                  <span className="sr-only">, below the required minimum</span>
                )}
              </span>
            </div>
          </div>
          <textarea
            ref={answerRef}
            value={essay ?? ""}
            onChange={(e) => onChange(e.target.value)}
            readOnly={locked}
            rows={18}
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="off"
            aria-label="Writing answer"
            /* `max-w` is dropped from the 34rem measure the split-pane era
               needed: stacked, the answer now spans the full content width,
               and a 250-word essay on a full-width line is the normal shape
               for a composition. `min-h` gives a usable first screen of text
               without the 36rem that previously pushed the page into
               overflow. */
            className="w-full resize-none overflow-y-auto rounded-2xl border border-current/15 bg-transparent p-5 text-[1.0625em] leading-[1.8] placeholder:text-current/35 focus:border-current/40 focus:outline-none focus:ring-4 focus:ring-current/[0.06] focus-visible:outline-none sm:p-6"
            placeholder="Type your answer here..."
          />

          {/* Submit lives with the answer, not in the palette.

              The palette is hidden for writing because it counts gradable
              questions and writing has none — which meant that hiding it also
              removed the ONLY submit control on the stage. A candidate who
              finished both tasks early had nothing to press: the stage ended
              only when the 60-minute timer expired and auto-submitted. That is
              not a defensible reading of a timed exam — the paper is theirs to
              hand in when it is done.

              It is placed under the textarea rather than in a sticky bar so it
              cannot overlap the answer while typing, and it is the last element
              in the document flow so a keyboard user's Tab order runs brief →
              answer → submit, which is the order they are read in. */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs opacity-75">
              {shortTasks > 0
                ? `${shortTasks} of ${parts.length} tasks below the minimum word count. You can still submit — a short answer simply scores lower.`
                : "Both tasks meet the minimum word count."}
            </p>
            {/* In the exam's contrast colours, like the palette's Submit: a
                fixed navy button vanished on the Reverse background. */}
            <button
              type="button"
              onClick={onSubmit}
              disabled={submitting}
              aria-busy={submitting || undefined}
              className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-current px-5 text-sm font-semibold shadow-[0_1px_2px_rgba(11,22,48,0.2)] hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span className="inline-flex items-center gap-2 text-[var(--exam-bg,#fff)]">
                {submitting && (
                  <span
                    aria-hidden
                    className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                  />
                )}
                Submit writing
              </span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
