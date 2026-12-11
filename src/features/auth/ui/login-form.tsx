import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { getErrorMessage } from "@/shared/api";
import { useLogin } from "../model/use-auth";
import { AuthError, AuthField, AuthSubmit } from "./auth-kit";
import { useInvalidSubmit } from "./use-invalid-submit";

export function LoginForm() {
  const login = useLogin();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const { errors, clearError } = useInvalidSubmit(formRef);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate({ email, password });
  };

  return (
    <div className="auth-stack">
      <div className="auth-card">
        <h1 className="auth-title a-item">Sign in</h1>
        <p className="auth-sub a-item">
          Use the account provided by your exam center.
        </p>

        {login.isError && (
          <AuthError className="auth-alert">{getErrorMessage(login.error)}</AuthError>
        )}

        <form ref={formRef} onSubmit={submit} className="auth-form">
          <AuthField
            label="Email"
            field="email"
            type="email"
            required
            autoComplete="username"
            placeholder="you@example.com"
            value={email}
            error={errors.email}
            onChange={(e) => {
              setEmail(e.target.value);
              clearError("email");
            }}
          />
          <AuthField
            label="Password"
            field="password"
            type="password"
            revealable
            required
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            error={errors.password}
            onChange={(e) => {
              setPassword(e.target.value);
              clearError("password");
            }}
          />
          <AuthSubmit
            state={login.isPending ? "loading" : login.isSuccess ? "success" : "idle"}
            labels={{ idle: "Sign in", loading: "Signing in", success: "Signed in" }}
          />
        </form>
      </div>

      <p className="auth-switch a-item">
        No account?{" "}
        <Link to="/register" className="auth-link">
          Register
        </Link>
      </p>
    </div>
  );
}
