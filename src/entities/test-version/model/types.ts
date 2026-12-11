export type ExamModule = "listening" | "reading" | "writing";

export type TestVersionStatus = "draft" | "published" | "locked";

/**
 * What a version is authored for: `exam` — fixed IELTS structure, publish
 * validation, admin-scheduled sittings; `practice` — free-form self-paced
 * content with no publish rules.
 */
export type TestVersionKind = "exam" | "practice";

export interface TestVersion {
  id: string;
  name: string;
  moduleType: "academic" | "general_training";
  kind: TestVersionKind;
  status: TestVersionStatus;
  createdAt?: string;
}

export interface Section {
  id: string;
  testVersionId: string;
  module: ExamModule;
  partNumber: number;
  title?: string;
  audioUrl?: string;
  contentJson?: unknown;
}

export interface QuestionSummary {
  id: string;
  type: string;
  number: number;
}
