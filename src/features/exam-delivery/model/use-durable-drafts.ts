import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { isApiError } from "@/shared/api";
import { examApi } from "../api/exam.api";
import { writingDraftKey } from "./display-preferences";
import type { WritingDraft } from "./types";

/**
 * Durable Writing autosave: the essay counterpart of `useDurableAnswers`.
 *
 * Every change is copied to localStorage at once and sent to the server 0.9s
 * after the last keystroke. A save that fails because of the connection is
 * retried until it lands, without waiting for another keystroke.
 *
 * The copy carries the server revision it was based on and whether the server
 * has it yet. That is what lets a reload after an outage tell "the server is
 * behind this computer" from "this computer is behind the server": the server
 * text used to win every time, and the newer local text was overwritten.
 */

export type DraftSaveState = "idle" | "saving" | "saved" | "failed";

interface Meta {
  revision: number;
  /** When the candidate last changed the text, by this computer's clock. */
  at: number;
  unsaved: boolean;
}

interface Entry extends Meta {
  essay: string;
  failed: boolean;
  attempts: number;
  timer: number | null;
  inflight: Promise<WritingDraft> | null;
  /** Submitted: nothing more may be saved for this task. */
  done: boolean;
}

const DEBOUNCE_MS = 900;
const RETRY_BASE_MS = 1_000;
const RETRY_MAX_MS = 15_000;

const metaKey = (registrationId: string, sectionId: string) =>
  `${writingDraftKey(registrationId, sectionId)}:meta`;

function readLocal(registrationId: string, sectionId: string) {
  try {
    const essay = window.localStorage.getItem(
      writingDraftKey(registrationId, sectionId),
    );
    const raw = window.localStorage.getItem(metaKey(registrationId, sectionId));
    return { essay, meta: raw ? (JSON.parse(raw) as Meta) : null };
  } catch {
    return { essay: null, meta: null };
  }
}

/** A decision the server has made (section closed, not yours) stays made. */
function isRetryable(err: unknown): boolean {
  if (!isApiError(err) || err.isNetworkError) return true;
  return [408, 409, 429].includes(err.httpStatus) || err.httpStatus >= 500;
}

