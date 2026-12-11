import type { ReactNode } from "react";

/** 24-grid stroke icons (1.7px). Decorative: callers pass aria-hidden via Icon. */
const paths = {
  file: <><path d="M14 3H7.5A2.5 2.5 0 0 0 5 5.5v13A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V8l-5-5Z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></>,
  book: <><path d="M3.5 5.5A2 2 0 0 1 5.5 4H11v15H5.5a2 2 0 0 0-2 2V5.5Z" /><path d="M20.5 5.5A2 2 0 0 0 18.5 4H13v15h5.5a2 2 0 0 1 2 2V5.5Z" /></>,
  home: <><path d="M4 11 12 4l8 7v8.5a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1V11Z" /></>,
  inbox: <><path d="M4 13.5 6.5 5h11L20 13.5V18a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18v-4.5ZM4 13.5h4.5a1.5 1.5 0 0 0 1.5 1.5h4a1.5 1.5 0 0 0 1.5-1.5H20" /></>,
  award: <><circle cx="12" cy="9" r="5.5" /><path d="m8.5 14 -1.5 7 5-2.8 5 2.8-1.5-7" /></>,
  signout: <><path d="M9.5 20.5h-4a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2h4M16 16.5l4.5-4.5L16 7.5M20.5 12h-11" /></>,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof paths;

export function Icon({
  name,
  className = "size-[18px]",
  strokeWidth = 1.7,
}: {
  name: IconName;
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={`shrink-0 ${className}`}
    >
      {paths[name]}
    </svg>
  );
}
