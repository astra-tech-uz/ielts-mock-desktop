import { ROUTES } from "@/shared/config";
import { StatusScreen } from "@/shared/ui";

export default function NotFoundPage() {
  return (
    <main id="main-content" tabIndex={-1} className="min-h-svh bg-canvas focus:outline-none">
      <StatusScreen
        art="missing"
        eyebrow="Error 404 · Page not found"
        title="This page isn't here"
        description="The link may be out of date, or the page may have moved. Nothing you were working on has been lost."
        homeHref={ROUTES.home}
      />
    </main>
  );
}
