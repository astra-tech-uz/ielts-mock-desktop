import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { getErrorMessage } from "@/shared/api";
import { useRegister } from "../model/use-auth";
import { AuthError, AuthField, AuthSubmit } from "./auth-kit";
import { useInvalidSubmit } from "./use-invalid-submit";

export function RegisterForm() {
  const register = useRegister();
  const [form, setForm] = useState({
    email: "",
    password: "",
    fullName: "",
  });

  const formRef = useRef<HTMLFormElement>(null);
  const { errors, clearError } = useInvalidSubmit(formRef);

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    clearError(key);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    register.mutate({
      email: form.email,
      password: form.password,
      candidateProfile: { fullName: form.fullName },
    });
  };

  return (
    <div className="auth-stack">
      <div className="auth-card">
        <h1 className="auth-title a-item">Create candidate account</h1>
        <p className="auth-sub a-item">
          Use the same name and email that appear on your exam registration.
          Your account is created immediately.
        </p>

        {register.isError && (
          <AuthError className="auth-alert">{getErrorMessage(register.error)}</AuthError>
        )}

        <form ref={formRef} onSubmit={submit} className="auth-form">
          <AuthField
            label="Full name"
            field="fullName"
            required
            autoComplete="name"
            placeholder="Your full name"
            value={form.fullName}
            error={errors.fullName}
            onChange={set("fullName")}
          />
          <AuthField
            label="Email"
            field="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            value={form.email}
            error={errors.email}
            onChange={set("email")}
          />
          <AuthField
            label="Password"
            field="password"
            type="password"
            revealable
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={form.password}
            error={errors.password}
            onChange={set("password")}
          />
          <AuthSubmit
            state={register.isPending ? "loading" : register.isSuccess ? "success" : "idle"}
            labels={{
              idle: "Create account",
              loading: "Creating account",
              success: "Account created",
            }}
          />
        </form>
      </div>

      <p className="auth-switch a-item">
        Already registered?{" "}
        <Link to="/login" className="auth-link">
          Sign in
        </Link>
      </p>
    </div>
  );
}
