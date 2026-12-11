import { useState } from "react";
import { Button, Modal } from "@/shared/ui";
import { useCertificate, useDownloadCertificate } from "../model/use-certificates";
import { CertificatePreview, type CertificateScoreSet } from "./certificate-preview";

interface CertificateActionsProps {
  registrationId: string;
  candidateName?: string | null;
  candidateNumber?: string | null;
  passportNumber?: string | null;
  assessmentMode?: "timed" | "practice";
  moduleType?: string | null;
  examDate?: string | null;
  scores?: Partial<CertificateScoreSet>;
}

/**
 * Preview + download actions for one registration's certificate.
 * Preview renders the brand-accurate CSS replica (works pre-issue when the
 * scores exist); Download is enabled once the certificate has been issued.
 */
export function CertificateActions({
  registrationId,
  candidateName,
  candidateNumber,
  passportNumber,
  assessmentMode = "timed",
  moduleType,
  examDate,
  scores,
}: CertificateActionsProps) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const { data: certificate, isLoading } = useCertificate(registrationId);
  const download = useDownloadCertificate();
  const issued = Boolean(certificate);

  return (
    <>
      <div className="flex items-center gap-2">
        <Button variant="secondary" className="px-3 py-1.5 text-xs" onClick={() => setPreviewOpen(true)}>
          Preview
        </Button>
        {/* Only once issued: a disabled Download beside Issue read as two
            competing next steps. */}
        {issued && !isLoading && (
          <Button
            variant="primary"
            className="px-3 py-1.5 text-xs"
            loading={download.isPending}
            title="Download the certificate PDF"
            onClick={() => download.mutate(registrationId)}
          >
            Download PDF
          </Button>
        )}
      </div>

      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="Certificate preview"
        size="xl"
        footer={
          // No second "Close" here: the dialog header already carries a Close
          // control, and two buttons with the same intent on one screen is a
          // duplicate-CTA smell. Download is the only action this modal offers.
          <Button disabled={!issued} loading={download.isPending} onClick={() => download.mutate(registrationId)}>
            Download PDF
          </Button>
        }
      >
        <CertificatePreview
          candidateName={candidateName}
          candidateNumber={candidateNumber}
          passportNumber={passportNumber}
          assessmentMode={assessmentMode}
          moduleType={moduleType}
          examDate={examDate}
          certificateNumber={certificate?.certificateNumber ?? null}
          issueDate={certificate?.issueDate ?? null}
          scores={scores}
        />
        {!issued && (
          <p className="mt-3 text-center text-xs text-muted">
            The official PDF is generated and stored when a staff member or administrator issues the certificate.
          </p>
        )}
      </Modal>
    </>
  );
}
