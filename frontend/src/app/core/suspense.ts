import { NgTemplateOutlet } from '@angular/common';
import {
  Component, DestroyRef, ErrorHandler, Injectable, Injector, PendingTasks, contentChildren, effect, inject, input, output, signal,
} from '@angular/core';
import { UiSlot, slotMap } from '../ui/core/slot';
import type { SlotMap } from '../ui/core/slot';
import { ErrorCapture } from './error-capture';

/**
 * What of a part of the page is still being fetched. A component that has to wait before it can be drawn says so to the scope
 * around it; the page outlet, or `<ui-suspense>`, knows then when the part is complete.
 */
@Injectable()
export class LoadScope {
  private readonly around = inject(LoadScope, { optional: true, skipSelf: true });
  private readonly open = signal(0);
  private waiting: (() => void)[] = [];
  /** Held off-screen: what wants to know its place on the page waits until it is shown. */
  private isShown = true;

  /** Something is being waited for, until the returned function is called. */
  add(): () => void {
    this.open.update(n => n + 1);
    const doneAround = this.around?.add();
    let isDone = false;
    return () => {
      if (isDone) return;
      isDone = true;
      this.open.update(n => n - 1);
      doneAround?.();
      // What came may hold parts that wait in turn: they say so while it is drawn.
      setTimeout(() => this.tellIfSettled());
    };
  }

  get isSettled(): boolean {
    return this.open() === 0;
  }

  private tellIfSettled(): void {
    if (!this.isSettled) return;
    const told = this.waiting;
    this.waiting = [];
    told.forEach(tell => tell());
  }

  /** Resolves when nothing is being waited for. */
  settled(): Promise<void> {
    return new Promise((resolve) => {
      this.waiting.push(resolve);
      setTimeout(() => this.tellIfSettled());
    });
  }

  hold(): void {
    this.isShown = false;
  }

  private shownListeners: (() => void)[] = [];
  show(): void {
    this.isShown = true;
    const told = this.shownListeners;
    this.shownListeners = [];
    told.forEach(tell => tell());
  }

  /** Runs `callback` once the part is on the page. */
  whenShown(callback: () => void): void {
    if (this.around) this.around.whenShown(() => this.whenOwnShown(callback));
    else this.whenOwnShown(callback);
  }

  private whenOwnShown(callback: () => void): void {
    if (this.isShown) callback();
    else this.shownListeners.push(callback);
  }
}

/** Runs a task the first drawing depends on: the server and the page outlet wait for it, a failure of `part` goes to the boundary around. */
export function usePendingDraw(): <T>(task: () => Promise<T>, place: 'setup' | 'load', part?: () => unknown) => Promise<T | undefined> {
  const scope = inject(LoadScope, { optional: true });
  const tasks = inject(PendingTasks);
  const capture = inject(ErrorCapture, { optional: true });
  const errors = inject(ErrorHandler);
  return async (task, place, part) => {
    const done = [scope?.add(), tasks.add()];
    try {
      return await task();
    }
    catch (error) {
      if (!capture?.take(error, part?.(), place)) errors.handleError(error);
      return undefined;
    }
    finally {
      done.forEach(finish => finish?.());
    }
  };
}

/** Tells when everything inside is there: `(resolve)`. */
@Component({
  selector: 'ui-suspense',
  imports: [NgTemplateOutlet],
  host: { 'data-host': '' },
  providers: [LoadScope],
  template: '<ng-container [ngTemplateOutlet]="slots()[\'default\'] ?? null" [ngTemplateOutletInjector]="injector" />',
})
export class UiSuspense {
  /** Templates a component around it was given: with the injector of this place, what they draw waits here too. */
  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  protected readonly injector = inject(Injector);
  readonly resolve = output();

  constructor() {
    const scope = inject(LoadScope);
    let told = false;
    let isGone = false;
    inject(DestroyRef).onDestroy(() => { isGone = true; });
    effect(() => {
      if (!this.slots()['default'] || told) return;
      told = true;
      void scope.settled().then(() => { if (!isGone) this.resolve.emit(); });
    });
  }
}
