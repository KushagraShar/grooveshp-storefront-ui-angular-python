import { ErrorHandler, Injectable, TransferState, inject, makeStateKey, signal } from '@angular/core';
import type { Signal } from '@angular/core';
import { injectApp } from './injector';
import { isServer } from './platform';
import { setResponseStatus } from './request';
import { AppRouter } from './routing/router';
import { STOREFRONT_CONTEXT } from './storefront-context';

export interface AppErrorOptions<T = unknown> {
  status?: number;
  statusText?: string;
  message?: string;
  data?: T;
  cause?: unknown;
  /** Shows the error page also where the visitor is already on a page. */
  fatal?: boolean;
}

/** A failure with an HTTP status, which the error page can show. */
export class AppError<T = unknown> extends Error {
  readonly status: number;
  readonly statusText: string | undefined;
  readonly data: T | undefined;
  fatal: boolean;

  constructor(options: AppErrorOptions<T>) {
    super(options.message ?? options.statusText ?? '', { cause: options.cause });
    this.name = 'AppError';
    this.status = options.status ?? 500;
    this.statusText = options.statusText;
    this.data = options.data;
    this.fatal = options.fatal ?? false;
  }

  /** The other names of the status and its text, which code shared with other callers may read. */
  get statusCode(): number { return this.status; }
  get statusMessage(): string | undefined { return this.statusText; }

  toJSON() {
    return { message: this.message, status: this.status, statusText: this.statusText, data: this.data };
  }
}

export const isAppError = (error: unknown): error is AppError => error instanceof AppError;

export function createError<T = unknown>(input: string | AppErrorOptions<T> | Error): AppError<T> {
  if (input instanceof AppError) return input as AppError<T>;
  if (typeof input === 'string') return new AppError<T>({ message: input });
  if (!(input instanceof Error)) return new AppError<T>(input);
  const { status, statusCode, statusText, statusMessage, data } = input as Partial<Record<'status' | 'statusCode' | 'statusText' | 'statusMessage' | 'data', never>>;
  return new AppError<T>({ message: input.message, status: status ?? statusCode, statusText: statusText ?? statusMessage, data, cause: input });
}

/** The failure the server drew instead of the page, for the browser that takes its HTML over. */
const DRAWN_FAILURE = makeStateKey<AppErrorOptions>('app-failure');

type FailureListener = (error: unknown) => void;

/** The failure the application shows instead of a page, and who is told of failures. */
@Injectable({ providedIn: 'root' })
export class AppFailure {
  private readonly state = inject(TransferState);
  private readonly given = inject(STOREFRONT_CONTEXT).error ?? this.state.get(DRAWN_FAILURE, null);
  private readonly current = signal<AppError | undefined>(this.given ? createError(this.given) : undefined);
  readonly error: Signal<AppError | undefined> = this.current.asReadonly();
  private readonly listeners = new Set<FailureListener>();
  /** While the page is drawn for the first time a failure leaves nothing to stay on. */
  starting = true;

  show(cause: unknown): AppError {
    const error = createError(cause as Error);
    if (isServer) {
      setResponseStatus(error.status, error.statusText);
      this.state.set(DRAWN_FAILURE, error.toJSON());
    }
    this.current.set(error);
    return error;
  }

  clear(): void {
    this.current.set(undefined);
  }

  onFailure(listener: FailureListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  report(error: unknown): void {
    this.listeners.forEach(listener => listener(error));
  }
}

/** Failures no code caught: told to whoever listens, and shown when there is no page to stay on. */
@Injectable()
export class AppErrorHandler implements ErrorHandler {
  private readonly failure = inject(AppFailure);

  handleError(error: unknown): void {
    const cause = (error as { rejection?: unknown } | null)?.rejection ?? error;
    this.failure.report(cause);
    if (this.failure.starting || (isAppError(cause) && cause.fatal)) this.failure.show(cause);
    if (!isAppError(cause)) console.error(cause);
  }
}

/** Replaces the page with the error page. */
export const showError = (error: string | AppErrorOptions | Error): AppError => injectApp(AppFailure).show(createError(error));

/** The failure on screen. */
export const useError = (): Signal<AppError | undefined> => injectApp(AppFailure).error;

/** Takes the error page away, and goes to `redirect` first when given one. */
export async function clearError(options: { redirect?: string } = {}): Promise<void> {
  const failure = injectApp(AppFailure);
  if (options.redirect) await injectApp(AppRouter).replace(options.redirect);
  failure.clear();
}
