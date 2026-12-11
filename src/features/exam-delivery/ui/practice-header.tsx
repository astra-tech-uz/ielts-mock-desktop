import { useEffect, useRef, useState } from "react";
import type { Contrast, TextSize } from "../model/display-preferences";

export interface PracticeHeaderProps {
  title: string;
  subtitle: string;
  answeredCount: number;
  total: number;
  /**
   * Answers written locally that the server has not acknowledged. Non-zero
   * means the header must say so: the counter reads local state, so without
   * this a candidate whose saves are failing still sees a full-looking paper
   * and no indication that the work is not safely stored.
   */
  unsavedCount?: number;
  textSize: TextSize;
  onTextSize: (size: TextSize) => void;
  contrast: Contrast;
  onContrast: (contrast: Contrast) => void;
  chimeEnabled: boolean;
  onChime: (enabled: boolean) => void;
  onSubmit: () => void;
  submitDisabled: boolean;
  submitting: boolean;
}

/**
 * One quiet bar instead of three stacked navy bands.
 *
 * The previous shell spent 97px of a 716px viewport on a header that showed
 * the candidate's email address, the module name in lowercase, and a passive
 * reassurance chip, then spent another 36px on a banner restating what the
 * intro card had already said. In an untimed practice none of that earns its
 * space.
 *
 * What survives is what a candidate actually acts on: where they are, how far
 * through they are, and the single button that ends the session.
 */
export function PracticeHeader({
  title,
  subtitle,
  answeredCount,
  total,
  unsavedCount = 0,
  textSize,
  onTextSize,
  contrast,
  onContrast,
  chimeEnabled,
  onChime,
  onSubmit,
  submitDisabled,
  submitting,
}: PracticeHeaderProps) {
  const pct = total > 0 ? Math.round((answeredCount / total) * 100) : 0;

  return (
    <header className="sticky top-0 z-20 border-b border-hairline bg-white/90 backdrop-blur-md supports-[backdrop-filter]:bg-white/75">
      <div className="flex w-full flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 lg:px-6">
        <div className="min-w-0 flex-1">
          {/*
            The title wraps instead of truncating. `truncate` silently cut the
            paper name mid-word with no ellipsis, so a candidate on a long
            title ("Academic Reading & Writing Practice — Greenfield Heritage
            City") could not tell which paper they were sitting — the one thing
            this bar exists to say. Wrapping costs at most one extra line and
            the bar is allowed to grow.
          */}
          <h1 className="text-sm font-semibold leading-tight tracking-tight text-navy">
            {title}
          </h1>
          <p className="truncate text-xs text-muted">{subtitle}</p>
        </div>

        {/* Progress lives with the title, where it is read once, instead of
            in a permanent 165px footer that competed with the paper. */}
        <div className="flex min-w-40 flex-1 items-center gap-3">
          <div
            className="h-1 flex-1 overflow-hidden rounded-full bg-navy/[0.08]"
            role="progressbar"
            /* The *value* is a percentage, but the *name* says "Questions
               answered" — so a screen reader announced "5" where the paper
               showed "2/40". Both numbers are now stated: valuenow stays the
               percent the bar actually fills, and valuetext carries the count
               in the form the candidate reads it. */
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuetext={`${answeredCount} of ${total} questions answered`}
            aria-label="Questions answered"
          >
            <div
              className="progress-line h-full w-full rounded-full bg-brand"
              style={{ transform: `scaleX(${pct / 100})` }}
            />
          </div>
          <span className="shrink-0 text-xs font-semibold tabular-nums text-muted">
            {answeredCount}/{total}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/*
            An explicit "not saved" signal. This is the visible half of the
            durable-answer contract: the queue retries and mirrors to
            localStorage, but a candidate who closes the tab before a write
            lands needs to have been told, not to discover it later.
          */}
          {unsavedCount > 0 && (
            <p
              role="status"
              className="max-w-[16rem] truncate rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900"
            >
              {unsavedCount} not saved — retrying
            </p>
          )}
          <SettingsMenu
            textSize={textSize}
            onTextSize={onTextSize}
            contrast={contrast}
            onContrast={onContrast}
            chimeEnabled={chimeEnabled}
            onChime={onChime}
          />
          <button
            type="button"
            onClick={onSubmit}
            disabled={submitDisabled}
            className="min-h-11 shrink-0 cursor-pointer rounded-xl bg-navy px-5 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(11,22,48,0.2)] hover:bg-navy-light active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Submitting…" : "Finish practice"}
          </button>
        </div>
      </div>
    </header>
  );
}

