import type { ToastVariant } from "./types";

export const tailwindPresets: Record<ToastVariant, string> = {
  info: "border-blue-500 bg-blue-50 text-blue-900 dark:bg-blue-950 dark:text-blue-100",
  success: "border-green-500 bg-green-50 text-green-900 dark:bg-green-950 dark:text-green-100",
  warning:
    "border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100",
  error: "border-red-500 bg-red-50 text-red-900 dark:bg-red-950 dark:text-red-100",
};

export const baseToastClass =
  "pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border-l-4 p-3 shadow-md transition-all";

export const containerClassByPosition = {
  "top-right": "fixed top-4 right-4 flex flex-col gap-2 z-50 pointer-events-none",
  "top-left": "fixed top-4 left-4 flex flex-col gap-2 z-50 pointer-events-none",
  "bottom-right": "fixed bottom-4 right-4 flex flex-col gap-2 z-50 pointer-events-none",
  "bottom-left": "fixed bottom-4 left-4 flex flex-col gap-2 z-50 pointer-events-none",
  "top-center":
    "fixed top-4 left-1/2 -translate-x-1/2 flex flex-col gap-2 z-50 pointer-events-none",
  "bottom-center":
    "fixed bottom-4 left-1/2 -translate-x-1/2 flex flex-col gap-2 z-50 pointer-events-none",
} as const;

export type ToastPosition = keyof typeof containerClassByPosition;
