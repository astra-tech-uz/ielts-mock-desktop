import { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { toast } from "sonner";
import { env } from "@/shared/config";
import { Modal } from "@/shared/ui";
import {
  closeAdminMenu,
  openAdminMenu,
  pauseProtection,
  protect,
  quitApp,
  unprotect,
  useProtection,
} from "../model/protection";
import { NewPinForm, PinForm } from "./pin-form";
import { ServerForm } from "./server-form";

type View = "pin" | "menu" | "server" | "new-pin";

const TITLE: Record<View, string> = {
  pin: "For administrators",
  menu: "Center settings",
  server: "Server address",
  "new-pin": "Protected mode",
};

const report = (error: unknown) => toast.error(String(error));

/**
 * The tab on the left edge of a protected computer, and the menu behind it.
 * On other computers the menu opens from the sign-in page, without a PIN.
 */
export function AdminMenu({ inExam, onLeaveExam }: { inExam: () => boolean; onLeaveExam: () => void }) {
  const { protected: isProtected, locked, menuOpen } = useProtection();

  useEffect(() => {
    const stop = listen("admin-menu-requested", openAdminMenu);
    return () => void stop.then((unlisten) => unlisten());
  }, []);

  // The right-click menu can print and save pages, which opens other windows.
  useEffect(() => {
    if (!locked) return;
    const block = (event: Event) => event.preventDefault();
    document.addEventListener("contextmenu", block);
    return () => document.removeEventListener("contextmenu", block);
  }, [locked]);

  return (
    <>
      {isProtected && (
        <button
          type="button"
          onClick={openAdminMenu}
          aria-label="Administrator menu"
          title="Administrator menu"
          className="fixed top-1/2 left-0 z-40 grid h-12 w-5 -translate-y-1/2 cursor-pointer place-items-center rounded-r-lg border border-l-0 border-line-strong bg-surface text-muted opacity-70 hover:w-7 hover:opacity-100 focus-visible:w-7 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-navy"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="size-3.5">
            <rect x="5" y="11" width="14" height="9" rx="2" />
            <path d={locked ? "M8 11V8a4 4 0 0 1 8 0v3" : "M8 11V8a4 4 0 0 1 7.5-2"} />
          </svg>
        </button>
      )}
      {menuOpen && <Menu inExam={inExam()} onLeaveExam={onLeaveExam} />}
    </>
  );
}

function Menu({ inExam, onLeaveExam }: { inExam: boolean; onLeaveExam: () => void }) {
  const { supported, protected: isProtected, locked, adminAccount } = useProtection();
  const [view, setView] = useState<View>(isProtected ? "pin" : "menu");

  const closeAfter = (work: Promise<unknown>) => void work.then(closeAdminMenu, report);

  return (
    <Modal open onClose={closeAdminMenu} title={TITLE[view]} size="sm" closeIcon>
      {view === "pin" && (
        <div className="space-y-4">
          <PinForm onRight={() => setView("menu")} />
          {!locked && (
            <Choice
              title="Turn protected mode back on"
              onClick={() => closeAfter(pauseProtection(false))}
            />
          )}
          {!adminAccount && (
            <button
              type="button"
              onClick={() => closeAfter(unprotect())}
              className="cursor-pointer text-xs text-muted underline hover:text-navy"
            >
              Forgot the PIN? Remove protection with the computer administrator's password
            </button>
          )}
        </div>
      )}

      {view === "menu" && (
        <div className="space-y-2">
          {isProtected && inExam && (
            <Choice
              title="Leave exam"
              detail="Back to the exam list. The exam timer keeps running."
              onClick={() => {
                useProtection.setState({ leaving: true });
                closeAdminMenu();
                onLeaveExam();
              }}
            />
          )}
          {locked && (
            <Choice
              title="Turn off protected mode"
              detail="Use Mockito as a normal app until it is closed."
              onClick={() => closeAfter(pauseProtection(true))}
            />
          )}
          {isProtected && !locked && (
            <Choice title="Turn on protected mode" onClick={() => closeAfter(pauseProtection(false))} />
          )}
          <Choice title="Change server address" detail={env.backend} onClick={() => setView("server")} />
          {isProtected && <Choice title="Change PIN" onClick={() => setView("new-pin")} />}
          {isProtected && <Choice title="Close Mockito" onClick={() => void quitApp().catch(report)} />}
          {isProtected && (
            <Choice
              title="Remove protection from this computer"
              detail="Windows asks for an administrator's permission."
              onClick={() => closeAfter(unprotect())}
            />
          )}
          {supported && !isProtected && (
            <Choice
              title="Protect this computer"
              detail="For exam centers: candidates can't leave Mockito without a PIN."
              onClick={() => setView("new-pin")}
            />
          )}
        </div>
      )}

      {view === "server" && <ServerForm current={env.backend} />}

      {view === "new-pin" && (
        <div className="space-y-4">
          {!isProtected && (
            <p className="text-sm text-muted">
              Mockito will open by itself and fill the screen each time this Windows account signs in. Windows asks for
              an administrator's permission next.
            </p>
          )}
          {!isProtected && adminAccount && (
            <p className="rounded-[10px] border border-amber-200 bg-amber-50 px-3.5 py-3 text-[13.5px] text-amber-900">
              This Windows account is an administrator, so a candidate could undo the protection. Set it up in a
              standard account for candidates instead.
            </p>
          )}
          <NewPinForm
            action={isProtected ? "Change PIN" : "Protect this computer"}
            onPin={async (pin) => {
              await protect(pin);
              closeAdminMenu();
              toast.success(isProtected ? "PIN changed" : "This computer is protected");
            }}
          />
        </div>
      )}
    </Modal>
  );
}

function Choice({ title, detail, onClick }: { title: string; detail?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="block w-full cursor-pointer rounded-xl border border-line px-4 py-3 text-left hover:border-navy hover:bg-canvas focus-visible:outline-2 focus-visible:outline-navy"
    >
      <span className="block text-sm font-semibold text-navy">{title}</span>
      {detail && <span className="mt-0.5 block text-xs break-words text-muted">{detail}</span>}
    </button>
  );
}
