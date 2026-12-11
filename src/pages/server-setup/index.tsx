import { ServerForm } from "@/features/center";
import { AuthShell } from "@/widgets/auth-shell";

/** First start: which center's server this computer uses. */
export default function ServerSetupPage() {
  return (
    <AuthShell>
      <div className="auth-stack">
        <div className="auth-card">
          <h1 className="auth-title a-item">Connect to your center</h1>
          <p className="auth-sub a-item">Enter the address your exam center gave you.</p>
          <div className="a-item mt-6">
            <ServerForm />
          </div>
        </div>
      </div>
    </AuthShell>
  );
}
