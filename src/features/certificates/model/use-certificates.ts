import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { certificateApi } from "@/entities/certificate";
import { request, saveToDownloads } from "@/shared/desktop";

/** The certificate for a registration (null while not issued). */
export function useCertificate(registrationId: string, enabled = true) {
  return useQuery({
    queryKey: ["certificate", registrationId],
    queryFn: () => certificateApi.findByRegistration(registrationId),
    enabled: enabled && Boolean(registrationId),
  });
}

/** Full results for one registration (bands + identity + session context). */
export function useCandidateResults(registrationId: string, enabled = true) {
  return useQuery({
    queryKey: ["candidate-results", registrationId],
    queryFn: () => certificateApi.candidateResults(registrationId),
    enabled,
  });
}

/** Fetch the certificate + a fresh signed URL, then save the PDF. */
export function useDownloadCertificate() {
  return useMutation({
    mutationFn: async (registrationId: string) => {
      const certificate = await certificateApi.findByRegistration(registrationId);
      if (!certificate) throw new Error("Certificate is not issued yet");
      const { url } = await certificateApi.getDownloadUrl(certificate.id);
      if (!url) throw new Error("Signed download URL unavailable — try again shortly");

      const response = await request(url);
      if (!response.ok) {
        throw new Error(`Could not download the certificate (HTTP ${response.status})`);
      }
      const blob = await response.blob();
      return { blob, number: certificate.certificateNumber };
    },
    onSuccess: async ({ blob, number }) => {
      try {
        toast.success(`Saved to Downloads: ${await saveToDownloads(`${number}.pdf`, blob)}`);
      } catch {
        toast.error("The file could not be saved to Downloads");
      }
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Download failed"),
  });
}
