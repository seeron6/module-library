import type { ToastInput, ToastTransport } from "./types";

export interface SseTransportOptions {
  url: string;
  withCredentials?: boolean;
  parse?: (raw: string) => ToastInput | null;
}

export class SseToastTransport implements ToastTransport {
  private es: EventSource | null = null;
  constructor(private readonly opts: SseTransportOptions) {}

  start(handler: (input: ToastInput) => void, onError?: (err: Error) => void): void {
    this.es = new EventSource(this.opts.url, { withCredentials: this.opts.withCredentials });
    this.es.onmessage = (ev) => {
      try {
        const parsed = (this.opts.parse ?? defaultParse)(ev.data);
        if (parsed) handler(parsed);
      } catch (err) {
        onError?.(err as Error);
      }
    };
    this.es.onerror = () => onError?.(new Error("SSE connection error"));
  }

  stop(): void {
    this.es?.close();
    this.es = null;
  }
}

export interface WebSocketTransportOptions {
  url: string;
  protocols?: string | string[];
  parse?: (raw: string) => ToastInput | null;
  reconnect?: { initialDelayMs: number; maxDelayMs: number };
}

export class WebSocketToastTransport implements ToastTransport {
  private ws: WebSocket | null = null;
  private closed = false;
  private retryDelay: number;
  private handler?: (input: ToastInput) => void;
  private onError?: (err: Error) => void;

  constructor(private readonly opts: WebSocketTransportOptions) {
    this.retryDelay = opts.reconnect?.initialDelayMs ?? 1000;
  }

  start(handler: (input: ToastInput) => void, onError?: (err: Error) => void): void {
    this.closed = false;
    this.handler = handler;
    this.onError = onError;
    this.connect();
  }

  stop(): void {
    this.closed = true;
    this.ws?.close();
    this.ws = null;
  }

  private connect(): void {
    this.ws = new WebSocket(this.opts.url, this.opts.protocols);
    this.ws.onmessage = (ev) => {
      try {
        const parsed = (this.opts.parse ?? defaultParse)(String(ev.data));
        if (parsed) this.handler?.(parsed);
      } catch (err) {
        this.onError?.(err as Error);
      }
    };
    this.ws.onopen = () => {
      this.retryDelay = this.opts.reconnect?.initialDelayMs ?? 1000;
    };
    this.ws.onerror = () => this.onError?.(new Error("WebSocket error"));
    this.ws.onclose = () => {
      if (this.closed || !this.opts.reconnect) return;
      const max = this.opts.reconnect.maxDelayMs;
      setTimeout(() => this.connect(), this.retryDelay);
      this.retryDelay = Math.min(this.retryDelay * 2, max);
    };
  }
}

function defaultParse(raw: string): ToastInput | null {
  if (!raw) return null;
  const obj = JSON.parse(raw);
  if (!obj || typeof obj.message !== "string") return null;
  return obj as ToastInput;
}
