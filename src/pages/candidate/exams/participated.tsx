import { PageHeader, PagePanel } from "@/shared/ui";
import { ParticipatedList } from "@/features/exam-delivery/ui/participated-list";

/** Every exam assignment and completed sitting available to the candidate. */
export default function CandidateParticipatedExamsPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="My exams" description="In-progress and completed exam sessions." />

      <PagePanel>
        <ParticipatedList kind="exam" />
      </PagePanel>
    </div>
  );
}
