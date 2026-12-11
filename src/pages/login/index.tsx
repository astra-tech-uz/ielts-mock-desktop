import { openAdminMenu, useProtection } from "@/features/center";
import { LoginForm } from "@/features/auth/ui/login-form";
import { AuthShell } from "@/widgets/auth-shell";

export default function LoginPage() {
  const isProtected = useProtection((state) => state.protected);
  return (
    <AuthShell
      footer={
        !isProtected && (
          <>
            {" "}
            <button type="button" className="auth-link cursor-pointer" onClick={openAdminMenu}>
              Center settings
            </button>
          </>
        )
      }
    >
      <LoginForm />
    </AuthShell>
  );
}
