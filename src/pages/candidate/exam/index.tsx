import { useParams } from "react-router";
import { useMyRegistrations } from "@/features/exam-delivery/model/use-exam";
import { sittingKind } from "@/features/exam-delivery/model/types";
import { QueryState } from "@/shared/ui";
import { ExamDeliveryPage } from "./delivery";
import { PracticeDeliveryPage } from "./practice-delivery";

/**
 * Route adapter for `/exams/:registrationId`.
 *
 * Exam and practice share a route because a practice is delivered through the
 * same registration model, but they are two genuinely different experiences:
 * an exam is a timed, linear console, a practice is an untimed workspace.
 * The split happens here so each shell stays a single concern.
 *
 * While we are still resolving which kind of sitting this is, render nothing
 * but a spinner. Guessing would flash the exam shell at a candidate who then
 * gets switched to the practice shell mid-question.
 */
export default function CandidateExamPage() {
  const { registrationId } = useParams<{ registrationId: string }>();
  const registrations = useMyRegistrations();

  if (!registrationId) return null;

  if (registrations.isLoading)
    return (
      <QueryState
        label="Your assessment"
        variant="detail"
        isLoading
        isError={false}
      />
    );

  const registration = registrations.data?.find(
    (item) => item.id === registrationId,
  );
  // Unresolvable registration: the exam shell renders its own error state,
  // which handles a 403/404 from the stage query with the right copy.
  if (!registration)
    return <ExamDeliveryPage registrationId={registrationId} />;

  return sittingKind(registration) === "practice" ? (
    <PracticeDeliveryPage registrationId={registrationId} />
  ) : (
    <ExamDeliveryPage registrationId={registrationId} />
  );
}
