export type ToastVariant = "info" | "success" | "warning" | "error";

export interface Toast {
  id: string;
  title?: string;
  message: string;
  variant: ToastVariant;
  priority: number;
  ttlMs: number;
  createdAt: number;
  dedupKey?: string;
  data?: Record<string, unknown>;
}

export type ToastInput = Omit<Toast, "id" | "createdAt" | "ttlMs" | "priority" | "variant"> &
  Partial<Pick<Toast, "id" | "ttlMs" | "priority" | "variant" | "createdAt">>;

export type ToastEvent =
  | { type: "added"; toast: Toast }
  | { type: "dismissed"; id: string }
  | { type: "updated"; toast: Toast }
  | { type: "cleared" };

export type ToastListener = (event: ToastEvent) => void;

export interface ToastTransport {
  start(handler: (input: ToastInput) => void, onError?: (err: Error) => void): void;
  stop(): void;
}
