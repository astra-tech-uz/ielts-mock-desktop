import type { CurrentStage, StagePart } from "../model/types";

export type AnswerMap = Record<string, Record<string, unknown>>;

export interface PaletteState {
  /** question number -> answered? */
  answered: Record<number, boolean>;
  visited: Set<number>;
  review: Set<number>;
}

const UNIT: Record<string, string> = { listening: "Part", reading: "Section", writing: "Task" };

export function partLabel(part: StagePart): string {
  return `${UNIT[part.module] ?? "Part"} ${part.partNumber}`;
}

/** Flat question list across all parts of a stage, numbered continuously. */
export function flatQuestions(stage: CurrentStage): Array<{ n: number; questionId: string; part: StagePart }> {
  const out: Array<{ n: number; questionId: string; part: StagePart }> = [];
  for (const part of stage.parts) {
    for (const [nodeId, ref] of Object.entries(part.questions)) {
      out.push({ n: ref.number, questionId: ref.id || nodeId, part });
    }
  }
  return out.sort((a, b) => a.n - b.n);
}

/** Palette state derived from the local answer map + server question refs. */
export function buildPalette(stage: CurrentStage, answers: AnswerMap): PaletteState {
  const answered: Record<number, boolean> = {};
  for (const part of stage.parts) {
    for (const [nodeId, ref] of Object.entries(part.questions)) {
      const qid = ref.id || nodeId;
      const response = answers[qid];
      answered[ref.number] =
        !!response && Object.values(response).some((v) => v !== "" && v != null && !(Array.isArray(v) && !v.length));
    }
  }
  return { answered, visited: new Set(), review: new Set() };
}

/** Does a response object count as "answered"? */
export function isAnswered(response: Record<string, unknown> | undefined): boolean {
  if (!response) return false;
  return Object.values(response).some((v) => v !== "" && v != null && !(Array.isArray(v) && v.length === 0));
}
