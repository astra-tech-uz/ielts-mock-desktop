import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ROUTES } from "@/shared/config";
import { Button, ExamSkeleton, Modal } from "@/shared/ui";
import { useBlockNavigation, playChime } from "@/shared/model";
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
import { isAnswered, partLabel } from "@/features/exam-delivery/model/answers";
import { useDurableAnswers } from "@/features/exam-delivery/model/use-durable-answers";
import { useDurableDrafts } from "@/features/exam-delivery/model/use-durable-drafts";
import {
  countWords,
  wordTargetFor,
} from "@/features/exam-delivery/model/writing-words";
import { BreakInProgressCard } from "@/features/exam-delivery/ui/break-in-progress";
import { StageIntro } from "@/features/exam-delivery/ui/stage-intro";
import { PracticeWorkspace } from "@/features/exam-delivery/ui/practice-workspace";
import { PracticeWriting } from "@/features/exam-delivery/ui/practice-writing";
import {
  CONTRASTS,
  CHIME_STORAGE_KEY,
  CONTRAST_STORAGE_KEY,
  LISTEN_AUDIO_STORAGE_KEY,
  TEXT_SIZE_STORAGE_KEY,
  readChimePref,
  readContrast,
  readStored,
  readTextSize,
  writeStored,
  type Contrast,
  type TextSize,
} from "@/features/exam-delivery/model/display-preferences";
import { isApiError } from "@/shared/api";
import type {
  CurrentStage,
  StagePart,
} from "@/features/exam-delivery/model/types";
import { plural } from "@/shared/lib/plural";

/**
 * Practice delivery — the untimed, self-paced experience.
 *
 * This is a separate shell from `ExamDeliveryPage` on purpose. A real sitting
 * is a high-stakes, timed, linear console: persistent palette, countdown in
 * the header, a leave-warning modal, a mandatory "Begin" click before the
 * clock starts. None of that applies here, and forcing it on a practice is
 * precisely what made practice feel like an exam.
 *
 * What changed, and why:
 *
 *  - Three stacked navy bars (97px) became one 56px light bar. The email
 *    address, the lowercase module name and a reassurance chip are gone;
 *    in an untimed session none of them earn their space.
 *  - The permanent 165px bottom palette is gone. Progress moved into the
 *    header bar, section progress into a row of pills, and the numbers into a
 *    right-hand map — so the paper and the writing textarea get the height.
 *  - No flagging. It was a hover-revealed badge on every map cell plus a
 *    counter in the header, for a practice where the answer key is not
 *    revealed and there is nothing to review. The map is now one control
 *    with one meaning: go to this question.
 *  - No "Leave the exam?" modal: it is driven by `attempt.status`, which is
 *    also true for practices, and it threatened a candidate with "the timer
 *    will keep running on the server" during a session with no timer.
 *  - No forced "Begin" click. A practice has no clock to start, so making
 *    the candidate acknowledge one was an imposition with no purpose.
 */
