import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";

/**
 * Moves focus and announces navigation after a client-side route change.
 *
 * Without this, following a link leaves keyboard focus on a link that no
 * longer exists: focus silently falls back to <body>, so the next Tab starts
 * from the top of the document and a screen reader announces nothing at all.
 * The user has no way to tell the page changed.
 *
 * Focus targets the new page's <h1> (falling back to the main landmark), and a
 * polite live region announces the new page title for users who are not
 * navigating by heading.
 */
export function RouteFocusManager() {
  const { pathname } = useLocation();
  // Skip the very first mount: focusing on initial load steals focus from the
  // browser chrome and from the first field on login/registration forms.
  const isFirstRender = useRef(true);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    // Wait a frame so lazily loaded route content and data-driven headings
    // have rendered before hunting for a focus target.
    const frame = requestAnimationFrame(() => {
      const main = document.getElementById("main-content");
      const heading = main?.querySelector<HTMLElement>("h1");
      const target = heading ?? main;

      if (target) {
        // A heading is not focusable by default, and focus() on an element with
        // no tabindex is a silent no-op — so without this the target would
        // never actually receive focus. -1 keeps it out of the tab order.
        if (!target.hasAttribute("tabindex")) {
          target.setAttribute("tabindex", "-1");
        }
        // `preventScroll` avoids a second scroll jump; the router has already
        // reset scroll position for the new route.
        target.focus({ preventScroll: true });
      }

      // Prefer the rendered page heading so the announcement matches what the
      // user is about to encounter.
      //
      // When the heading is not there yet — a data-backed page is still
      // resolving on the first navigation to it — the old fallback read the
      // last path segment, which for `/admin/sessions/<uuid>` announced a raw
      // UUID verbatim. Silence is far better than that: a screen-reader user
      // hearing "7f266ad6 b635 435b b635 435b b346 f625086f224e" has learned
      // nothing and cannot act on it. A page that has not rendered its title
      // yet simply announces nothing this early.
      const label = heading?.textContent?.trim();
      setAnnouncement(
        label && label.length > 0 ? label : fallbackLabel(pathname),
      );
    });

    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="sr-only"
    >
      {announcement}
    </div>
  );
}

/** A UUID, or any 32+ char opaque id, is not something to read aloud. */
function isOpaqueId(segment: string): boolean {
  return (
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      segment,
    ) || segment.length >= 32
  );
}

/**
 * Best-effort page label from the URL, used only when no `<h1>` has rendered.
 * Returns "" rather than an id so the announcement is skipped rather than
 * read as a wall of hex.
 */
function fallbackLabel(pathname: string): string {
  const segments = pathname.split("/").filter(Boolean);
  const last = segments[segments.length - 1];
  if (!last) return "Home";
  if (isOpaqueId(last)) {
    const parent = segments[segments.length - 2];
    return parent && !isOpaqueId(parent) ? parent.replace(/-/g, " ") : "";
  }
  return last.replace(/-/g, " ");
}
