import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { ToastStore, type ToastStoreOptions } from "./store";
import type { Toast, ToastInput, ToastTransport } from "./types";

export interface UseToastStreamOptions extends ToastStoreOptions {
  transport?: ToastTransport;
  onTransportError?: (err: Error) => void;
}

export interface UseToastStreamReturn {
  toasts: Toast[];
  push: (input: ToastInput) => Toast;
  dismiss: (id: string) => void;
  clear: () => void;
}

let globalStore: ToastStore | null = null;
function getGlobalStore(opts: ToastStoreOptions): ToastStore {
  if (!globalStore) globalStore = new ToastStore(opts);
  return globalStore;
}

export function useToastStream(
  options: UseToastStreamOptions = {},
): UseToastStreamReturn {
  const storeRef = useRef<ToastStore | null>(null);
  if (storeRef.current === null) {
    storeRef.current = getGlobalStore(options);
  }
  const store = storeRef.current;

  const subscribe = useCallback((cb: () => void) => store.subscribe(cb), [store]);
  const getSnapshot = useCallback(() => store.list(), [store]);
  const getServerSnapshot = useCallback((): Toast[] => [], []);

  const toasts = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    const transport = options.transport;
    if (!transport) return;
    transport.start(
      (input) => store.push(input),
      (err) => options.onTransportError?.(err),
    );
    return () => transport.stop();
  }, [options.transport, options.onTransportError, store]);

  const push = useCallback((input: ToastInput) => store.push(input), [store]);
  const dismiss = useCallback((id: string) => store.dismiss(id), [store]);
  const clear = useCallback(() => store.clear(), [store]);

  return { toasts, push, dismiss, clear };
}

export function getToastStore(): ToastStore {
  return getGlobalStore({});
}

export function toast(input: ToastInput): Toast {
  return getGlobalStore({}).push(input);
}

toast.success = (message: string, opts: Partial<ToastInput> = {}): Toast =>
  toast({ ...opts, message, variant: "success" });
toast.error = (message: string, opts: Partial<ToastInput> = {}): Toast =>
  toast({ ...opts, message, variant: "error" });
toast.warning = (message: string, opts: Partial<ToastInput> = {}): Toast =>
  toast({ ...opts, message, variant: "warning" });
toast.info = (message: string, opts: Partial<ToastInput> = {}): Toast =>
  toast({ ...opts, message, variant: "info" });
