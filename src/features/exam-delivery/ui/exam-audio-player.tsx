import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export interface ExamAudioPlayerProps {
  /** Signed URL issued by the confirm-listen endpoint; null when none. */
  audioUrl: string | null;
  /** True once the candidate has started the attempt. */
  started: boolean;
  /** True once the recording has played to the end. */
  ended: boolean;
  /**
   * Begin playback as soon as the element mounts.
   *
   * Exists so the "Start the audio" button can mean what it says. The confirm
   * step is a network round-trip, so the recording cannot exist before the
   * candidate has already committed; making them press a second, separate play
   * button afterwards meant the first click started nothing at all, and the
   * candidate's first seconds of a one-shot recording were spent wondering
   * whether they had done it right.
   *
   * Safe under the autoplay policy because the click that mounted this element
   * is a real user gesture, and Chrome's *sticky* activation survives the
   * intervening fetch — verified rather than assumed. The `play()` is still
   * `.catch()`-guarded, because a browser that refuses must degrade to the
   * visible play button rather than throw during render.
   */
  autoPlay?: boolean;
  /**
   * Whose progress this is — the registration id. The same recording is heard
   * again in a later sitting of the same paper, and keying progress on the
   * recording alone made that second sitting start part-way through.
   */
  progressScope?: string;
  /**
   * Epoch ms at which the recording was at 0:00, from the server. Used when
   * this computer has never played it: a candidate who moves to another one
   * joins the recording where it is by now.
   */
  serverAnchor?: number | null;
  /** Tells the server the recording is playing. Repeated until it resolves. */
  onPlaying?: (positionSec: number) => Promise<unknown>;
  onEnded: () => void;
}

const VOLUME_KEY = "mockito-exam-volume";

function readVolume(): number {
  try {
    const v = Number.parseFloat(window.localStorage.getItem(VOLUME_KEY) ?? "");
    return Number.isFinite(v) && v >= 0 && v <= 1 ? v : 1;
  } catch {
    return 1;
  }
}

