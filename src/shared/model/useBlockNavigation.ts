import { useEffect } from "react";
import { useBlocker } from "react-router";

/**
 * Block in-app navigation AND tab close / refresh while `active` is true.
 * Used by the candidate exam shell to keep a candidate inside the exam
 * once they've started an attempt — mirrors real CD-IELTS kiosk behaviour.
 *
 * `useBlocker` intercepts every navigation attempt (back/forward, Link
 * clicks, navigate() calls). We return the blocker so the caller can
 * present a confirmation modal and either proceed() or reset().
 *
 * `beforeunload` covers browser-level events the SPA can't intercept:
 * closing the tab, hitting reload, navigating to another origin. The
 * browser shows its own native "Leave site?" dialog.
 *
 * @returns the react-router `Blocker` object, or null during SSR.
 */
export function useBlockNavigation(active: boolean) {
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    if (!active) return false;
    // Allow self-navigation (e.g. query param changes within the same route).
    return currentLocation.pathname !== nextLocation.pathname;
  });

  useEffect(() => {
    if (!active) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      // Modern browsers ignore the custom string but require returnValue to be set.
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [active]);

  return active ? blocker : null;
}
