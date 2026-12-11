import { useEffect, useRef } from "react";

export interface ListeningPlayerProps {
  /** Signed URL issued by the confirm-listen endpoint; null when none. */
  audioUrl: string | null;
  /** True once the candidate has started the attempt. */
  started: boolean;
  /** True once the recording has played to the end at least once. */
  ended: boolean;
  onEnded: () => void;
}

/**
 * Sticky listening transport.
 *
 * This lives in the header rather than the paper because the recording spans
 * the whole stage: a candidate answering questions for Part 3 still needs to
 * reach the player. Previously the `<audio>` element was rendered inside the
 * part's card and gated on `part.sectionId === attempt.sectionId`, which meant
 * switching to any part other than the first made the player disappear from
 * the page entirely.
 *
 * `1×` is honest about what a practice actually does. A practice is untimed
 * and the whole point is repetition, so the native controls — which allow
 * seeking and replaying — are left enabled and the label says so. The real
 * exam shell keeps the same native element, but there the timer, not the
 * player, is what limits replay; here we do not pretend otherwise.
 *
 * There is no transcript control. It used to sit beside the player and toggle
 * a panel in the paper. A transcript is the answer key in spoken form, so the
 * backend now strips it from candidate payloads for every sitting; keeping a
 * button that reveals nothing would be worse than removing it.
 */
export function ListeningPlayer({
  audioUrl,
  started,
  ended,
  onEnded,
}: ListeningPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);

  // A stage change swaps the element's `src`. Reset the playhead so a resumed
  // practice does not re-enter mid-sentence and think it has already played.
  useEffect(() => {
    if (audioRef.current) audioRef.current.currentTime = 0;
  }, [audioUrl]);

  return (
    <div className="flex flex-wrap items-center gap-3">
      {started && audioUrl ? (
        <>
          <audio
            ref={audioRef}
            controls
            controlsList="nodownload noplaybackrate"
            preload="auto"
            aria-label="Listening recording"
            src={audioUrl}
            onEnded={onEnded}
            className="h-9 max-w-[22rem] rounded-full"
          />
          <span className="text-xs font-medium text-muted">
            {ended
              ? "Played to the end · replay any time"
              : "Replay as often as you like"}
          </span>
        </>
      ) : (
        <p className="text-xs font-medium text-muted">
          {started
            ? "No recording has been uploaded for this practice yet. The questions are still worth working through."
            : "Start the section to open the recording."}
        </p>
      )}
    </div>
  );
}
