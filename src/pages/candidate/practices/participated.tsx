import { PageHeader, PagePanel } from "@/shared/ui";
import { ParticipatedList } from "@/features/exam-delivery/ui/participated-list";

/** Practice sessions the candidate started but has not yet completed. */
export default function CandidateParticipatedPracticesPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="My practice" description="Continue an active set or review a completed practice." />

      <PagePanel>
        <ParticipatedList kind="practice" />
      </PagePanel>
    </div>
  );
}
