/**
 * Faithful CSS replica of the generated Mockito Test Report PDF
 * (backend/src/certificates/pdf.service.ts). Same geometry, tokens and copy,
 * so the preview never surprises the candidate after download.
 */
import type { ReactNode } from "react";

export interface CertificateScoreSet {
  listening: number;
  reading: number;
  writing: number;
  speaking: number;
  overall: number;
}

interface CertificatePreviewProps {
  candidateName?: string | null;
  candidateNumber?: string | null;
  passportNumber?: string | null;
  assessmentMode?: "timed" | "practice";
  moduleType?: string | null;
  examDate?: string | null;
  certificateNumber?: string | null;
  issueDate?: string | null;
  scores?: Partial<CertificateScoreSet>;
}

const RED = "#E8192C";
/** One whole unit of the security strip. Cut points must land on its boundary. */
const SECURITY_UNIT = "MOCKITO MOCK TEST REPORT • IELTS BAND ASSESSMENT • ";
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function fmtDate(value?: string | null): string {
  if (!value) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m) return value;
  const [, y, mo, d] = m;
  return `${Number(d)} ${MONTHS[Number(mo) - 1] ?? mo} ${y}`;
}

function fmtModule(value?: string | null): string {
  return (value ?? "").replace(/_/g, " ").toUpperCase() || "—";
}

function band(value: number | undefined): string {
  return typeof value === "number" ? value.toFixed(1) : "—";
}

