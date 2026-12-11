import { useRef, useState } from "react";

/**
 * Plays a short three-note tone so the candidate can check their speakers or
 * headphones before the one-time Listening recording starts. Generated with
 * Web Audio, so it needs no file and works offline.
 */
function playTestTone(ctx: AudioContext): number {
  const notes = [523.25, 659.25, 783.99];
  const step = 0.35;
  const start = ctx.currentTime + 0.05;
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const t = start + i * step;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.25, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, t + step);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + step + 0.02);
  });
  return (notes.length * step + 0.1) * 1000;
}

export function SoundCheck() {
  const ctxRef = useRef<AudioContext | null>(null);
  const [state, setState] = useState<"idle" | "playing" | "played" | "failed">(
    "idle",
  );

  const play = () => {
    try {
      ctxRef.current ??= new AudioContext();
      const ctx = ctxRef.current;
      void ctx.resume();
      setState("playing");
      window.setTimeout(() => setState("played"), playTestTone(ctx));
    } catch {
      setState("failed");
    }
  };

  return (
    <div className="mt-[clamp(0.75rem,2.5vh,1.25rem)] flex flex-wrap items-center gap-x-3 gap-y-2">
      <button
        type="button"
        onClick={play}
        disabled={state === "playing"}
        className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-line-strong bg-surface px-3.5 py-2 text-[13px] font-semibold text-navy hover:bg-canvas disabled:cursor-wait disabled:opacity-60"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-4"
          aria-hidden
        >
          <path d="M11 5 6 9H2v6h4l5 4V5Z" />
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
        </svg>
        {state === "playing"
          ? "Playing…"
          : state === "idle"
            ? "Play test sound"
            : "Play again"}
      </button>
      <p className="text-[12px] leading-snug text-muted" aria-live="polite">
        {state === "played" &&
          "Didn't hear it? Turn up the volume or check your headphones, then try again."}
        {state === "failed" &&
          "This browser could not play the test sound. Ask the invigilator before you start."}
      </p>
    </div>
  );
}
