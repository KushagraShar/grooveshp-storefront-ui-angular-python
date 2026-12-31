import { Injectable, TransferState, computed, inject, signal } from '@angular/core';
import type { Signal, WritableSignal } from '@angular/core';
import type { UserDetails } from '@shared/openapi/types.gen';
import { onAppReady, useApp } from './app-context';
import { createError } from './error';
import type { AppError } from './error';
import { useRequestFetch } from './http';
import type { FetchContext } from './http';
import { injectApp } from './injector';
import { useRequestEvent } from './request';
import { STOREFRONT_CONTEXT, hasRenderedPage } from './storefront-context';

export type User = UserDetails;
/** What the browser is told of the visitor's session. Its tokens stay with FastAPI. */
export interface UserSession {
  id?: string;
  user?: User | null;
  [key: string]: unknown;
}

export interface UserSessionComposable {
  ready: Signal<boolean>;
  loggedIn: Signal<boolean>;
  user: Signal<User | null>;
  session: WritableSignal<UserSession | null>;
  status: Signal<'idle' | 'pending' | 'success' | 'error'>;
  error: Signal<AppError | null>;
  /** Asks FastAPI again. */
  fetch: () => Promise<void>;
  /** Signs the visitor out. */
  clear: () => Promise<void>;
}

const SESSION_URL = '/api/_auth/session';

@Injectable({ providedIn: 'root' })
export class Session implements UserSessionComposable {
  private readonly storefront = inject(STOREFRONT_CONTEXT);
  // A page drawn for everybody knows nobody: whether the visitor is signed in is asked once it is on screen.
  private readonly known = !this.storefront.anonymous;
  readonly session = signal<UserSession | null>(this.known ? this.storefront.session : null);
  private readonly isReady = signal(this.known);
  private readonly state = signal<'idle' | 'pending' | 'success' | 'error'>(this.known ? 'success' : 'idle');
  private readonly failure = signal<AppError | null>(null);
  private readonly requestFetch = useRequestFetch();
  private readonly event = useRequestEvent();
  private latest: Promise<UserSession> | undefined;
  /** Signed out while the server draws the page: the visitor's cookie, which each call of it sends, still says otherwise. */
  private wasCleared = false;

  readonly ready = this.isReady.asReadonly();
  readonly user = computed(() => this.session()?.user || null);
  readonly loggedIn = computed(() => Boolean(this.session()?.user));
  readonly status = this.state.asReadonly();
  readonly error = this.failure.asReadonly();

  readonly fetch = async (): Promise<void> => {
    if (this.event && this.wasCleared) return;
    this.state.set('pending');
    const request: Promise<UserSession> = this.requestFetch<UserSession>(SESSION_URL, {
      headers: { accept: 'application/json' },
      retry: false,
      onResponse: (context) => { if (this.latest === request) this.passOnCookies(context); },
    });
    this.latest = request;
    try {
      const session = await request;
      if (this.latest !== request) return;
      this.session.set(session);
      this.failure.set(null);
      this.state.set('success');
    }
    catch (error) {
      if (this.latest !== request) return;
      this.failure.set(createError(error as Error));
      this.state.set('error');
    }
    this.isReady.set(true);
  };

  readonly clear = async (): Promise<void> => {
    await this.requestFetch(SESSION_URL, { method: 'DELETE', onResponse: context => this.passOnCookies(context) });
    this.latest = undefined;
    this.wasCleared = true;
    this.session.set(null);
    this.failure.set(null);
    this.state.set('idle');
    this.isReady.set(true);
  };

  private passOnCookies({ response }: FetchContext): void {
    if (response) this.event?.passOnCookies(response.headers);
  }

  /** Asks who the visitor is when the page came without knowing. */
  start(): void {
    if (!this.known && hasRenderedPage(inject(TransferState))) useApp().hook('app:suspense:resolve', this.fetch);
    else if (!this.known) onAppReady(this.fetch);
  }
}

/** Who the visitor is. */
export const useUserSession = (): UserSessionComposable => injectApp(Session);