/** Brand mark — same paths as the shared `MockitoMark` (src/shared/ui/brand.tsx). */
function MarkWatermark() {
  return (
    <svg viewBox="0 0 32 32" fill="none" className="absolute -right-4 bottom-[-14%] h-[72%] opacity-5" aria-hidden>
      <path d="M9 6h14" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
      <path
        d="M10.5 6l1.5 18.6a3 3 0 0 0 3 2.9h2a3 3 0 0 0 3-2.9L21.5 6"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M14.5 25.5L20 3.5" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

/** Red rule beneath the rail wordmark — the print analogue of the straw accent. */
function BrandRule() {
  return <span className="mt-2 block h-[3px] w-23 rounded-full" style={{ background: RED }} />;
}

function RailLabel({ children }: { children: ReactNode }) {
  return <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-white/50">{children}</p>;
}

export function CertificatePreview({
  candidateName,
  candidateNumber,
  passportNumber,
  assessmentMode = "timed",
  moduleType,
  examDate,
  certificateNumber,
  issueDate,
  scores,
}: CertificatePreviewProps) {
  const cells: Array<{ label: string; value?: number; overall?: boolean }> = [
    { label: "Listening", value: scores?.listening },
    { label: "Reading", value: scores?.reading },
    { label: "Writing", value: scores?.writing },
    { label: "Speaking", value: scores?.speaking },
    { label: "Overall", value: scores?.overall, overall: true },
  ];

  return (
    <div className="relative aspect-[841.89/595.28] w-full overflow-hidden rounded-2xl border border-line bg-white font-sans text-ink shadow-sm">
      <div className="flex h-full">
        {/* ===== Navy identity rail =====
             A flex column so the certificate meta can be pushed to the bottom
             with `mt-auto` while sharing this element's padding gutter. */}
        <div className="relative flex w-[31.4%] flex-col overflow-hidden bg-navy p-[3.6%] text-white">
          <MarkWatermark />
          <p className="text-[26px] font-extrabold leading-none tracking-tight">
            mockit<span style={{ color: RED }}>o</span>
          </p>
          <BrandRule />
          <p className="mt-2 text-[8px] font-semibold uppercase tracking-[0.24em] text-white/60">
            IELTS Mock Test Report
          </p>
          <div className="mt-4 h-px bg-white/15" />

          <p className="mt-6 text-[8px] font-semibold uppercase tracking-[0.22em] text-white/55">Awarded to</p>
          <p className="mt-2 text-[22px] font-extrabold leading-[1.15]">{candidateName?.trim() || "Candidate name"}</p>

          <div className="mt-5 space-y-3.5">
            <div>
              <RailLabel>Candidate ID</RailLabel>
              <p className="mt-0.5 text-sm font-semibold">{(candidateNumber ?? passportNumber ?? "").trim() || "—"}</p>
            </div>
            <div>
              <RailLabel>Module</RailLabel>
              <p className="text-sm font-semibold">{fmtModule(moduleType)}</p>
            </div>
            <div>
              <RailLabel>Exam date</RailLabel>
              <p className="text-sm font-semibold">{fmtDate(examDate)}</p>
            </div>
          </div>

          {/* Certificate meta, anchored to the rail bottom via `mt-auto` in the
              same flex column as the content above. It used to be absolutely
              positioned with `inset-x-[3.6%]`, but a percentage there resolves
              against the RAIL width (~9.5pt) while the rail's `p-[3.6%]` padding
              resolves against the CARD width (30.2pt). The two disagreed by
              ~21pt, so this block sat visibly left of every line above it.
              Sharing the padding box removes the unit mismatch entirely and
              also stops the block overlapping the candidate details when a
              long name pushes them down. */}
          <div className="mt-auto">
            <div className="h-0.75 w-7" style={{ background: RED }} />
            <p className="mt-3 text-[8px] font-semibold uppercase tracking-[0.2em] text-white/50">Certificate no</p>
            {/* A certificate number is a fixed 27 characters. At 13px it needed
                203pt in a 203pt gutter and wrapped; 10.5px with tighter
                tracking keeps the widest real ID on one line — mirrors the PDF. */}
            <p className="whitespace-nowrap text-[10.5px] font-bold tracking-[0.06em] text-white/90">
              {certificateNumber ?? "PENDING"}
            </p>
            <p className="mt-3 text-[8px] font-semibold uppercase tracking-[0.2em] text-white/50">Date of issue</p>
            <p className="text-sm font-semibold">{fmtDate(issueDate)}</p>
          </div>
        </div>

        {/* ===== Statement of result ===== */}
        <div className="flex h-full flex-1 flex-col px-[4.3%] py-[3.6%]">
          <h3 className="text-[24px] font-extrabold leading-none text-navy">Statement of Result</h3>
          <p className="mt-1.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-muted">
            {assessmentMode === "practice"
              ? "Computer-delivered IELTS mock practice"
              : "Computer-delivered IELTS mock examination"}
          </p>
          <p className="mt-3 text-[10.5px] leading-relaxed text-slate-600">
            {assessmentMode === "practice"
              ? `Mockito certifies that the candidate named opposite completed all four components of this computer-delivered IELTS mock practice on ${fmtDate(examDate)}. Listening and Reading were machine-marked against the published answer keys; Writing and Speaking were rated against the IELTS band descriptors, and every rating, including any AI-assisted Writing proposal, was confirmed by centre staff. The overall band is the mean of the four component scores, rounded to the nearest half band.`
              : `Mockito certifies that the candidate named opposite completed all four components of the computer-delivered mock examination under timed conditions on ${fmtDate(examDate)}. Listening and Reading were machine-marked against the published answer keys; Writing and Speaking were rated against the IELTS band descriptors, and every rating, including any AI-assisted Writing proposal, was confirmed by centre staff. The overall band is the mean of the four component scores, rounded to the nearest half band.`}
          </p>

          {/* Score cells */}
          <div className="mt-4 grid grid-cols-5 gap-2.5">
            {cells.map((cell) => (
              <div
                key={cell.label}
                className={`rounded-[10px] border px-3 py-3.5 ${
                  cell.overall ? "border-brand/40 bg-canvas" : "border-line bg-surface"
                }`}
              >
                <p
                  className={`text-[8px] font-semibold uppercase tracking-[0.14em] ${
                    cell.overall ? "text-brand-dark" : "text-muted"
                  }`}
                >
                  {cell.label}
                </p>
                <p
                  className={`mt-1.5 text-[26px] font-extrabold leading-none ${cell.overall ? "text-brand-dark" : "text-navy"}`}
                >
                  {band(cell.value)}
                </p>
                {/* The five cells share one scale, so repeating "BAND 0–9"
                    under every value was redundant noise crowding the number
                    it described. One unit note on the emphasised overall cell
                    states it once — mirrors the PDF. */}
                {cell.overall && <p className="mt-2.5 text-[7px] font-medium tracking-[0.12em] text-muted">BAND</p>}
              </div>
            ))}
          </div>

          {/* Band ruler */}
          <div className="mt-5">
            <div className="flex items-baseline justify-between">
              <p className="text-[8px] font-semibold uppercase tracking-[0.2em] text-slate-400">IELTS band scale</p>
              <p className="text-[7px] font-medium uppercase tracking-[0.14em] text-slate-400/80">
                Half-band increments
              </p>
            </div>
            <div className="relative mt-3 h-12">
              <div className="absolute inset-x-0 top-2 h-px bg-line" />
              {Array.from({ length: 19 }, (_, v) => {
                const major = v % 2 === 0;
                const left = `${(v / 18) * 100}%`;
                return (
                  <div key={v}>
                    {/* Half-band ticks were bg-line (a grid hairline), which
                        rendered too faint to see — a half-band result appeared
                        to float between two marks. Mirrors the PDF fix. */}
                    <div
                      className={`absolute top-2 w-px -translate-x-1/2 ${major ? "h-1.5 bg-slate-500" : "h-1 bg-slate-400"}`}
                      style={{ left }}
                    />
                    {major && (
                      <p className="absolute top-3.75 -translate-x-1/2 text-[8px] text-slate-500" style={{ left }}>
                        {v / 2}
                      </p>
                    )}
                  </div>
                );
              })}
              {typeof scores?.overall === "number" && (
                <>
                  <div
                    className="absolute top-2 size-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45"
                    style={{ left: `${(Math.min(9, Math.max(0, scores.overall)) / 9) * 100}%`, background: RED }}
                  />
                  <p
                    className="absolute top-6.5 -translate-x-1/2 text-[9px] font-bold"
                    style={{
                      left: `${(Math.min(9, Math.max(0, scores.overall)) / 9) * 100}%`,
                      color: RED,
                    }}
                  >
                    {scores.overall.toFixed(1)}
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Footer. The gap below the band scale is a fixed rhythm rather
              than `mt-auto`: auto-pinning pushed the footer to the bottom and
              left a ~109px hole under the ruler, so the panel read as
              unfinished and no longer matched the PDF. */}
          <div className="mt-11">
            <div className="h-px bg-line" />
            <div className="mt-3 flex items-end justify-between gap-6">
              <p className="max-w-62.5 text-[9.5px] leading-relaxed text-muted">
                Verify this report by quoting the certificate number to the Mockito test centre where the
                {assessmentMode === "practice" ? " practice was taken" : " examination was taken"}.
              </p>
              <div className="w-44 shrink-0">
                <div className="h-px bg-slate-300" />
                <p className="mt-2 text-[8px] font-semibold uppercase tracking-[0.18em] text-muted">
                  Authorised signatory
                </p>
                <p className="text-[11px] font-semibold text-ink">Mockito Assessment Board</p>
              </div>
            </div>
            <p className="mt-3 text-[8px] font-semibold uppercase tracking-[0.16em] text-navy/60">
              {assessmentMode === "practice"
                ? "This is a mock practice report · Not an official IELTS certificate"
                : "This is a mock examination report · Not an official IELTS certificate"}
            </p>
          </div>
        </div>
      </div>
      {/* Micro-text security strip along the bottom of the report panel.
          Overflow is clipped, so a fixed number of repeats slices the last
          word mid-glyph. Repeat enough to overscan both edges and offset by
          a whole unit, so any cut lands on a unit boundary — mirrors the
          PDF's whole-unit tiling. */}
      <div className="absolute bottom-1.5 left-[calc(31.4%+18px)] right-4 overflow-hidden whitespace-nowrap text-[6px] tracking-[0.12em] text-slate-400/70">
        <div className="inline-block pl-[calc(100%/12)]">{SECURITY_UNIT.repeat(14)}</div>
      </div>
    </div>
  );
}
