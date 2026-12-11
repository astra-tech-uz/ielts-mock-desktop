import type { AnswerSheetQuestion } from "../api/grading.api";
import {
  isHeadingsTask,
  romanNumeral,
} from "@/features/exam-paper/matching-labels";

// ===== Content-json helpers: turn the TipTap doc into prompt/label lookups =====

type JsonNode = {
  type?: string;
  attrs?: Record<string, unknown>;
  content?: unknown[];
  text?: string;
};

function nodeText(node: unknown): string {
  if (Array.isArray(node)) return node.map(nodeText).join("");
  if (!node || typeof node !== "object") return "";
  const n = node as JsonNode;
  if (typeof n.text === "string") return n.text;
  return (n.content ?? []).map(nodeText).join("");
}

export interface SectionContext {
  /** Question nodeId → prompt text. */
  prompts: Map<string, string>;
  /** MCQ option id → "A. text". */
  optionLabels: Map<string, string>;
  /** Matching pool id → "A — text". */
  poolLabels: Map<string, string>;
  /** Lettered-figure feature name per letter (labeled_image groups). */
  labelNames: Map<string, string>;
}

const optionLetter = (i: number): string =>
  i < 26 ? String.fromCharCode(65 + i) : String(i + 1);

/**
 * Walks a section's content doc once and collects everything needed to render
 * its answer sheet: prompts per question nodeId (stem for MCQ, item text for
 * matching, statement for TFNG, surrounding paragraph for inline blanks) plus
 * option/pool label lookups so answers show as text instead of raw ids.
 */
export function buildSectionContext(
  doc: Record<string, unknown> | null | undefined,
): SectionContext {
  const ctx: SectionContext = {
    prompts: new Map(),
    optionLabels: new Map(),
    poolLabels: new Map(),
    labelNames: new Map(),
  };
  if (!doc) return ctx;

  const walk = (node: unknown) => {
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (!node || typeof node !== "object") return;
    const n = node as JsonNode;
    const attrs = (n.attrs ?? {}) as Record<string, unknown>;
    const id = typeof attrs.id === "string" ? attrs.id : null;

    if (n.type === "labeledImage" || n.type === "labeled_image") {
      // Lettered figure: letter → feature name, for the answer key column.
      const labels = Array.isArray(attrs.labels)
        ? (attrs.labels as Array<Record<string, unknown>>)
        : [];
      for (const l of labels) {
        if (typeof l.letter === "string" && typeof l.text === "string") {
          ctx.labelNames.set(l.letter.toUpperCase(), l.text);
        }
      }
      // Each answer point's prompt is the place to find. Older content has
      // none; say what the row is rather than printing a bare dash.
      const points = Array.isArray(attrs.points)
        ? (attrs.points as Array<Record<string, unknown>>)
        : [];
      for (const p of points) {
        if (typeof p.id !== "string") continue;
        const label = typeof p.label === "string" ? p.label.trim() : "";
        ctx.prompts.set(p.id, label || "Location on the map (letter)");
      }
    }

    if (n.type === "multipleChoice" || n.type === "multiple_choice") {
      if (id)
        ctx.prompts.set(
          id,
          (typeof attrs.stem === "string" ? attrs.stem : "").replace(
            /^\s*\d{1,2}\.\s+/,
            "",
          ),
        );
      const options = Array.isArray(attrs.options)
        ? (attrs.options as Array<Record<string, unknown>>)
        : [];
      options.forEach((o, i) => {
        if (typeof o.id === "string") {
          ctx.optionLabels.set(
            o.id,
            `${optionLetter(i)}. ${typeof o.text === "string" && o.text ? o.text : "—"}`,
          );
        }
      });
    } else if (n.type === "matching") {
      const pool = Array.isArray(attrs.pool)
        ? (attrs.pool as Array<Record<string, unknown>>)
        : [];
      const items = Array.isArray(attrs.items)
        ? (attrs.items as Array<Record<string, unknown>>)
        : [];
      // A list of headings is numbered i, ii, iii — as the candidate saw it.
      const headings = isHeadingsTask(
        items.map((it) => ({
          text: typeof it.text === "string" ? it.text : "",
        })),
      );
      pool.forEach((p, i) => {
        if (typeof p.id === "string") {
          ctx.poolLabels.set(
            p.id,
            `${headings ? romanNumeral(i + 1) : optionLetter(i)}${typeof p.text === "string" && p.text ? ` — ${p.text}` : ""}`,
          );
        }
      });
      items.forEach((it) => {
        if (typeof it.id === "string") {
          // The model sometimes bakes its own "26. " into item text; the №
          // column already carries the number.
          const text =
            typeof it.text === "string"
              ? it.text.replace(/^\s*\d{1,2}\.\s+/, "")
              : "";
          ctx.prompts.set(it.id, text);
        }
      });
    } else if (
      n.type === "trueFalseNotGiven" ||
      n.type === "true_false_not_given"
    ) {
      if (id)
        ctx.prompts.set(
          id,
          typeof attrs.statement === "string" ? attrs.statement : "",
        );
    }

    if (Array.isArray(n.content)) walk(n.content);
  };
  walk(doc);

  // Inline questions (blanks / short answers) take their surrounding block's
  // text as the prompt.
  const walkInline = (node: unknown, blockText: string) => {
    if (Array.isArray(node)) {
      node.forEach((n) => walkInline(n, blockText));
      return;
    }
    if (!node || typeof node !== "object") return;
    const n = node as JsonNode;
    const attrs = (n.attrs ?? {}) as Record<string, unknown>;
    const isBlock =
      n.type === "paragraph" || n.type === "heading" || n.type === "listItem";
    const text = isBlock ? nodeText(n) : blockText;
    const id = typeof attrs.id === "string" ? attrs.id : null;
    if (
      id &&
      !ctx.prompts.has(id) &&
      (n.type === "blank" ||
        n.type === "shortAnswer" ||
        n.type === "short_answer")
    ) {
      // "37. How much…" — the № column already carries the number.
      ctx.prompts.set(id, text.replace(/^\s*\d{1,2}[.)]\s+/, ""));
    }
    if (Array.isArray(n.content)) walkInline(n.content, text);
  };
  walkInline(doc, "");

  return ctx;
}

