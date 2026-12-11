import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "./button";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
  referenceId: string | null;
}

/**
 * Application-wide error boundary.
 *
 * Without this, any uncaught render or lazy-module failure blanks the entire
 * page. During a live exam that is the worst possible outcome: a candidate
 * loses their view of the paper with no explanation and no way back, and it
 * looks indistinguishable from the application having crashed for everyone.
 *
 * The recovery screen deliberately does NOT offer "try again" as the primary
 * action, because a blind retry can silently discard in-flight work. It shows
 * a support reference instead so an invigilator can trace the exact failure.
 */
export class AppErrorBoundary extends Component<Props, State> {
  state: State = { error: null, referenceId: null };

  static getDerivedStateFromError(error: Error): Partial<State> {
    // A short, quotable reference. Reported to the console so support can
    // correlate it with the server-side request log without exposing details.
    const referenceId = `err-${Date.now().toString(36).toUpperCase()}`;
    console.error(`[${referenceId}] Unhandled UI error:`, error);
    return { error, referenceId };
  }

  componentDidCatch(_error: Error, info: ErrorInfo) {
    // `error` is already logged in getDerivedStateFromError; componentStack is
    // the part that is not otherwise available, and it is what makes an
    // authoring or rendering bug traceable.
    console.error("[app-error-boundary] component stack:", info.componentStack);
  }

  render() {
    const { error, referenceId } = this.state;
    if (!error) return this.props.children;

    return (
      <main className="min-h-dvh bg-canvas" id="main-content">
        <div className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-6 py-16">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-dark">Something went wrong</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink">We could not display this page</h1>

          <div role="alert" className="mt-4 rounded-lg border border-line-strong bg-surface p-4">
            <p className="text-sm leading-relaxed text-ink">
              The page stopped unexpectedly. Your work is saved on the server — reloading will return you to the same
              point in your session.
            </p>
            {referenceId && (
              <p className="mt-3 text-sm text-muted">
                Quote this reference if you contact the test centre:{" "}
                <span className="font-mono font-semibold text-ink">{referenceId}</span>
              </p>
            )}
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={() => window.location.reload()}>Reload this page</Button>
            <Button
              variant="secondary"
              onClick={() => {
                window.location.href = "/";
              }}
            >
              Return to home
            </Button>
          </div>
        </div>
      </main>
    );
  }
}
