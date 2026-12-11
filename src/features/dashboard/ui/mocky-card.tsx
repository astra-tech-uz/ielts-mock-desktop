import { useEffect, useRef, useState } from "react";
import { Mascot, type MascotAction, type MascotMood } from "@/shared/ui";

/**
 * Mocky's corner on the candidate home: the mascot says one line about where
 * the candidate stands, and under it sits a short exam tip that turns over on
 * its own. Clicking Mocky (or "Next tip") cheers and shows the next one.
 *
 * Motion is CSS (`.mc-*` in index.css); under reduced motion the tips still
 * change when asked, but nothing moves and they do not turn over by themselves.
 */
export type MockyState =
  "in_progress" | "today" | "upcoming" | "practice" | "done" | "idle";

const LINE: Record<MockyState, { mood: MascotMood; text: string }> = {
  in_progress: {
    mood: "wow",
    text: "Your exam is still open. Let's finish it!",
  },
  today: { mood: "joy", text: "It's exam day! Deep breath, you've got this." },
  upcoming: {
    mood: "happy",
    text: "An exam is coming up. A practice run helps.",
  },
  practice: { mood: "wink", text: "Practice is waiting whenever you are." },
  done: { mood: "joy", text: "Nice work. Your answers are ready to review." },
  idle: { mood: "sleepy", text: "All quiet for now. I'll be here." },
};

const TIPS: { skill: string; text: string }[] = [
  {
    skill: "Listening",
    text: "Read the next questions while you can. Each section gives you a short pause before the audio starts.",
  },
  {
    skill: "Listening",
    text: "Spelling counts. A correct word spelt wrong is marked wrong.",
  },
  {
    skill: "Reading",
    text: "In most question types the answers follow the order of the passage.",
  },
  {
    skill: "Reading",
    text: "NOT GIVEN means the passage doesn't say. FALSE means it says the opposite.",
  },
  {
    skill: "Reading",
    text: "“NO MORE THAN TWO WORDS” is strict: a third word costs the mark.",
  },
  {
    skill: "Writing",
    text: "Task 2 is worth twice as much as Task 1. Give it about 40 minutes.",
  },
  {
    skill: "Writing",
    text: "Aim for at least 150 words in Task 1 and 250 in Task 2.",
  },
  {
    skill: "Writing",
    text: "Leave two minutes at the end to reread your essay for small slips.",
  },
];

const ROTATE_MS = 9000;

export function MockyCard({ state }: { state: MockyState }) {
  const { mood, text } = LINE[state];
  const [tip, setTip] = useState(() => Math.floor(Math.random() * TIPS.length));
  const [act, setAct] = useState<MascotAction>("hop");
  const [paused, setPaused] = useState(false);
  const settle = useRef<number | undefined>(undefined);

  const play = (a: MascotAction, ms: number) => {
    window.clearTimeout(settle.current);
    setAct(a);
    settle.current = window.setTimeout(
      () => setAct(state === "idle" ? "doze" : "bob"),
      ms,
    );
  };

  // Arrive with a hop, then idle.
  useEffect(() => {
    settle.current = window.setTimeout(
      () => setAct(state === "idle" ? "doze" : "bob"),
      750,
    );
    return () => window.clearTimeout(settle.current);
  }, [state]);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    const t = window.setInterval(
      () => setTip((i) => (i + 1) % TIPS.length),
      ROTATE_MS,
    );
    return () => window.clearInterval(t);
  }, [paused]);

  const next = () => {
    setTip((i) => (i + 1) % TIPS.length);
    play("cheer", 1100);
  };
  const current = TIPS[tip];

  return (
    <section
      aria-label="Mocky's tips"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="mc-card overflow-hidden rounded-2xl border border-hairline bg-surface"
    >
      {/* The stage: Mocky on a soft floor, saying one line. */}
      <div className="relative bg-gradient-to-b from-canvas to-surface px-5 pt-5 pb-3">
        <span
          aria-hidden
          className="mc-mote absolute top-4 right-6 size-1.5 rounded-full bg-brand/40"
        />
        <span
          aria-hidden
          className="mc-mote mc-mote-2 absolute top-12 right-24 size-1 rounded-full bg-navy/25"
        />
        <div className="flex items-end gap-3">
          <button
            type="button"
            onClick={next}
            aria-label="Pat Mocky for the next tip"
            className="relative shrink-0 cursor-pointer rounded-2xl outline-offset-4 transition-transform active:scale-95"
          >
            <Mascot mood={mood} action={act} size={62} />
            <span
              aria-hidden
              className="absolute -bottom-1 left-1/2 h-2 w-14 -translate-x-1/2 rounded-[50%] bg-navy/[0.07]"
            />
          </button>
          <p
            key={state}
            className="mc-bubble relative mb-6 min-w-0 flex-1 rounded-2xl rounded-bl-md border border-hairline bg-surface px-3.5 py-2.5 text-[13px] leading-snug font-medium text-navy shadow-[0_6px_16px_-10px_rgba(11,22,48,0.35)]"
          >
            {text}
          </p>
        </div>
      </div>

      {/* The tip. */}
      <div className="border-t border-hairline px-5 pt-4 pb-4">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide whitespace-nowrap text-muted uppercase">
            <span aria-hidden className="size-1.5 rounded-full bg-brand" />
            Tip · {current.skill}
          </p>
          <button
            type="button"
            onClick={next}
            className="group inline-flex min-h-8 shrink-0 items-center whitespace-nowrap gap-1 rounded-lg px-2 text-xs font-semibold text-navy hover:bg-canvas"
          >
            Next tip
            <span
              aria-hidden
              className="transition-transform group-hover:translate-x-0.5"
            >
              →
            </span>
          </button>
        </div>
        <p
          key={tip}
          aria-live="polite"
          className="mc-tip mt-2 min-h-[3.75rem] text-sm leading-relaxed text-navy"
        >
          {current.text}
        </p>
        <div aria-hidden className="mt-3 flex gap-1">
          {TIPS.map((_, i) => (
            <span
              key={i}
              className={`h-1 rounded-full transition-all duration-300 ${i === tip ? "w-4 bg-navy" : "w-1 bg-line"}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
