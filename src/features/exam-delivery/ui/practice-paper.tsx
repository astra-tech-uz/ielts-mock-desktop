import { CandidateRenderer } from "./candidate-renderer";
import { SplitPaper } from "./split-paper";
import { splitContent, toDoc } from "../model/split-content";
import type { StagePart } from "../model/types";

export interface PracticePaperProps {
  part: StagePart;
  textSize: "standard" | "large" | "xlarge";
  answers: Record<string, Record<string, unknown>>;
  onAnswer: (
    nodeId: string,
    questionId: string,
    response: Record<string, unknown>,
  ) => void;
  disabled?: boolean;
}

/**
 * The work surface.
 *
 * Two shapes, chosen by what the part actually contains:
 *
 *  - passage + tasks  -> two resizable columns (reading)
 *  - neither          -> a single full-width card (listening, and any older
 *                         content)
 *
 * There is no third shape for transcripts. A listening transcript used to
 * render in a collapsible panel above the questions; it is gone because the
 * backend no longer sends one.
 *
 * The split layout lives in `SplitPaper` and is shared with the real exam
 * delivery shell — one implementation, so the two cannot drift apart.
 */
export function PracticePaper({
  part,
  textSize,
  answers,
  onAnswer,
  disabled = false,
}: PracticePaperProps) {
  const split = splitContent(part.contentJson);

  return (
    <div className="content-swap space-y-4">
      {split.passage ? (
        <SplitPaper
          part={part}
          textSize={textSize}
          answers={answers}
          onAnswer={onAnswer}
          disabled={disabled}
          passage={toDoc(split.passage)}
          passageTitle={split.passageTitle}
          tasks={toDoc(split.tasks)}
          storageKey="mockito-practice-split"
        />
      ) : (
        <div className="w-full rounded-3xl border border-hairline bg-surface p-6 shadow-[0_1px_2px_rgba(11,22,48,0.04)] sm:p-8">
          <fieldset disabled={disabled} className="min-w-0 disabled:opacity-70">
            <legend className="sr-only">
              {part.title ?? "Section"} questions
            </legend>
            <CandidateRenderer
              section={part}
              textSize={textSize}
              answers={answers}
              onAnswer={onAnswer}
            />
          </fieldset>
        </div>
      )}
    </div>
  );
}
