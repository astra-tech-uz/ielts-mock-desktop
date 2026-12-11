import { client } from "@/shared/api";
import type { TestVersionKind } from "@/entities/test-version/model/types";
import type {
  CurrentStage,
  FlowStep,
  OpenSession,
  Registration,
  SessionStatus,
  WritingDraft,
} from "../model/types";

export const examApi = {
  /** Candidate: my registrations (with examSession + its test version). */
  myRegistrations: () => client<Registration[]>("/registrations/mine"),

  /**
   * Candidate: my assigned sittings. Registration is the visibility boundary,
   * so this never returns an unassigned sitting. Omit `kind` for both, or pass
   * one to back the "Assigned exams" / "My practice" lists.
   */
  openSessions: (kind?: TestVersionKind) =>
    client<OpenSession[]>(kind ? `/exam-sessions/open?kind=${kind}` : "/exam-sessions/open"),

  /** Candidate: currently unlocked delivery stage (redacted, flow-ordered). */
  currentStage: (registrationId: string) =>
    client<CurrentStage>(`/registrations/${registrationId}/current-section`, { timeoutMs: 10_000 }),

  /** Listening: confirm single-play warning, locks the audio session.
   *  Returns the one-time signed audio URL (never exposed before confirm). */
  confirmListening: (registrationId: string, sectionId: string) =>
    client<{
      startedAt: string;
      audioUrl: string | null;
      /** Where the recording is by now; null when it has not begun to play. */
      audioPositionSec: number | null;
    }>(`/registrations/${registrationId}/listening-confirm`, {
      method: "POST",
      body: JSON.stringify({ sectionId }),
      timeoutMs: 15_000,
    }),

  /** Listening: the recording has begun to play. Counted once, server-side. */
  listeningPlaying: (registrationId: string, sectionId: string, positionSec: number) =>
    client<unknown>(`/registrations/${registrationId}/listening-playing`, {
      method: "POST",
      body: JSON.stringify({ sectionId, positionSec }),
      timeoutMs: 10_000,
    }),

  /** Reading/Writing: anchor the section timer when the candidate confirms start. */
  startSection: (registrationId: string, sectionId: string) =>
    client<{ startedAt: string }>(`/registrations/${registrationId}/section-start`, {
      method: "POST",
      body: JSON.stringify({ sectionId }),
      timeoutMs: 15_000,
    }),

  /** Save/upsert one answer. */
  saveAnswer: (registrationId: string, questionId: string, response: Record<string, unknown>) =>
    client<unknown>(`/registrations/${registrationId}/answers/${questionId}`, {
      method: "POST",
      body: JSON.stringify({ response }),
      timeoutMs: 12_000,
    }),

  /** Submit current section (auto-grades listening/reading). */
  submitSection: (registrationId: string, sectionId: string) =>
    client<unknown>(`/registrations/${registrationId}/submit-section`, {
      method: "POST",
      body: JSON.stringify({ sectionId }),
      timeoutMs: 20_000,
    }),

  /** Candidate: latest durable Writing draft. */
  getWritingDraft: (registrationId: string, sectionId: string) =>
    client<WritingDraft | null>(
      `/registrations/${registrationId}/writing-draft?sectionId=${encodeURIComponent(sectionId)}`,
      { timeoutMs: 10_000 },
    ),

  /** Candidate: debounced Writing autosave with optimistic revision. */
  saveWritingDraft: (registrationId: string, sectionId: string, essayText: string, revision: number) =>
    client<WritingDraft>(`/registrations/${registrationId}/writing-draft`, {
      method: "PUT",
      body: JSON.stringify({ sectionId, essayText, revision }),
      timeoutMs: 12_000,
    }),

  /** Finalize the acknowledged server draft. */
  submitWriting: (registrationId: string, sectionId: string, essayText: string, revision: number) =>
    client<unknown>(`/registrations/${registrationId}/writing`, {
      method: "POST",
      body: JSON.stringify({ sectionId, essayText, revision }),
      timeoutMs: 20_000,
    }),
};

export type { SessionStatus, FlowStep };
