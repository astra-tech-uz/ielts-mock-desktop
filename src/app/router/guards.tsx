import { useEffect } from "react";
import { Navigate, useLocation } from "react-router";
import type { ReactNode } from "react";
import { BootSplash } from "@/shared/ui";
import { fetchMe, useAuthStore } from "../stores/auth.store";

/**
 * Route guard: only a signed-in candidate gets past it.
 *
 * Auth state is derived from the backend's httpOnly cookies via /auth/me,
 * not from anything in localStorage. On first render we kick off fetchMe
 * if we haven't asked the server yet, then either redirect to /login
 * (no user) or render children.
 */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const meState = useAuthStore((s) => s.meState);
  const location = useLocation();

  useEffect(() => {
    if (meState === "idle") void fetchMe();
  }, [meState]);

  if (meState === "idle" || meState === "loading") {
    return <BootSplash />;
  }
  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  return children;
}

/**
 * Guest-only pages (login/register). If the server already knows who the
 * user is, bounce them to the dashboard.
 */
export function GuestRoute({ children }: { children: ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const meState = useAuthStore((s) => s.meState);

  useEffect(() => {
    if (meState === "idle") void fetchMe();
  }, [meState]);

  if (meState === "idle" || meState === "loading") {
    return <BootSplash />;
  }
  if (user) return <Navigate to="/dashboard" replace />;
  return children;
}
