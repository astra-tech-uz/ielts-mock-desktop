import { RegisterForm } from "@/features/auth/ui/register-form";
import { AuthShell } from "@/widgets/auth-shell";

export default function RegisterPage() {
  return (
    <AuthShell>
      <RegisterForm />
    </AuthShell>
  );
}
