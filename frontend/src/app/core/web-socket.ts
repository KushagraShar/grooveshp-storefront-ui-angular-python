import { DestroyRef, inject, signal } from '@angular/core';
import type { Signal } from '@angular/core';
import { isInInjectionContext } from './injector';
import { isServer } from './platform';

export type WebSocketStatus = 'OPEN' | 'CONNECTING' | 'CLOSED';

export interface WebSocketHeartbeat {
  message: string;
  /** The server's answer, which `onMessage` never sees. */
  responseMessage: string;
  /** Repeats what it is given: `beat => useIntervalFn(beat, 30_000, { immediate: false })`. It runs while the socket is open. */
  scheduler: (beat: () => void) => { pause: () => void; resume: () => void };
  /** Milliseconds the answer may take. After that the connection counts as dead and is closed. */
  pongTimeout: number;
}

export interface WebSocketOptions {
  /** Never, whatever is said here: see {@link useWebSocket}. */
  autoReconnect?: false;
  heartbeat?: WebSocketHeartbeat;
  onConnected?: (socket: WebSocket) => void;
  /** Also after `close()`. */
  onDisconnected?: (socket: WebSocket, event: CloseEvent) => void;
  onMessage?: (socket: WebSocket, event: MessageEvent) => void;
}

export interface WebSocketConnection {
  status: Signal<WebSocketStatus>;
  /** Whether it was sent: a socket that is not open sends nothing. */
  send: (data: string) => boolean;
  close: (code?: number, reason?: string) => void;
}

/**
 * Opens a socket to `url`, keeps it alive with a heartbeat and closes it as the page goes away. It does not open it again:
 * the one-time ticket in the address is spent, so the caller asks for another first.
 */
export function useWebSocket(url: string, options: WebSocketOptions = {}): WebSocketConnection {
  const status = signal<WebSocketStatus>('CLOSED');
  const connection = (send: WebSocketConnection['send'], close: WebSocketConnection['close']): WebSocketConnection =>
    ({ status: status.asReadonly(), send, close });
  if (isServer) return connection(() => false, () => undefined);

  const { heartbeat } = options;
  const socket = new WebSocket(url);
  let answerDue: ReturnType<typeof setTimeout> | undefined;

  const answered = () => {
    clearTimeout(answerDue);
    answerDue = undefined;
  };
  const rest = () => {
    answered();
    beat?.pause();
  };
  const closeOnLeave = () => close();
  function close(code = 1000, reason?: string): void {
    rest();
    window.removeEventListener('beforeunload', closeOnLeave);
    status.set('CLOSED');
    socket.close(code, reason);
  }
  function send(data: string): boolean {
    if (status() !== 'OPEN') return false;
    socket.send(data);
    return true;
  }

  const beat = heartbeat?.scheduler(() => {
    send(heartbeat.message);
    answerDue ??= setTimeout(close, heartbeat.pongTimeout);
  });

  status.set('CONNECTING');
  socket.onopen = () => {
    // Closed in the meantime.
    if (status() !== 'CONNECTING') return;
    status.set('OPEN');
    options.onConnected?.(socket);
    beat?.resume();
  };
  socket.onclose = (event) => {
    rest();
    window.removeEventListener('beforeunload', closeOnLeave);
    status.set('CLOSED');
    options.onDisconnected?.(socket, event);
  };
  socket.onmessage = (event) => {
    if (heartbeat) {
      answered();
      if (event.data === heartbeat.responseMessage) return;
    }
    options.onMessage?.(socket, event);
  };

  window.addEventListener('beforeunload', closeOnLeave, { passive: true });
  if (isInInjectionContext()) inject(DestroyRef).onDestroy(closeOnLeave);
  return connection(send, close);
}