/**
 * Accessibility preferences, in a popover.
 *
 * Exported because the writing workspace renders its own header and still
 * needs these controls: a candidate who needs Xlarge text must be able to
 * change it while writing an essay, not only while answering questions.
 *
 * These are load-bearing (CD-1 requires a candidate to be able to enlarge
 * text and invert contrast), so they are kept exactly as they were — a
 * labelled group per setting, `aria-pressed` on the choices, a real
 * `role="switch"` for the sound.
 */
export function SettingsMenu({
  textSize,
  onTextSize,
  contrast,
  onContrast,
  chimeEnabled,
  onChime,
}: {
  textSize: TextSize;
  onTextSize: (size: TextSize) => void;
  contrast: Contrast;
  onContrast: (contrast: Contrast) => void;
  chimeEnabled: boolean;
  onChime: (enabled: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="practice-settings"
        onClick={() => setOpen((v) => !v)}
        className="min-h-11 cursor-pointer rounded-xl px-4 text-sm font-medium text-navy hover:bg-canvas aria-expanded:bg-canvas"
      >
        Display
      </button>
      {open ? (
        <div
          id="practice-settings"
          className="modal-panel absolute right-0 top-full z-30 mt-2 w-72 space-y-4 rounded-2xl border border-hairline bg-surface p-4 shadow-[0_16px_40px_-12px_rgba(11,22,48,0.28)]"
        >
          <fieldset>
            <legend className="mb-1.5 text-xs font-semibold text-muted">
              Text size
            </legend>
            <div className="flex gap-1 rounded-xl bg-canvas p-1">
              {(["standard", "large", "xlarge"] as TextSize[]).map((size) => (
                <button
                  key={size}
                  type="button"
                  aria-pressed={textSize === size}
                  onClick={() => onTextSize(size)}
                  className={`min-h-10 flex-1 cursor-pointer rounded-lg px-1 text-xs font-medium capitalize ${
                    textSize === size
                      ? "bg-surface text-navy shadow-[0_1px_3px_rgba(11,22,48,0.12)]"
                      : "text-muted hover:text-navy"
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-1.5 text-xs font-semibold text-muted">
              Contrast
            </legend>
            <div className="flex gap-1 rounded-xl bg-canvas p-1">
              {(["standard", "reverse", "khaki"] as Contrast[]).map(
                (option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={contrast === option}
                    onClick={() => onContrast(option)}
                    className={`min-h-10 flex-1 cursor-pointer rounded-lg px-1 text-xs font-medium capitalize ${
                      contrast === option
                        ? "bg-surface text-navy shadow-[0_1px_3px_rgba(11,22,48,0.12)]"
                        : "text-muted hover:text-navy"
                    }`}
                  >
                    {option}
                  </button>
                ),
              )}
            </div>
          </fieldset>
          <div>
            <p className="mb-1.5 text-xs font-semibold text-muted">
              Stage unlock sound
            </p>
            <button
              type="button"
              role="switch"
              aria-checked={chimeEnabled}
              onClick={() => onChime(!chimeEnabled)}
              className={`relative h-6 w-11 cursor-pointer rounded-full ${
                chimeEnabled ? "bg-navy" : "bg-line-strong/50"
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                  chimeEnabled ? "translate-x-5" : "translate-x-0"
                }`}
              />
              <span className="sr-only">Stage unlock sound</span>
            </button>
            <span className="ml-2 text-xs text-muted">
              {chimeEnabled ? "On" : "Off"}
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
