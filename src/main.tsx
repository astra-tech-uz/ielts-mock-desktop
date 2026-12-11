import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { AppErrorBoundary } from "./shared/ui/error-boundary.tsx";
import { Providers } from "./app/providers.tsx";
import { preloadMotion } from "./shared/lib/motion";

// GSAP stays out of the first-paint bundle; fetch it once the page is idle.
preloadMotion();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppErrorBoundary>
      <Providers />
    </AppErrorBoundary>
  </StrictMode>,
);
