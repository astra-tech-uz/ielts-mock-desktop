import type { ExamModule, TestVersionKind } from "@/entities/test-version/model/types";

export type SessionStatus = "scheduled" | "in_progress" | "completed" | "cancelled";
export type RegistrationStatus = "registered" | "in_progress" | "completed" | "cancelled";

export interface FlowStep {
  step: "listening" | "break" | "reading" | "writing";
  duration_min: number;
  /** Break steps only: candidate may end the break early via "Continue". */
  optional?: boolean;
}

export interface ExamSession {
  id: string;
  examDate: string;
  /**
   * Optional display name the scheduler gave the sitting ("Mock A — Morning
   * round"); null when unnamed, so lists fall back to date/module identity.
   */
  name: string | null;
  location: string | null;
  moduleType: "academic" | "general_training";
  status: SessionStatus;
  flowConfig: FlowStep[];
  testVersionId: string;
  /**
   * `exam` or `practice`. Both kinds are scheduled and staffed the same way:
   * an admin creates the sitting and assigns candidates to it. They differ in
   * what a scheduler may build (free-form structure, untimed by default), not
   * in the delivery machinery.
   */
  kind: TestVersionKind;
  /**
   * Practice sittings only: the sitting has no clock, so every module step is
   * `duration_min: 0` and nothing auto-submits. A practice with this false is
   * a timed mock and behaves exactly like an exam. Meaningless on an exam,
   * which is always timed.
   */
  untimedDefault: boolean;
  /**
   * Whether candidates see their answers after the sitting (responses, which
   * were right, and the key once it closes). False: scores only.
   */
  showAnswers: boolean;
  /** Attached by /registrations/mine so the UI can tell the two apart. */
  testVersion?: { id: string; name: string; kind: TestVersionKind };
  /**
   * Optional entry window as calendar days ("YYYY-MM-DD"): candidates may
   * only enter the exam from the start of the opens day through the end of
   * the closes day; both null = unrestricted while scheduled. Days rather
   * than instants — a sitting's entry is scheduled per day, with no exact
   * time range. Candidates who already started can always resume.
   */
  entryOpensDay: string | null;
  entryClosesDay: string | null;
}

export interface Registration {
  id: string;
  candidateId: string;
  examSessionId: string;
  status: RegistrationStatus;
  createdAt: string;
  examSession?: ExamSession;
}

/**
 * A sitting the candidate is assigned to (GET /exam-sessions/open). The
 * registration row is the entitlement, so this list never contains an
 * unassigned sitting.
 */
export type OpenSession = ExamSession & {
  myRegistrationId: string;
  myRegistrationStatus: RegistrationStatus;
};

/** `exam` | `practice` of a registration's sitting, with a safe default. */
export function sittingKind(registration: Registration): TestVersionKind {
  return registration.examSession?.testVersion?.kind ?? registration.examSession?.kind ?? "exam";
}

export interface QuestionRef {
  id: string;
  number: number;
}

/** One part/section/task within a delivery stage. */
export interface StagePart {
  sectionId: string;
  module: ExamModule;
  partNumber: number;
  title: string | null;
  contentJson: Record<string, unknown>;
  audioUrl: string | null;
  questions: Record<string, QuestionRef>;
  /** Inclusive [start, end] candidate-facing number range (CD-IELTS 1-40 across all parts). */
  questionRange: [number, number];
}

export interface AttemptRef {
  sectionId: string;
  id: string;
  status: string;
  startedAt: string | null;
}

/**
 * A delivery stage: one module delivered as a unit. Listening = all parts at
 * once (single continuous audio, free part navigation). Reading = all sections
 * at once (split-screen navigation). Writing = BOTH tasks at once, either
 * openable first, switchable at will.
 */
export interface WritingDraft {
  essayText: string;
  wordCount: number;
  revision: number;
  updatedAt: string;
}

export interface CurrentStage {
  registrationId: string;
  stageModule: ExamModule;
  stageIndex: number;
  stageCount: number;
  parts: StagePart[];
  attempt: AttemptRef;
  attempts: AttemptRef[];
  /** Current server-saved objective answers, keyed by question UUID. */
  answers: Record<string, Record<string, unknown>>;
  /**
   * Latest durable Writing essays for this stage, keyed by sectionId.
   *
   * Keyed rather than a single object because a writing stage carries both
   * tasks at once. A single `writingDraft` could only ever restore one of them,
   * so switching tasks showed a blank textarea over text that was safely
   * stored.
   */
  writingDrafts: Record<string, WritingDraft>;
  flow: FlowStep[];
  /**
   * Open optional break (flow_config `optional: true`): the next stage is
   * already unlocked, but the delivery page shows a countdown + Continue
   * screen while this window is open. Null once the window has elapsed.
   */
  pendingBreak: { unlockAt: string; completedModule: string } | null;
}

/**
 * Newest sitting first; on the same exam date, the most recently assigned
 * registration first. My exams and Results share it so the two lists never
 * disagree about order (they used to, for two sittings on one day).
 */
export function byNewestSitting(a: Registration, b: Registration): number {
  const dateA = a.examSession?.examDate ?? "";
  const dateB = b.examSession?.examDate ?? "";
  if (dateA !== dateB) return dateA < dateB ? 1 : -1;
  const createdA = a.createdAt ?? "";
  const createdB = b.createdAt ?? "";
  return createdA === createdB ? 0 : createdA < createdB ? 1 : -1;
}
