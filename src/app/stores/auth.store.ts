import { create } from "zustand";
import { ApiError, client } from "@/shared/api";

export type Role = "candidate" | "staff" | "admin";

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}

interface AuthState {
  user: AuthUser | null;
  /**
   * Cache of the last /auth/me result. Null = "haven't asked yet",
   * "loading" while in flight, "ready" with a user, "anonymous" when 401.
   * Drives the splash / redirect on first paint.
   */
  meState: "idle" | "loading" | "ready" | "anonymous";
  setUser: (user: AuthUser | null) => void;
  clearSession: () => void;
  fetchMe: () => Promise<AuthUser | null>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  meState: "idle",
  setUser: (user) => set({ user, meState: user ? "ready" : "anonymous" }),
  clearSession: () => set({ user: null, meState: "anonymous" }),
  /**
   * Ask the backend who the current user is, reading the httpOnly cookies.
   * Returns the user (or null on 401). Coalesces concurrent calls so we
   * don't fire /auth/me more than once during a single page load.
   */
  fetchMe: async () => {
    const { meState, user } = get();
    if (meState === "loading") {
      // Wait for the in-flight request to settle.
      return new Promise((resolve) => {
        const unsub = useAuthStore.subscribe((s) => {
          if (s.meState !== "loading") {
            unsub();
            resolve(s.user);
          }
        });
      });
    }
    if (meState === "ready" && user) return user;
    if (meState === "anonymous") return null;

    set({ meState: "loading" });
    try {
      const me = await client<AuthUser>("/auth/me");
      await candidateOnly(me);
      set({ user: me, meState: "ready" });
      return me;
    } catch {
      set({ user: null, meState: "anonymous" });
      return null;
    }
  },
}));

/** This app is for candidates: signs anyone else out and says so. */
export async function candidateOnly(user: AuthUser): Promise<void> {
  if (user.role === "candidate") return;
  await client("/auth/logout", { method: "POST", skipAuthRefresh: true });
  const message = "This app is for candidates. Staff sign in on the website.";
  throw new ApiError(message, 403, { message });
}

// Non-hook accessors — used by router guards and the api client.
export const signOutLocal = () => useAuthStore.getState().clearSession();
export const fetchMe = () => useAuthStore.getState().fetchMe();
