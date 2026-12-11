/**
 * Display preferences for the practice workspace.
 *
 * CD-1 requires a candidate to be able to enlarge text and invert contrast
 * mid-exam, so these are first-class, persisted, and shared by the exam shell
 * and the practice shell. They live here rather than in a component file so
 * both can import them without a fast-refresh boundary.
 */

export type TextSize = "standard" | "large" | "xlarge";
export type Contrast = "standard" | "reverse" | "khaki";

/** Tailwind size utilities applied to the paper at each text-size setting. */
export const TEXT_SIZES: Record<TextSize, string> = {
  standard: "text-sm",
  large: "text-base",
  xlarge: "text-lg",
};

/** Root surface + text colour for each contrast setting. */
export const CONTRASTS: Record<Contrast, string> = {
  standard: "bg-white text-[#0b1630]",
  reverse: "bg-[#0b1630] text-white",
  khaki: "bg-[#2b2a24] text-[#f0e9d2]",
};

export const CHIME_STORAGE_KEY = "mockito-exam-chime-enabled";
export const TEXT_SIZE_STORAGE_KEY = "mockito-exam-text-size";
export const CONTRAST_STORAGE_KEY = "mockito-exam-contrast";

/**
 * localStorage key prefix for a signed listening-recording URL, suffixed with
 * the stage key. Shared by the exam and practice shells so a candidate who
 * moves between them finds the same recording.
 */
export const LISTEN_AUDIO_STORAGE_KEY = "mockito-listening-audio";

export function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStored(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage disabled — the preference simply does not persist */
  }
}

export function readTextSize(): TextSize {
  const raw = readStored(TEXT_SIZE_STORAGE_KEY);
  return raw === "large" || raw === "xlarge" ? raw : "standard";
}

export function readContrast(): Contrast {
  const raw = readStored(CONTRAST_STORAGE_KEY);
  return raw === "reverse" || raw === "khaki" ? raw : "standard";
}

export function readChimePref(): boolean {
  return readStored(CHIME_STORAGE_KEY) === "1";
}

/**
 * localStorage key for the writing draft safety net.
 *
 * Shared by the exam shell and the practice shell so a candidate who moves
 * between the two surfaces finds the same draft rather than silently losing
 * an essay to a surface change.
 */
export function writingDraftKey(
  registrationId: string,
  sectionId: string,
): string {
  return `mockito-writing-draft:${registrationId}:${sectionId}`;
}
