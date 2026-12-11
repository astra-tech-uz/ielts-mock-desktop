import { useEffect, useRef } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import { candidateExtensions } from "@/features/exam-paper";
import {
  questionAnswerLabel,
  questionLabel,
} from "@/features/exam-paper/question-labels";
import {
  normalizeContentTypes,
  stripStaffOnlyNodes,
} from "../model/normalize-content-types";
import { dropEchoedParagraphs } from "../model/drop-echoed-paragraphs";
import { adaptScreenWording } from "../model/screen-wording";
import type { StagePart } from "../model/types";
import type { JSONContent } from "@tiptap/core";
import { CHOICE_SYNC_EVENT } from "@/shared/ui";

interface CandidateRendererProps {
  section: StagePart;
  /**
   * Render only this slice of the document instead of the whole section.
   *
   * Used by the practice workspace, which shows a part's reading passage and
   * its tasks in two panes. Answer wiring is unaffected: the question map and
   * the answer lookup still come from the full `section`, so autosave, the
   * answer key and the palette behave exactly as they do in the single-pane
   * renderer.
   */
  content?: Record<string, unknown> | null;
  /**
   * CD-1 a11y: the candidate's chosen text size. Applies Tailwind size
   * utilities to all rendered text nodes, so paragraphs scale with the
   * candidate's accessibility preference (not just the top bar).
   */
  textSize?: "standard" | "large" | "xlarge";
  /**
   * `prose` is for continuous reading text (the passage pane); `tasks` is for
   * answer controls, which need the dense spacing of a form.
   *
   * The distinction has to be a prop rather than a CSS class applied by the
   * caller: the passage block is unwrapped by `splitContent` before it ever
   * reaches TipTap, so the prose arrives as bare paragraphs and no node view
   * renders the `passage-prose` wrapper.
   */
  variant?: "tasks" | "prose";
  /** Current answer map keyed by question UUID; restores server-saved values. */
  answers?: Record<string, Record<string, unknown>>;
  /** Called with (nodeId, questionId, response) on every input change. */
  onAnswer: (
    nodeId: string,
    questionId: string,
    response: Record<string, unknown>,
  ) => void;
  /** Called after any input changes (used to mark questions visited). */
  onAnswered?: () => void;
}

const SIZE_CLASSES: Record<
  NonNullable<CandidateRendererProps["textSize"]>,
  string
> = {
  standard:
    "[&_p]:text-sm [&_li]:text-sm [&_h2]:text-lg [&_span]:text-sm [&_input]:text-sm",
  large:
    "[&_p]:text-base [&_li]:text-base [&_h2]:text-xl [&_span]:text-base [&_input]:text-base",
  xlarge:
    "[&_p]:text-lg [&_li]:text-lg [&_h2]:text-2xl [&_span]:text-lg [&_input]:text-lg",
};

/**
 * Prose runs one step larger than the task side at every setting. Reading a
 * passage is sustained effort; filling a blank is not, and the two should not
 * compete at the same optical size in a split view.
 */
const PROSE_SIZE_CLASSES: Record<
  NonNullable<CandidateRendererProps["textSize"]>,
  string
> = {
  standard:
    "[&_p]:text-base [&_li]:text-base [&_h2]:text-xl [&_h3]:text-lg [&_span]:text-base [&_input]:text-base",
  large:
    "[&_p]:text-lg [&_li]:text-lg [&_h2]:text-2xl [&_h3]:text-xl [&_span]:text-lg [&_input]:text-lg",
  xlarge:
    "[&_p]:text-xl [&_li]:text-xl [&_h2]:text-3xl [&_h3]:text-2xl [&_span]:text-xl [&_input]:text-xl",
};

/**
 * Write one saved response into an answerable container's controls.
 *
 * Returns false when the container has no control to write to yet, so the
 * caller can try again once the node view has rendered its inputs. Never
 * rewrites a focused text control or one that already shows the value.
 */