const fmt = (s: number) => {
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, "0")}`;
};

/**
 * Listening transport for the REAL exam — playback is genuinely one-shot.
 *
 * This is deliberately a different component from the practice
 * `ListeningPlayer`, and the difference is the whole point:
 *
 *  - **Practice** uses the native `<audio controls>`. Untimed, the whole
 *    purpose is repetition, and native controls are the honest affordance.
 *  - **Exam** must not offer seeking, pausing or replay. The native element
 *    offers all three, so it cannot be used here. This builds a transport out
 *    of a scrubbed-down `<audio>` with no `controls` attribute, and clamps
 *    `currentTime` forward-only.
 *
 * The forward-only clamp is the part that matters, because a determined
 * candidate can rewind a media element through devtools. Setting
 * `controlsList` does nothing on its own — it is a hint to the browser's own
 * UI, and there is no native UI here to hint at. So `seeking` is intercepted
 * and the playhead snapped back to the furthest point reached. Server-side
 * enforcement remains the real boundary; this makes the UI honest about it
 * rather than merely discouraging.
 *
 * Why one component rather than a `oneShot` prop: a prop would mean every
 * caller reasons about the distinction, and the wrong value silently opens a
 * hole in exam integrity. Two components cannot be confused.
 */
export function ExamAudioPlayer({
  audioUrl,
  started,
  ended,
  autoPlay = false,
  progressScope,
  serverAnchor = null,
  onPlaying,
  onEnded,
}: ExamAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const furthest = useRef(0);

  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(readVolume);

  /**
   * Forward-only playhead. Any attempt to seek backwards is snapped to the
   * furthest point already played, so the recording cannot be replayed.
   */
  const onSeeking = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    if (el.currentTime < furthest.current) el.currentTime = furthest.current;
  }, []);

  /**
   * Storage key for the furthest point reached.
   *
   * Keyed on the OBJECT PATH, with the query string stripped — not the raw
   * `audioUrl`. The URL is a presigned MinIO link whose `X-Amz-Date` and
   * `X-Amz-Signature` are re-issued on every `listening-confirm`, so keying on
   * it produced a *different* key after each reload and the saved high-water
   * mark was never found again. The clamp silently did nothing, which is
   * exactly the failure it exists to prevent.
   *
   * The object path is stable across re-signing and still unique per recording,
   * so it is the correct identity: `/ielts/audio/academic-7/listening.mp3`.
   * The signature is deliberately not part of it — it authorises one fetch, it
   * does not identify the recording.
   */
  const resumeKey = useMemo(() => {
    if (!audioUrl) return null;
    const path = audioUrl.split("?")[0];
    return `mockito-listening-progress:${progressScope ? `${progressScope}:` : ""}${path}`;
  }, [audioUrl, progressScope]);

  /**
   * Wall-clock anchor: the epoch ms at which the recording WOULD have been at
   * 0:00, given where it is now. A real one-shot recording does not stop when
   * a candidate reloads the page, so on resume the playhead jumps to where the
   * recording would be by now. Without this, a reload paused the "plays once"
   * audio for as long as the candidate liked.
   */
  const anchorKey = resumeKey ? `${resumeKey}:anchor` : null;

  /* Keep the server's position on this computer too, so a reload before the
     first press of Play does not lose it. This computer's own record wins: it
     allows for any pause while the recording was loading. */
  useEffect(() => {
    if (!anchorKey || serverAnchor === null) return;
    try {
      if (window.localStorage.getItem(anchorKey) === null) {
        window.localStorage.setItem(anchorKey, String(serverAnchor));
      }
    } catch {
      /* storage unavailable: `play` falls back to the prop */
    }
  }, [anchorKey, serverAnchor]);

  /* Report the start of playback until the server has it. */
  const report = useRef({ done: false, busy: false, next: 0 });
  const reportPlaying = useCallback(
    (positionSec: number) => {
      const r = report.current;
      if (!onPlaying || r.done || r.busy || Date.now() < r.next) return;
      r.busy = true;
      onPlaying(positionSec)
        .then(
          () => {
            r.done = true;
          },
          () => {
            r.next = Date.now() + 5_000;
          },
        )
        .finally(() => {
          r.busy = false;
        });
    },
    [onPlaying],
  );

  const [resumed, setResumed] = useState(false);

  /* Read the persisted high-water mark once per recording. `resumed` stops
     this running again on a later mount for the same URL, which would otherwise
     re-seek a candidate who had deliberately scrubbed forward. */
  useEffect(() => {
    if (!audioUrl || !resumeKey || resumed) return;
    let saved = 0;
    try {
      const raw = window.localStorage.getItem(resumeKey);
      const parsed = raw ? Number.parseFloat(raw) : Number.NaN;
      if (Number.isFinite(parsed) && parsed > 0) saved = parsed;
    } catch {
      /* storage unavailable — fall back to 0 */
    }
    if (saved > 0) {
      furthest.current = saved;
      setTime(saved);
    }
    setResumed(true);
  }, [audioUrl, resumeKey, resumed]);

  const onTimeUpdate = useCallback(() => {
    const el = audioRef.current;
    if (!el || !resumeKey) return;
    if (!el.paused) reportPlaying(el.currentTime);
    if (el.currentTime > furthest.current) {
      furthest.current = el.currentTime;
      // Persist the new high-water mark. Throttled to whole seconds by the
      // browser's own storage, and cheap enough that per-timeupdate is fine —
      // this is a handful of writes per second at most, and losing the last one
      // to a crash only costs a fraction of a second of replay.
      try {
        window.localStorage.setItem(resumeKey, String(furthest.current));
        if (anchorKey && !el.paused) {
          window.localStorage.setItem(
            anchorKey,
            String(Date.now() - el.currentTime * 1000),
          );
        }
      } catch {
        /* quota or private mode — the in-memory clamp still holds */
      }
    }
    setTime(el.currentTime);
  }, [resumeKey, anchorKey, reportPlaying]);

  /* Reset for a GENUINELY new recording, and only that.
   *
   * This used to be a plain `[audioUrl]` effect, which meant it also ran on the
   * very first mount of a reloaded page and wiped the high-water mark the
   * restore effect above had just read — the restore set `furthest` to 13.7,
   * this reset it to 0, and the clamp silently did nothing. The two effects
   * were individually correct and collectively a no-op, which is the hardest
   * kind of ordering bug to see.
   *
   * Keyed on the RESUME KEY rather than the raw URL for two reasons: the key is
   * the recording's real identity (it survives re-signing, which the URL does
   * not), and tracking the previous key in a ref lets this distinguish "a
   * different recording arrived" from "this one is being re-read on mount" —
   * which a `useState` initialiser already handles for free, since it runs
   * before any effect. */
  const previousKey = useRef<string | null>(resumeKey);
  useEffect(() => {
    if (previousKey.current === resumeKey) return;
    previousKey.current = resumeKey;
    furthest.current = 0;
    setTime(0);
    setPlaying(false);
  }, [resumeKey]);

  const play = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    // Resuming after a reload: catch up with the live position.
    let anchor = Number.NaN;
    try {
      anchor = anchorKey
        ? Number.parseFloat(window.localStorage.getItem(anchorKey) ?? "")
        : Number.NaN;
    } catch {
      /* storage unavailable — resume from the high-water mark */
    }
    if (!Number.isFinite(anchor) && serverAnchor !== null) anchor = serverAnchor;
    if (Number.isFinite(anchor)) {
      const live = (Date.now() - anchor) / 1000;
      if (live > furthest.current) {
        furthest.current = Number.isFinite(el.duration)
          ? Math.min(live, el.duration)
          : live;
        el.currentTime = furthest.current;
        setTime(furthest.current);
      }
    }
    void el.play().catch(() => {
      /* autoplay policy — the candidate's click is the gesture that matters */
    });
  }, [anchorKey, serverAnchor]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
    try {
      window.localStorage.setItem(VOLUME_KEY, String(volume));
    } catch {
      /* not persisted — the slider still works for this page */
    }
  }, [volume]);

  /* Kick off playback when the transport first appears with a recording.
     `furthest` is already 0 and the clamp is already installed, so starting
     here is identical to the candidate pressing play — no separate path, and
     therefore no way for the two to disagree about what "started" means. */
  const startedRef = useRef(false);
  useEffect(() => {
    if (!autoPlay || !started || !audioUrl || startedRef.current) return;
    startedRef.current = true;
    play();
  }, [autoPlay, started, audioUrl, play]);

  /* Move the element itself to the restored position once metadata is in.
     Without this the visible counter would read 0:31 while the audio was
     actually cued at 0:00, and pressing play would restart the recording from
     the top — the clamp would catch it and snap forward, but only after a burst
     of audio the candidate had already heard. Seeking on `loadedmetadata` puts
     the element and the label in agreement before any sound is produced.

     Declared ABOVE the early return below. A hook after a conditional return
     is a conditional hook, and the empty state is reachable, so it would have
     thrown "rendered fewer hooks than expected" for any candidate whose
     recording failed to load. */
  const onLoadedMetadata = useCallback(
    (e: React.SyntheticEvent<HTMLAudioElement>) => {
      const el = e.currentTarget;
      setDuration(el.duration || 0);
      el.volume = volume;
      // Back after the recording has finished: stop at its end.
      if (el.duration && furthest.current > el.duration) {
        furthest.current = el.duration;
        setTime(el.duration);
      }
      if (furthest.current > 0 && el.currentTime < furthest.current) {
        el.currentTime = furthest.current;
      }
    },
    [volume],
  );

  const wave = useMemo(() => waveFor(resumeKey ?? "recording"), [resumeKey]);

  if (!started || !audioUrl) {
    return (
      <p className="text-xs opacity-70">
        {/* Distinguish the two reasons this shows. A candidate who has confirmed
            but whose URL has not arrived is in a broken state and "start the
            section" would send them to a button they already pressed; saying
            "no recording" would be a lie. The third state is a genuine backend
            problem (no `audio_url` on the section), and it is worth naming
            rather than showing an inert player forever. */}
        {started
          ? "The recording could not be loaded. Ask your invigilator for help."
          : "Start the section to open the recording."}
      </p>
    );
  }

  const pct = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;
  // Playable only before the recording has run out, and only while playing is
  // false — a candidate must not be able to restart it.
  // `duration` is 0 until metadata arrives; `time >= 0` must not read as
  // "finished" in that window (it flashed "Recording finished 4:18 / 0:00"
  // on every reload).
  const exhausted = ended || (duration > 0 && time >= duration);
  // Paused part-way: after a reload, or when the browser refused autoplay.
  // A bare play glyph did not say that pressing it is required to go on.
  const needsResume = !playing && !exhausted;

  const status = exhausted
    ? "Recording finished"
    : playing
      ? "Playing"
      : time > 0
        ? "Paused. Press Resume to carry on"
        : "Ready to play";

  return (
    <div className="flex items-center gap-3 sm:gap-4">
      <button
        type="button"
        onClick={play}
        disabled={playing || exhausted}
        aria-label={
          exhausted
            ? "Recording finished"
            : playing
              ? "Recording playing"
              : time > 0
                ? "Resume recording"
                : "Play recording"
        }
        className={`flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-current transition-[transform,opacity] active:scale-[0.96] disabled:scale-100 ${
          needsResume ? "px-4" : "w-11"
        } ${exhausted ? "opacity-40" : ""}`}
      >
        <span className="flex items-center gap-2 text-[var(--exam-bg,#fff)]">
          {playing ? (
            <span aria-hidden className="ap-eq flex h-4 items-center gap-[3px]">
              <i /> <i /> <i /> <i />
            </span>
          ) : exhausted ? (
            <svg viewBox="0 0 20 20" aria-hidden className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="m4.5 10.5 3.5 3.5 7.5-8" />
            </svg>
          ) : (
            <svg viewBox="0 0 20 20" aria-hidden className="size-[18px] translate-x-px">
              <path d="M6.5 4.6c0-1 1.08-1.62 1.94-1.12l8.1 4.9a1.9 1.9 0 0 1 0 3.24l-8.1 4.9c-.86.5-1.94-.12-1.94-1.12z" fill="currentColor" />
            </svg>
          )}
          {needsResume ? (
            <span aria-hidden className="text-sm font-semibold">
              {time > 0 ? "Resume" : "Play"}
            </span>
          ) : null}
        </span>
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3 text-xs">
          <p className="flex min-w-0 items-center gap-2 font-semibold">
            {playing && (
              <span aria-hidden className="relative flex size-2 shrink-0">
                <span className="ap-live absolute inset-0 rounded-full bg-brand" />
                <span className="relative size-2 rounded-full bg-brand" />
              </span>
            )}
            <span className="truncate">{status}</span>
            <span className="hidden truncate font-normal opacity-55 md:inline">
              · Plays once, with no pausing or replay
            </span>
          </p>
          <span className="shrink-0 font-medium tabular-nums opacity-70">
            {fmt(time)} <span className="opacity-50">/</span> {duration > 0 ? fmt(duration) : "--:--"}
          </span>
        </div>

        {/* A progress line drawn as the recording's waveform. Not a
            scrubber: there is no handle, because seeking back is refused. */}
        <div
          className="relative mt-1.5 h-7"
          role="progressbar"
          aria-label="Recording progress"
          aria-valuenow={Math.round(pct)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuetext={`${fmt(time)} of ${fmt(duration)}`}
        >
          <Waveform bars={wave} className="opacity-[0.16]" />
          <Waveform
            bars={wave}
            className="ap-fill absolute inset-0"
            style={{ clipPath: `inset(0 ${100 - pct}% 0 0)` }}
          />
        </div>
      </div>

      {/* Volume is the one control a candidate legitimately needs: headsets
          differ, and IELTS lets candidates adjust it before and during the
          recording. Remembered across reloads. */}
      <label className="hidden shrink-0 items-center gap-2 sm:flex">
        <svg viewBox="0 0 20 20" aria-hidden className="size-[18px] opacity-70" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.5 8.2v3.6c0 .5.4.9.9.9h2.4l3.6 3.1c.5.4 1.3.1 1.3-.6V4.8c0-.7-.8-1-1.3-.6L6.8 7.3H4.4c-.5 0-.9.4-.9.9z" fill="currentColor" stroke="none" />
          {volume > 0 ? <path d="M14.2 7.4a3.6 3.6 0 0 1 0 5.2" /> : <path d="m14.5 8 3.5 4m0-4-3.5 4" />}
          {volume > 0.5 ? <path d="M16.4 5.2a6.8 6.8 0 0 1 0 9.6" /> : null}
        </svg>
        <span className="sr-only">Volume</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          className="ap-range w-20"
          style={{ ["--ap-fill" as string]: `${volume * 100}%` }}
        />
      </label>

      <audio
        ref={audioRef}
        preload="auto"
        aria-hidden
        src={audioUrl}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onSeeking={onSeeking}
        onTimeUpdate={onTimeUpdate}
        onLoadedMetadata={onLoadedMetadata}
        onEnded={() => {
          setPlaying(false);
          onEnded();
        }}
      />
    </div>
  );
}

// Enough fixed-width bars for a very wide screen; the line clips the rest,
// so bars keep their thin shape at any width instead of stretching.
const BAR_COUNT = 280;

/**
 * A calm, made-up waveform for the progress line, the same for a given
 * recording every time (seeded from its path), so it reads as "this
 * recording" without decoding any audio.
 */
function waveFor(seed: string): number[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const rand = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
  const raw = Array.from({ length: BAR_COUNT }, (_, i) => {
    const swell = 0.55 + 0.45 * Math.sin(i / 9 + rand());
    return 0.2 + 0.8 * swell * (0.45 + 0.55 * rand());
  });
  // Smooth neighbours so it looks like speech, not noise.
  return raw.map((v, i) => (v * 2 + (raw[i - 1] ?? v) + (raw[i + 1] ?? v)) / 4);
}

function Waveform({
  bars,
  className = "",
  style,
}: {
  bars: number[];
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div aria-hidden className={`flex h-full items-center gap-[2px] overflow-hidden ${className}`} style={style}>
      {bars.map((v, i) => (
        <span key={i} className="w-[3px] shrink-0 rounded-full bg-current" style={{ height: `${Math.round(v * 100)}%` }} />
      ))}
    </div>
  );
}
