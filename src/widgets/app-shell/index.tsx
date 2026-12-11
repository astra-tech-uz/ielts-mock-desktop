import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router";
import { useAuthStore } from "@/app/stores/auth.store";
import { useLogout } from "@/features/auth/model/use-auth";
import { ChangePasswordModal } from "@/features/auth/ui/change-password-modal";
import { ROUTES } from "@/shared/config";
import { MockitoMark, MockitoWordmark } from "@/shared/ui";
import { Icon } from "./nav-icons";
import { DesktopNav } from "./desktop-nav";
import { SidebarNav, type NavGroup } from "./sidebar-nav";

const navigationGroups: NavGroup[] = [
  {
    items: [{ to: ROUTES.dashboard, label: "Home", icon: "home" }],
  },
  {
    title: "Exams",
    items: [
      { to: ROUTES.candidate.exams, label: "Assigned", icon: "inbox", end: true },
      { to: ROUTES.candidate.participatedExams, label: "My exams", icon: "file" },
    ],
  },
  {
    title: "Practice",
    items: [
      { to: ROUTES.candidate.practices, label: "Assigned", icon: "inbox", end: true },
      { to: ROUTES.candidate.participatedPractices, label: "My practice", icon: "book" },
    ],
  },
  {
    items: [{ to: ROUTES.candidate.results, label: "Results", icon: "award" }],
  },
];

export function AppShell({ children }: { children: ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const logout = useLogout();
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileNavRef = useRef<HTMLElement>(null);

  // Escape closes the mobile menu and returns focus to the trigger. Without
  // this, a keyboard user who opens the menu with Enter and then presses
  // Escape is left with focus on a removed element — effectively focus loss.
  useEffect(() => {
    if (!mobileNavOpen) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setMobileNavOpen(false);
      menuButtonRef.current?.focus();
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileNavOpen]);

  if (!user) return null;

  const navigation = (
    <>
      <SidebarNav
        groups={navigationGroups}
        onNavigate={() => setMobileNavOpen(false)}
      />
      <div className="border-t border-white/[0.09] px-4 pt-3">
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setChangingPassword(true)}
          className="w-full cursor-pointer rounded-lg px-3 py-2 text-left text-[13px] font-medium text-adm-side-text hover:bg-white/[0.08] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-white"
        >
          Change password
        </button>
      </div>
      <div className="flex items-center gap-3 px-5 pt-2 pb-5">
        <span
          aria-hidden
          className="grid size-8 shrink-0 place-items-center rounded-full bg-white/[0.12] text-sm font-bold text-white uppercase"
        >
          {user.email.charAt(0)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-semibold text-white" title={user.email}>
            {user.email}
          </p>
          <p className="text-xs text-adm-side-muted">Candidate</p>
        </div>
        <button
          type="button"
          aria-label="Sign out"
          title="Sign out"
          onClick={() => logout.mutate()}
          className="grid size-[34px] shrink-0 cursor-pointer place-items-center rounded-lg text-adm-side-text hover:bg-white/[0.08] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-white"
        >
          <Icon name="signout" />
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-svh bg-canvas font-sans">
      {changingPassword && <ChangePasswordModal onClose={() => setChangingPassword(false)} />}
      <a
        href="#main-content"
        className="fixed left-3 top-3 z-50 -translate-y-24 rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white focus:translate-y-0"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-30 flex min-h-14 items-center justify-between border-b border-hairline bg-surface/90 px-4 text-navy backdrop-blur-md min-[820px]:hidden">
        <div className="flex items-center gap-2">
          <MockitoMark className="size-7 text-navy" />
          <MockitoWordmark />
        </div>
        <button
          ref={menuButtonRef}
          type="button"
          aria-expanded={mobileNavOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMobileNavOpen((open) => !open)}
          className="min-h-11 rounded-xl px-4 text-sm font-semibold text-navy ring-1 ring-inset ring-line hover:bg-canvas"
        >
          {mobileNavOpen ? "Close" : "Menu"}
        </button>
      </header>
      {mobileNavOpen && (
        <aside
          ref={mobileNavRef}
          id="mobile-navigation"
          className="sticky top-14 z-30 flex max-h-[calc(100dvh-3.5rem)] w-full flex-col overflow-y-auto bg-adm-ink text-white shadow-lg on-dark min-[820px]:hidden"
        >
          {navigation}
        </aside>
      )}

      <DesktopNav
        brand={
          <>
            <MockitoMark className="size-7 text-white" />
            <MockitoWordmark />
          </>
        }
        menu={navigation}
      >
        {/* tabIndex={-1} makes the skip-link target programmatically focusable;
            without it the browser's behaviour for the fragment is inconsistent. */}
        <main
          id="main-content"
          tabIndex={-1}
          className="min-w-0 flex-1 p-[clamp(1rem,4vw,3.5rem)] focus:outline-none has-[[data-full-bleed]]:p-0"
        >
          {/* Keyed by pathname so each navigation plays the page-enter
              transition; the reduced-motion base rule collapses it to instant
              for users who ask for that. Pages that need the full canvas
              (edge to edge) mark their root with
              data-full-bleed and manage their own spacing and scroll. */}
          <div
            key={location.pathname}
            className="page-enter w-full"
          >
            {children}
          </div>
        </main>
      </DesktopNav>
    </div>
  );
}
