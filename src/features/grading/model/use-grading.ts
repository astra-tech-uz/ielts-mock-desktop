import { useQuery } from "@tanstack/react-query";
import { gradingApi } from "../api/grading.api";

/** Writing submissions of ONE registration (per-candidate answers page). */
export function useRegistrationSubmissions(registrationId: string | undefined) {
  return useQuery({
    queryKey: ["writing-submissions", { registrationId }],
    queryFn: () => gradingApi.listSubmissions(registrationId!),
    enabled: Boolean(registrationId),
  });
}

/** Listening/Reading answer sheet of ONE registration. */
export function useAnswerSheet(registrationId: string | undefined) {
  return useQuery({
    queryKey: ["answer-sheet", registrationId],
    queryFn: () => gradingApi.getAnswerSheet(registrationId!),
    enabled: Boolean(registrationId),
  });
}