export function useDurableDrafts({
  registrationId,
  save,
}: {
  registrationId: string;
  save: (
    sectionId: string,
    essay: string,
    revision: number,
  ) => Promise<WritingDraft>;
}) {
  const [state, setState] = useState<DraftSaveState>("idle");
  const entries = useRef(new Map<string, Entry>());
  const mounted = useRef(true);
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });

  const refreshState = useCallback(() => {
    if (!mounted.current) return;
    const open = [...entries.current.values()].filter((e) => !e.done);
    setState(
      open.some((e) => e.unsaved && e.failed)
        ? "failed"
        : open.some((e) => e.unsaved)
          ? "saving"
          : open.some((e) => e.revision > 0)
            ? "saved"
            : "idle",
    );
  }, []);

  const persist = useCallback(
    (sectionId: string, { essay, revision, at, unsaved }: Entry) => {
      try {
        window.localStorage.setItem(
          writingDraftKey(registrationId, sectionId),
          essay,
        );
        window.localStorage.setItem(
          metaKey(registrationId, sectionId),
          JSON.stringify({ revision, at, unsaved } satisfies Meta),
        );
      } catch {
        /* storage full or disabled: the server copy is still being saved */
      }
    },
    [registrationId],
  );

  const forget = useCallback(
    (sectionId: string) => {
      try {
        window.localStorage.removeItem(
          writingDraftKey(registrationId, sectionId),
        );
        window.localStorage.removeItem(metaKey(registrationId, sectionId));
      } catch {
        /* storage disabled */
      }
    },
    [registrationId],
  );

  /** One save at a time per task, so revisions never race each other. */
  const send = useCallback(
    (sectionId: string, entry: Entry): Promise<WritingDraft> => {
      if (entry.inflight) return entry.inflight;
      const essay = entry.essay;
      const run = async () => {
        try {
          let draft: WritingDraft;
          try {
            draft = await saveRef.current(sectionId, essay, entry.revision);
          } catch (err) {
            // Our revision is behind: an earlier save landed but its reply was
            // lost, or the task was open elsewhere. The text being typed here
            // is the current one, so catch up and save it.
            if (!isApiError(err) || err.httpStatus !== 409) throw err;
            const latest = await examApi.getWritingDraft(
              registrationId,
              sectionId,
            );
            entry.revision = latest?.revision ?? 0;
            draft =
              latest?.essayText === essay
                ? latest
                : await saveRef.current(sectionId, essay, entry.revision);
          }
          entry.revision = draft.revision;
          entry.failed = false;
          entry.attempts = 0;
          if (entry.essay === essay) entry.unsaved = false;
          if (!entry.done && entries.current.get(sectionId) === entry) {
            persist(sectionId, entry);
          }
          return draft;
        } catch (err) {
          entry.failed = true;
          throw err;
        } finally {
          entry.inflight = null;
          refreshState();
        }
      };
      entry.inflight = run();
      return entry.inflight;
    },
    [persist, refreshState, registrationId],
  );

  const schedule = useCallback(
    (sectionId: string, entry: Entry, delay: number) => {
      const later = (ms: number) => {
        if (entry.timer !== null) window.clearTimeout(entry.timer);
        entry.timer = window.setTimeout(() => {
          entry.timer = null;
          if (entry.done || !entry.unsaved || !mounted.current) return;
          send(sectionId, entry).then(
            () => {
              // Typed on while that save was travelling.
              if (entry.unsaved && entry.timer === null) later(DEBOUNCE_MS);
            },
            (err: unknown) => {
              if (!isRetryable(err) || entry.timer !== null) return;
              later(Math.min(RETRY_BASE_MS * 2 ** entry.attempts, RETRY_MAX_MS));
              entry.attempts += 1;
            },
          );
        }, ms);
      };
      later(delay);
    },
    [send],
  );

  /**
   * Choose the text to show for each task when a stage opens, and queue
   * anything the server does not have yet. Returns essays by section id;
   * tasks with no text are left out.
   */
  const hydrate = useCallback(
    (sectionIds: string[], drafts: Record<string, WritingDraft>) => {
      for (const old of entries.current.values()) {
        if (old.timer !== null) window.clearTimeout(old.timer);
      }
      entries.current = new Map();
      const essays: Record<string, string> = {};

      for (const sectionId of sectionIds) {
        const draft = drafts[sectionId] as WritingDraft | undefined;
        const { essay, meta } = readLocal(registrationId, sectionId);
        const serverRevision = draft?.revision ?? 0;

        const localIsNewer =
          essay !== null &&
          (meta
            ? // The server has confirmed more than this snapshot shows.
              meta.revision > serverRevision ||
              // Unsent text, unless another computer has saved since.
              (meta.unsaved &&
                (meta.revision === serverRevision ||
                  !draft ||
                  meta.at > new Date(draft.updatedAt).getTime()))
            : !draft && essay !== "");

        const text = localIsNewer ? essay : draft?.essayText;
        if (text === undefined || text === null) continue;

        const entry: Entry = {
          essay: text,
          revision: Math.max(
            serverRevision,
            localIsNewer ? (meta?.revision ?? 0) : 0,
          ),
          at: localIsNewer ? (meta?.at ?? Date.now()) : Date.now(),
          unsaved: localIsNewer && (meta?.unsaved ?? true),
          failed: false,
          attempts: 0,
          timer: null,
          inflight: null,
          done: false,
        };
        entries.current.set(sectionId, entry);
        essays[sectionId] = text;
        persist(sectionId, entry);
        if (entry.unsaved) schedule(sectionId, entry, 0);
      }
      refreshState();
      return essays;
    },
    [persist, refreshState, registrationId, schedule],
  );

  const entryFor = useCallback((sectionId: string): Entry => {
    let entry = entries.current.get(sectionId);
    if (!entry) {
      entry = {
        essay: "",
        revision: 0,
        at: Date.now(),
        unsaved: false,
        failed: false,
        attempts: 0,
        timer: null,
        inflight: null,
        done: false,
      };
      entries.current.set(sectionId, entry);
    }
    return entry;
  }, []);

  /** The candidate changed a task's text. */
  const change = useCallback(
    (sectionId: string, essay: string) => {
      const entry = entryFor(sectionId);
      if (entry.done) return;
      entry.essay = essay;
      entry.at = Date.now();
      entry.unsaved = true;
      persist(sectionId, entry);
      refreshState();
      schedule(sectionId, entry, DEBOUNCE_MS);
    },
    [entryFor, persist, refreshState, schedule],
  );

  /** Save a task's final text, then submit it. Safe to call again. */
  const submitTask = useCallback(
    async (
      sectionId: string,
      essay: string,
      submit: (essay: string, revision: number) => Promise<unknown>,
    ) => {
      const entry = entryFor(sectionId);
      if (entry.done) return;
      if (entry.timer !== null) window.clearTimeout(entry.timer);
      entry.timer = null;
      await entry.inflight?.catch(() => undefined);
      entry.essay = essay;
      entry.unsaved = true;
      try {
        const draft = await send(sectionId, entry);
        await submit(draft.essayText, draft.revision);
      } catch (err) {
        // A submit whose reply was lost leaves the task closed to saves. The
        // submit call itself is idempotent, so ask it before giving up.
        if (!isApiError(err) || ![403, 409].includes(err.httpStatus)) {
          schedule(sectionId, entry, RETRY_BASE_MS);
          throw err;
        }
        await submit(essay, entry.revision).catch(() => {
          throw err;
        });
      }
      entry.done = true;
      entry.unsaved = false;
      forget(sectionId);
    },
    [entryFor, forget, schedule, send],
  );

  useEffect(() => {
    const onOnline = () => {
      for (const [sectionId, entry] of entries.current) {
        if (!entry.unsaved || entry.done) continue;
        entry.attempts = 0;
        schedule(sectionId, entry, 0);
      }
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [schedule]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      for (const [sectionId, entry] of entries.current) {
        if (entry.timer !== null) window.clearTimeout(entry.timer);
        entry.timer = null;
        // Leaving inside the pause after a keystroke: send it now.
        if (entry.unsaved && !entry.done) {
          send(sectionId, entry).catch(() => undefined);
        }
      }
    };
  }, [send]);

  return useMemo(
    () => ({ state, hydrate, change, submitTask }),
    [state, hydrate, change, submitTask],
  );
}
