/**
 * Loading shape of the exam shell: top bar, passage and questions side by
 * side, question palette along the bottom. Replaces a bare spinner on a blank
 * page, which read as "is it broken?" at the most anxious moment of the day.
 * Appears late, so a quick load paints nothing.
 */
export function ExamSkeleton({ label = "Exam" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="appear-late flex h-dvh flex-col bg-canvas">
      <span className="sr-only">{`Loading ${label.toLowerCase()}`}</span>
      <div aria-hidden className="flex h-14 shrink-0 items-center gap-4 bg-navy px-5">
        <div className="h-3.5 w-28 rounded bg-white/20" />
        <div className="ml-auto h-6 w-20 rounded-md bg-white/15" />
      </div>
      <div aria-hidden className="skeleton grid min-h-0 flex-1 gap-6 p-6 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-hairline bg-surface p-6">
          <div className="h-5 w-1/2 rounded bg-line" />
          {["w-full", "w-11/12", "w-full", "w-4/5", "w-full", "w-2/3"].map((w, i) => (
            <div key={i} className={`h-3 rounded bg-line/70 ${w}`} />
          ))}
        </div>
        <div className="hidden space-y-5 rounded-2xl border border-hairline bg-surface p-6 md:block">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-2">
              <div className="h-3.5 w-3/5 rounded bg-line" />
              <div className="h-8 w-2/5 rounded-md border border-line" />
            </div>
          ))}
        </div>
      </div>
      <div aria-hidden className="flex h-14 shrink-0 items-center gap-1.5 border-t border-line bg-surface px-5">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="size-7 rounded-md bg-line/70" />
        ))}
      </div>
    </div>
  );
}