function applyResponse(
  container: HTMLElement,
  response: Record<string, unknown>,
): boolean {
  const stringValue =
    typeof response.value === "string"
      ? response.value
      : typeof response.pool_id === "string"
        ? response.pool_id
        : null;
  if (stringValue !== null) {
    const control = container.matches("input, textarea, select")
      ? (container as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement)
      : container.querySelector<
          HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
        >("input, textarea, select");
    if (!control) return false;
    if (control.type === "radio") {
      // TFNG saves `{ value }` but renders radios: check the matching one.
      const radios = container.querySelectorAll<HTMLInputElement>(
        'input[type="radio"]',
      );
      radios.forEach((radio) => {
        radio.checked = radio.value === stringValue;
      });
      return radios.length > 0;
    }
    if (control.value !== stringValue && control !== document.activeElement) {
      control.value = stringValue;
      // A drawn picker over a hidden select (ChoiceSelect) redraws on this.
      if (control instanceof HTMLSelectElement) {
        control.dispatchEvent(new Event(CHOICE_SYNC_EVENT));
      }
    }
    return true;
  }
  if (Array.isArray(response.option_ids)) {
    const selected = response.option_ids.filter(
      (value): value is string => typeof value === "string",
    );
    const inputs = container.querySelectorAll<HTMLInputElement>("input");
    inputs.forEach((input) => {
      input.checked = selected.includes(input.value);
    });
    return inputs.length > 0;
  }
  return true;
}

/**
 * True when the visible text that introduces a question already starts with
 * its number ("6. What is…", "(6)", "37 How…"). For a card the card's own text
 * is checked; for an inline gap, the line (paragraph) the gap sits on.
 */
function printsOwnNumber(
  container: HTMLElement,
  markerHost: HTMLElement,
  number: number,
): boolean {
  const scope =
    markerHost === container && !container.matches("[data-gap-wrap]")
      ? container
      : (markerHost.closest("p, li") ?? markerHost);
  const text = (scope.textContent ?? "").trimStart();
  return new RegExp(String.raw`^\(?${number}\)?(?:[.:)]|\s)`).test(text);
}

/**
 * Renders redacted content_json in a non-editable TipTap instance and wires
 * candidate answer inputs to a save callback. Pure: it does NOT call the API
 * itself - the delivery shell owns the answer map and autosave.
 *
 * Answerable nodes carry data-question-id (node id); the shell resolves the
 * real question UUID via part.questions[nodeId].
 */
export function CandidateRenderer(props: CandidateRendererProps) {
  return <SectionRenderer key={props.section.sectionId} {...props} />;
}

/**
 * One isolated TipTap document and React node-view tree per test part.
 * Remounting on section identity prevents uncontrolled input state from a
 * previous part leaking into a same-shaped part and avoids calling TipTap's
 * flush-sensitive setContent command from a React lifecycle.
 */
