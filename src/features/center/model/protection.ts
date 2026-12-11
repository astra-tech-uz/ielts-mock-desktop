import { invoke } from "@tauri-apps/api/core";
import { create } from "zustand";

interface Status {
  /** Protected mode exists on this system. */
  supported: boolean;
  /** The center set this computer up. */
  protected: boolean;
  /** Protected, and not turned off by an administrator. */
  locked: boolean;
  /** The Windows account can approve administrator prompts itself. */
  adminAccount: boolean;
}

interface ProtectionState extends Status {
  menuOpen: boolean;
  /** An administrator chose "Leave exam", so the exam may be left. */
  leaving: boolean;
}

export const useProtection = create<ProtectionState>(() => ({
  supported: false,
  protected: false,
  locked: false,
  adminAccount: false,
  menuOpen: false,
  leaving: false,
}));

async function refresh() {
  useProtection.setState(await invoke<Status>("protection_status"));
}

export const openAdminMenu = () => useProtection.setState({ menuOpen: true });

export function closeAdminMenu() {
  useProtection.setState({ menuOpen: false });
  void invoke("end_admin");
}

/** Null when the PIN is right, or the seconds to wait before the next try. */
export async function wrongPin(pin: string): Promise<number | null> {
  try {
    await invoke("verify_pin", { pin });
    return null;
  } catch (error) {
    return (error as { wait?: number }).wait ?? 0;
  }
}

export async function pauseProtection(paused: boolean) {
  await invoke("pause_protection", { paused });
  await refresh();
}

/** Sets this computer up, or changes its PIN. */
export async function protect(pin: string) {
  await invoke("protect", { pin });
  await refresh();
}

export async function unprotect() {
  await invoke("unprotect");
  await refresh();
}

export const quitApp = () => invoke("quit_app");

void refresh();
