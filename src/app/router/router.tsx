import { lazy } from "react";
import { createBrowserRouter, Navigate, Outlet } from "react-router";
import { GuestRoute, ProtectedRoute } from "./guards";
import { ShellLayout, withSuspense } from "./route-elements";
import {
  CandidateAnswersSkeleton,
  CandidateListSkeleton,
  CandidateResultsSkeleton,
  DashboardSkeleton,
  ExamRouteSkeleton,
} from "@/shared/ui";

const LoginPage = lazy(() => import("@/pages/login"));
const RegisterPage = lazy(() => import("@/pages/register"));
const DashboardPage = lazy(() => import("@/pages/dashboard"));
const NotFoundPage = lazy(() => import("@/pages/not-found"));
const CandidateExamsPage = lazy(() => import("@/pages/candidate/exams"));
const CandidateParticipatedExamsPage = lazy(() => import("@/pages/candidate/exams/participated"));
const CandidateAnswersPage = lazy(() => import("@/pages/candidate/answers"));
const CandidatePracticesPage = lazy(() => import("@/pages/candidate/practices"));
const CandidateParticipatedPracticesPage = lazy(() => import("@/pages/candidate/practices/participated"));
const CandidateResultsPage = lazy(() => import("@/pages/candidate/results"));
const CandidateExamPage = lazy(() => import("@/pages/candidate/exam"));

/**
 * Exam-delivery routes bypass the sidebar/dashboard shell so the candidate
 * gets the focused CD-IELTS UI (top bar + content + bottom palette only).
 * Still authenticated.
 */
function ExamDeliveryLayout() {
  return (
    <ProtectedRoute>
      <Outlet />
    </ProtectedRoute>
  );
}

export const router = createBrowserRouter([
  {
    path: "/login",
    element: withSuspense(
      <GuestRoute>
        <LoginPage />
      </GuestRoute>,
    ),
  },
  {
    path: "/register",
    element: withSuspense(
      <GuestRoute>
        <RegisterPage />
      </GuestRoute>,
    ),
  },
  // Candidate exam delivery — full-bleed, no sidebar (CD-IELTS convention)
  {
    element: <ExamDeliveryLayout />,
    children: [
      {
        path: "/exams/:registrationId",
        element: withSuspense(<CandidateExamPage />, <ExamRouteSkeleton />),
      },
    ],
  },
  {
    path: "/",
    element: <Navigate to="/dashboard" replace />,
  },
  {
    element: <ShellLayout />,
    children: [
      { path: "/dashboard", element: withSuspense(<DashboardPage />, <DashboardSkeleton />) },
      { path: "/exams", element: withSuspense(<CandidateExamsPage />, <CandidateListSkeleton label="Exams" />) },
      {
        path: "/exams/participated",
        element: withSuspense(<CandidateParticipatedExamsPage />, <CandidateListSkeleton label="Your exams" />),
      },
      {
        path: "/exams/:registrationId/answers",
        element: withSuspense(<CandidateAnswersPage />, <CandidateAnswersSkeleton />),
      },
      { path: "/practices", element: withSuspense(<CandidatePracticesPage />, <CandidateListSkeleton label="Practices" />) },
      {
        path: "/practices/participated",
        element: withSuspense(<CandidateParticipatedPracticesPage />, <CandidateListSkeleton label="Your practice" />),
      },
      { path: "/results", element: withSuspense(<CandidateResultsPage />, <CandidateResultsSkeleton />) },
    ],
  },
  { path: "*", element: withSuspense(<NotFoundPage />) },
]);
