import { LoginForm } from "@/features/auth/ui/login-form";
import { AuthShell } from "@/widgets/auth-shell";

export default function LoginPage() {
  return (
    <AuthShell>
      <LoginForm />
    </AuthShell>
  );
}