function SectionRenderer({
  section,
  content,
  textSize = "standard",
  variant = "tasks",
  answers = {},
  onAnswer,
  onAnswered,
}: CandidateRendererProps) {
  const editor = useEditor({
    extensions: candidateExtensions,
    editable: false,
    // Defense in depth on top of the backend RedactionService: staff-only
    // nodes must be stripped before parsing — TipTap v3 replaces the WHOLE
    // document with an empty one when the parse hits an unknown node type.
    content: dropEchoedParagraphs(
      adaptScreenWording(
        normalizeContentTypes(
          stripStaffOnlyNodes(content ?? section.contentJson),
        ),
      ),
    ) as JSONContent,
  });

  /**
   * Restore server-saved and current local answers without resetting the doc.
   *
   * The answerable controls are React node views, which TipTap mounts a few
   * frames AFTER the editor exists. A pass that runs only when `answers` or the
   * editor change therefore finds no controls on a fresh page load and never
   * runs again: the palette shows a question as answered while its input is
   * empty. So the restore runs twice over:
   *
   * - whenever the answer map changes, over every control on the page; and
   * - from a MutationObserver, over controls that have just been mounted.
   *
   * The observer pass seeds each control once (tracked in `seeded`) and never
   * touches it again, so a node view that re-renders while the candidate is
   * typing is not rewound to the last saved value. The answer-map pass skips
   * the focused control for the same reason, and only writes when the value
   * actually differs, so an input echoing its own keystrokes is left alone.
   */
  const answersRef = useRef(answers);
  const restoreRef = useRef<(onlyUnseeded: boolean) => void>(() => {});

  useEffect(() => {
    if (!editor) return;
    const root = editor.view.dom;
    const seeded = new WeakSet<Element>();

    const restore = (onlyUnseeded: boolean) => {
      const current = answersRef.current;
      for (const [nodeId, ref] of Object.entries(section.questions)) {
        const response = current[ref.id] ?? current[nodeId];
        if (!response) continue;
        // A multi-select card owns `nodeId#optionId` slot keys, but the DOM
        // only carries the card's own node id.
        const domId = nodeId.includes("#")
          ? nodeId.slice(0, nodeId.indexOf("#"))
          : nodeId;
        root
          .querySelectorAll<HTMLElement>(
            `[data-question-id="${CSS.escape(domId)}"]`,
          )
          .forEach((container) => {
            if (onlyUnseeded && seeded.has(container)) return;
            if (applyResponse(container, response)) seeded.add(container);
          });
      }
    };

    restoreRef.current = restore;
    restore(false);
    const observer = new MutationObserver(() => restore(true));
    observer.observe(root, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      restoreRef.current = () => {};
    };
  }, [editor, section.questions]);

  useEffect(() => {
    answersRef.current = answers;
    restoreRef.current(false);
  }, [answers]);

  /**
   * Give every answerable control a question-specific accessible name.
   *
   * The answerable node views are shared between staff authoring and candidate
   * delivery, and authoring has no question numbers. Rather than teaching each
   * node view about numbering, the delivery shell — which owns the
   * nodeId → number map — annotates the rendered DOM once. That keeps the
   * naming in exactly one place and means a new question type is covered the
   * moment it carries data-question-id.
   *
   * Without this, a 40-question section presents 40 controls all named
   * "answer", which is effectively unusable with a screen reader.
   */
  useEffect(() => {
    if (!editor) return;
    const root = editor.view.dom;

    // Map every question number that belongs to each answerable node.
    const numbersByNodeId = new Map<string, number[]>();
    for (const [nodeId, ref] of Object.entries(section.questions)) {
      // A multi-select card owns several numbers sharing one nodeId (or the
      // `nodeId#optionId` slot keys), so collect all of them.
      const baseId = nodeId.includes("#")
        ? nodeId.slice(0, nodeId.indexOf("#"))
        : nodeId;
      const existing = numbersByNodeId.get(baseId) ?? [];
      existing.push(ref.number);
      numbersByNodeId.set(baseId, existing);
    }

    const annotate = () => {
      root
        .querySelectorAll<HTMLElement>("[data-question-id]")
        .forEach((container) => {
          const nodeId = container.dataset.questionId;
          if (!nodeId) return;
          const baseId = nodeId.includes("#")
            ? nodeId.slice(0, nodeId.indexOf("#"))
            : nodeId;
          const numbers =
            numbersByNodeId.get(baseId) ?? numbersByNodeId.get(nodeId);
          if (!numbers?.length) return;

          const accessibleName = questionAnswerLabel(
            numbers.sort((a, b) => a - b),
          );

          // Scroll target for the question map. The map knows a question by
          // its candidate-facing NUMBER, but the DOM only carries the authoring
          // node id, so without this attribute a jump to "question 27" has
          // nothing to scroll to. Written on every answerable container, and
          // overwritten when a multi-select card owns several numbers.
          container.dataset.questionNumber = String(numbers[0]);

          // Print the question number next to a single inline gap. On a
          // form-filling paper this is not decoration: without it the
          // candidate has nine visible inputs and exactly one number, so
          // "Question 7" in the instruction text points at nothing and the
          // instruction is unfollowable. The shell owns the numbering (it is
          // the same map the palette and the autosave use), so the number is
          // derived here rather than trusted from the content — authored "(1)"
          // text is the thing that drifted, since only the first gap of a form
          // ever carried one.
          //
          // An ATTRIBUTE plus a CSS `::before`, never an inserted element. The
          // first version of this appended a real `<span>` into the document,
          // and that hangs the whole exam: ProseMirror owns its DOM, so it
          // removes the foreign node, the MutationObserver below sees the
          // removal and re-inserts it, and the tab spins at 100% forever.
          // Writing an attribute cannot trigger the observer (it watches
          // `childList` only) and ProseMirror ignores attributes on the
          // container, so there is nothing to fight over. The rule lives in
          // `index.css`.
          //
          // The attribute goes on the CONTAINER, not on the control, and it is
          // drawn as a `::before` rather than a `::after`. For a bare
          // `<input data-question-id>` the container IS the input, and an
          // `<input>` is a replaced element: it has no children and no pseudo
          // elements, so `::after` silently renders nothing. The attribute was
          // set, the CSS rule existed, and every gap still showed no number.
          // The wrapper (`NodeViewWrapper` around the input) is what can carry
          // a pseudo-element.
          //
          // Skipped when the node owns several questions — a multi-select card
          // must not read "21 22 23".
          // The element that can actually render a pseudo-element. For a
          // gap-fill the annotated container IS the `<input>`, and an input is
          // a replaced element — no children, no `::before`, no `::after` — so
          // the attribute is hoisted to the `data-gap-wrap` span the node view
          // renders around it. Card-style questions (TFNG, MCQ) are already
          // `div`s, so they mark themselves.
          const markerHost =
            container.tagName === "INPUT" ||
            container.tagName === "SELECT" ||
            container.tagName === "TEXTAREA"
              ? ((container.closest("[data-gap-wrap]") as HTMLElement | null) ??
                container)
              : container;

          // ...and skipped when the question already prints its own number:
          // MCQ, TRUE/FALSE/NOT GIVEN and map rows draw "6." themselves, and a
          // short-answer line opens with "37. ". A second "(6)" above it read
          // as two different questions.
          if (
            numbers.length === 1 &&
            !printsOwnNumber(container, markerHost, numbers[0])
          ) {
            markerHost.dataset.questionMarker = `(${numbers[0]})`;
          } else {
            delete markerHost.dataset.questionMarker;
          }

          // A choice group (radio/checkbox card) needs the question named on the
          // group itself; assistive tech reads the group name before each option,
          // so a bare "TRUE" is never announced without its question.
          if (
            container.getAttribute("role") === "group" &&
            !container.getAttribute("aria-label")
          ) {
            container.setAttribute("aria-label", questionLabel(numbers[0]));
          }

          const controls = container.matches("input, select, textarea")
            ? [container]
            : [
                ...container.querySelectorAll<HTMLElement>(
                  "input, select, textarea",
                ),
              ];

          for (const control of controls) {
            if (control.getAttribute("aria-label")) continue;
            // Radio/checkbox options inside one card are distinguished by their
            // visible option text, which assistive tech already reads; only the
            // single-response controls need naming here.
            if ((control as HTMLInputElement).type === "radio") continue;
            if ((control as HTMLInputElement).type === "checkbox") continue;
            control.setAttribute("aria-label", accessibleName);
          }
        });
    };

    annotate();

    // TipTap mounts React node views asynchronously after the editor is
    // created, so a single pass at mount time finds an empty document. A
    // MutationObserver catches the controls whenever they actually appear,
    // which also covers node views remounted by later editing.
    const observer = new MutationObserver(annotate);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [editor, section.questions]);

  const resolve = (
    el: HTMLElement,
  ): { nodeId: string; questionId: string } | null => {
    const nodeId =
      el.closest<HTMLElement>("[data-question-id]")?.dataset.questionId ??
      el.dataset.questionId;
    if (!nodeId) return null;
    const ref = section.questions[nodeId];
    return { nodeId, questionId: ref?.id ?? nodeId };
  };

  const handleChange = (target: HTMLElement) => {
    const el = target as
      | HTMLInputElement
      | HTMLSelectElement
      | HTMLTextAreaElement;
    const ids = resolve(el);
    if (!ids) return;

    if (el.type === "radio") {
      const answerType = el.getAttribute("data-answer-type");
      const response =
        answerType === "true_false_not_given"
          ? { value: el.value }
          : { option_ids: [el.value] };
      onAnswer(ids.nodeId, ids.questionId, response);
    } else if (el.type === "checkbox") {
      const container = el.closest("[data-question-id]") ?? el;
      const idsChecked = [
        ...container.querySelectorAll<HTMLInputElement>(
          'input[type="checkbox"]:checked',
        ),
      ].map((c) => c.value);
      // A multi-select MCQ card maps to several question slots
      // (keys `nodeId#optionId` in part.questions). Save the card
      // response once against every slot so each numbered question
      // (e.g. 21, 22, 23) is persisted, autosaved, and shown answered
      // in the palette. The backend grades the card as a whole.
      const slotKeys = Object.entries(section.questions)
        .filter(
          ([key]) => key === ids.nodeId || key.startsWith(`${ids.nodeId}#`),
        )
        .map(([, ref]) => ref);
      if (slotKeys.length > 1) {
        for (const ref of slotKeys) {
          onAnswer(ids.nodeId, ref.id, { option_ids: idsChecked });
        }
      } else {
        onAnswer(ids.nodeId, ids.questionId, { option_ids: idsChecked });
      }
    } else if (el instanceof HTMLSelectElement) {
      onAnswer(ids.nodeId, ids.questionId, { pool_id: el.value });
    } else {
      onAnswer(ids.nodeId, ids.questionId, { value: el.value });
    }
    onAnswered?.();
  };

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const handleInput = (event: Event) => {
      const target = event.target as HTMLInputElement;
      if (target.type === "text" || target.tagName === "TEXTAREA") {
        handleChange(target);
      }
    };
    const handleChoice = (event: Event) => {
      const target = event.target as HTMLInputElement | HTMLSelectElement;
      if (
        target.tagName === "SELECT" ||
        target.type === "radio" ||
        target.type === "checkbox"
      ) {
        handleChange(target);
      }
    };
    // Clicking an option's text must select it. The label wraps its input, so
    // the browser would normally forward the click — but ProseMirror keeps a
    // range selection over a whole question node even in a read-only editor,
    // and Chrome skips label activation while a range selection covers the
    // label. Only a click on the 13px circle itself registered; clicks on the
    // option text silently did nothing. Activate the control ourselves instead.
    const handleOptionClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (target instanceof HTMLInputElement) return;
      const control = target.closest("label")?.control;
      if (
        !(control instanceof HTMLInputElement) ||
        (control.type !== "radio" && control.type !== "checkbox") ||
        control.matches(":disabled") ||
        !root.contains(control)
      ) {
        return;
      }
      event.preventDefault();
      if (control.type === "radio") {
        if (control.checked) return;
        control.checked = true;
      } else {
        control.checked = !control.checked;
      }
      // A pointer click (detail > 0) must not inherit the focus ring that
      // Chrome hands to programmatic focus after a typed-in field.
      control.focus({ preventScroll: true, focusVisible: event.detail === 0 });
      control.dispatchEvent(new Event("change", { bubbles: true }));
    };
    root.addEventListener("input", handleInput);
    root.addEventListener("change", handleChoice);
    root.addEventListener("click", handleOptionClick);
    return () => {
      root.removeEventListener("input", handleInput);
      root.removeEventListener("change", handleChoice);
      root.removeEventListener("click", handleOptionClick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section.sectionId]);

  // Prose and tasks need different rhythm. Prose is read continuously, so it
  // gets real leading (1.7 — the base layer sets a loose 1.625 for `p`, which
  // is tuned for short UI copy, not for a column of sustained reading) and
  // paragraph spacing in `em` so it scales with the text-size preference.
  // Tasks are a form: dense, and the gap between items does the grouping.
  //
  // The prose measure is capped in `rem`, not `ch`. `ch` is the advance width of
  // the "0" glyph, which overstates how much English fits: at 16px in Plus
  // Jakarta Sans, `68ch` resolves to 796px, but real prose averages ~0.47em per
  // character, so that column held 105 characters — far past the ~80 that is
  // comfortable for sustained reading. `38rem` measures ~80 with
  // canvas `measureText` on a real sentence.
  //
  // The cap is applied to `p` and `li`, NOT to the whole block, and the table
  // is `w-fit` rather than `w-full`. Both are deliberate, and both were wrong
  // the other way round first.
  //
  // Capping the container capped the table with it — a 1120px card held a 608px
  // table, wasting half the width the card was widened to provide.
  //
  // Making the table `w-full` then over-corrected: `South Korea` is the widest
  // cell and needs ~330px, but `w-full` stretched every column to fill a card
  // of any size, so five columns of 12px numbers were spread across 1054px of
  // white. A data table is sized by its widest cell, not by its container.
  // `w-fit` lets it sit at ~332px and lets the card be as wide as the ESSAY
  // wants, which is the thing that actually has a measure to respect.
  const proseMeasure = "[&_p]:max-w-[38rem] [&_li]:max-w-[38rem]";

  // Shared by both variants. Kept in one place so the table cannot drift back
  // to `w-full` in one branch and not the other.
  //
  // The `p` overrides inside `th`/`td` are not decoration. TipTap wraps every
  // cell's text in a `p`, so the prose rule `[&_p]:leading-[1.7]` was landing
  // on 30 table paragraphs and adding ~8px to every row: the 5-row task table
  // measured 266px, a third of which was line-height inside cells holding a
  // two-digit number. `[&_p]:my-0` and `leading-[1.4]` reset it, and
  // `max-w-none` stops the 38rem prose measure being inherited by a cell.
  const tableStyles =
    "[&_table]:w-fit [&_table]:border-collapse [&_table]:my-4 [&_th]:border [&_th]:border-navy [&_th]:bg-canvas [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-bold [&_td]:border [&_td]:border-navy [&_td]:px-3 [&_td]:py-2 [&_td]:align-top [&_th_p]:my-0 [&_th_p]:max-w-none [&_th_p]:leading-[1.4] [&_td_p]:my-0 [&_td_p]:max-w-none [&_td_p]:leading-[1.4]";

  const baseClass =
    variant === "prose"
      ? `${proseMeasure} ${tableStyles} [&_p]:my-0 [&_p]:leading-[1.7] [&_p+p]:mt-[1.15em] [&_li]:leading-[1.7] [&_h2]:mt-6 [&_h2]:mb-2 [&_h2]:font-semibold [&_h2]:leading-tight [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol[type='a']]:list-[lower-alpha] [&_ol[type='A']]:list-[upper-alpha] [&_ol[type='i']]:list-[lower-roman] [&_ol[type='I']]:list-[upper-roman]`
      : `max-w-none ${tableStyles} [&_p]:my-1.5 [&_h2]:mt-4 [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol[type='a']]:list-[lower-alpha] [&_ol[type='A']]:list-[upper-alpha] [&_ol[type='i']]:list-[lower-roman] [&_ol[type='I']]:list-[upper-roman]`;

  return (
    <div ref={containerRef}>
      <EditorContent
        editor={editor}
        className={`${baseClass} ${variant === "prose" ? PROSE_SIZE_CLASSES[textSize] : SIZE_CLASSES[textSize]}`}
      />
    </div>
  );
}
