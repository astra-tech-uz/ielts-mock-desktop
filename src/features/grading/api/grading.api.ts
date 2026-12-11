import { client } from "@/shared/api";
import type { User } from "@/entities/user/model/types";

export interface WritingScoreRow {
  id: string;
  taskAchievement: number;
  coherenceCohesion: number;
  lexicalResource: number;
  grammarAccuracy: number;
  bandScore: number;
  feedback: string | null;
  gradedAt: string;
  teacher?: { id: string; email: string } | null;
}

export interface ExamSessionInfo {
  id: string;
  examDate: string;
  location: string | null;
  moduleType: string;
}

export interface WritingSubmission {
  id: string;
  registrationId: string;
  sectionId: string;
  essayText: string;
  wordCount: number;
  submittedAt: string;
  registration?: {
    id: string;
    candidate?: User;
    /** The sitting this essay belongs to — drives the exam filter. */
    examSession?: ExamSessionInfo | null;
  };
  section?: {
    id: string;
    partNumber: number;
    title?: string | null;
    /** TipTap doc — the task prompt. */
    contentJson?: Record<string, unknown> | null;
  };
  /** Grading history; empty = still pending. */
  scores?: WritingScoreRow[];
}

/** One extracted question with the candidate's saved response and verdict. */
export interface AnswerSheetQuestion {
  id: string;
  /** Candidate-facing number, continuous across the module's parts. */
  number: number;
  /** Node id in the section's contentJson — used to resolve the prompt. */
  nodeId: string;
  points: number;
  response: Record<string, unknown> | null;
  /** null = attempt not yet auto-graded (or not submitted). */
  isCorrect: boolean | null;
  correctAnswer: Record<string, unknown>;
}

export interface AnswerSheetGroup {
  id: string;
  type: string;
  instructionsText: string | null;
  questions: AnswerSheetQuestion[];
}

export interface AnswerSheetAttempt {
  id: string;
  status: string;
  startedAt: string | null;
  submittedAt: string | null;
  rawScore: number | null;
}

export interface AnswerSheetSection {
  sectionId: string;
  module: string;
  partNumber: number;
  title: string | null;
  /** TipTap doc, used to resolve prompts/labels. */
  contentJson: Record<string, unknown>;
  attempt: AnswerSheetAttempt | null;
  groups: AnswerSheetGroup[];
}

export interface AnswerSheet {
  registration: {
    id: string;
    status: string;
    createdAt: string;
    /** Explicitly picked fields — never the raw user relation. */
    candidate: { id: string; email: string } | null;
  };
  session: {
    id: string;
    examDate: string;
    location: string | null;
    moduleType: string;
    kind: "exam" | "practice";
    showAnswers?: boolean;
  };
  /**
   * Whether `correctAnswer` is filled in for this viewer. Always true for
   * staff; for a candidate, once the sitting is over for everyone in it.
   * Optional so an older API (which never sent it) reads as "no key".
   */
  answerKeyAvailable?: boolean;
  /** The centre shares scores only for this sitting: `sections` is empty. */
  answersHidden?: boolean;
  sections: AnswerSheetSection[];
}

export const gradingApi = {
  /** The essays written in one sitting, with their grades. */
  listSubmissions: (registrationId: string) =>
    client<WritingSubmission[]>(`/writing-submissions?registrationId=${registrationId}`),

  /** Every Listening and Reading question of one sitting, with the answer given. */
  getAnswerSheet: (registrationId: string) =>
    client<AnswerSheet>(`/registrations/${registrationId}/answer-sheet`),
};