// ===== Response / key formatting =====

/**
 * A stored response can be junk (a whole correct-answer object dumped into
 * `value` by a buggy client). Rather than print `{'type': ...}` blobs, peel
 * the recognizable ids out of the string and render them like a real choice.
 */
function salvageIds(text: string, ctx: SectionContext): string | null {
  const optionIds = [
    ...text.matchAll(/(?:correct_)?option_ids['":\s\[\]]+'([a-z0-9-]+)'/gi),
  ].map((m) => m[1]);
  if (optionIds.length) {
    const labels = optionIds.map((id) => ctx.optionLabels.get(id) ?? id);
    return labels.join(", ");
  }
  const poolId = text.match(/(?:correct_)?pool_id['":\s]+'([a-z0-9-]+)'/i);
  if (poolId) return ctx.poolLabels.get(poolId[1]) ?? poolId[1];
  return null;
}

export function formatResponse(q: AnswerSheetQuestion, ctx: SectionContext): string {
  const r = q.response;
  if (!r || typeof r !== "object") return "—";
  if (Array.isArray(r.option_ids)) {
    const labels = (r.option_ids as unknown[]).map(
      (id) => ctx.optionLabels.get(String(id)) ?? String(id),
    );
    return labels.length ? labels.join(", ") : "—";
  }
  if (typeof r.pool_id === "string" && r.pool_id) {
    return ctx.poolLabels.get(r.pool_id) ?? r.pool_id;
  }
  if (typeof r.value === "string") {
    if (r.value === "") return "—";
    // Malformed client payloads (an object serialized into `value`) render
    // as the choice they encode, never as raw JSON.
    if (/['{]/.test(r.value)) {
      const salvaged = salvageIds(r.value, ctx);
      if (salvaged) return salvaged;
    }
    return r.value;
  }
  return "—";
}

export function formatCorrect(q: AnswerSheetQuestion, ctx: SectionContext): string {
  const c = (q.correctAnswer ?? {}) as Record<string, unknown>;
  const raw = (() => {
    if (Array.isArray(c.correct_option_ids)) {
      const labels = (c.correct_option_ids as unknown[]).map(
        (id) => ctx.optionLabels.get(String(id)) ?? String(id),
      );
      return labels.length ? labels.join(", ") : null;
    }
    if (typeof c.correct_pool_id === "string" && c.correct_pool_id) {
      return ctx.poolLabels.get(c.correct_pool_id) ?? c.correct_pool_id;
    }
    if (c.correct_answer != null) return String(c.correct_answer);
    if (Array.isArray(c.correct_answers) && c.correct_answers.length) {
      return (c.correct_answers as unknown[]).map(String).join(" / ");
    }
    return null;
  })();
  if (raw === null) return "—";
  // Lettered figures: "B" alone tells a grader nothing — name the feature.
  if (/^[A-Z]$/.test(raw.trim())) {
    const name = ctx.labelNames.get(raw.trim());
    if (name) return `${raw.trim()} — ${name}`;
  }
  return raw;
}

export const GROUP_LABEL: Record<string, string> = {
  blank: "Fill in the blanks",
  multiple_choice: "Multiple choice",
  matching: "Matching",
  true_false_not_given: "True / False / Not Given",
  short_answer: "Short answers",
  labeled_image: "Map / diagram labelling",
};
