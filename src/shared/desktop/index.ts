import { useEffect } from "react";
import { useNavigate } from "react-router";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { fetch } from "@tauri-apps/plugin-http";
import { toast } from "sonner";
import { ROUTES } from "../config";

/**
 * `fetch` for API calls and signed files. They go through Rust, which keeps
 * the sign-in cookies itself: macOS blocks them in the page.
 */
export const request = fetch;

/** Saves a file to Downloads and returns the name it got there. */
export async function saveToDownloads(name: string, blob: Blob): Promise<string> {
  const bytes = Array.from(new Uint8Array(await blob.arrayBuffer()));
  return invoke<string>("save_to_downloads", { name, bytes });
}

async function setExamLock(locked: boolean) {
  await invoke("set_exam_lock", { locked });
}

// A reload during an exam starts unlocked; the exam page locks again.
void setExamLock(false);

/**
 * Locks the window to the exam while `active`: full screen, on top of
 * other windows, and closing asks first.
 */
export function useExamLock(active: boolean) {
  const navigate = useNavigate();

  useEffect(() => {
    if (!active) return;
    void setExamLock(true);

    // The exam page blocks this navigation and asks "Leave the exam?".
    const onClose = () => void navigate(ROUTES.candidate.exams);
    const onLeft = () =>
      void toast.warning("You left the exam window", {
        id: "exam-left",
        description: "Stay on this screen until you finish.",
        duration: 10_000,
      });

    const stops = [listen("exam-close-requested", onClose), listen("exam-window-left", onLeft)];

    return () => {
      for (const stop of stops) void stop.then((unlisten) => unlisten());
      void setExamLock(false);
    };
  }, [active, navigate]);
}
