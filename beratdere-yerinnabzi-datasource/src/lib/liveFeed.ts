import { concat, defer, Observable, of, share, timer } from 'rxjs';
import { EmscFeature } from './emsc';

const FIRST_RETRY_MS = 1_000;
const LAST_RETRY_MS = 30_000;
/** Grafana cancels and restarts queries on refresh; the socket survives that short gap. */
const LINGER_MS = 5_000;

export type FeedSignal = { kind: 'link'; connected: boolean } | { kind: 'quake'; action: string; feature: EmscFeature };

type SocketFactory = (url: string) => WebSocket;

function parseMessage(text: unknown): FeedSignal | undefined {
  try {
    const message = JSON.parse(String(text));
    return message?.data ? { kind: 'quake', action: String(message.action), feature: message.data } : undefined;
  } catch {
    return undefined;
  }
}

/** One shared WebSocket for every panel on the page. Reconnects by itself with growing pauses. */
export class LiveFeed {
  private connected = false;
  private readonly shared: Observable<FeedSignal>;

  constructor(
    private readonly url: string,
    private readonly createSocket: SocketFactory = (address) => new WebSocket(address)
  ) {
    this.shared = this.open().pipe(share({ resetOnRefCountZero: () => timer(LINGER_MS) }));
  }

  /** Starts with the current link state, so late subscribers know it too. */
  signals(): Observable<FeedSignal> {
    return defer(() => concat(of<FeedSignal>({ kind: 'link', connected: this.connected }), this.shared));
  }

  private open(): Observable<FeedSignal> {
    return new Observable((subscriber) => {
      let socket: WebSocket | undefined;
      let retry: ReturnType<typeof setTimeout> | undefined;
      let pause = FIRST_RETRY_MS;
      let stopped = false;

      const setLink = (connected: boolean) => {
        if (this.connected !== connected) {
          this.connected = connected;
          subscriber.next({ kind: 'link', connected });
        }
      };

      const lost = () => {
        setLink(false);
        clearTimeout(retry);
        if (!stopped) {
          retry = setTimeout(connect, pause);
          pause = Math.min(pause * 2, LAST_RETRY_MS);
        }
      };

      const connect = () => {
        let current: WebSocket;
        try {
          current = this.createSocket(this.url);
        } catch {
          // The address is not a valid WebSocket URL.
          lost();
          return;
        }
        socket = current;
        current.onopen = () => {
          pause = FIRST_RETRY_MS;
          setLink(true);
        };
        current.onmessage = (event) => {
          const signal = parseMessage(event.data);
          if (signal) {
            subscriber.next(signal);
          }
        };
        current.onclose = () => {
          if (socket === current) {
            lost();
          }
        };
      };

      connect();

      return () => {
        stopped = true;
        clearTimeout(retry);
        this.connected = false;
        socket?.close();
      };
    });
  }
}
