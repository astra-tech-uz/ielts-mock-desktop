import { QueryClientProvider } from "@tanstack/react-query";
import { matchPath, RouterProvider } from "react-router";
import { Toaster } from "sonner";
import { AdminMenu } from "@/features/center";
import ServerSetupPage from "@/pages/server-setup";
import { queryClient } from "@/shared/api";
import { ROUTES, env } from "@/shared/config";
import { router } from "./router/router";
import "./toasts.css";

/** A stroke glyph for a toast's tinted tile; the tile's colours come from toasts.css. */
function Glyph({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

const ICONS = {
  success: <Glyph d="m5 12.5 4.5 4.5L19 7.5" />,
  error: <Glyph d="M12 7.5v5.5M12 16.5h.01M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z" />,
  warning: <Glyph d="M12 9v4m0 3.5h.01M10.3 3.9 2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />,
  info: <Glyph d="M12 11v5.5M12 7.5h.01M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z" />,
  loading: (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className="animate-spin motion-reduce:animate-none">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeOpacity={0.18} strokeWidth={2.4} />
      <path d="M20.5 12A8.5 8.5 0 0 0 12 3.5" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" />
    </svg>
  ),
  close: <Glyph d="M6 6l12 12M18 6 6 18" />,
};

const inExam = () => matchPath("/exams/:id", router.state.location.pathname) !== null && !/participated$/.test(router.state.location.pathname);

export function Providers() {
  return (
    <QueryClientProvider client={queryClient}>
      {env.backend ? <RouterProvider router={router} /> : <ServerSetupPage />}
      <AdminMenu inExam={inExam} onLeaveExam={() => void router.navigate(ROUTES.candidate.exams)} />
      {/* Quiet toasts: white cards with a tinted icon tile per type (see
          toasts.css). At most three show; hovering one pauses them all. */}
      <Toaster position="top-right" visibleToasts={3} gap={10} duration={4000} closeButton icons={ICONS} />
    </QueryClientProvider>
  );
}
