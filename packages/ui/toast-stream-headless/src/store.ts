import type { Toast, ToastEvent, ToastInput, ToastListener } from "./types";

export interface ToastStoreOptions {
  max?: number;
  defaultTtlMs?: number;
  defaultPriority?: number;
}

let counter = 0;
const nextId = () => `t_${Date.now().toString(36)}_${(counter++).toString(36)}`;

export class ToastStore {
  private toasts: Toast[] = [];
  private listeners = new Set<ToastListener>();
  private timers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly max: number;
  private readonly defaultTtlMs: number;
  private readonly defaultPriority: number;

  constructor(opts: ToastStoreOptions = {}) {
    this.max = opts.max ?? 5;
    this.defaultTtlMs = opts.defaultTtlMs ?? 5000;
    this.defaultPriority = opts.defaultPriority ?? 0;
  }

  list(): Toast[] {
    return this.toasts.slice();
  }

  subscribe(listener: ToastListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  push(input: ToastInput): Toast {
    if (input.dedupKey) {
      const existing = this.toasts.find((t) => t.dedupKey === input.dedupKey);
      if (existing) {
        const updated: Toast = {
          ...existing,
          message: input.message ?? existing.message,
          title: input.title ?? existing.title,
          data: input.data ?? existing.data,
        };
        this.toasts = this.toasts.map((t) => (t.id === existing.id ? updated : t));
        this.scheduleDismissal(updated);
        this.emit({ type: "updated", toast: updated });
        return updated;
      }
    }

    const toast: Toast = {
      id: input.id ?? nextId(),
      title: input.title,
      message: input.message,
      variant: input.variant ?? "info",
      priority: input.priority ?? this.defaultPriority,
      ttlMs: input.ttlMs ?? this.defaultTtlMs,
      createdAt: input.createdAt ?? Date.now(),
      dedupKey: input.dedupKey,
      data: input.data,
    };

    this.toasts = [...this.toasts, toast]
      .sort((a, b) => b.priority - a.priority || a.createdAt - b.createdAt)
      .slice(0, this.max);

    if (!this.toasts.find((t) => t.id === toast.id)) {
      return toast;
    }

    this.scheduleDismissal(toast);
    this.emit({ type: "added", toast });
    return toast;
  }

  dismiss(id: string): void {
    const before = this.toasts.length;
    this.toasts = this.toasts.filter((t) => t.id !== id);
    if (this.toasts.length !== before) {
      this.clearTimer(id);
      this.emit({ type: "dismissed", id });
    }
  }

  clear(): void {
    for (const id of this.timers.keys()) this.clearTimer(id);
    this.toasts = [];
    this.emit({ type: "cleared" });
  }

  destroy(): void {
    this.clear();
    this.listeners.clear();
  }

  private scheduleDismissal(toast: Toast): void {
    this.clearTimer(toast.id);
    if (toast.ttlMs <= 0 || !Number.isFinite(toast.ttlMs)) return;
    const handle = setTimeout(() => this.dismiss(toast.id), toast.ttlMs);
    this.timers.set(toast.id, handle);
  }

  private clearTimer(id: string): void {
    const handle = this.timers.get(id);
    if (handle) {
      clearTimeout(handle);
      this.timers.delete(id);
    }
  }

  private emit(event: ToastEvent): void {
    for (const listener of this.listeners) listener(event);
  }
}
