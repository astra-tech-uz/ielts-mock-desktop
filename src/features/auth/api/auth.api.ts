import { client } from "@/shared/api";
import type { AuthUser } from "@/app/stores/auth.store";

/** Backend response shape: cookies go on `Set-Cookie`, body has `{ user }`. */
interface AuthResponse {
  user: AuthUser;
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface RegisterDto {
  email: string;
  password: string;
  candidateProfile?: { fullName: string; nationality?: string };
}

export interface ChangePasswordDto {
  currentPassword: string;
  newPassword: string;
}

export const authApi = {
  /** Replaces your own password; the response sets a fresh cookie pair. */
  changePassword: (dto: ChangePasswordDto) =>
    client<AuthResponse>("/auth/password", {
      method: "POST",
      body: JSON.stringify(dto),
    }),

  login: (dto: LoginDto) =>
    client<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(dto),
    }),

  register: (dto: RegisterDto) =>
    client<AuthResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(dto),
    }),
};
