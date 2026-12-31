import { isServer } from './platform';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';
type LogMethod = {
  /** An event with its fields. */
  (event: object): void;
  (tag: string, message: string): void;
  (message: string): void;
};

/** An error as fields a JSON line can hold. */
function plain(value: unknown, seen = new Set<unknown>()): unknown {
  if (typeof value !== 'object' || value === null) return value;
  if (seen.has(value)) return '[Circular]';
  seen.add(value);
  if (value instanceof Error) {
    const { name, message, stack, cause, ...rest } = value;
    return { name, message, stack, ...(cause === undefined ? {} : { cause: plain(cause, seen) }), ...plain(rest, seen) as object };
  }
  if (Array.isArray(value)) return value.map(one => plain(one, seen));
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return value;
  return Object.fromEntries(Object.entries(value).map(([key, one]) => [key, plain(one, seen)]));
}

const service = isServer ? 'storefront-ssr' : 'client';

/** Who the browser's lines are about. Never set on the server, where every visitor shares this module. */
let identity: Readonly<Record<string, string>> = {};
export function setIdentity(who: Readonly<Record<string, string>>): void {
  if (!isServer) identity = { ...who };
}
export function clearIdentity(): void {
  identity = {};
}

/** Puts a line of the browser beside the server's own (`backend/app/api/client_log.py`, which limits, checks and redacts them). */
function send(line: string): void {
  if (isServer) return;
  void fetch('/api/_evlog/ingest', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: line, keepalive: true, credentials: 'same-origin',
  }).catch(() => {});
}

function method(level: LogLevel): LogMethod {
  return (first: unknown, message?: string) => {
    const event = typeof first === 'object' ? (first instanceof Error ? { error: first } : first) : message === undefined ? { tag: 'log', message: first } : { tag: first, message };
    const line = JSON.stringify({ timestamp: new Date().toISOString(), level, service, ...identity, ...plain(event) as object });
    // The console hides `debug` unless told otherwise.
    console[level === 'debug' ? 'log' : level](line);
    send(line);
  };
}

/** One JSON line per event, in the server's log and, from a browser, in its console too. */
export const log = { debug: method('debug'), info: method('info'), warn: method('warn'), error: method('error') };
