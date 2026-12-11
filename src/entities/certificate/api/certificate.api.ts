import { client } from "@/shared/api";
import type { CandidateResults, Certificate } from "../model/types";

export const certificateApi = {
  /**
   * The certificate for a registration, or `null` when none is issued yet.
   */
  findByRegistration: async (registrationId: string): Promise<Certificate | null> => {
    const result = await client<{ certificate: Certificate | null } | Certificate | null>(
      `/certificates/registration/${registrationId}`,
    );
    if (!result) return null;
    if ("certificate" in result) return result.certificate;
    return result;
  },

  /** Short-lived signed URL for the PDF (keyed by certificate id). */
  getDownloadUrl: (certificateId: string) =>
    client<{ url: string | null }>(`/certificates/${certificateId}/download-url`),

  /** Full results for one registration (name, session context, bands). */
  candidateResults: (registrationId: string) => client<CandidateResults>(`/reports/candidates/${registrationId}`),
};
