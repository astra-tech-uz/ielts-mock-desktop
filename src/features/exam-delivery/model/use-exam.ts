import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { examApi } from "../api/exam.api";
import type { TestVersionKind } from "@/entities/test-version/model/types";

/** Candidate: my registrations with session details. */
export function useMyRegistrations() {
  return useQuery({ queryKey: ["my-registrations"], queryFn: examApi.myRegistrations });
}

/**
 * Candidate: the sittings assigned to me, optionally narrowed to one kind.
 *
 * Both the exam and the practice lists come from here — they are the same
 * endpoint with a different `kind`, because a practice is now an ordinary
 * scheduled sitting. There is no separate "available practices" endpoint: a
 * candidate sees only what staff assigned them, exactly as for exams.
 */
export function useOpenSessions(kind?: TestVersionKind) {
  return useQuery({
    queryKey: ["open-sessions", kind ?? "all"],
    queryFn: () => examApi.openSessions(kind),
  });
}

/** Candidate: the currently unlocked delivery stage (may hold several parts). */
export function useCurrentStage(registrationId: string) {
  return useQuery({
    queryKey: ["current-stage", registrationId],
    queryFn: () => examApi.currentStage(registrationId),
    retry: false,
  });
}

/** Candidate: save one answer (fire-and-forget autosave). */
export function useSaveAnswer(registrationId: string) {
  return useMutation({
    mutationFn: ({ questionId, response }: { questionId: string; response: Record<string, unknown> }) =>
      examApi.saveAnswer(registrationId, questionId, response),
    // Silent autosave: no global toast spam. Surface failures via the
    // stage submit flow instead.
    onError: () => toast.error("Answer not saved - check your connection"),
  });
}

/** Candidate: submit every section in the current stage. */
export function useSubmitStage(registrationId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (sectionIds: string[]) =>
      Promise.all(sectionIds.map((sectionId) => examApi.submitSection(registrationId, sectionId))),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["current-stage", registrationId] });
      queryClient.invalidateQueries({ queryKey: ["my-registrations"] });
    },
  });
}

/** Candidate: confirm the listening single-play warning.
 *  Invalidates the current-stage cache so the page picks up the fresh
 *  `attempt.startedAt` and the timer starts ticking. */
export function useConfirmListening(registrationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sectionId: string) => examApi.confirmListening(registrationId, sectionId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["current-stage", registrationId] });
    },
  });
}

/** Candidate: anchor the timer when starting a reading/writing section.
 *  Invalidates the current-stage cache so the page picks up the fresh
 *  `attempt.startedAt` and the timer starts ticking. */
export function useStartSection(registrationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sectionId: string) => examApi.startSection(registrationId, sectionId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["current-stage", registrationId] });
    },
  });
}

/** Candidate: autosave a Writing draft to the exam server. */
export function useSaveWritingDraft(registrationId: string) {
  return useMutation({
    mutationFn: ({ sectionId, essayText, revision }: { sectionId: string; essayText: string; revision: number }) =>
      examApi.saveWritingDraft(registrationId, sectionId, essayText, revision),
  });
}

/** Candidate: finalize the acknowledged Writing draft. */
export function useSubmitWriting(registrationId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ sectionId, essayText, revision }: { sectionId: string; essayText: string; revision: number }) =>
      examApi.submitWriting(registrationId, sectionId, essayText, revision),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["current-stage", registrationId] });
      queryClient.invalidateQueries({ queryKey: ["my-registrations"] });
    },
  });
}
