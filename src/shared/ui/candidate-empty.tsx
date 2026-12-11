import { useEffect, useState, type ReactNode } from "react";
import { Mascot, type MascotAction, type MascotMood } from "./mascot";

/**
 * Empty states for the candidate pages: Mocky, the brand's glass, standing
 * beside a small prop that says what will appear here. A calendar waiting
 * for a date, practice sheets, an answer sheet with a pencil, a score card.
 *
 * Motion is CSS only (`.ce-*` in index.css): the scene rises in, Mocky hops
 * once and settles into a slow bob, the prop keeps a quiet loop of its own,
 * and the words follow. Under reduced motion everything is still.
 */
export type EmptyScene = "calendar" | "practice" | "history" | "results";

const INK = "#14203d";
const RED = "#e5112d";

const MOOD: Record<EmptyScene, MascotMood> = {
  calendar: "curious",
  practice: "happy",
  history: "wink",
  results: "thinking",
};

export function CandidateEmpty({
  scene,
  title,
  description,
  action,
}: {
  scene: EmptyScene;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  // One hop on arrival, then the idle bob.
  const [act, setAct] = useState<MascotAction>("hop");
  useEffect(() => {
    const t = window.setTimeout(() => setAct(scene === "results" ? "stir" : "bob"), 700);
    return () => window.clearTimeout(t);
  }, [scene]);

  return (
    <div className="flex flex-col items-center px-6 py-12 text-center sm:py-16">
      <div aria-hidden className="ce-scene relative h-[150px] w-[250px]">
        {/* A soft floor and a few motes, so the scene sits somewhere. */}
        <span className="absolute bottom-1 left-1/2 h-3 w-52 -translate-x-1/2 rounded-[50%] bg-navy/[0.06]" />
        <span className="ce-mote absolute top-4 left-6 size-1.5 rounded-full bg-brand/40" />
        <span className="ce-mote ce-mote-2 absolute top-10 right-4 size-1 rounded-full bg-navy/25" />
        <span className="ce-mote ce-mote-3 absolute top-1 right-20 size-1 rounded-full bg-brand/30" />

        <div className="absolute bottom-3 left-3">
          <Prop scene={scene} />
        </div>
        <div className="absolute right-6 bottom-3">
          <Mascot mood={MOOD[scene]} action={act} size={66} />
        </div>
      </div>

      <h2 className="ce-text mt-6 text-lg font-semibold tracking-tight text-navy">{title}</h2>
      <p className="ce-text ce-text-2 mt-1.5 max-w-sm text-sm leading-relaxed text-muted">{description}</p>
      {action && <div className="ce-text ce-text-3 mt-5">{action}</div>}
    </div>
  );
}

function Prop({ scene }: { scene: EmptyScene }) {
  if (scene === "calendar") return <CalendarProp />;
  if (scene === "practice") return <PracticeProp />;
  if (scene === "history") return <HistoryProp />;
  return <ResultsProp />;
}

/** A month card with one day outlined, waiting to be booked. */
function CalendarProp() {
  return (
    <svg viewBox="0 0 120 110" className="h-[110px] w-[120px]" fill="none">
      <rect x="6" y="12" width="104" height="92" rx="12" fill="#fff" stroke={INK} strokeWidth="2.4" />
      <path d="M6 24a12 12 0 0 1 12-12h80a12 12 0 0 1 12 12v8H6z" fill={RED} />
      <path d="M32 6v14M84 6v14" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      {Array.from({ length: 15 }, (_, i) => {
        const x = 22 + (i % 5) * 18;
        const y = 48 + Math.floor(i / 5) * 18;
        return i === 8 ? null : <circle key={i} cx={x} cy={y} r="2.6" fill={INK} fillOpacity="0.16" />;
      })}
      {/* The open day: a dashed ring that breathes. */}
      <rect className="ce-day" x="65" y="57" width="20" height="20" rx="6" stroke={RED} strokeWidth="2" strokeDasharray="3.5 3" />
    </svg>
  );
}

/** Three practice sheets fanning gently. */
function PracticeProp() {
  const sheet = (cls: string, lines: boolean) => (
    <g className={cls}>
      <rect x="22" y="14" width="70" height="88" rx="9" fill="#fff" stroke={INK} strokeWidth="2.2" />
      {lines && (
        <>
          <rect x="32" y="26" width="30" height="5" rx="2.5" fill={RED} />
          {[42, 52, 62, 72].map((y, i) => (
            <rect key={y} x="32" y={y} width={[48, 40, 46, 30][i]} height="3.6" rx="1.8" fill={INK} fillOpacity="0.14" />
          ))}
          <circle cx="36" cy="88" r="3.4" stroke={INK} strokeOpacity="0.3" strokeWidth="1.6" />
          <rect x="44" y="86.2" width="26" height="3.6" rx="1.8" fill={INK} fillOpacity="0.14" />
        </>
      )}
    </g>
  );
  return (
    <svg viewBox="0 0 120 110" className="h-[110px] w-[120px] overflow-visible" fill="none">
      {sheet("ce-sheet ce-sheet-back", false)}
      {sheet("ce-sheet ce-sheet-mid", false)}
      {sheet("ce-sheet ce-sheet-front", true)}
    </svg>
  );
}

/** An answer sheet whose lines are still blank, and a pencil hovering. */
function HistoryProp() {
  return (
    <svg viewBox="0 0 120 110" className="h-[110px] w-[120px] overflow-visible" fill="none">
      <rect x="14" y="10" width="78" height="94" rx="10" fill="#fff" stroke={INK} strokeWidth="2.2" />
      <rect x="38" y="4" width="30" height="12" rx="4" fill={INK} />
      {[32, 50, 68, 86].map((y, i) => (
        <g key={y}>
          <rect x="26" y={y - 5} width="10" height="10" rx="3" stroke={INK} strokeOpacity="0.35" strokeWidth="1.6" />
          <path className={`ce-line ce-line-${i}`} d={`M44 ${y}h${[34, 28, 36, 24][i]}`} stroke={INK} strokeOpacity="0.16" strokeWidth="3.6" strokeLinecap="round" />
        </g>
      ))}
      <g className="ce-pencil">
        <path d="M84 70l22-22 8 8-22 22-10 2z" fill="#ffc53d" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        <path d="M100 54l8 8" stroke={INK} strokeWidth="2" />
        <path d="M82 80l2-8 6 6z" fill={INK} />
      </g>
    </svg>
  );
}

/** A score card: bars rise and settle, a ribbon sways. */
function ResultsProp() {
  return (
    <svg viewBox="0 0 120 110" className="h-[110px] w-[120px] overflow-visible" fill="none">
      <rect x="8" y="18" width="92" height="86" rx="12" fill="#fff" stroke={INK} strokeWidth="2.2" />
      <rect x="20" y="30" width="34" height="5" rx="2.5" fill={INK} fillOpacity="0.2" />
      {[0, 1, 2, 3].map((i) => (
        <rect
          key={i}
          className={`ce-bar ce-bar-${i}`}
          x={22 + i * 18}
          y="50"
          width="11"
          height="42"
          rx="4"
          fill={i === 3 ? RED : INK}
          fillOpacity={i === 3 ? 0.9 : 0.18}
        />
      ))}
      <g className="ce-ribbon">
        <path d="M92 26l-6 22 8-5 6 7 4-22z" fill={RED} />
        <circle cx="100" cy="20" r="12" fill="#ffc53d" stroke={INK} strokeWidth="2" />
        <path d="M95.5 20.5l3 3 6-6.5" stroke={INK} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}
