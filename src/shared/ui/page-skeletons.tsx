import type { ReactNode } from "react";
import { ExamSkeleton } from "./exam-skeleton";
import { MockitoLoader } from "./mockito-loader";

/**
 * What a route shows while its code is downloading: the outline of that page,
 * so the real page lands in place instead of replacing a generic table.
 * Each appears only once the wait is noticeable.
 */

function Frame({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={`appear-late ${className}`}>
      <span className="sr-only">{`Loading ${label.toLowerCase()}`}</span>
      <div aria-hidden className="flex w-full flex-col gap-5">
        {children}
      </div>
    </div>
  );
}

const PANEL = "overflow-hidden rounded-[14px] border border-adm-card bg-surface";
const S = "adm-skel";

/** The dashboard: greeting, figures, a list, and the side column. */
export function DashboardSkeleton() {
  return (
    <Frame label="Dashboard">
      <div className="space-y-3">
        <div className={`${S} h-9 w-72 max-w-full`} />
        <div className={`${S} h-3.5 w-80 max-w-full`} />
      </div>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className={`${PANEL} space-y-3 p-5`}>
                <div className={`${S} h-3 w-24`} />
                <div className={`${S} h-7 w-16`} />
              </div>
            ))}
          </div>
          <div className={`${S} h-72 rounded-[14px]`} />
        </div>
        <div className={`${PANEL} hidden space-y-3 p-5 lg:block`}>
          <div className={`${S} h-4 w-32`} />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={`${S} h-10 w-full`} />
          ))}
        </div>
      </div>
    </Frame>
  );
}

const C_CARD = "rounded-2xl border border-hairline bg-surface";
const C = "rounded bg-line";

function CandidateHeader() {
  return (
    <div className="space-y-2.5">
      <div className={`${C} h-8 w-56 max-w-full`} />
      <div className={`${C} h-3.5 w-80 max-w-full opacity-70`} />
    </div>
  );
}

/** Available and finished exams or practices: a stack of sitting cards. */
export function CandidateListSkeleton({ label }: { label: string }) {
  return (
    <Frame label={label} className="skeleton">
      <CandidateHeader />
      {[0, 1, 2].map((i) => (
        <div key={i} className={`${C_CARD} flex items-center gap-5 px-6 py-5`}>
          <div className="flex-1 space-y-2.5">
            <div className={`${C} h-4 ${["w-56", "w-48", "w-64"][i]} max-w-full`} />
            <div className={`${C} h-3 w-40 opacity-70`} />
          </div>
          <div className="h-11 w-28 rounded-xl bg-line/80" />
        </div>
      ))}
    </Frame>
  );
}

/** Results: one card per sitting with its score tiles. */
export function CandidateResultsSkeleton() {
  return (
    <Frame label="Results" className="skeleton">
      <CandidateHeader />
      {[0, 1].map((i) => (
        <div key={i} className={`${C_CARD} space-y-5 px-6 py-6`}>
          <div className={`${C} h-4 w-48`} />
          <div className="flex flex-wrap gap-2">
            {[0, 1, 2, 3, 4].map((j) => (
              <div key={j} className="h-14 w-16 rounded-xl bg-line/70" />
            ))}
          </div>
          <div className="flex justify-between border-t border-hairline pt-5">
            <div className="h-11 w-36 rounded-xl bg-line/70" />
            <div className="h-11 w-32 rounded-xl bg-line/70" />
          </div>
        </div>
      ))}
    </Frame>
  );
}

/** A candidate's answers: back link, name and bands, module tabs, sections. */
export function CandidateAnswersSkeleton() {
  return (
    <Frame label="Answers" className="skeleton">
      <div className="space-y-3">
        <div className={`${C} h-3 w-28 opacity-70`} />
        <div className="flex flex-wrap items-center gap-3">
          <div className={`${C} h-7 w-48`} />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-6 w-14 rounded-md bg-line/70" />
          ))}
        </div>
      </div>
      <div className="flex gap-6 border-b border-line pb-3">
        {["w-20", "w-20", "w-16"].map((w, i) => (
          <div key={i} className={`${C} h-4 ${w}`} />
        ))}
      </div>
      {[0, 1].map((i) => (
        <div key={i} className={`${C_CARD} space-y-3 p-5`}>
          <div className={`${C} h-4 w-40`} />
          {[0, 1, 2, 3].map((j) => (
            <div key={j} className="flex items-center gap-3">
              <div className="size-6 rounded-full bg-line/70" />
              <div className={`${C} h-3.5 flex-1 opacity-70`} />
            </div>
          ))}
        </div>
      ))}
    </Frame>
  );
}

/** The exam itself keeps its own shell-shaped skeleton. */
export function ExamRouteSkeleton() {
  return <ExamSkeleton />;
}

/** Sign-in, error pages and anything without a page shape: the brand loader. */
export function BrandRouteLoader() {
  return <MockitoLoader />;
}
