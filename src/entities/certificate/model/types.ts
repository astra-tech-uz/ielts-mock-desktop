import type { ExamModule } from "@/entities/test-version/model/types";

/** Sections scored on a registration (writing/speaking are teacher-graded). */
export type ResultModule = ExamModule | "speaking";

/** A stored certificate row (issued by admin/teacher, PDF in object storage). */
export interface Certificate {
  id: string;
  registrationId: string;
  certificateNumber: string;
  issueDate: string;
  pdfUrl: string;
  issuedBy: string;
}

/**
 * One module's contribution to a practice result.
 *
 * A practice is an arbitrary subset of modules, so this is reported per
 * module actually attempted rather than as a fixed four-part breakdown.
 */
export interface PracticeModuleResult {
  module: string;
  /** Points earned. 0 for a teacher-graded module. */
  rawScore: number | null;
  /**
   * Points available, or null when the module is not countable — Writing has
   * no extracted questions and is graded by a teacher, so `0/0` would read as
   * "answered nothing".
   */
  total: number | null;
  /** Band where a conversion table exists, else null. */
  band: number | null;
}

/**
 * One registration's results view.
 *
 * An exam reports four band chips and an overall band. A practice reports
 * `modules` and always `overallBand: null` — see `assessmentMode`.
 */
export interface CandidateResults {
  registrationId: string;
  candidateName: string | null;
  candidateNumber: string | null;
  passportNumber: string | null;
  /** `exam` for a supervised sitting, `practice` for a mock. */
  assessmentMode: "exam" | "practice";
  /**
   * Whether the server would issue a certificate for this registration.
   *
   * False for a practice, which is never certifiable. Sent as an explicit
   * flag rather than inferred from `assessmentMode` so the rule lives on the
   * server and the UI cannot drift from it.
   */
  certificateEligible: boolean;
  examDate: string | null;
  moduleType: string | null;
  /** Exam sittings only. Always empty for a practice. */
  sectionScores: Array<{ module: string; band: number }>;
  /** Per-module practice breakdown. Absent for an exam. */
  modules?: PracticeModuleResult[];
  /** Always null for a practice: there is no meaningful overall band. */
  overallBand: number | null;
}
