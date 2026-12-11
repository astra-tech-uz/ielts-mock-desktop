export const ROUTES = {
  home: "/",
  login: "/login",
  register: "/register",
  dashboard: "/dashboard",
  candidate: {
    /** Available exams: scheduled sessions to register for. */
    exams: "/exams",
    /** Participated exams: my registrations with results + answers links. */
    participatedExams: "/exams/participated",
    exam: (registrationId: string) => `/exams/${registrationId}`,
    /** My submitted answers for one sitting (exams and practices). */
    answers: (registrationId: string) => `/exams/${registrationId}/answers`,
    /** Practice sittings assigned to me. */
    practices: "/practices",
    /** Practice sittings I have started or completed. */
    participatedPractices: "/practices/participated",
    results: "/results",
  },
} as const;
