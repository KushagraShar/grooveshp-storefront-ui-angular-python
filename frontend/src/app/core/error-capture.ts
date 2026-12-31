import { ErrorHandler, Injectable, inject } from '@angular/core';

/** Where a component failed. In the first three it was not drawn. */
export type FailurePlace = 'load' | 'setup' | 'draw' | 'later';
/** Told of a failure inside, with the component, or a `LostPart` when its script did not come; `false` keeps it from going further out. */
export type CaptureListener = (error: unknown, component: unknown, place: FailurePlace) => boolean | void;

/** Catches the failures of what a component draws. The component has this in its `providers`. */
@Injectable()
export class ErrorCapture {
  private readonly around = inject(ErrorCapture, { optional: true, skipSelf: true });
  private readonly listeners: CaptureListener[] = [];

  listen(listener: CaptureListener): void {
    this.listeners.push(listener);
  }

  /** Whether somebody took care of the failure. */
  take(error: unknown, component: unknown, place: FailurePlace): boolean {
    if (this.listeners.some(listener => listener(error, component, place) === false)) return true;
    return this.around?.take(error, component, place) ?? false;
  }
}

/** Hears of the failures inside the calling component, before anybody further out. */
export function onErrorCaptured(listener: CaptureListener): void {
  const capture = inject(ErrorCapture, { optional: true, self: true });
  if (!capture) throw new Error('onErrorCaptured needs ErrorCapture in the providers of its component');
  capture.listen(listener);
}

/** Reports a failure to the boundaries around the calling component, else to the application. */
export function useFailureReport(): CaptureListener {
  const capture = inject(ErrorCapture, { optional: true });
  const errors = inject(ErrorHandler);
  return (error, component, place) => {
    if (!capture?.take(error, component, place)) errors.handleError(error);
  };
}
