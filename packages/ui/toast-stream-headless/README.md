# toast-stream-headless

Headless React hook for real-time toast notifications. Plugs into Server-Sent Events or WebSocket transports, handles queueing, deduplication, priority ordering, and TTL — and stays out of your way on the rendering side.

## Install

```bash
npm install
npm run build
```

Peer dep: `react >= 18`.

## Imperative API

```ts
import { toast } from "@module-library/toast-stream-headless";

toast.success("Saved!");
toast.error("Network failed", { ttlMs: 8000, dedupKey: "net-error" });
toast({ title: "Build done", message: "Bundle: 412kb", priority: 5 });
```

## Hook + render

```tsx
import {
  useToastStream,
  tailwindPresets,
  baseToastClass,
  containerClassByPosition,
} from "@module-library/toast-stream-headless";

export function ToastViewport() {
  const { toasts, dismiss } = useToastStream({ max: 5, defaultTtlMs: 5000 });

  return (
    <div className={containerClassByPosition["top-right"]}>
      {toasts.map((t) => (
        <div key={t.id} className={`${baseToastClass} ${tailwindPresets[t.variant]}`}>
          <div className="flex-1">
            {t.title && <p className="font-semibold">{t.title}</p>}
            <p className="text-sm">{t.message}</p>
          </div>
          <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="opacity-60 hover:opacity-100">
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
```

## Real-time transports

### SSE

```tsx
import { useToastStream, SseToastTransport } from "@module-library/toast-stream-headless";

const transport = new SseToastTransport({ url: "/api/notifications/stream" });

function App() {
  useToastStream({ transport });
  return <ToastViewport />;
}
```

Server emits one toast per `data:` line:

```
data: {"message":"New comment","variant":"info","dedupKey":"thread-42"}

```

### WebSocket (with auto-reconnect)

```ts
new WebSocketToastTransport({
  url: "wss://api.example.com/ws",
  reconnect: { initialDelayMs: 500, maxDelayMs: 30000 },
});
```

## Features

- **Queue + cap**: `max` toasts visible, sorted by priority then arrival
- **Dedup**: identical `dedupKey` updates the existing toast rather than stacking
- **TTL**: per-toast `ttlMs`; set to `0` or `Infinity` to require manual dismissal
- **Priority**: higher priority bubbles to the top of the queue
- **Headless**: you bring the markup; presets give Tailwind classes if you want them
- **Transport-agnostic**: implement `ToastTransport` for any source (Pusher, Ably, Firebase, etc.)

## Custom transport

```ts
import type { ToastTransport, ToastInput } from "@module-library/toast-stream-headless";

class PusherTransport implements ToastTransport {
  start(handler: (input: ToastInput) => void) {
    pusher.subscribe("notifications").bind("toast", handler);
  }
  stop() { pusher.unsubscribe("notifications"); }
}
```

## License

MIT
