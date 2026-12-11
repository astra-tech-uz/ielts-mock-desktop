import { PageHeader, PagePanel, QueryState } from "@/shared/ui";
import { SessionList } from "@/features/exam-delivery/ui/session-list";
import { useOpenSessions } from "@/features/exam-delivery/model/use-exam";
import { dayOf, localToday } from "@/shared/lib/local-date";

/**
 * Assigned exams: sittings added to this candidate's portal by staff. The
 * complete assigned/participated history remains available under My exams.
 */
export default function CandidateExamsPage() {
  // Candidate-facing discovery is assignment-scoped; unassigned sittings are
  // never returned by the backend.
  const sessions = useOpenSessions("exam");

  const today = localToday();
  const upcoming = (sessions.data ?? []).filter(
    (session) =>
      session.status === "scheduled" &&
      session.myRegistrationStatus === "registered" &&
      // The server admits candidates up to the exam day, or to the last
      // entry day when the window runs later.
      (dayOf(session.examDate) >= today ||
        (session.entryClosesDay != null &&
          dayOf(session.entryClosesDay) >= today)),
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Assigned exams" description="Upcoming sittings added by your exam center appear here." />

      <PagePanel>
        <QueryState
          label="Assigned exams"
          isLoading={sessions.isLoading}
          isError={sessions.isError}
          error={sessions.error}
          onRetry={() => void sessions.refetch()}
        />
        {!sessions.isLoading && !sessions.isError && <SessionList sessions={upcoming} />}
      </PagePanel>
    </div>
  );
}
