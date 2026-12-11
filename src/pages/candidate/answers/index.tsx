import { useParams } from "react-router";
import { CandidateAnswers } from "@/features/grading/ui/candidate-answers";

/**
 * One sitting's submitted answers, from the candidate's own point of view:
 * own responses and verdicts, the essay(s) with their bands, and — for a
 * practice only — the answer key, so the practice can be learned from.
 */
export default function CandidateAnswersPage() {
  const { registrationId } = useParams<{ registrationId: string }>();
  return <CandidateAnswers registrationId={registrationId} />;
}
