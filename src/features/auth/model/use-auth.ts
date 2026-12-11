import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { useNavigate } from "react-router";
import { ROUTES } from "@/shared/config";
import { candidateOnly, useAuthStore } from "@/app/stores/auth.store";
import { client } from "@/shared/api";
import { authApi, type ChangePasswordDto, type LoginDto, type RegisterDto } from "../api/auth.api";

export function useLogin() {
  const setUser = useAuthStore((s) => s.setUser);
  const navigate = useNavigate();

  return useMutation({
    mutationFn: async (dto: LoginDto) => {
      const result = await authApi.login(dto);
      await candidateOnly(result.user);
      return result;
    },
    onSuccess: ({ user }) => {
      setUser(user);
      navigate(ROUTES.dashboard);
    },
    // No onError — falls back to the QueryClient's global error toast.
  });
}

export function useRegister() {
  const setUser = useAuthStore((s) => s.setUser);
  const navigate = useNavigate();

  return useMutation({
    mutationFn: (dto: RegisterDto) => authApi.register(dto),
    onSuccess: ({ user }) => {
      setUser(user);
      navigate(ROUTES.dashboard);
    },
  });
}

/**
 * Sign out through the backend, which clears the httpOnly access and refresh
 * JWT cookies, then drop the local user. If the request fails, local state is
 * still cleared because the user explicitly chose to leave.
 */
export function useLogout() {
  const clearSession = useAuthStore((s) => s.clearSession);
  const navigate = useNavigate();

  return useMutation({
    mutationFn: () =>
      client("/auth/logout", { method: "POST", skipAuthRefresh: true }),
    onSuccess: () => {
      clearSession();
      navigate(ROUTES.login, { replace: true });
    },
    onError: () => {
      clearSession();
      navigate(ROUTES.login, { replace: true });
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (dto: ChangePasswordDto) => authApi.changePassword(dto),
    onSuccess: () => {
      toast.success("Password changed. Your other devices are signed out.");
    },
    // The dialog shows the failure itself.
    onError: () => {},
  });
}
