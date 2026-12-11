import { PageHeader, PagePanel, QueryState } from "@/shared/ui";
import { PracticeSessionList } from "@/features/exam-delivery/ui/practice-session-list";
import { useOpenSessions } from "@/features/exam-delivery/model/use-exam";

/**
 * Assigned practices: sittings an exam center has added to this candidate's
 * portal. Exactly the same shape as "Assigned exams" — a practice is an
 * ordinary scheduled sitting, so the candidate reaches it the same way.
 * Started-but-unfinished practices also stay here so Start always leads to a
 * resumable session.
 */
export default function CandidatePracticesPage() {
  const sessions = useOpenSessions("practice");

  // Started-but-unfinished practices MUST stay listed: the doc comment (and
  // the dashboard's "Resume practice" card) promise a resumable session, but
  // the filter dropped everything not `scheduled`, so starting a practice
  // made it vanish from the only page that could resume it. An in-progress
  // sitting always shows. A practice is not tied to its date (the server
  // lets candidates in after it), so a scheduled one stays listed too —
  // hiding past-dated ones left the dashboard counting a practice this page
  // never showed.
  const visible = (sessions.data ?? []).filter(
    (session) =>
      session.status === "in_progress" || session.status === "scheduled",
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assigned practices"
        description="Practice sittings added by your exam center. Untimed unless the listing says otherwise."
      />

      <PagePanel>
        <QueryState
          label="Assigned practices"
          isLoading={sessions.isLoading}
          isError={sessions.isError}
          error={sessions.error}
          onRetry={() => void sessions.refetch()}
        />
        {!sessions.isLoading && !sessions.isError && <PracticeSessionList sessions={visible} />}
      </PagePanel>
    </div>
  );
}
