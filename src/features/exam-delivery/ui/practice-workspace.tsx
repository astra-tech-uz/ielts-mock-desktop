import { PracticeHeader } from "./practice-header";
import { ListeningPlayer } from "./listening-player";
import { PracticePaper } from "./practice-paper";
import { PracticeSectionRail } from "./practice-section-rail";
import type { StagePart } from "../model/types";
import type { Contrast, TextSize } from "../model/display-preferences";

export interface PracticeWorkspaceProps {
  title: string;
  subtitle: string;
  parts: StagePart[];
  activePartIndex: number;
  onSelectPart: (index: number) => void;
  answeredByPart: Map<number, { answered: number; total: number }>;
  answeredCount: number;
  total: number;
  /** Answers written locally but not yet acknowledged by the server. */
  unsavedCount?: number;
  textSize: TextSize;
  onTextSize: (size: TextSize) => void;
  contrast: Contrast;
  onContrast: (contrast: Contrast) => void;
  chimeEnabled: boolean;
  onChime: (enabled: boolean) => void;
  answers: Record<string, Record<string, unknown>>;
  onAnswer: (
    nodeId: string,
    questionId: string,
    response: Record<string, unknown>,
  ) => void;
  /** Listening transport, rendered under the header. Omit for non-listening stages. */
  listening?: {
    audioUrl: string | null;
    started: boolean;
    ended: boolean;
    onEnded: () => void;
  };
  onSubmit: () => void;
  submitDisabled: boolean;
  submitting: boolean;
  locked?: boolean;
}

/**
 * The practice workspace.
 *
 * Layout intent, in one sentence: a document you read on the left, the
 * questions you answer on the right, and navigation that costs no permanent
 * vertical space.
 *
 *   ┌──────────────────────────────────────────────────────┐
 *   │ header: where I am · progress · finish     (56px)   │
 *   ├────────┬───────────────────────┬─────────────────────┤
 *   │ rail   │  passage │ questions  │  question map      │
 *   │ 240px  │  (resizable split)    │  240px             │
 *   └────────┴───────────────────────┴─────────────────────┘
 *
 * On a narrow screen the three columns stack: rail, then paper, then map.
 * The map stays reachable because a candidate checking one question should
 * never have to scroll back up.
 */
export function PracticeWorkspace({
  title,
  subtitle,
  parts,
  activePartIndex,
  onSelectPart,
  answeredByPart,
  answeredCount,
  total,
  unsavedCount = 0,
  textSize,
  onTextSize,
  contrast,
  onContrast,
  chimeEnabled,
  onChime,
  answers,
  onAnswer,
  listening,
  onSubmit,
  submitDisabled,
  submitting,
  locked = false,
}: PracticeWorkspaceProps) {
  const activePart = parts[Math.min(activePartIndex, parts.length - 1)];

  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <div className="sticky top-0 z-20">
        <PracticeHeader
          title={title}
          subtitle={subtitle}
          answeredCount={answeredCount}
          total={total}
          unsavedCount={unsavedCount}
          textSize={textSize}
          onTextSize={onTextSize}
          contrast={contrast}
          onContrast={onContrast}
          chimeEnabled={chimeEnabled}
          onChime={onChime}
          onSubmit={onSubmit}
          submitDisabled={submitDisabled}
          submitting={submitting}
        />
        {/* The transport sits under the header rather than inside the paper:
            the recording spans the whole stage, so it must stay reachable from
            every part. Previously it was gated on the active part being the
            first one, which made it vanish as soon as a candidate switched. */}
        {listening ? (
          <div className="border-b border-hairline bg-canvas/90 px-4 py-2 backdrop-blur-md lg:px-6">
            <div className="w-full">
              <ListeningPlayer
                audioUrl={listening.audioUrl}
                started={listening.started}
                ended={listening.ended}
                onEnded={listening.onEnded}
              />
            </div>
          </div>
        ) : null}
      </div>

      {/* Two columns. The left rail went away entirely: at 200px it took a
          fifth of the viewport away from a passage the candidate has to read
          for several minutes, to show a list of part names. With the number
          map gone too, the right column is only as wide as the switcher
          buttons need — 2.75rem, not the 13rem the pill row forced.

          The passage is the reason all of this happened. Its prose was 486px
          against a ~68ch comfort ceiling of ~800px, so it was width-starved:
          every pixel taken by chrome was a pixel of reading not happening. */}
      <div className="grid w-full flex-1 gap-5 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_2.75rem] lg:gap-6 lg:px-6 lg:py-8">
        <main id="main-content" tabIndex={-1} className="min-w-0">
          {activePart ? (
            <PracticePaper
              key={activePart.sectionId}
              part={activePart}
              textSize={textSize}
              answers={answers}
              onAnswer={onAnswer}
              disabled={locked}
            />
          ) : null}
        </main>

        {/* The section rail sits alone in the right column. The 1-40 number map
            that used to live under it is gone: on a practice the candidate
            scrolls a passage and its questions together, so a grid of forty
            numbers on a separate 200px column is a second navigation model
            for a single screen of content. The real exam shell keeps its
            palette — there, a timed candidate genuinely needs to jump around.

            `self-start` matters below `lg`. Without it the `aside` is stretched
            to the full grid row height, and because the rail centres itself
            within that box the buttons ended up floating in the vertical
            middle of a tall empty column rather than sitting directly under
            the paper they belong to. */}
        <aside className="self-start lg:sticky lg:top-20">
          <PracticeSectionRail
            parts={parts}
            activeIndex={activePartIndex}
            answeredByPart={answeredByPart}
            onSelect={onSelectPart}
          />
        </aside>
      </div>
    </div>
  );
}