export function PracticeDeliveryPage({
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
  const returnTo = ROUTES.candidate.participatedPractices;

  const saveAnswer = useSaveAnswer(registrationId);
  const submitStage = useSubmitStage(registrationId);
  const confirmListening = useConfirmListening(registrationId);
  const startSection = useStartSection(registrationId);
  const saveWritingDraft = useSaveWritingDraft(registrationId);
  const submitWriting = useSubmitWriting(registrationId);
  const queryClient = useQueryClient();

  const [activePartIdx, setActivePartIdx] = useState(0);
  const [answers, setAnswers] = useState<
    Record<string, Record<string, unknown>>
  >({});
  const [audioConfirmed, setAudioConfirmed] = useState(false);
  const [audioEnded, setAudioEnded] = useState(false);
  // Keyed by STAGE, not by part. The recording is one continuous track for
  // the whole listening stage, so the previously stored `sectionId` scoping
  // was what made the player disappear the moment a candidate left part 1.
  const [listenAudioUrl, setListenAudioUrl] = useState<string | null>(null);
  const [textSize, setTextSize] = useState<TextSize>(readTextSize);
  const [contrast, setContrast] = useState<Contrast>(readContrast);
  const [chimeEnabled, setChimeEnabled] = useState<boolean>(readChimePref);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [submissionState, setSubmissionState] = useState<
    "idle" | "submitting" | "failed"
  >("idle");
  const [readingConfirmed, setReadingConfirmed] = useState(false);
  const [writingConfirmed, setWritingConfirmed] = useState(false);
  const [dismissedBreakAt, setDismissedBreakAt] = useState<string | null>(null);

  /**
   * In-flight `section-start` for a writing task, awaited by the next save so
   * a candidate who starts typing immediately after switching tabs does not
   * trip the server's "must be started before it can be saved" guard.
   */
  const writingClaim = useRef<Promise<unknown> | null>(null);

  const stageKey = stage
    ? `${stage.registrationId}:${stage.stageIndex}:${stage.attempt.id}`
    : "unavailable";
  const part =
    stage?.parts[Math.min(activePartIdx, (stage?.parts.length ?? 1) - 1)];

  // A practice has no countdown and no "Leave the exam?" wall: the session
  // resumes exactly where it left off, so blocking navigation here would only
  // be an obstacle. The beforeunload guard lives in the exam shell, which is
  // the only place a lost attempt is actually lost.
  useBlockNavigation(false);

  const flowStep = useMemo(() => {
    if (!stage) return null;
    return stage.flow.find((f) => f.step === stage.stageModule) ?? null;
  }, [stage]);

  // Practices are untimed by construction (duration_min 0). If one is ever
  // scheduled with a duration we honour it rather than silently ignoring it.
  const timed = Boolean(flowStep?.duration_min);

  /**
   * Writes go through the shared durable queue, the same one the timed exam
   * shell uses.
   *
   * This used to be a bare per-question promise chain: `previous.catch(() =>
   * undefined).then(save)`. That chain swallows a rejection and moves on to the
   * next question, so a failed write was dropped with no retry, no local copy
   * and no visible signal — the palette and the form both read local React
   * state and kept showing the answer as filled. A candidate could close the
   * tab believing their work was saved when the server had rejected every
   * keystroke. The exam shell had already solved this with a retry queue, a
   * localStorage mirror and a per-question `saved | pending | failed` state;
   * a practice is exactly as much a person's work as an exam, so it gets the
   * same guarantee rather than a weaker copy of it.
   */
  const answerQueue = useDurableAnswers({
    registrationId,
    stageKey,
    save: (questionId, response) =>
      saveAnswer.mutateAsync({ questionId, response }),
  });

  const drafts = useDurableDrafts({
    registrationId,
    save: async (sectionId, essayText, revision) => {
      // The claim from `selectPart` may still be in flight when the candidate
      // starts typing, and the server refuses a save for an unstarted task.
      await writingClaim.current?.catch(() => undefined);
      return saveWritingDraft.mutateAsync({ sectionId, essayText, revision });
    },
  });

  const save = (questionId: string, response: Record<string, unknown>) => {
    setAnswers((a) => ({ ...a, [questionId]: response }));
    answerQueue.enqueue(questionId, response);
  };

  /**
   * Last gate before submitting. `drain` walks the queue oldest-first and
   * re-queues anything transient that failed, so awaiting it means every
   * accepted answer has reached the server before the section closes.
   */
  const flushPendingSaves = async () => {
    await answerQueue.drain();
  };

  const total = stage
    ? stage.parts.reduce((sum, p) => sum + Object.keys(p.questions).length, 0)
    : 0;
  const answeredCount = stage
    ? stage.parts.reduce(
        (sum, p) =>
          sum +
          Object.values(p.questions).filter((q) => isAnswered(answers[q.id]))
            .length,
        0,
      )
    : 0;
  const submissionLocked = submissionState === "submitting";

  /**
   * Writing tasks below their word target, so the confirm dialog can name the
   * shortfall instead of just counting "1 of 2 answered". A blank Task 1 is
   * not an accident a candidate should walk past silently: IELTS bands
   * Task 1 at roughly a third of Task 2's weight, and a short essay is scored
   * down on Task Response/Achieves Task independently of how well written it
   * is. So this warns and allows — the choice belongs to the candidate.
   */
  const writingShortfalls =
    stage?.stageModule === "writing"
      ? stage.parts
          .map((p) => ({
            label: partLabel(p),
            words: countWords(
              answers[p.sectionId]?.essay as string | undefined,
            ),
            target: wordTargetFor(p),
          }))
          .filter((t) => t.words < t.target)
      : [];

  // Reset per-attempt state when the authoritative stage changes.
  useEffect(() => {
    if (!stage) return;
    const essays = drafts.hydrate(
      stage.stageModule === "writing"
        ? stage.parts.map((p) => p.sectionId)
        : [],
      stage.writingDrafts ?? {},
    );
    setAnswers({
      ...stage.answers,
      // The durable server drafts are the source of truth on a fresh browser.
      // Without this, a candidate who wrote an essay on a device that then lost
      // its localStorage would be shown a blank textarea even though the text
      // is safely on the server. EVERY task is restored, not just the active
      // one — otherwise switching tasks after a refresh would blank it.
      ...Object.fromEntries(
        Object.entries(essays).map(([sectionId, essay]) => [
          sectionId,
          { essay },
        ]),
      ),
    });
    setReadingConfirmed(false);
    setWritingConfirmed(false);
    setDismissedBreakAt(null);
    setSubmissionState("idle");
    setAudioEnded(false);
    // Restore the signed audio URL so a refresh mid-listening does not throw
    // the candidate back to the "Start the audio" screen. The URL is short
    // lived, so it is only a bridge — a stale one simply 403s and the candidate
    // re-confirms.
    const stored = readStored(`${LISTEN_AUDIO_STORAGE_KEY}:${stageKey}`);
    setListenAudioUrl(stored ?? null);
    setAudioConfirmed(
      stage.stageModule === "listening" ? Boolean(stored) : false,
    );
  }, [stageKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!stage) return;
    setAnswers((current) => ({ ...stage.answers, ...current }));
    // Only the attempt identity matters here. Re-running on every `stage`
    // object identity change would clobber answers still queued for autosave.
  }, [stage?.registrationId, stage?.attempt.startedAt, stage?.parts]);

  // `activePartIdx` is intentionally NOT clamped back into range when the part
  // list changes. It is already clamped where it is read (`part` above), and
  // writing it back here would fight a candidate who is switching sections
  // while the next stage's payload is still loading.

  const isListening = stage?.stageModule === "listening";
  const isReading = stage?.stageModule === "reading";
  const isWriting = stage?.stageModule === "writing";

  const submitCurrentStage = async () => {
    if (!stage) return;
    setSubmissionState("submitting");
    try {
      await flushPendingSaves();
      if (stage.stageModule === "writing") {
        // Writing has no per-question autosave endpoint: each durable draft
        // must be written and acknowledged before the submission carries a
        // revision the server will accept.
        //
        // EVERY task in the stage. Submitting only `parts[0]` would mark the
        // stage done and silently discard the other task's essay — a candidate
        // could write 250 words and never see them graded, with no error
        // raised anywhere.
        const taskParts = stage.parts;
        if (!taskParts.length) return;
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
        toast.success("Practice submitted");
      } else {
        await submitStage.mutateAsync(stage.parts.map((p) => p.sectionId));
        toast.success("Section submitted");
      }
      setShowSubmitConfirm(false);
      setSubmissionState("idle");
      await queryClient.invalidateQueries({
        queryKey: ["current-stage", registrationId],
      });
      await refetch();
    } catch (err) {
      if (
        isApiError(err) &&
        err.httpStatus === 403 &&
        err.body?.message === "Time limit exceeded"
      ) {
        // The sitting's time window has passed — reconnecting cannot help.
        setSubmissionState("idle");
        toast.error("This task's time window has closed.");
        return;
      }
      setSubmissionState("failed");
      toast.error("Your answers are not fully saved. Reconnect and try again.");
    }
  };

  if (isLoading) return <ExamSkeleton />;

  if (isApiError(error) && error.httpStatus === 403) {
    const body = error.body as
      | { message?: string; unlockAt?: string; completedModule?: string }
      | undefined;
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
          returnLabel="Back to my practice"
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

  if (error) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas p-4">
        <div className="modal-panel max-w-md rounded-2xl border border-hairline bg-surface p-8 text-center shadow-[0_16px_40px_-16px_rgba(11,22,48,0.2)]">
          <p className="text-sm text-muted">{(error as Error).message}</p>
          <Link
            to={returnTo}
            className="mt-3 inline-block text-sm font-semibold text-navy underline-offset-2 hover:underline"
          >
            Back to my practice
          </Link>
        </div>
      </div>
    );
  }

  if (stage?.pendingBreak && dismissedBreakAt !== stage.pendingBreak.unlockAt) {
    const pending = stage.pendingBreak;
    return (
      <BreakInProgressCard
        optional
        unlockAt={pending.unlockAt}
        completedModule={moduleLabel(pending.completedModule)}
        returnTo={returnTo}
        returnLabel="Back to my practice"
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

  const answeredByPart = new Map<number, { answered: number; total: number }>();
  stage.parts.forEach((p, index) => {
    const refs = Object.values(p.questions);
    answeredByPart.set(index, {
      total: refs.length,
      answered: refs.filter((ref) => isAnswered(answers[ref.id])).length,
    });
  });

  // Switching parts. No question-level jump: the number map is gone, and a
  // part is one screen of passage plus its questions, so a candidate either
  // scrolls or switches.
  //
  // In writing this also CLAIMS the task. The server starts every section of a
  // stage together, but only when `section-start` is called — and that fired
  // once, on the intro. So a candidate who opened Task 1 first would reach
  // Task 2 with its attempt still `not_started`, and the autosave for it was
  // rejected ("must be started before it can be saved"). Claiming is
  // idempotent and returns the existing anchor, so this cannot extend the
  // clock or double-count anything.
  const selectPart = (index: number) => {
    setActivePartIdx(index);
    if (isWriting) {
      const target = stage.parts[index];
      if (target && target.sectionId !== stage.attempt.sectionId) {
        writingClaim.current = startSection.mutateAsync(target.sectionId);
      }
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const title = registration?.examSession?.testVersion?.name ?? "Practice";
  const subtitle = `${moduleLabel(stage.stageModule)} · untimed · take as long as you need`;

  return (
    <div className={CONTRASTS[contrast]}>
      {isListening && !audioConfirmed ? (
        <PracticeStageIntro
          stage={stage}
          part={part}
          total={total}
          timed={timed}
          durationMin={flowStep?.duration_min ?? null}
          loading={confirmListening.isPending}
          onCta={() =>
            confirmListening.mutate(stage.attempt.sectionId, {
              onSuccess: (res) => {
                if (res.audioUrl) {
                  setListenAudioUrl(res.audioUrl);
                  writeStored(
                    `${LISTEN_AUDIO_STORAGE_KEY}:${stageKey}`,
                    res.audioUrl,
                  );
                }
                setAudioConfirmed(true);
              },
              onError: () =>
                toast.error(
                  "The listening attempt did not start. Please retry.",
                ),
            })
          }
        />
      ) : isReading && !readingConfirmed ? (
        <PracticeStageIntro
          stage={stage}
          part={part}
          total={total}
          timed={timed}
          durationMin={flowStep?.duration_min ?? null}
          loading={startSection.isPending}
          ctaLabel="Open the section"
          onCta={() =>
            startSection.mutate(stage.attempt.sectionId, {
              onSuccess: () => setReadingConfirmed(true),
              onError: () =>
                toast.error("The reading attempt did not start. Please retry."),
            })
          }
        />
      ) : isWriting && !writingConfirmed ? (
        <PracticeStageIntro
          stage={stage}
          part={part}
          total={total}
          timed={timed}
          durationMin={flowStep?.duration_min ?? null}
          loading={startSection.isPending}
          onCta={() =>
            startSection.mutate(stage.attempt.sectionId, {
              onSuccess: () => setWritingConfirmed(true),
              onError: () =>
                toast.error("The writing attempt did not start. Please retry."),
            })
          }
        />
      ) : isWriting ? (
        <PracticeWriting
          parts={stage.parts}
          activePartIndex={activePartIdx}
          onSelectPart={selectPart}
          essays={Object.fromEntries(
            stage.parts.map((p) => [
              p.sectionId,
              answers[p.sectionId]?.essay as string | undefined,
            ]),
          )}
          part={part}
          testTitle={title}
          essay={answers[part.sectionId]?.essay as string | undefined}
          saveState={drafts.state}
          textSize={textSize}
          onTextSize={(next) => {
            setTextSize(next);
            writeStored(TEXT_SIZE_STORAGE_KEY, next);
          }}
          contrast={contrast}
          onContrast={(next) => {
            setContrast(next);
            writeStored(CONTRAST_STORAGE_KEY, next);
          }}
          chimeEnabled={chimeEnabled}
          onChime={(next) => {
            setChimeEnabled(next);
            writeStored(CHIME_STORAGE_KEY, next ? "1" : "0");
            if (next) playChime(true);
          }}
          onChange={(essay) => {
            setAnswers((a) => ({ ...a, [part.sectionId]: { essay } }));
            drafts.change(part.sectionId, essay);
          }}
          onFinish={() => setShowSubmitConfirm(true)}
        />
      ) : (
        <PracticeWorkspace
          title={title}
          subtitle={subtitle}
          parts={stage.parts}
          activePartIndex={activePartIdx}
          onSelectPart={selectPart}
          answeredByPart={answeredByPart}
          answeredCount={answeredCount}
          total={total}
          unsavedCount={answerQueue.pendingCount}
          textSize={textSize}
          onTextSize={(size) => {
            setTextSize(size);
            writeStored(TEXT_SIZE_STORAGE_KEY, size);
          }}
          contrast={contrast}
          onContrast={(next) => {
            setContrast(next);
            writeStored(CONTRAST_STORAGE_KEY, next);
          }}
          chimeEnabled={chimeEnabled}
          onChime={(next) => {
            setChimeEnabled(next);
            writeStored(CHIME_STORAGE_KEY, next ? "1" : "0");
            if (next) playChime(true);
          }}
          answers={answers}
          onAnswer={(_nodeId, questionId, response) =>
            save(questionId || _nodeId, response)
          }
          listening={
            isListening
              ? {
                  audioUrl: listenAudioUrl,
                  started: audioConfirmed,
                  ended: audioEnded,
                  onEnded: () => setAudioEnded(true),
                }
              : undefined
          }
          onSubmit={() => setShowSubmitConfirm(true)}
          submitDisabled={submissionLocked}
          submitting={submissionState === "submitting"}
        />
      )}

      <Modal
        open={showSubmitConfirm}
        onClose={() => setShowSubmitConfirm(false)}
        title="Finish this practice?"
        size="md"
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowSubmitConfirm(false)}
            >
              Keep working
            </Button>
            <Button
              type="button"
              onClick={() => void submitCurrentStage()}
              disabled={submissionLocked}
              loading={submissionState === "submitting"}
            >
              Finish practice
            </Button>
          </>
        }
      >
        <p className="mb-3">
          {isWriting
            ? "Both writing tasks are submitted together. You cannot reopen them afterwards."
            : "Once you finish, you cannot reopen this section. You will be able to review your answers and see which ones were correct."}
        </p>
        {isWriting && (
          <ul className="mb-3 space-y-1 text-sm">
            {stage?.parts.map((p) => {
              const t = writingShortfalls.find((s) => s.label === partLabel(p));
              const met = !t;
              return (
                <li key={p.sectionId} className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    className={met ? "text-navy" : "text-brand-dark"}
                  >
                    {met ? "✓" : "!"}
                  </span>
                  <span>
                    <span className="font-semibold text-navy">
                      {partLabel(p)}
                    </span>{" "}
                    {met ? (
                      <span className="text-muted">meets the word target.</span>
                    ) : (
                      <span className="text-muted">
                        is {t?.words} of {t?.target} words — a short answer
                        scores down on how well the task was fulfilled.
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {isWriting ? null : (
          <ul className="space-y-1 text-xs text-muted">
            <li>
              Answered:{" "}
              <span className="font-semibold text-navy">
                {answeredCount} of {total}
              </span>
            </li>
            <li>
              Still blank:{" "}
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
          </ul>
        )}
      </Modal>

      {submissionState === "failed" ? (
        <div
          role="alert"
          className="modal-panel fixed inset-x-4 bottom-6 z-40 mx-auto max-w-xl rounded-2xl border border-hairline border-l-4 border-l-brand bg-surface px-5 py-4 shadow-[0_16px_40px_-12px_rgba(11,22,48,0.3)]"
        >
          <p className="text-sm font-semibold text-navy">
            The practice could not be submitted
          </p>
          <p className="mt-1 text-sm text-muted">
            Your answers are still here. Reconnect and retry.
          </p>
          <Button
            type="button"
            className="mt-3"
            onClick={() => void submitCurrentStage()}
          >
            Retry submission
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** "reading" -> "Reading" */
function moduleLabel(module: string): string {
  return module.charAt(0).toUpperCase() + module.slice(1);
}

/**
 * Practice variant of the stage intro.
 *
 * Keeps the existing `StageIntro` card (it is a good card) but reframes the
 * copy: an untimed practice has no clock to start, so the button opens the
 * section rather than "beginning" it, and the warning states what is actually
 * true instead of borrowing the exam's lock-the-screen language.
 */
function PracticeStageIntro({
  stage,
  part,
  total,
  timed,
  durationMin,
  loading,
  onCta,
  ctaLabel,
}: {
  stage: CurrentStage;
  part: StagePart;
  total: number;
  timed: boolean;
  durationMin: number | null;
  loading: boolean;
  onCta: () => void;
  ctaLabel?: string;
}) {
  const module = stage.stageModule;
  const defaultCta = isListeningModule(module)
    ? "Start the audio"
    : "Open the section";

  const stats: [
    { value: string; label: string },
    { value: string; label: string },
    { value: string; label: string },
  ] = isListeningModule(module)
    ? [
        {
          value: timed ? `${durationMin ?? 30}` : "No",
          label: timed ? "Minutes" : "Time limit",
        },
        { value: `${total}`, label: "Questions" },
        { value: "Free", label: "Replay" },
      ]
    : isWritingModule(module)
      ? [
          { value: part.partNumber === 2 ? "250" : "150", label: "Min words" },
          { value: `${part.partNumber}`, label: `Task ${part.partNumber}` },
          {
            value: timed ? `${durationMin ?? 60}` : "No",
            label: timed ? "Minutes" : "Time limit",
          },
        ]
      : [
          {
            value: timed ? `${durationMin ?? 60}` : "No",
            label: timed ? "Minutes" : "Time limit",
          },
          { value: `${total}`, label: "Questions" },
          { value: `${stage.parts.length}`, label: "Passages" },
        ];

  const description = isListeningModule(module)
    ? "One recording covering every part. You can replay the audio as often as you need, but it is worth listening for detail rather than reading along."
    : isWritingModule(module)
      ? "Write a clear, well-structured response. Nothing is timed — read the task, then draft and revise as much as you like before finishing."
      : `Work through ${plural(stage.parts.length, "passage")} and ${plural(total, "question")} at your own pace. The passage stays open beside the questions, and you can move between sections freely.`;

  // Writing has no gradable questions, so `total` is legitimately 0. Quoting
  // it produced the nonsense subtitle "1 task · 0 questions".
  // Unit labels follow the module (parts / passages / tasks) and match the
  // stat tile above — "sections" there contradicted "passages" here.
  const unitLabel = isListeningModule(module)
    ? "part"
    : isWritingModule(module)
      ? "task"
      : "passage";
  const subtitle = isWritingModule(module)
    ? `${part.partNumber === 2 ? "Essay" : "Letter or report"} · at least ${part.partNumber === 2 ? 250 : 150} words · untimed`
    : `${plural(stage.parts.length, unitLabel)} · ${plural(total, "question")} · untimed`;

  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas p-4">
      <div className="w-full max-w-xl">
        <StageIntro
          module={module}
          title={
            isWritingModule(module)
              ? `Writing task ${part.partNumber === 2 ? "2" : "1"}`
              : `${moduleLabel(module)} practice`
          }
          subtitle={subtitle}
          description={description}
          stats={stats}
          warning={
            isListeningModule(module)
              ? "In the real test the recording plays once only. Here you can replay it — so use that to train your ear, not to transcribe."
              : "Nothing is timed, and your answer saves as you type — you can navigate away and come back without losing it."
          }
          ctaLabel={ctaLabel ?? defaultCta}
          loading={loading}
          onCta={onCta}
        />
      </div>
    </div>
  );
}

function isListeningModule(module: string): boolean {
  return module === "listening";
}

function isWritingModule(module: string): boolean {
  return module === "writing";
}
