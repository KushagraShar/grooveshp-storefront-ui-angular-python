import { NgTemplateOutlet } from '@angular/common';
import { Component, ElementRef, TransferState, contentChildren, inject, makeStateKey, output, signal } from '@angular/core';
import { UiSlot, slotMap } from '../ui/core/slot';
import { createError, isAppError } from './error';
import type { AppError, AppErrorOptions } from './error';
import { ErrorCapture, onErrorCaptured } from './error-capture';
import { FetchError } from './http';
import { useId } from './id';
import { isServer } from './platform';

/** On the element of a boundary that failed on the server: which failure it was. */
const FAILED = 'data-failed';
const stateOf = (id: string) => makeStateKey<AppErrorOptions>(`failure-${id}`);

/** What a browser may know of a failure of the server: one the code foresaw as it is, any other only as such. */
const publicError = (cause: unknown): AppError =>
  isAppError(cause) || cause instanceof FetchError ? createError(cause) : createError({ status: 500, statusText: 'Internal Server Error' });

/**
 * Keeps a failure inside: its `error` slot is drawn in place of what failed. The server does so too, and the browser goes on
 * from there instead of trying the part again.
 */
@Component({
  selector: 'app-error-boundary',
  imports: [NgTemplateOutlet],
  host: { 'data-host': '', [`[attr.${FAILED}]`]: 'failed()' },
  providers: [ErrorCapture],
  template: `
    @if (error(); as failure) {
      <ng-container [ngTemplateOutlet]="slots()['error'] ?? null" [ngTemplateOutletContext]="{ error: failure.cause, clearError }" />
    }
    @else {
      <ng-container [ngTemplateOutlet]="slots()['default'] ?? null" />
    }
  `,
})
export class ErrorBoundary {
  private readonly state = inject(TransferState);
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs);
  protected readonly failed = signal(inject<ElementRef<Element>>(ElementRef).nativeElement.getAttribute(FAILED));
  protected readonly error = signal(this.failureOfServer());
  readonly errored = output<unknown>();

  /** Draws the content again. */
  readonly clearError = (): void => {
    this.error.set(undefined);
    this.failed.set(null);
  };

  constructor() {
    onErrorCaptured((cause) => {
      // The `error` slot itself failed: that is for whoever is further out.
      if (isServer && this.error()) return;
      this.errored.emit(cause);
      if (isServer) this.tellBrowser(cause);
      this.error.set({ cause });
      return false;
    });
  }

  private tellBrowser(cause: unknown): void {
    const id = useId();
    const { status, statusText, message, data } = publicError(cause);
    this.state.set(stateOf(id), { status, statusText, message, data });
    this.failed.set(id);
  }

  private failureOfServer(): { cause: unknown } | undefined {
    const id = this.failed();
    return id === null ? undefined : { cause: createError(this.state.get(stateOf(id), { status: 500 })) };
  }
}
