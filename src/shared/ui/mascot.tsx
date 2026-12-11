import { useId } from "react";

export type MascotMood =
  | "happy"
  | "wink"
  | "wow"
  | "curious"
  | "thinking"
  | "sleepy"
  | "joy"
  | "worried"
  | "sad";

export type MascotAction = "bob" | "stir" | "lean" | "hop" | "cheer" | "doze" | "shake";

const INK = "#14203d";
const GLASS = "M8 13H40L36.6 48.6C36.3 51.7 34 54 30.9 54H17.1C14 54 11.7 51.7 11.4 48.6Z";

const line = { fill: "none", stroke: INK, strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Round eyes with a glint; `dx`/`dy` aim the gaze, `r` widens them. */
function DotEyes({ dx = 0, dy = 0, r = 2.6, className = "mascot-blink" }) {
  return (
    <g className={className}>
      {[18, 30].map((x) => (
        <g key={x}>
          <circle cx={x + dx} cy={32 + dy} r={r} fill={INK} />
          <circle cx={x + dx + 0.9} cy={31.1 + dy} r={r * 0.34} fill="#fff" />
        </g>
      ))}
    </g>
  );
}

function Face({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case "wink":
      return (
        <>
          <g className="mascot-blink">
            <circle cx="18" cy="32" r="2.6" fill={INK} />
            <circle cx="18.9" cy="31.1" r="0.9" fill="#fff" />
          </g>
          <path d="M27 32.5q3-3 6 0" {...line} />
          <path d="M19.5 38.5q4.5 4.5 9 0" {...line} />
        </>
      );
    case "wow":
      return (
        <>
          <DotEyes r={3.2} />
          <ellipse cx="24" cy="40.5" rx="2.8" ry="3.2" fill={INK} />
        </>
      );
    case "curious":
      return (
        <>
          <DotEyes dy={1.6} />
          <path d="M21 40q3 2.5 6 0" {...line} />
        </>
      );
    case "thinking":
      return (
        <>
          <DotEyes dy={-1.2} className="mascot-gaze" />
          <path d="M21.5 40.5h5" {...line} />
        </>
      );
    case "sleepy":
      return (
        <>
          <path d="M15.2 32q2.8 2.4 5.6 0M27.2 32q2.8 2.4 5.6 0" {...line} />
          <circle cx="24" cy="40" r="1.6" fill={INK} className="mascot-snore" />
        </>
      );
    case "joy":
      return (
        <>
          <path d="M15 33.5q3-4.5 6 0M27 33.5q3-4.5 6 0" {...line} />
          <path d="M19 37.5h10q-.5 6.5-5 6.5t-5-6.5Z" fill={INK} />
          <path d="M21.3 42.4q2.7-2 5.4 0q-1 1.6-2.7 1.6t-2.7-1.6Z" fill="#ff6b81" />
        </>
      );
    case "worried":
      return (
        <>
          <path d="M15 28l5-1.8M33 28l-5-1.8" {...line} strokeWidth={1.6} />
          <DotEyes />
          <path d="M19.5 41q2.2-2.4 4.5 0t4.5 0" {...line} />
        </>
      );
    case "sad":
      return (
        <>
          <DotEyes dy={0.6} />
          <path d="M20 42q4-4.2 8 0" {...line} />
        </>
      );
    default:
      return (
        <>
          <DotEyes />
          <path d="M19.5 38.5q4.5 4.5 9 0" {...line} />
        </>
      );
  }
}

/**
 * Mocky, the app's AI: a mockito glass, a red straw and a face. Stirring the
 * straw is its signature and means "working". Decorative; the card beside it carries
 * the same information in words.
 */
export function Mascot({
  mood,
  action = "bob",
  size = 46,
}: {
  mood: MascotMood;
  action?: MascotAction;
  size?: number;
}) {
  const clip = `mascot-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <span
      aria-hidden
      data-mood={mood}
      data-action={action}
      className="mascot shrink-0"
      style={{ width: size, height: (size * 58) / 48 }}
    >
      {/* Keyed so a change of face or action pops and restarts it. */}
      <svg viewBox="0 0 48 58" key={`${mood}-${action}`} className="mascot-body">
        <defs>
          <clipPath id={clip}>
            <path d={GLASS} />
          </clipPath>
        </defs>
        <path d={GLASS} fill="#fff" />
        <g clipPath={`url(#${clip})`}>
          <path className="mascot-wave" d="M-12 24q6-3.5 12 0t12 0t12 0t12 0t12 0t12 0V58H-12Z" fill="#c9f0dc" />
          {[
            [15, 50, 1.6],
            [33, 52, 1.2],
            [26, 51, 1],
          ].map(([x, y, r]) => (
            <circle key={x} className="mascot-fizz" cx={x} cy={y} r={r} fill="#fff" />
          ))}
        </g>
        <path d={GLASS} fill="none" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
        <g className="mascot-straw">
          <path d="M25 25L34 2" stroke="#e5112d" strokeWidth="4.2" strokeLinecap="round" fill="none" />
        </g>
        <Face mood={mood} />
      </svg>

      {mood === "sleepy" && (
        <span className="mascot-zzz">
          <i>z</i>
          <i>z</i>
        </span>
      )}
      {mood === "joy" && (
        <span className="mascot-sparkles">
          <i />
          <i />
          <i />
        </span>
      )}
    </span>
  );
}
